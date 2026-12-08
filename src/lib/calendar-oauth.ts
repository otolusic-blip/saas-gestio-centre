import {
  createCipheriv,
  createDecipheriv,
  createHash,
  createHmac,
  randomBytes,
  timingSafeEqual,
} from "node:crypto";

export type CalendarProvider = "GOOGLE" | "MICROSOFT";
export type CalendarOAuthTarget = "personal" | "centre";

interface CalendarOAuthStateBase {
  nonce: string;
  codeVerifier: string;
  compteId: string;
  issuedAt: number;
}

export type CalendarOAuthState = CalendarOAuthStateBase &
  (
    | { target: "personal"; centreId?: never }
    | { target: "centre"; centreId: string }
  );

interface ProviderCredentials {
  clientId: string;
  clientSecret: string;
  tenant?: string;
}

export interface CalendarTokens {
  accessToken: string;
  refreshToken: string | null;
  expiresAt: Date | null;
}

interface OAuthTokenResponse {
  access_token?: string;
  refresh_token?: string;
  expires_in?: number;
}

function providerFromString(value: string): CalendarProvider | null {
  const normalized = value.toUpperCase();
  return normalized === "GOOGLE" || normalized === "MICROSOFT"
    ? normalized
    : null;
}

function getCredentials(provider: CalendarProvider): ProviderCredentials {
  const clientId = process.env[`${provider}_CALENDAR_CLIENT_ID`];
  const clientSecret = process.env[`${provider}_CALENDAR_CLIENT_SECRET`];
  if (!clientId || !clientSecret) {
    throw new Error(
      `Falten les credencials OAuth de ${provider === "GOOGLE" ? "Google" : "Microsoft"}.`,
    );
  }
  return {
    clientId,
    clientSecret,
    ...(provider === "MICROSOFT"
      ? { tenant: process.env.MICROSOFT_CALENDAR_TENANT_ID || "common" }
      : {}),
  };
}

export function getCalendarProvider(value: string): CalendarProvider | null {
  return providerFromString(value);
}

export function getCalendarRedirectUri(provider: CalendarProvider): string {
  const baseUrl = process.env.APP_URL || process.env.AUTH_URL || process.env.NEXTAUTH_URL;
  if (!baseUrl) {
    throw new Error("Falta configurar APP_URL per completar l'OAuth del calendari.");
  }
  const base = new URL(baseUrl);
  if (
    base.protocol !== "https:" &&
    base.hostname !== "localhost" &&
    base.hostname !== "127.0.0.1"
  ) {
    throw new Error("APP_URL ha de fer servir HTTPS.");
  }
  return new URL(
    `/api/calendars/callback/${provider.toLowerCase()}`,
    base.origin,
  ).toString();
}

function getStateSecret(): string {
  const secret = process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET;
  if (!secret) throw new Error("Falta configurar AUTH_SECRET.");
  return secret;
}

function getTokenEncryptionKey(): Buffer {
  const encodedKey = process.env.CALENDAR_TOKEN_ENCRYPTION_KEY;
  if (!encodedKey) throw new Error("Falta configurar CALENDAR_TOKEN_ENCRYPTION_KEY.");
  const key = /^[a-f\d]{64}$/i.test(encodedKey)
    ? Buffer.from(encodedKey, "hex")
    : Buffer.from(encodedKey, "base64");
  if (key.length !== 32) {
    throw new Error("CALENDAR_TOKEN_ENCRYPTION_KEY ha de contenir 32 bytes.");
  }
  return key;
}

export function assertCalendarTokenEncryptionConfigured(): void {
  getTokenEncryptionKey();
}

export function signCalendarOAuthState(state: CalendarOAuthState): string {
  const payload = Buffer.from(JSON.stringify(state)).toString("base64url");
  const signature = createHmac("sha256", getStateSecret())
    .update(payload)
    .digest("base64url");
  return `${payload}.${signature}`;
}

export function verifyCalendarOAuthState(
  value: string,
  expectedNonce: string,
): CalendarOAuthState | null {
  const [payload, signature, extra] = value.split(".");
  if (!payload || !signature || extra) return null;

  const expectedSignature = createHmac("sha256", getStateSecret())
    .update(payload)
    .digest();
  let actualSignature: Buffer;
  try {
    actualSignature = Buffer.from(signature, "base64url");
  } catch {
    return null;
  }
  if (
    actualSignature.length !== expectedSignature.length ||
    !timingSafeEqual(actualSignature, expectedSignature)
  ) {
    return null;
  }

  let state: CalendarOAuthState;
  try {
    state = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as CalendarOAuthState;
  } catch {
    return null;
  }
  const age = Date.now() - state.issuedAt;
  if (
    state.nonce !== expectedNonce ||
    !state.compteId ||
    !state.codeVerifier ||
    !["personal", "centre"].includes(state.target) ||
    !Number.isFinite(age) ||
    age < 0 ||
    age > 10 * 60 * 1000 ||
    (state.target === "centre" && !state.centreId)
  ) {
    return null;
  }
  return state;
}

