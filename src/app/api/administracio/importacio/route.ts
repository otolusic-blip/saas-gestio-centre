import { createHash, randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import {
  NivellDocent,
  OrigenImportacioAlumne,
  Prisma,
  TipusUsuari,
} from "@prisma/client";
import { auth } from "@/auth";
import { decodeCsv, parseCsv, type CsvRecord } from "@/lib/csv";
import { prisma } from "@/lib/prisma";

const MAX_FILE_BYTES = 1_000_000;
const MAX_ROWS = 300;
const MAX_ERRORS = 50;

const CSV_HEADERS: Record<string, string[]> = {
  docents: ["email", "nom", "primerCognom", "segonCognom", "nivellDocent", "codiDocent", "rolNom", "steamVals"],
  alumnes: ["codiAlumne", "nom", "primerCognom", "segonCognom", "email", "grup", "desdoblament", "idCarpeta", "eva", "nomsFamiliars", "correusFamiliars"],
  grups: ["nom", "nivell"],
  materies: ["codi", "nom"],
};

const REQUIRED_HEADERS: Record<ImportKind, string[]> = {
  docents: ["email", "nom", "primerCognom"],
  alumnes: ["nom", "primerCognom"],
  grups: ["nom"],
  materies: ["codi", "nom"],
};

const HEADERS_NORMALIZED: Record<string, string> = {
  email: "email",
  mail: "email",
  correo: "email",
  correoelectronico: "email",
  emailalumno: "email",
  correoelectronicoalumno: "email",
  correoalumno: "email",
  correodelalumno: "email",
  emailestudiante: "email",
  correoelectronicoestudiante: "email",
  studentemail: "email",
  nom: "nom",
  nombre: "nom",
  name: "nom",
  firstname: "nom",
  studentname: "nom",
  nombrealumno: "nom",
  nombredelalumno: "nom",
  nombreestudiante: "nom",
  nomalumne: "nom",
  nomdelalumne: "nom",
  nomestudiant: "nom",
  primercognom: "primerCognom",
  cognom: "primerCognom",
  cognoms: "primerCognom",
  cognom1: "primerCognom",
  apellido: "primerCognom",
  apellidos: "primerCognom",
  apellidocompleto: "primerCognom",
  apellidoscompletos: "primerCognom",
  apellido1: "primerCognom",
  primerapellido: "primerCognom",
  firstsurname: "primerCognom",
  surname: "primerCognom",
  lastname: "primerCognom",
  segoncognom: "segonCognom",
  cognom2: "segonCognom",
  apellido2: "segonCognom",
  segundoapellido: "segonCognom",
  secondsurname: "segonCognom",
  nivelldocent: "nivellDocent",
  codidocent: "codiDocent",
  rolnom: "rolNom",
  steamvals: "steamVals",
  codialumne: "codiAlumne",
  idalumne: "codiAlumne",
  idalumno: "codiAlumne",
  codigoalumno: "codiAlumne",
  codigodelalumno: "codiAlumne",
  codigoestudiante: "codiAlumne",
  studentcode: "codiAlumne",
  studentnumber: "codiAlumne",
  studentid: "codiAlumne",
  idstudent: "codiAlumne",
  matricula: "codiAlumne",
  grup: "grup",
  grupo: "grup",
  grupoclase: "grup",
  group: "grup",
  groupname: "grup",
  classgroup: "grup",
  clase: "grup",
  grupclasse: "grup",
  grupoalumno: "grup",
  nomgrup: "grup",
  desdoblament: "desdoblament",
  desdoblamiento: "desdoblament",
  subgrupo: "desdoblament",
  subgrup: "desdoblament",
  idcarpeta: "idCarpeta",
  eva: "eva",
  nomsfamiliars: "nomsFamiliars",
  nomsfamilia: "nomsFamiliars",
  familymembersnames: "nomsFamiliars",
  correusfamiliars: "correusFamiliars",
  correusfamilia: "correusFamiliars",
  emailsfamiliars: "correusFamiliars",
  familyemails: "correusFamiliars",
  nivell: "nivell",
  codi: "codi",
};

type ImportKind = keyof typeof CSV_HEADERS;
interface ImportRow {
  line: number;
  values: Record<string, string>;
  familyMembers?: { nom: string; email: string }[];
}

class ImportConflictError extends Error {}

function isImportKind(value: string): value is ImportKind {
  return Object.prototype.hasOwnProperty.call(CSV_HEADERS, value);
}

function isValidEmail(email: string) {
  return email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function normalizedEmail(email: string) {
  return email.trim().toLowerCase();
}

function commaSeparatedValues(value: string | undefined) {
  return value?.trim() ? value.split(",").map((item) => item.trim()) : [];
}

function canonicalHeader(kind: ImportKind, header: string) {
  if (
    kind === "alumnes" &&
    ["mail", "correo", "correoelectronico"].includes(header)
  ) {
    return undefined;
  }
  return HEADERS_NORMALIZED[header];
}

function collectRows(
  kind: ImportKind,
  records: CsvRecord[],
  headers: string[],
  source: OrigenImportacioAlumne,
): { rows: ImportRow[]; errors: string[] } {
  const errors: string[] = [];
  const normalizedHeaders = headers.map((header) => canonicalHeader(kind, header));
  const unknown = headers.filter((header) => !canonicalHeader(kind, header));
  if (unknown.length && (kind !== "alumnes" || source === "CSV")) {
    errors.push(`Columnes no reconegudes: ${unknown.join(", ")}.`);
  }

  const mappedHeaders = normalizedHeaders.filter(Boolean);
  if (new Set(mappedHeaders).size !== mappedHeaders.length) {
    errors.push("Dues o més columnes del fitxer corresponen al mateix camp.");
  }
  const missing = REQUIRED_HEADERS[kind].filter((header) => !normalizedHeaders.includes(header));
  if (missing.length) {
    errors.push(`Falten columnes requerides: ${missing.join(", ")}.`);
  }

  const rows = records.map((record) => {
    const values = Object.fromEntries(
      Object.entries(record.values).flatMap(([header, value]) => {
        const canonical = canonicalHeader(kind, header);
        return canonical ? [[canonical, value] as const] : [];
      })
    );
    const row: ImportRow = { line: record.line, values };

    if (kind === "alumnes") {
      const familyNames = commaSeparatedValues(values.nomsFamiliars);
      const familyEmails = commaSeparatedValues(values.correusFamiliars).map(normalizedEmail);
      if (familyNames.length !== familyEmails.length) {
        errors.push(`Línia ${record.line}: indica un correu per cada nom de familiar.`);
      } else if (familyNames.length > 20) {
        errors.push(`Línia ${record.line}: el màxim és de 20 familiars per alumne.`);
      } else {
        const seenFamilyEmails = new Set<string>();
        row.familyMembers = familyNames.flatMap((nom, index) => {
          const email = familyEmails[index];
          if (!nom || !email || nom.length > 200 || !isValidEmail(email)) {
            errors.push(`Línia ${record.line}: revisa el nom i el correu del familiar ${index + 1}.`);
            return [];
          }
          if (seenFamilyEmails.has(email)) {
            errors.push(`Línia ${record.line}: el correu familiar ${email} està repetit.`);
            return [];
          }
          seenFamilyEmails.add(email);
          return [{ nom, email }];
        });
      }
    }

    return row;
  });
  if (rows.length === 0) errors.push("El fitxer no conté cap fila de dades.");
  if (rows.length > MAX_ROWS) errors.push(`El límit és de ${MAX_ROWS} files per importació.`);

  const seenEmails = new Set<string>();
  const seenCodes = new Set<string>();
  const seenNames = new Set<string>();

  for (const row of rows) {
    const { values, line } = row;
    const required = (key: string) => {
      const value = values[key]?.trim();
      if (!value) errors.push(`Línia ${line}: falta el camp ${key}.`);
      return value || "";
    };

    if (kind === "docents") {
      const email = normalizedEmail(required("email"));
      if (email && !isValidEmail(email)) errors.push(`Línia ${line}: correu invàlid.`);
      if (email && seenEmails.has(email)) errors.push(`Línia ${line}: correu repetit (${email}).`);
      if (email) seenEmails.add(email);
      required("nom");
      required("primerCognom");
    }

    if (kind === "alumnes") {
      required("nom");
      required("primerCognom");
      const code = (values.codiAlumne || "").trim();
      if (code && seenCodes.has(code)) errors.push(`Línia ${line}: codi d'alumne repetit (${code}).`);
      if (code) seenCodes.add(code);
      const email = normalizedEmail(values.email || "");
      if (email && !isValidEmail(email)) errors.push(`Línia ${line}: correu invàlid.`);
      if (email && seenEmails.has(email)) errors.push(`Línia ${line}: correu repetit (${email}).`);
      if (email) seenEmails.add(email);
    }

    if (kind === "grups") {
      const name = required("nom");
      const key = name.toLocaleLowerCase("ca");
      if (key && seenNames.has(key)) errors.push(`Línia ${line}: grup repetit (${name}).`);
      if (key) seenNames.add(key);
    }

    if (kind === "materies") {
      const code = required("codi");
      required("nom");
      const key = code.toLocaleLowerCase("ca");
      if (key && seenCodes.has(key)) errors.push(`Línia ${line}: codi de matèria repetit (${code}).`);
      if (key) seenCodes.add(key);
    }

    if (
      (values.nom || "").length > 120 ||
      (values.primerCognom || "").length > 120 ||
      (values.segonCognom || "").length > 120
    ) {
      errors.push(`Línia ${line}: el nom o cognom és massa llarg.`);
    }
    if (values.nivellDocent && !Object.values(NivellDocent).includes(values.nivellDocent as NivellDocent)) {
      errors.push(`Línia ${line}: nivellDocent ha de ser DOCENT, TUTOR, COORDINADOR o ADMINISTRADOR.`);
    }
  }

  return { rows, errors: errors.slice(0, MAX_ERRORS) };
}

async function checkDatabaseConflicts(
  centreId: string,
  kind: ImportKind,
  rows: ImportRow[]
) {
  const errors: string[] = [];

  if (kind === "grups") {
    const names = rows.map(({ values }) => values.nom);
    const existing = await prisma.grup.findMany({
      where: { centreId, nom: { in: names } },
      select: { nom: true },
    });
    existing.forEach(({ nom }) => errors.push(`El grup «${nom}» ja existeix al centre.`));
  }

  if (kind === "materies") {
    const codes = rows.map(({ values }) => values.codi);
    const existing = await prisma.materia.findMany({
      where: { centreId, codi: { in: codes } },
      select: { codi: true },
    });
    existing.forEach(({ codi }) => errors.push(`El codi de matèria «${codi}» ja existeix al centre.`));
  }

  if (kind === "alumnes") {
    const codes = rows.map(({ values }) => values.codiAlumne).filter(Boolean);
    if (codes.length) {
      const existing = await prisma.alumne.findMany({
        where: { centreId, codiAlumne: { in: codes } },
        select: { codiAlumne: true },
      });
      existing.forEach(({ codiAlumne }) => errors.push(`El codi d'alumne «${codiAlumne}» ja existeix al centre.`));
    }
  }

  if (kind === "docents") {
    const codes = rows.map(({ values }) => values.codiDocent).filter(Boolean);
    if (codes.length) {
      const existing = await prisma.docent.findMany({
        where: { centreId, codiDocent: { in: codes } },
        select: { codiDocent: true },
      });
      existing.forEach(({ codiDocent }) => errors.push(`El codi de docent «${codiDocent}» ja existeix al centre.`));
    }
  }

  if (kind === "docents" || kind === "alumnes") {
    const emails = rows
      .map(({ values }) => normalizedEmail(values.email || ""))
      .filter(Boolean);
    const accounts = await prisma.compteUsuari.findMany({
      where: { email: { in: emails } },
      include: { membresies: true },
    });
    const accountsByEmail = new Map(accounts.map((account) => [account.email, account]));
    const membershipType = kind === "docents" ? TipusUsuari.DOCENT : TipusUsuari.ALUMNE;

    for (const email of emails) {
      const account = accountsByEmail.get(email);
      if (
        account?.membresies.some(
          (membership) =>
            membership.tipus === membershipType &&
            (kind === "docents" || membership.centreId === centreId)
        )
      ) {
        errors.push(`El correu ${email} ja té aquest perfil al centre o no pot pertànyer a un altre.`);
      }
    }
  }

  if (kind === "alumnes") {
    const groupNames = [...new Set(rows.map(({ values }) => values.grup).filter(Boolean))];
    if (groupNames.length) {
      const groups = await prisma.grup.findMany({
        where: { centreId, nom: { in: groupNames } },
        select: { id: true, nom: true, desdoblaments: true },
      });
      const groupsByName = new Map(groups.map((group) => [group.nom, group]));
      for (const name of groupNames) {
        if (!groupsByName.has(name)) errors.push(`El grup «${name}» no existeix al centre.`);
      }
      for (const { values, line } of rows) {
        if (!values.desdoblament) continue;
        const group = values.grup ? groupsByName.get(values.grup) : undefined;
        if (!group || !group.desdoblaments.includes(values.desdoblament)) {
          errors.push(
            `Línia ${line}: el desdoblament «${values.desdoblament}» no està configurat per al grup seleccionat.`,
          );
        }
      }
    }
  }

  return errors.slice(0, MAX_ERRORS);
}

function sameOrigin(request: Request) {
  const origin = request.headers.get("origin");
  const host = request.headers.get("x-forwarded-host") || request.headers.get("host");
  if (!origin || !host) return false;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

async function validateCentreAdmin() {
  const session = await auth();
  const user = session?.user as Record<string, unknown> | undefined;
  if (!user || (user.contextType && user.contextType !== "CENTRE")) return null;

  const centreId = String(user.centreId || "");
  const esAdmin =
    user.tipus === "SUPERADMIN" ||
    (user.tipus === "DOCENT" && user.nivellDocent === "ADMINISTRADOR");
  return centreId && esAdmin ? centreId : null;
}

async function getOrCreateAccount(
  tx: Prisma.TransactionClient,
  email: string
) {
  let account = await tx.compteUsuari.findUnique({
    where: { email },
    select: { id: true, password: true },
  });
  if (!account) {
    account = await tx.compteUsuari.create({
      data: { email, password: null },
      select: { id: true, password: true },
    });
  }

  return account;
}

async function createMembershipInvitation(
  tx: Prisma.TransactionClient,
  compteId: string,
  membresiaId: string,
  email: string,
  baseUrl: string,
  activationLinks: { email: string; url: string }[]
) {
  const token = randomBytes(32).toString("hex");
  const tokenHash = createHash("sha256").update(token).digest("hex");
  const now = new Date();
  await tx.invitacioCompte.create({
    data: {
      compteId,
      membresiaId,
      tokenHash,
      expiresAt: new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000),
    },
  });
  activationLinks.push({
    email,
    url: `${baseUrl}/activar?token=${token}`,
  });
}

async function addImportedFamily(
  tx: Prisma.TransactionClient,
  centreId: string,
  alumneId: string,
  family: { nom: string; email: string },
  baseUrl: string,
  activationLinks: { email: string; url: string }[],
  invitedMembershipIds: Set<string>,
) {
  const account = await getOrCreateAccount(tx, family.email);
  let membership = await tx.usuari.findUnique({
    where: {
      centreId_compteId_tipus: {
        centreId,
        compteId: account.id,
        tipus: TipusUsuari.FAMILIA,
      },
    },
  });
  if (!membership) {
    membership = await tx.usuari.create({
      data: {
        compteId: account.id,
        centreId,
        nom: family.nom,
        tipus: TipusUsuari.FAMILIA,
        actiu: false,
      },
    });
  }

  await tx.usuari.update({
    where: { id: membership.id },
    data: { fills: { connect: { id: alumneId } } },
  });

  if (!membership.actiu && !invitedMembershipIds.has(membership.id)) {
    await createMembershipInvitation(
      tx,
      account.id,
      membership.id,
      family.email,
      baseUrl,
      activationLinks,
    );
    invitedMembershipIds.add(membership.id);
  }
}

async function importRows(
  centreId: string,
  kind: ImportKind,
  rows: ImportRow[],
  baseUrl: string,
  origen: OrigenImportacioAlumne,
) {
  const activationLinks: { email: string; url: string }[] = [];
  const invitedMembershipIds = new Set<string>();

  await prisma.$transaction(async (tx) => {
    if (kind === "grups") {
      for (const { values } of rows) {
        await tx.grup.create({
          data: { centreId, nom: values.nom, nivell: values.nivell || null },
        });
      }
      return;
    }

    if (kind === "materies") {
      for (const { values } of rows) {
        await tx.materia.create({
          data: { centreId, codi: values.codi, nom: values.nom },
        });
      }
      return;
    }

    if (kind === "docents") {
      for (const { values } of rows) {
        const email = normalizedEmail(values.email);
        const account = await getOrCreateAccount(tx, email);
        const usuari = await tx.usuari.create({
          data: {
            compteId: account.id,
            centreId,
            nom: `${values.nom} ${[values.primerCognom, values.segonCognom].filter(Boolean).join(" ")}`.trim(),
            tipus: TipusUsuari.DOCENT,
            nivellDocent: (values.nivellDocent || "DOCENT") as NivellDocent,
            actiu: false,
          },
        });
        await createMembershipInvitation(
          tx,
          account.id,
          usuari.id,
          email,
          baseUrl,
          activationLinks
        );
        await tx.docent.create({
          data: {
            usuariId: usuari.id,
            centreId,
            codiDocent: values.codiDocent || null,
            nom: values.nom,
            cognoms: [values.primerCognom, values.segonCognom].filter(Boolean).join(" "),
            rolNom: values.rolNom || null,
            steamVals: values.steamVals || "Cap",
          },
        });
      }
      return;
    }

    if (kind === "alumnes") {
      for (const { values, familyMembers = [] } of rows) {
        const group = values.grup
          ? await tx.grup.findUnique({
              where: { centreId_nom: { centreId, nom: values.grup } },
              select: { id: true, desdoblaments: true },
            })
          : null;
        if (values.grup && !group) {
          throw new ImportConflictError(`El grup «${values.grup}» ja no existeix al centre.`);
        }
        if (
          values.desdoblament &&
          !group?.desdoblaments.includes(values.desdoblament)
        ) {
          throw new ImportConflictError(
            `El desdoblament «${values.desdoblament}» ja no està configurat per al grup seleccionat.`,
          );
        }
        const email = normalizedEmail(values.email || "");
        const account = email ? await getOrCreateAccount(tx, email) : null;
        const usuari = account
          ? await tx.usuari.create({
              data: {
                compteId: account.id,
                centreId,
                nom: `${values.nom} ${[values.primerCognom, values.segonCognom].filter(Boolean).join(" ")}`.trim(),
                tipus: TipusUsuari.ALUMNE,
                actiu: false,
              },
            })
          : null;
        if (usuari && account) {
          await createMembershipInvitation(
            tx,
            account.id,
            usuari.id,
            email,
            baseUrl,
            activationLinks
          );
        }

        const alumne = await tx.alumne.create({
          data: {
            centreId,
            usuariId: usuari?.id,
            codiAlumne: values.codiAlumne || null,
            origenImportacio: origen,
            nom: values.nom,
            primerCognom: values.primerCognom,
            segonCognom: values.segonCognom || null,
            nomLlista: `${values.primerCognom} ${values.segonCognom || ""}, ${values.nom}`.replace(/\s+/g, " ").trim(),
            grupId: group?.id,
            desdoblament: values.desdoblament || null,
            idCarpeta: values.idCarpeta || null,
            eva: values.eva || null,
          },
        });
        for (const family of familyMembers) {
          await addImportedFamily(
            tx,
            centreId,
            alumne.id,
            family,
            baseUrl,
            activationLinks,
            invitedMembershipIds,
          );
        }
      }
      return;
    }
  }, { timeout: 60_000 });

  return activationLinks;
}

export async function POST(request: Request) {
  if (!sameOrigin(request)) {
    return NextResponse.json({ error: "Origen de la petició no vàlid." }, { status: 403 });
  }

  const centreId = await validateCentreAdmin();
  if (!centreId) {
    return NextResponse.json({ error: "No tens permisos per importar dades." }, { status: 403 });
  }

  const contentLength = Number(request.headers.get("content-length") || 0);
  if (contentLength > MAX_FILE_BYTES + 100_000) {
    return NextResponse.json({ error: "El fitxer supera el límit d'1 MB." }, { status: 413 });
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json({ error: "No s'ha pogut llegir el formulari." }, { status: 400 });
  }

  const kindValue = String(formData.get("tipus") || "");
  const mode = String(formData.get("mode") || "preview");
  const sourceValue = String(formData.get("origen") || "CSV").toUpperCase();
  const file = formData.get("fitxer");
  if (!isImportKind(kindValue) || (mode !== "preview" && mode !== "import")) {
    return NextResponse.json({ error: "Tipus d'importació no vàlid." }, { status: 400 });
  }
  if (!["CSV", "ADDITIO", "DINANTIA"].includes(sourceValue)) {
    return NextResponse.json({ error: "Origen del CSV no vàlid." }, { status: 400 });
  }
  if (!(file instanceof File) || file.size === 0 || file.size > MAX_FILE_BYTES) {
    return NextResponse.json({ error: "Adjunta un fitxer CSV d'1 MB com a màxim." }, { status: 400 });
  }
  if (!file.name.toLowerCase().endsWith(".csv")) {
    return NextResponse.json({ error: "El fitxer ha de tenir extensió .csv." }, { status: 400 });
  }

  let parsed: ReturnType<typeof parseCsv>;
  try {
    parsed = parseCsv(decodeCsv(new Uint8Array(await file.arrayBuffer())));
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "CSV invàlid." },
      { status: 400 }
    );
  }

  const source = sourceValue as OrigenImportacioAlumne;
  const { rows, errors } = collectRows(kindValue, parsed.records, parsed.headers, source);
  if (errors.length) {
    return NextResponse.json({ errors }, { status: 422 });
  }

  const conflicts = await checkDatabaseConflicts(centreId, kindValue, rows);
  if (conflicts.length) {
    return NextResponse.json({ errors: conflicts }, { status: 422 });
  }

  if (mode === "preview") {
    return NextResponse.json({
      ok: true,
      rows: rows.length,
      origen: kindValue === "alumnes" ? source : undefined,
      preview: rows.slice(0, 10).map(({ line, values }) => ({ line, values })),
    });
  }

  try {
    const activationLinks = await importRows(
      centreId,
      kindValue,
      rows,
      new URL(request.url).origin,
      source,
    );
    return NextResponse.json({
      ok: true,
      imported: rows.length,
      origen: kindValue === "alumnes" ? source : undefined,
      activationLinks,
    });
  } catch (error) {
    if (error instanceof ImportConflictError) {
      return NextResponse.json(
        { error: `${error.message} No s'ha importat cap fila; torna a previsualitzar el fitxer.` },
        { status: 409 }
      );
    }
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return NextResponse.json(
        { error: "Hi ha dades que han canviat o ja existeixen. No s'ha importat cap fila; torna a previsualitzar el fitxer." },
        { status: 409 }
      );
    }
    console.error("Error important CSV del centre:", error);
    return NextResponse.json(
      { error: "No s'ha pogut completar la importació. No s'ha importat cap fila." },
      { status: 500 }
    );
  }
}
