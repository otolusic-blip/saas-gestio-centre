"use client";

import { desconnectarCalendariPersonalAction } from "./actions";
import Link from "next/link";

interface CalendarAccountSettingsProps {
  connection: {
    proveidor: string;
    compteEmail: string | null;
  } | null;
}

export default function CalendarAccountSettings({
  connection,
}: CalendarAccountSettingsProps) {
  const providerName =
    connection?.proveidor === "GOOGLE"
      ? "Google Calendar"
      : connection?.proveidor === "MICROSOFT"
        ? "Microsoft Outlook Calendar"
        : null;

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <h2 className="font-semibold text-slate-900">Calendari personal</h2>
      <p className="mt-1 text-sm text-slate-500">
        Connecta el teu compte per veure els esdeveniments personals a l&apos;agenda.
        Només es demana permís de lectura.
      </p>
      {connection && providerName ? (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg bg-emerald-50 p-3">
          <p className="text-sm text-emerald-900">
            Connectat a <strong>{providerName}</strong>
            {connection.compteEmail ? ` (${connection.compteEmail})` : ""}.
          </p>
          <form action={desconnectarCalendariPersonalAction}>
            <button
              type="submit"
              className="rounded-lg border border-emerald-300 bg-white px-3 py-2 text-sm font-medium text-emerald-900"
            >
              Desconnectar
            </button>
          </form>
        </div>
      ) : (
        <p className="mt-4 rounded-lg bg-slate-50 p-3 text-sm text-slate-600">
          Encara no hi ha cap calendari personal connectat.
        </p>
      )}
      <div className="mt-4 flex flex-wrap gap-2">
        <Link
          prefetch={false}
          href="/api/calendars/connect/google?target=personal"
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          Connectar Google Calendar
        </Link>
        <Link
          prefetch={false}
          href="/api/calendars/connect/microsoft?target=personal"
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          Connectar Microsoft Calendar
        </Link>
      </div>
      {connection && (
        <p className="mt-3 text-xs text-slate-500">
          En connectar un altre proveïdor, se substituirà la connexió actual.
        </p>
      )}
    </section>
  );
}
