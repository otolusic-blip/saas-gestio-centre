"use client";

import { useState, useTransition } from "react";
import type { FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  crearEsdevenimentCentreAction,
  crearEsdevenimentPersonalAction,
  marcarAssignacioLlegidaAction,
  resoldreAssignacioAction,
} from "./actions";
import type { CrearEsdevenimentData } from "./actions";

export interface AgendaEventItem {
  id: string;
  titol: string;
  descripcio: string | null;
  inici: string;
  final: string | null;
  tipus: string;
  totElDia: boolean;
  creadorNom?: string;
  assignats?: string[];
  assignacioMeva?: {
    id: string;
    llegidaAt: string | null;
    resoltaAt: string | null;
  } | null;
  calendarLabel?: string;
  url?: string | null;
}

export interface DocentAgendaOption {
  id: string;
  nom: string;
}

type AgendaMode = "PERSONAL" | "CENTRE_DOCENT" | "CENTRE_ALUMNE";
type AgendaTab = "CALENDARI" | "AGENDA" | "PENDENTS";

export default function AgendaClient({
  mode,
  events,
  docents = [],
  initialTab = "CALENDARI",
  notifications = 0,
  calendarErrors = [],
}: {
  mode: AgendaMode;
  events: AgendaEventItem[];
  docents?: DocentAgendaOption[];
  initialTab?: AgendaTab;
  notifications?: number;
  calendarErrors?: string[];
}) {
  const router = useRouter();
  const esDocentCentre = mode === "CENTRE_DOCENT";
  const potCrear = mode !== "CENTRE_ALUMNE";
  const [modulActiu, setModulActiu] = useState<"AGENDA" | "HORARIS">("AGENDA");
  const [pestanya, setPestanya] = useState<AgendaTab>(
    mode === "CENTRE_DOCENT" ? initialTab : "CALENDARI",
  );
  const [vista, setVista] = useState<"DIA" | "SETMANA" | "MES">("DIA");
  const [desplacament, setDesplacament] = useState(0);
  const [formulariObert, setFormulariObert] = useState(false);
  const [inici, setInici] = useState("");
  const [final, setFinal] = useState("");
  const [isPending, startTransition] = useTransition();
  const [savingAssignment, setSavingAssignment] = useState<string | null>(null);
  const [missatge, setMissatge] = useState<{ tipus: "ok" | "error"; text: string } | null>(null);

  const esdevenimentsPendents = events.filter(
    (event) => event.assignacioMeva && !event.assignacioMeva.resoltaAt,
  );
  const esdevenimentsVisibles =
    pestanya === "PENDENTS" ? esdevenimentsPendents : events;
  const rang = obtenirRang(vista, desplacament);
  const esdevenimentsRang = events
    .filter((event) => {
      const eventDate = new Date(event.inici);
      return eventDate >= rang.inici && eventDate < rang.final;
    })
    .sort((a, b) => new Date(a.inici).getTime() - new Date(b.inici).getTime());

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMissatge(null);
    const form = event.currentTarget;
    const formData = new FormData(form);
    const iniciDate = new Date(inici);
    const finalDate = new Date(final);
    if (
      Number.isNaN(iniciDate.getTime()) ||
      Number.isNaN(finalDate.getTime()) ||
      finalDate <= iniciDate
    ) {
      setMissatge({ tipus: "error", text: "La data final ha de ser posterior a la inicial." });
      return;
    }

    const data: CrearEsdevenimentData = {
      titol: String(formData.get("titol") || ""),
      descripcio: String(formData.get("descripcio") || ""),
      inici: iniciDate.toISOString(),
      final: finalDate.toISOString(),
      totElDia: formData.get("totElDia") === "on",
      tipus: String(formData.get("tipus") || "TASCA"),
      docentIds: formData.getAll("docentIds").map(String),
      visibleAlumnat: formData.get("visibleAlumnat") === "on",
    };

    startTransition(async () => {
      const result =
        mode === "PERSONAL"
          ? await crearEsdevenimentPersonalAction(data)
          : await crearEsdevenimentCentreAction(data);
      if ("error" in result) {
        setMissatge({ tipus: "error", text: result.error });
        return;
      }
      form.reset();
      setFormulariObert(false);
      setMissatge({ tipus: "ok", text: "S'ha desat a l'agenda." });
      router.refresh();
    });
  }

  function handleAssignmentAction(
    assignacioId: string,
    action: typeof marcarAssignacioLlegidaAction | typeof resoldreAssignacioAction,
  ) {
    setSavingAssignment(assignacioId);
    setMissatge(null);
    startTransition(async () => {
      await action(assignacioId);
      setSavingAssignment(null);
      router.refresh();
    });
  }

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold text-slate-900">Agenda i horaris</h1>
        <p className="mt-1 text-sm text-slate-500">
          {mode === "PERSONAL"
            ? "Organitza les teves tasques, reunions i esdeveniments."
            : mode === "CENTRE_DOCENT"
              ? "Consulta la teva agenda i gestiona les tasques compartides amb el professorat."
              : "Consulta els esdeveniments del centre."}
        </p>
      </header>

      {calendarErrors.length > 0 && (
        <div className="space-y-1 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
          {calendarErrors.map((error) => (
            <p key={error}>{error}</p>
          ))}
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        <ModuleCard
          title="Agenda"
          subtitle="Calendari, tasques i reunions"
          icon="🗓️"
          active={modulActiu === "AGENDA"}
          onClick={() => setModulActiu("AGENDA")}
        />
        <ModuleCard
          title="Horaris"
          subtitle="Horaris mensuals i horaris de grup"
          icon="📅"
          active={modulActiu === "HORARIS"}
          onClick={() => setModulActiu("HORARIS")}
        />
      </div>

      {modulActiu === "HORARIS" ? (
        <section className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center">
          <div className="text-3xl" aria-hidden="true">📅</div>
          <h2 className="mt-3 font-semibold text-slate-900">Horaris</h2>
          <p className="mx-auto mt-1 max-w-lg text-sm text-slate-500">
            Aquest espai queda preparat per incorporar els horaris del centre i dels grups.
          </p>
        </section>
      ) : (
        <>
          <div className="flex flex-wrap gap-2 border-b border-slate-200">
            <TabButton active={pestanya === "CALENDARI"} onClick={() => setPestanya("CALENDARI")}>
              Calendari
            </TabButton>
            <TabButton active={pestanya === "AGENDA"} onClick={() => setPestanya("AGENDA")}>
              Agenda
            </TabButton>
            {esDocentCentre && (
              <TabButton active={pestanya === "PENDENTS"} onClick={() => setPestanya("PENDENTS")}>
                Tasques pendents
                {notifications > 0 && (
                  <span className="ml-2 rounded-full bg-red-600 px-2 py-0.5 text-[10px] text-white">
                    {notifications}
                  </span>
                )}
              </TabButton>
            )}
          </div>

          {pestanya === "CALENDARI" && (
            <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-lg font-semibold text-slate-900">{rang.label}</h2>
                <div className="flex flex-wrap items-center gap-2">
                  {(["DIA", "SETMANA", "MES"] as const).map((option) => (
                    <button
                      key={option}
                      type="button"
                      aria-pressed={vista === option}
                      onClick={() => {
                        setVista(option);
                        setDesplacament(0);
                      }}
                      className={`rounded-lg px-3 py-2 text-xs font-medium ${
                        vista === option
                          ? "bg-blue-600 text-white"
                          : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                      }`}
                    >
                      {option === "DIA" ? "Dia" : option === "SETMANA" ? "Setmana" : "Mes"}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => setDesplacament((value) => value - 1)}
                    className="rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-600 hover:bg-slate-50"
                    aria-label="Període anterior"
                  >
                    ←
                  </button>
                  <button
                    type="button"
                    onClick={() => setDesplacament(0)}
                    className="rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-600 hover:bg-slate-50"
                  >
                    Avui
                  </button>
                  <button
                    type="button"
                    onClick={() => setDesplacament((value) => value + 1)}
                    className="rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-600 hover:bg-slate-50"
                    aria-label="Període següent"
                  >
                    →
                  </button>
                </div>
              </div>
              <EventList events={esdevenimentsRang} mode={mode} />
            </section>
          )}

          {pestanya !== "CALENDARI" && (
            <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-semibold text-slate-900">
                    {pestanya === "PENDENTS" ? "Tasques pendents" : "Tasques i esdeveniments"}
                  </h2>
                  <p className="mt-1 text-sm text-slate-500">
                    {pestanya === "PENDENTS"
                      ? "Tasques que t'han assignat i encara no has resolt."
                      : "Tasques, reunions i esdeveniments de la teva agenda."}
                  </p>
                </div>
                {potCrear && (
                  <button
                    type="button"
                    onClick={() => {
                      const nextOpen = !formulariObert;
                      if (nextOpen && !inici) {
                        const ara = new Date();
                        ara.setMinutes(0, 0, 0);
                        const horaFinal = new Date(ara);
                        horaFinal.setHours(horaFinal.getHours() + 1);
                        setInici(toLocalDateTime(ara));
                        setFinal(toLocalDateTime(horaFinal));
                      }
                      setFormulariObert(nextOpen);
                      setMissatge(null);
                    }}
                    className="rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
                  >
                    {formulariObert ? "Tancar" : "＋ Nova tasca / esdeveniment"}
                  </button>
                )}
              </div>

              {formulariObert && (
                <form onSubmit={handleSubmit} className="grid gap-4 rounded-xl bg-slate-50 p-4 md:grid-cols-2">
                  <label className="text-sm font-medium text-slate-700">
                    Títol *
                    <input
                      name="titol"
                      required
                      maxLength={120}
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
                      placeholder="Ex.: Reunió de departament"
                    />
                  </label>
                  <label className="text-sm font-medium text-slate-700">
                    Tipus
                    <select
                      name="tipus"
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
                    >
                      {mode === "PERSONAL" ? (
                        <>
                          <option value="PERSONAL">Tasca personal</option>
                          <option value="REUNIO">Reunió</option>
                          <option value="ESDEVENIMENT_CENTRE">Esdeveniment</option>
                        </>
                      ) : (
                        <>
                          <option value="TASCA">Tasca</option>
                          <option value="REUNIO">Reunió</option>
                          <option value="CLASSE">Classe / lectiva</option>
                          <option value="ESDEVENIMENT_CENTRE">Esdeveniment del centre</option>
                        </>
                      )}
                    </select>
                  </label>
                  <label className="text-sm font-medium text-slate-700">
                    Inici *
                    <input
                      type="datetime-local"
                      required
                      value={inici}
                      onChange={(event) => setInici(event.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
                    />
                  </label>
                  <label className="text-sm font-medium text-slate-700">
                    Final *
                    <input
                      type="datetime-local"
                      required
                      value={final}
                      onChange={(event) => setFinal(event.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
                    />
                  </label>
                  <label className="text-sm font-medium text-slate-700 md:col-span-2">
                    Descripció / notes
                    <textarea
                      name="descripcio"
                      maxLength={2000}
                      rows={3}
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
                      placeholder="Afegeix informació útil..."
                    />
                  </label>
                  <label className="flex items-center gap-2 text-sm text-slate-700">
                    <input type="checkbox" name="totElDia" className="accent-blue-600" />
                    Tot el dia
                  </label>
                  {mode === "CENTRE_DOCENT" && (
                    <label className="flex items-center gap-2 text-sm text-slate-700">
                      <input type="checkbox" name="visibleAlumnat" className="accent-blue-600" />
                      Visible per a l&apos;alumnat
                      <span className="text-xs text-slate-500">(només esdeveniments del centre)</span>
                    </label>
                  )}
                  {esDocentCentre && (
                    <fieldset className="space-y-2 md:col-span-2">
                      <legend className="text-sm font-medium text-slate-700">
                        Assignar / compartir amb docents
                      </legend>
                      {docents.length ? (
                        <div className="grid max-h-40 gap-2 overflow-y-auto rounded-lg border border-slate-200 bg-white p-3 sm:grid-cols-2">
                          {docents.map((docent) => (
                            <label key={docent.id} className="flex items-center gap-2 text-sm text-slate-700">
                              <input
                                type="checkbox"
                                name="docentIds"
                                value={docent.id}
                                className="accent-blue-600"
                              />
                              {docent.nom}
                            </label>
                          ))}
                        </div>
                      ) : (
                        <p className="rounded-lg border border-slate-200 bg-white p-3 text-sm text-slate-500">
                          No hi ha altres docents actius al centre per assignar.
                        </p>
                      )}
                    </fieldset>
                  )}
                  <button
                    type="submit"
                    disabled={isPending}
                    className="w-fit rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
                  >
                    {isPending ? "Desant..." : "Desar"}
                  </button>
                </form>
              )}

              {missatge && (
                <p
                  role={missatge.tipus === "error" ? "alert" : "status"}
                  className={`text-sm ${missatge.tipus === "error" ? "text-red-700" : "text-emerald-700"}`}
                >
                  {missatge.text}
                </p>
              )}

              <EventList
                events={esdevenimentsVisibles}
                mode={mode}
                onRead={
                  esDocentCentre
                    ? (id) => handleAssignmentAction(id, marcarAssignacioLlegidaAction)
                    : undefined
                }
                onResolve={
                  esDocentCentre
                    ? (id) => handleAssignmentAction(id, resoldreAssignacioAction)
                    : undefined
                }
                savingAssignment={savingAssignment}
                onlyPending={pestanya === "PENDENTS"}
              />
            </section>
          )}
        </>
      )}
    </div>
  );
}

function ModuleCard({
  title,
  subtitle,
  icon,
  active,
  onClick,
}: {
  title: string;
  subtitle: string;
  icon: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`flex cursor-pointer items-center gap-3 rounded-xl border border-slate-200 border-l-4 bg-white p-4 text-left shadow-sm transition-colors ${
        active ? "border-l-blue-600" : "border-l-slate-300 hover:border-l-blue-300"
      }`}
    >
      <span className="flex h-11 w-11 items-center justify-center rounded-lg bg-blue-50 text-xl text-blue-700">
        {icon}
      </span>
      <span>
        <span className="block font-semibold text-slate-900">{title}</span>
        <span className="mt-0.5 block text-xs text-slate-500">{subtitle}</span>
      </span>
    </button>
  );
}

function TabButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`-mb-px border-b-2 px-3 py-3 text-sm font-medium ${
        active
          ? "border-blue-600 text-blue-700"
          : "border-transparent text-slate-500 hover:border-slate-300 hover:text-slate-700"
      }`}
    >
      {children}
    </button>
  );
}

function EventList({
  events,
  mode,
  onRead,
  onResolve,
  savingAssignment,
  onlyPending = false,
}: {
  events: AgendaEventItem[];
  mode: AgendaMode;
  onRead?: (id: string) => void;
  onResolve?: (id: string) => void;
  savingAssignment?: string | null;
  onlyPending?: boolean;
}) {
  if (!events.length) {
    return (
      <p className="rounded-lg border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500">
        {onlyPending ? "No tens tasques pendents." : "No hi ha esdeveniments en aquest període."}
      </p>
    );
  }

  return (
    <div className="space-y-3">
      {events.map((event) => {
        const assignment = event.assignacioMeva;
        const busy = assignment?.id === savingAssignment;
        return (
          <article key={event.id} className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-blue-50 px-2.5 py-1 text-xs font-medium text-blue-800">
                    {labelTipus(event.tipus)}
                  </span>
                  {event.calendarLabel && (
                    <span className="rounded-full bg-violet-50 px-2.5 py-1 text-xs font-medium text-violet-800">
                      {event.calendarLabel}
                    </span>
                  )}
                  {assignment && !assignment.llegidaAt && (
                    <span className="rounded-full bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-800">
                      Nova assignació
                    </span>
                  )}
                  {assignment?.resoltaAt && (
                    <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-800">
                      Resolta
                    </span>
                  )}
                </div>
                <h3 className="mt-2 font-semibold text-slate-900">{event.titol}</h3>
                <p className="mt-1 text-sm text-slate-600">
                  {formatDate(event.inici, event.totElDia)}
                  {event.final && ` – ${formatDate(event.final, event.totElDia)}`}
                </p>
                {event.descripcio && (
                  <p className="mt-2 whitespace-pre-wrap text-sm text-slate-600">
                    {event.descripcio}
                  </p>
                )}
                {event.url && (
                  <a
                    href={event.url}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-2 inline-flex text-xs font-medium text-blue-700 hover:underline"
                  >
                    Obrir al calendari
                  </a>
                )}
                {mode === "CENTRE_DOCENT" && event.creadorNom && (
                  <p className="mt-2 text-xs text-slate-500">Creat per {event.creadorNom}</p>
                )}
                {event.assignats && event.assignats.length > 0 && (
                  <p className="mt-1 text-xs text-slate-500">
                    Assignat a: {event.assignats.join(", ")}
                  </p>
                )}
              </div>
              {assignment && !assignment.resoltaAt && (
                <div className="flex shrink-0 gap-2">
                  {!assignment.llegidaAt && onRead && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => onRead(assignment.id)}
                      className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                    >
                      Marcar llegida
                    </button>
                  )}
                  {onResolve && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => onResolve(assignment.id)}
                      className="rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                    >
                      {busy ? "Desant..." : "Resoldre"}
                    </button>
                  )}
                </div>
              )}
            </div>
          </article>
        );
      })}
    </div>
  );
}