export function createCalendarAuthorizationUrl(
  provider: CalendarProvider,
  redirectUri: string,
  nonce: string,
  codeVerifier: string,
): string {
  const credentials = getCredentials(provider);
  const challenge = createHash("sha256").update(codeVerifier).digest("base64url");
  const params = new URLSearchParams({
    client_id: credentials.clientId,
    redirect_uri: redirectUri,
    response_type: "code",
    response_mode: "query",
    scope:
      provider === "GOOGLE"
        ? "openid email https://www.googleapis.com/auth/calendar.readonly"
        : "openid email profile offline_access User.Read Calendars.Read",
    state: nonce,
    code_challenge: challenge,
    code_challenge_method: "S256",
  });

  if (provider === "GOOGLE") {
    params.set("access_type", "offline");
    params.set("prompt", "consent");
    return `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
  }
  params.set("prompt", "select_account");
  const tenant = encodeURIComponent(credentials.tenant || "common");
  return `https://login.microsoftonline.com/${tenant}/oauth2/v2.0/authorize?${params.toString()}`;
}

async function postTokenRequest(
  provider: CalendarProvider,
  body: URLSearchParams,
): Promise<CalendarTokens> {
  const tokenUrl =
    provider === "GOOGLE"
      ? "https://oauth2.googleapis.com/token"
      : `https://login.microsoftonline.com/${encodeURIComponent(process.env.MICROSOFT_CALENDAR_TENANT_ID || "common")}/oauth2/v2.0/token`;
  const response = await fetch(tokenUrl, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body,
    cache: "no-store",
  });
  if (!response.ok) {
    throw new Error("El proveïdor no ha pogut completar l'autorització del calendari.");
  }
  const tokens = (await response.json()) as OAuthTokenResponse;
  if (!tokens.access_token) {
    throw new Error("El proveïdor no ha retornat un token d'accés vàlid.");
  }
  return {
    accessToken: tokens.access_token,
    refreshToken: tokens.refresh_token || null,
    expiresAt:
      typeof tokens.expires_in === "number"
        ? new Date(Date.now() + tokens.expires_in * 1000)
        : null,
  };
}

export async function exchangeCalendarAuthorizationCode(
  provider: CalendarProvider,
  code: string,
  redirectUri: string,
  codeVerifier: string,
): Promise<CalendarTokens> {
  const credentials = getCredentials(provider);
  return postTokenRequest(
    provider,
    new URLSearchParams({
      client_id: credentials.clientId,
      client_secret: credentials.clientSecret,
      code,
      code_verifier: codeVerifier,
      grant_type: "authorization_code",
      redirect_uri: redirectUri,
    }),
  );
}

export async function refreshCalendarAccessToken(
  provider: CalendarProvider,
  refreshToken: string,
): Promise<CalendarTokens> {
  const credentials = getCredentials(provider);
  return postTokenRequest(
    provider,
    new URLSearchParams({
      client_id: credentials.clientId,
      client_secret: credentials.clientSecret,
      refresh_token: refreshToken,
      grant_type: "refresh_token",
      scope:
        provider === "GOOGLE"
          ? "https://www.googleapis.com/auth/calendar.readonly"
          : "offline_access User.Read Calendars.Read",
    }),
  );
}

export async function getCalendarAccountEmail(
  provider: CalendarProvider,
  accessToken: string,
): Promise<string | null> {
  const response = await fetch(
    provider === "GOOGLE"
      ? "https://www.googleapis.com/oauth2/v2/userinfo"
      : "https://graph.microsoft.com/v1.0/me?$select=mail,userPrincipalName",
    {
      headers: { authorization: `Bearer ${accessToken}` },
      cache: "no-store",
    },
  );
  if (!response.ok) {
    throw new Error("No s'ha pogut verificar el compte del calendari.");
  }
  const profile = (await response.json()) as {
    email?: string;
    mail?: string | null;
    userPrincipalName?: string;
  };
  return profile.email || profile.mail || profile.userPrincipalName || null;
}

export function encryptCalendarToken(token: string): string {
  const key = getTokenEncryptionKey();
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([cipher.update(token, "utf8"), cipher.final()]);
  return [
    "v1",
    iv.toString("base64url"),
    cipher.getAuthTag().toString("base64url"),
    encrypted.toString("base64url"),
  ].join(".");
}

export function decryptCalendarToken(encryptedToken: string): string {
  const key = getTokenEncryptionKey();
  const [version, ivValue, tagValue, encryptedValue, extra] =
    encryptedToken.split(".");
  if (version !== "v1" || !ivValue || !tagValue || !encryptedValue || extra) {
    throw new Error("El token del calendari desat no té un format vàlid.");
  }
  const decipher = createDecipheriv(
    "aes-256-gcm",
    key,
    Buffer.from(ivValue, "base64url"),
  );
  decipher.setAuthTag(Buffer.from(tagValue, "base64url"));
  return Buffer.concat([
    decipher.update(Buffer.from(encryptedValue, "base64url")),
    decipher.final(),
  ]).toString("utf8");
}

export function createOAuthNonce(): string {
  return randomBytes(32).toString("base64url");
}

export function createOAuthCodeVerifier(): string {
  return randomBytes(32).toString("base64url");
}

