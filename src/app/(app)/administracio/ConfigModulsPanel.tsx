"use client";

import { useState, useTransition } from "react";
import { desarConfigModulsAction, OpcionsGestio } from "./actions";

export interface CentreConfigProps {
  id: string;
  nom: string;
  codi: string;
  cursActiu: string;
  logoUrl: string | null;
  sidebarColor: string;
  backgroundColor: string;
  accentColor: string;
  agendaProvider: string;
  agendaCalendarId: string | null;
  agendaCalendarAccount: string | null;
  marcCurricularId: string;
  normativaCurricularPersonalitzada: string | null;
  calendarConnection: {
    proveidor: string;
    compteEmail: string | null;
  } | null;
  hasGestio: boolean;
  hasDrive: boolean;
  hasHoraris: boolean;
  opcionsGestio: OpcionsGestio;
}

export function ConfigModulsPanel({ centre }: { centre: CentreConfigProps }) {
  const [hasGestio, setHasGestio] = useState(centre.hasGestio);
  const [hasDrive, setHasDrive] = useState(centre.hasDrive);
  const [hasHoraris, setHasHoraris] = useState(centre.hasHoraris);
  const [opcions, setOpcions] = useState<OpcionsGestio>(centre.opcionsGestio);

  const [isPending, startTransition] = useTransition();
  const [missatge, setMissatge] = useState<{ tipus: "ok" | "error"; text: string } | null>(null);

  const toggleSubOpcio = (clau: keyof OpcionsGestio) => {
    setOpcions((prev) => ({ ...prev, [clau]: !prev[clau] }));
  };

  const handleDesar = () => {
    setMissatge(null);
    startTransition(async () => {
      const res = await desarConfigModulsAction({
        hasGestio,
        hasDrive,
        hasHoraris,
        opcionsGestio: opcions,
      });

      if (res.error) {
        setMissatge({ tipus: "error", text: res.error });
      } else {
        setMissatge({ tipus: "ok", text: "Configuració de mòduls actualitzada correctament." });
      }
    });
  };

  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-100 pb-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">
            Mòduls i Funcionalitats del Centre
          </h2>
          <p className="text-sm text-slate-500">
            Activa o desactiva els blocs de treball visibles per al professorat de {centre.nom}.
          </p>
        </div>
        <button
          type="button"
          onClick={handleDesar}
          disabled={isPending}
          className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-white text-sm font-medium transition-colors cursor-pointer"
        >
          {isPending ? "Desant canvis..." : "Desar configuració"}
        </button>
      </div>

      {missatge && (
        <div
          className={`p-3 rounded-xl text-sm font-medium ${
            missatge.tipus === "ok"
              ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
              : "bg-red-50 text-red-700 border border-red-200"
          }`}
        >
          {missatge.text}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* MÒDUL 1: GESTIÓ DE CENTRE + SUB-OPCIONS */}
        <div className="border border-slate-200 rounded-xl p-4 flex flex-col justify-between bg-slate-50/50">
          <div>
            <div className="flex items-center justify-between gap-3">
              <div>
                <h3 className="font-semibold text-slate-900">Gestió de Centre</h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Nucli acadèmic intern independent del núvol.
                </p>
              </div>
              <SwitchButton checked={hasGestio} onChange={() => setHasGestio(!hasGestio)} />
            </div>

            <div
              className={`mt-4 pt-3 border-t border-slate-200/80 space-y-2.5 transition-opacity ${
                hasGestio ? "opacity-100" : "opacity-40 pointer-events-none"
              }`}
            >
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Sub-opcions actives
              </p>

              <SubOpcioRow
                titol="Llistes i grups"
                descripcio="Alumnat, matèries i tutories"
                checked={opcions.llistes}
                onChange={() => toggleSubOpcio("llistes")}
              />
              <SubOpcioRow
                titol="Control d'assistència"
                descripcio="Faltes, retards i incidències"
                checked={opcions.assistencia}
                onChange={() => toggleSubOpcio("assistencia")}
              />
              <SubOpcioRow
                titol="Avaluació i notes"
                descripcio="Qualificacions i actes a la BBDD"
                checked={opcions.avaluacio}
                onChange={() => toggleSubOpcio("avaluacio")}
              />
            </div>
          </div>
        </div>

        {/* MÒDUL 2: CONTROL DRIVE / NÚVOL EXTERN */}
        <div className="border border-slate-200 rounded-xl p-4 flex flex-col justify-between bg-slate-50/50">
          <div>
            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="font-semibold text-slate-900">Control Drive</h3>
                  <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-slate-200 text-slate-700">
                    Opcional
                  </span>
                </div>
                <p className="text-xs text-slate-500 mt-0.5">
                  Sincronització de carpetes, plantilles i permisos externs.
                </p>
              </div>
              <SwitchButton checked={hasDrive} onChange={() => setHasDrive(!hasDrive)} />
            </div>

            <p className="mt-4 text-xs text-slate-600 bg-white p-3 rounded-lg border border-slate-200/70">
              {hasDrive
                ? "Actiu: el centre utilitza Google Drive (o integració núvol) per generar carpetes de matrícula i departaments."
                : "Desactivat: el centre treballa 100% sobre la base de dades interna sense dependre de carpetes externes."}
            </p>
          </div>
        </div>

        {/* MÒDUL 3: HORARIS I GUÀRDIES */}
        <div className="border border-slate-200 rounded-xl p-4 flex flex-col justify-between bg-slate-50/50">
          <div>
            <div className="flex items-center justify-between gap-3">
              <div>
                <h3 className="font-semibold text-slate-900">Horaris</h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Quadrícules horàries de docents, grups i guàrdies.
                </p>
              </div>
              <SwitchButton checked={hasHoraris} onChange={() => setHasHoraris(!hasHoraris)} />
            </div>

            <p className="mt-4 text-xs text-slate-600 bg-white p-3 rounded-lg border border-slate-200/70">
              {hasHoraris
                ? "Actiu: els docents poden consultar el seu horari setmanal i la gestió de guàrdies."
                : "Desactivat: l'apartat d'horaris queda ocult al menú lateral."}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

function SwitchButton({ checked, onChange }: { checked: boolean; onChange: () => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={onChange}
      className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out ${
        checked ? "bg-blue-600" : "bg-slate-300"
      }`}
    >
      <span
        className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow transition duration-200 ease-in-out ${
          checked ? "translate-x-5" : "translate-x-0"
        }`}
      />
    </button>
  );
}

function SubOpcioRow({
  titol,
  descripcio,
  checked,
  onChange,
}: {
  titol: string;
  descripcio: string;
  checked: boolean;
  onChange: () => void;
}) {
  return (
    <label className="flex items-center justify-between gap-2 bg-white px-3 py-2 rounded-lg border border-slate-200/80 cursor-pointer hover:border-blue-300 transition-colors">
      <div>
        <div className="text-xs font-medium text-slate-800">{titol}</div>
        <div className="text-[11px] text-slate-500">{descripcio}</div>
      </div>
      <input
        type="checkbox"
        checked={checked}
        onChange={onChange}
        className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
      />
    </label>
  );
}