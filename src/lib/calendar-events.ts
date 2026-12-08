import type { ConnexioCalendari } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import {
  decryptCalendarToken,
  encryptCalendarToken,
  getCalendarProvider,
  refreshCalendarAccessToken,
} from "@/lib/calendar-oauth";

export interface ExternalCalendarEvent {
  id: string;
  titol: string;
  descripcio: string | null;
  inici: string;
  final: string | null;
  totElDia: boolean;
  tipus: string;
  calendarLabel: string;
  url: string | null;
}

type CalendarConnection = Pick<
  ConnexioCalendari,
  | "id"
  | "proveidor"
  | "calendarId"
  | "accessTokenEncrypted"
  | "refreshTokenEncrypted"
  | "tokenExpiresAt"
>;

function getCalendarRange() {
  const now = Date.now();
  return {
    start: new Date(now - 180 * 24 * 60 * 60 * 1000),
    end: new Date(now + 550 * 24 * 60 * 60 * 1000),
  };
}

interface GoogleEvent {
  id?: string;
  status?: string;
  summary?: string;
  description?: string;
  htmlLink?: string;
  start?: { date?: string; dateTime?: string };
  end?: { date?: string; dateTime?: string };
}

interface MicrosoftEvent {
  id?: string;
  subject?: string;
  bodyPreview?: string;
  webLink?: string;
  isAllDay?: boolean;
  start?: { dateTime?: string };
  end?: { dateTime?: string };
}

function parseGraphDate(value: string | undefined): string | null {
  if (!value) return null;
  const date = new Date(value.endsWith("Z") ? value : `${value}Z`);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

async function getValidAccessToken(connection: CalendarConnection) {
  const provider = getCalendarProvider(connection.proveidor);
  if (!provider) throw new Error("El proveïdor del calendari no és vàlid.");
  if (
    !connection.tokenExpiresAt ||
    connection.tokenExpiresAt.getTime() > Date.now() + 60_000
  ) {
    return { provider, accessToken: decryptCalendarToken(connection.accessTokenEncrypted) };
  }
  if (!connection.refreshTokenEncrypted) {
    throw new Error("La connexió ha caducat i cal tornar a connectar el calendari.");
  }

  const refreshed = await refreshCalendarAccessToken(
    provider,
    decryptCalendarToken(connection.refreshTokenEncrypted),
  );
  await prisma.connexioCalendari.update({
    where: { id: connection.id },
    data: {
      accessTokenEncrypted: encryptCalendarToken(refreshed.accessToken),
      ...(refreshed.refreshToken
        ? { refreshTokenEncrypted: encryptCalendarToken(refreshed.refreshToken) }
        : {}),
      tokenExpiresAt: refreshed.expiresAt,
    },
  });
  return { provider, accessToken: refreshed.accessToken };
}

async function fetchGoogleEvents(
  connection: CalendarConnection,
  accessToken: string,
): Promise<ExternalCalendarEvent[]> {
  const range = getCalendarRange();
  const calendarId = encodeURIComponent(connection.calendarId);
  const params = new URLSearchParams({
    timeMin: range.start.toISOString(),
    timeMax: range.end.toISOString(),
    singleEvents: "true",
    orderBy: "startTime",
    maxResults: "2500",
  });
  let url: string | null =
    `https://www.googleapis.com/calendar/v3/calendars/${calendarId}/events?${params}`;
  const events: ExternalCalendarEvent[] = [];

  for (let page = 0; url && page < 5; page += 1) {
    const response = await fetch(url, {
      headers: { authorization: `Bearer ${accessToken}` },
      cache: "no-store",
    });
    if (!response.ok) {
      throw new Error("No s'han pogut carregar els esdeveniments de Google Calendar.");
    }
    const data = (await response.json()) as {
      items?: GoogleEvent[];
      nextPageToken?: string;
    };
    for (const event of data.items || []) {
      if (!event.id || event.status === "cancelled") continue;
      const start = event.start?.dateTime || event.start?.date;
      const end = event.end?.dateTime || event.end?.date;
      if (!start) continue;
      events.push({
        id: `google-${connection.id}-${event.id}`,
        titol: event.summary || "Esdeveniment",
        descripcio: event.description || null,
        inici: new Date(start).toISOString(),
        final: end ? new Date(end).toISOString() : null,
        totElDia: Boolean(event.start?.date && !event.start?.dateTime),
        tipus: "REUNIO",
        calendarLabel: "",
        url: event.htmlLink || null,
      });
    }
    url = data.nextPageToken
      ? `https://www.googleapis.com/calendar/v3/calendars/${calendarId}/events?${new URLSearchParams({ ...Object.fromEntries(params), pageToken: data.nextPageToken })}`
      : null;
  }
  return events;
}

async function fetchMicrosoftEvents(
  connection: CalendarConnection,
  accessToken: string,
): Promise<ExternalCalendarEvent[]> {
  const range = getCalendarRange();
  const calendarPath =
    connection.calendarId === "primary"
      ? "me/calendarView"
      : `me/calendars/${encodeURIComponent(connection.calendarId)}/calendarView`;
  const params = new URLSearchParams({
    startDateTime: range.start.toISOString(),
    endDateTime: range.end.toISOString(),
    "$top": "1000",
  });
  let url: string | null =
    `https://graph.microsoft.com/v1.0/${calendarPath}?${params}`;
  const events: ExternalCalendarEvent[] = [];

  for (let page = 0; url && page < 5; page += 1) {
    const response = await fetch(url, {
      headers: {
        authorization: `Bearer ${accessToken}`,
        Prefer: 'outlook.timezone="UTC"',
      },
      cache: "no-store",
    });
    if (!response.ok) {
      throw new Error("No s'han pogut carregar els esdeveniments de Microsoft Calendar.");
    }
    const data = (await response.json()) as {
      value?: MicrosoftEvent[];
      "@odata.nextLink"?: string;
    };
    for (const event of data.value || []) {
      const start = parseGraphDate(event.start?.dateTime);
      if (!event.id || !start) continue;
      events.push({
        id: `microsoft-${connection.id}-${event.id}`,
        titol: event.subject || "Esdeveniment",
        descripcio: event.bodyPreview || null,
        inici: start,
        final: parseGraphDate(event.end?.dateTime),
        totElDia: Boolean(event.isAllDay),
        tipus: "REUNIO",
        calendarLabel: "",
        url: event.webLink || null,
      });
    }
    url = data["@odata.nextLink"] || null;
  }
  return events;
}

export async function getExternalCalendarEvents(
  connection: CalendarConnection | null,
  calendarLabel: string,
): Promise<{ events: ExternalCalendarEvent[]; error: string | null }> {
  if (!connection) return { events: [], error: null };
  try {
    const { provider, accessToken } = await getValidAccessToken(connection);
    const events =
      provider === "GOOGLE"
        ? await fetchGoogleEvents(connection, accessToken)
        : await fetchMicrosoftEvents(connection, accessToken);
    return {
      events: events.map((event) => ({ ...event, calendarLabel })),
      error: null,
    };
  } catch {
    return {
      events: [],
      error: `No s'ha pogut carregar ${calendarLabel}. Revisa la connexió des del teu compte o l'administració del centre.`,
    };
  }
}