function labelTipus(tipus: string) {
  switch (tipus) {
    case "TASCA":
      return "Tasca";
    case "REUNIO":
      return "Reunió";
    case "CLASSE":
      return "Classe / lectiva";
    case "ESDEVENIMENT_CENTRE":
      return "Esdeveniment del centre";
    default:
      return "Tasca personal";
  }
}

function formatDate(value: string, allDay: boolean) {
  const date = new Date(value);
  return allDay
    ? date.toLocaleDateString("ca-ES", { weekday: "short", day: "numeric", month: "short", year: "numeric" })
    : date.toLocaleString("ca-ES", {
        weekday: "short",
        day: "numeric",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
      });
}

function toLocalDateTime(date: Date) {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function obtenirRang(vista: "DIA" | "SETMANA" | "MES", offset: number) {
  const ara = new Date();
  ara.setHours(0, 0, 0, 0);
  let inici: Date;
  let final: Date;
  let label: string;

  if (vista === "DIA") {
    inici = new Date(ara);
    inici.setDate(inici.getDate() + offset);
    final = new Date(inici);
    final.setDate(final.getDate() + 1);
    label = inici.toLocaleDateString("ca-ES", {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
    });
  } else if (vista === "SETMANA") {
    inici = new Date(ara);
    inici.setDate(inici.getDate() - ((inici.getDay() + 6) % 7) + offset * 7);
    final = new Date(inici);
    final.setDate(final.getDate() + 7);
    const darrerDia = new Date(final);
    darrerDia.setDate(darrerDia.getDate() - 1);
    label = `${inici.toLocaleDateString("ca-ES", { day: "numeric", month: "short" })} – ${darrerDia.toLocaleDateString("ca-ES", { day: "numeric", month: "short", year: "numeric" })}`;
  } else {
    inici = new Date(ara.getFullYear(), ara.getMonth() + offset, 1);
    final = new Date(inici.getFullYear(), inici.getMonth() + 1, 1);
    label = inici.toLocaleDateString("ca-ES", { month: "long", year: "numeric" });
  }

  return { inici, final, label };
}
