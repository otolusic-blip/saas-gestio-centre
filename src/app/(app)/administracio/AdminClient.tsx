"use client";
import Link from "next/link";
import { ConfigModulsPanel, CentreConfigProps } from "./ConfigModulsPanel";
import GrupsCentrePanel from "./GrupsCentrePanel";
import MateriesMatriculaPanel from "./MateriesMatriculaPanel";
import type {
  MateriaAdminItem,
  MateriaCurricularOption,
} from "./MateriesMatriculaPanel";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { inferirNivellGrup } from "@/lib/education-configuration";
import {
  crearUsuariAdminAction,
  actualitzarUsuariAdminAction,
  desarConfigCentreAction,
  desconnectarCalendariCentreAction,
} from "./actions";

export interface UsuariAdminItem {
  id: string;
  nom: string;
  email: string;
  actiu: boolean;
  tipus: "SUPERADMIN" | "DOCENT" | "FAMILIA" | "ALUMNE";
  nivellDocent: "DOCENT" | "TUTOR" | "COORDINADOR" | "ADMINISTRADOR" | null;
  fitxaDocent?: {
    codiDocent: string | null;
    rolNom: string | null;
    steamVals: string | null;
    equips: { numeroSace: string }[];
  } | null;
  fitxaAlumne?: {
    id: string;
    codiAlumne: string | null;
    grupId: string | null;
    desdoblament: string | null;
    idCarpeta: string | null;
    eva: string | null;
    equips: { numeroSace: string }[];
    families: { id: string; nom: string; email: string }[];
  } | null;
  fills?: { id: string; nom: string; primerCognom: string }[];
}

interface Props {
  centre: CentreConfigProps;
  usuaris: UsuariAdminItem[];
  grups: {
    id: string;
    nom: string;
    nivell: string | null;
    desdoblaments: string[];
    subconjunts: string[];
  }[];
  materies: MateriaAdminItem[];
  nivells: string[];
  marcsCurriculars: { id: string; nom: string; descripcio: string }[];
  curriculumMaterials: MateriaCurricularOption[];
}

const ROLS_PER_NIVELL: Record<string, string[]> = {
  DOCENT: ["Professor/a", "Especialista", "Suport"],
  TUTOR: ["Tutor/a de Grup", "Orientador/a"],
  COORDINADOR: ["Coordinador/a Pedagògic", "Cap de Departament", "Coordinador/a Digital"],
  ADMINISTRADOR: ["Director/a", "Cap d'Estudis", "Secretari/a", "Administrador/a TIC"],
};

function etiquetaDesdoblament(
  grup: Props["grups"][number],
  desdoblament: string,
  grups: Props["grups"],
) {
  const nivell = inferirNivellGrup(grup.nom, grup.nivell);
  const teMesGrups = grups.filter(
    (item) => inferirNivellGrup(item.nom, item.nivell) === nivell,
  ).length > 1;
  return `${teMesGrups ? `${grup.nom.split(" ").at(-1)}.` : ""}${desdoblament}`;
}

function FamilyAccessFields({
  families = [],
}: {
  families?: { id: string; nom: string; email: string }[];
}) {
  const [rowCount, setRowCount] = useState(1);

  return (
    <section className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
      <div>
        <h4 className="font-semibold text-slate-900">Familiars amb accés</h4>
        <p className="mt-1 text-xs text-slate-600">
          Afegeix el nom complet i el correu de cada familiar. Si encara no té accés actiu, generarem un enllaç d&apos;activació.
        </p>
        {families.length > 0 && (
          <ul className="mt-2 space-y-1 text-sm text-slate-700">
            {families.map((family) => (
              <li key={family.id}>
                {family.nom} <span className="text-slate-500">· {family.email}</span>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="space-y-3">
        {Array.from({ length: rowCount }, (_, index) => (
          <div key={index} className="grid gap-3 md:grid-cols-[1fr_1fr_auto]">
            <label className="text-xs font-semibold text-slate-700">
              Nom i cognoms
              <input
                name="familiaNom"
                maxLength={200}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-normal"
              />
            </label>
            <label className="text-xs font-semibold text-slate-700">
              Correu electrònic
              <input
                name="familiaEmail"
                type="email"
                maxLength={254}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-normal"
              />
            </label>
            {index === rowCount - 1 && rowCount > 1 && (
              <button
                type="button"
                onClick={() => setRowCount((count) => count - 1)}
                className="self-end rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700"
              >
                Treure fila
              </button>
            )}
          </div>
        ))}
      </div>

      <button
        type="button"
        disabled={rowCount >= 20}
        onClick={() => setRowCount((count) => Math.min(20, count + 1))}
        className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 disabled:opacity-50"
      >
        Afegir un familiar
      </button>
    </section>
  );
}

export default function AdminClient({
  centre,
  usuaris,
  grups,
  materies,
  nivells,
  marcsCurriculars,
  curriculumMaterials,
}: Props) {
  const router = useRouter();
  const [modulActiu, setModulActiu] = useState<"usuaris" | "materies" | "drive" | "centre">("usuaris");
  const [tabUsuaris, setTabUsuaris] = useState<"afegir" | "modificar">("afegir");
  const [tabCentre, setTabCentre] = useState<"parametres" | "grups" | "moduls">("parametres");
  const [agendaProvider, setAgendaProvider] = useState(centre.agendaProvider);
  const [marcCurricularId, setMarcCurricularId] = useState(centre.marcCurricularId);
  const [tipusNou, setTipusNou] = useState<"DOCENT" | "ALUMNE">("DOCENT");
  const [nivellNou, setNivellNou] = useState<string>("DOCENT");
  const [cerca, setCerca] = useState("");
  const [usuariEditant, setUsuariEditant] = useState<UsuariAdminItem | null>(null);
  const [grupIdNou, setGrupIdNou] = useState("");
  const [desdoblamentNou, setDesdoblamentNou] = useState("");
  const [grupIdEditant, setGrupIdEditant] = useState("");
  const [desdoblamentEditant, setDesdoblamentEditant] = useState("");
  const [feedback, setFeedback] = useState<{ tipus: "ok" | "err"; text: string } | null>(null);
  const [isPending, startTransition] = useTransition();
  const [isCreating, setIsCreating] = useState(false);
  const [activationLinks, setActivationLinks] = useState<{ email: string; url: string }[]>([]);

  const usuarisFiltrats = usuaris.filter((u) => {
    const q = cerca.toLowerCase().trim();
    if (!q) return true;
    const saceDoc = u.fitxaDocent?.equips[0]?.numeroSace || "";
    const saceAlu = u.fitxaAlumne?.equips[0]?.numeroSace || "";
    return (
      u.nom.toLowerCase().includes(q) ||
      u.email.toLowerCase().includes(q) ||
      saceDoc.toLowerCase().includes(q) ||
      saceAlu.toLowerCase().includes(q)
    );
  });

  async function handleCrear(formData: FormData) {
    setFeedback(null);
    setActivationLinks([]);
    setIsCreating(true);
    try {
      const res = await crearUsuariAdminAction(formData);
      if (res.success) {
        setFeedback({ tipus: "ok", text: "Usuari creat correctament a Neon!" });
        setActivationLinks(res.activationLinks || []);
        const form = document.getElementById("formCrearUsuari") as HTMLFormElement | null;
        form?.reset();
        setGrupIdNou("");
        setDesdoblamentNou("");
        router.refresh();
      } else {
        setFeedback({ tipus: "err", text: res.error || "Error creant l'usuari" });
      }
    } catch {
      setFeedback({ tipus: "err", text: "No s'ha pogut completar la creació de l'usuari." });
    } finally {
      setIsCreating(false);
    }
  }

  function handleActualitzar(formData: FormData) {
    setFeedback(null);
    setActivationLinks([]);
    startTransition(async () => {
      const res = await actualitzarUsuariAdminAction(formData);
      if (res.success) {
        setFeedback({ tipus: "ok", text: "Canvis desats correctament!" });
        setActivationLinks(res.activationLinks || []);
        setUsuariEditant(null);
      } else {
        setFeedback({ tipus: "err", text: res.error || "Error desant canvis" });
      }
    });
  }

  function handleGuardarCentre(formData: FormData) {
    setFeedback(null);
    startTransition(async () => {
      const res = await desarConfigCentreAction(formData);
      if (res.success) {
        setFeedback({ tipus: "ok", text: "Configuració del centre actualitzada!" });
      } else {
        setFeedback({ tipus: "err", text: res.error || "Error desant configuració" });
      }
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Administració del centre</h1>
          <p className="mt-1 text-sm text-slate-500">Gestiona usuaris, permisos i mòduls.</p>
        </div>
        <Link
          href="/administracio/importacio"
          className="rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
        >
          Importació massiva CSV
        </Link>
      </div>

      {/* 1. TARGETES DE SELECCIÓ DE MÒDUL */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
        <button
          type="button"
          onClick={() => { setModulActiu("usuaris"); setFeedback(null); }}
          className={`bg-white p-4 rounded-xl border text-left transition-all cursor-pointer flex items-center gap-3.5 shadow-sm border-l-4 ${
            modulActiu === "usuaris" ? "border-l-blue-600 ring-1 ring-blue-100" : "border-l-slate-300 opacity-80 hover:opacity-100"
          }`}
        >
          <div className="w-11 h-11 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center text-xl shrink-0">
            👥
          </div>
          <div>
            <h3 className="font-bold text-slate-900 text-sm">Gestió d&apos;Usuaris</h3>
            <p className="text-xs text-slate-500 mt-0.5">Altes, modificacions i permisos</p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => { setModulActiu("materies"); setFeedback(null); }}
          className={`bg-white p-4 rounded-xl border text-left transition-all cursor-pointer flex items-center gap-3.5 shadow-sm border-l-4 ${
            modulActiu === "materies" ? "border-l-emerald-600 ring-1 ring-emerald-100" : "border-l-slate-300 opacity-80 hover:opacity-100"
          }`}
        >
          <div className="w-11 h-11 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center text-xl shrink-0">
            🗂️
          </div>
          <div>
            <h3 className="font-bold text-slate-900 text-sm">Catàleg de matèries</h3>
            <p className="text-xs text-slate-500 mt-0.5">Oferta i agrupacions del centre</p>
          </div>
        </button>

        {centre.hasDrive && (
          <button
            type="button"
            onClick={() => { setModulActiu("drive"); setFeedback(null); }}
            className={`flex cursor-pointer items-center gap-3.5 border-l-4 bg-white p-4 text-left shadow-sm transition-all ${
              modulActiu === "drive" ? "border-l-amber-600 ring-1 ring-amber-100" : "border-l-slate-300 opacity-80 hover:opacity-100"
            } rounded-xl border`}
          >
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-amber-50 text-xl text-amber-700">
              🗂️
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">Carpetes i Drive</h3>
              <p className="mt-0.5 text-xs text-slate-500">Disponible perquè Drive està activat</p>
            </div>
          </button>
        )}

        <button
          type="button"
          onClick={() => { setModulActiu("centre"); setFeedback(null); }}
          className={`bg-white p-4 rounded-xl border text-left transition-all cursor-pointer flex items-center gap-3.5 shadow-sm border-l-4 ${
            modulActiu === "centre" ? "border-l-purple-600 ring-1 ring-purple-100" : "border-l-slate-300 opacity-80 hover:opacity-100"
          }`}
        >
          <div className="w-11 h-11 rounded-lg bg-purple-50 text-purple-600 flex items-center justify-center text-xl shrink-0">
            🏛️
          </div>
          <div>
            <h3 className="font-bold text-slate-900 text-sm">Gestió de Centre</h3>
            <p className="text-xs text-slate-500 mt-0.5">Paràmetres i mòduls actius</p>
          </div>
        </button>
      </div>

      {/* MISSATGE GLOBAL DE RESULTAT */}
      {feedback && (
        <div
          className={`p-3.5 rounded-lg text-sm font-medium border ${
            feedback.tipus === "ok"
              ? "bg-emerald-50 text-emerald-800 border-emerald-200"
              : "bg-red-50 text-red-800 border-red-200"
          }`}
        >
          {feedback.tipus === "ok" ? "✅ " : "⚠️ "}
          {feedback.text}
        </div>
      )}
      {activationLinks.length > 0 && (
        <div className="rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">
          <p className="font-semibold">Enllaços d&apos;activació de les famílies</p>
          <p className="mt-1">Comparteix-los individualment; caduquen al cap de 7 dies.</p>
          <ul className="mt-3 space-y-2">
            {activationLinks.map(({ email, url }, index) => (
              <li key={`${email}-${index}`} className="break-all">
                <strong>{email}</strong>
                <br />
                <a href={url} className="text-blue-800 underline">{url}</a>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* ================================================================= */}
      {/* MÒDUL 1: GESTIÓ D'USUARIS                                         */}
      {/* ================================================================= */}
      {modulActiu === "usuaris" && (
        <div className="space-y-4">
          <div className="flex gap-2 border-b border-slate-200 pb-2">
            <button
              type="button"
              onClick={() => { setTabUsuaris("afegir"); setUsuariEditant(null); setFeedback(null); }}
              className={`px-4 py-2 rounded-lg text-sm font-semibold transition-colors cursor-pointer ${
                tabUsuaris === "afegir"
                  ? "bg-blue-600 text-white"
                  : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-50"
              }`}
            >
              ➕ Afegir Usuari
            </button>
            <button
              type="button"
              onClick={() => { setTabUsuaris("modificar"); setFeedback(null); }}
              className={`px-4 py-2 rounded-lg text-sm font-semibold transition-colors cursor-pointer ${
                tabUsuaris === "modificar"
                  ? "bg-blue-600 text-white"
                  : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-50"
              }`}
            >
              ✏️ Modificar Usuari ({usuaris.length})
            </button>
          </div>

          {/* PESTANYA 1: AFEGIR USUARI */}
          {tabUsuaris === "afegir" && (
            <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
              <h2 className="text-lg font-bold text-slate-900">Afegir Nou Usuari al Centre</h2>
              <p className="text-sm text-slate-500 mt-1 mb-6">
                Selecciona el perfil de l&apos;usuari per desplegar els seus camps específics a la base de dades.
              </p>

              <form id="formCrearUsuari" action={handleCrear} className="space-y-6">
                <div className="grid grid-cols-2 gap-3 max-w-lg">
                  {(["DOCENT", "ALUMNE"] as const).map((t) => (
                    <label
                      key={t}
                      className={`p-3 rounded-lg border text-center text-sm font-semibold cursor-pointer transition-all ${
                        tipusNou === t
                          ? "bg-blue-50 border-blue-600 text-blue-700"
                          : "bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100"
                      }`}
                    >
                      <input
                        type="radio"
                        name="tipus"
                        value={t}
                        checked={tipusNou === t}
                        onChange={() => setTipusNou(t)}
                        className="sr-only"
                      />
                      {t === "DOCENT" && "👨‍🏫 Docent"}
                      {t === "ALUMNE" && "🎒 Alumne/a"}
                    </label>
                  ))}
                </div>

                {/* DADES COMUNES */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Nom *</label>
                    <input
                      type="text"
                      name="nom"
                      required
                      placeholder="Ex: Clara"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Primer Cognom *</label>
                    <input
                      type="text"
                      name="primerCognom"
                      required
                      placeholder="Ex: Pons"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Segon Cognom</label>
                    <input
                      type="text"
                      name="segonCognom"
                      placeholder="Ex: Valls"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Correu Electrònic *</label>
                    <input
                      type="email"
                      name="email"
                      required
                      placeholder="usuari@centre.cat"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Contrasenya d&apos;accés *</label>
                    <input
                      type="password"
                      name="password"
                      placeholder="Només necessari per a un compte nou"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Codi Equip SACE</label>
                    <input
                      type="text"
                      name="sace"
                      placeholder="Ex: SACE-987654"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                </div>

                {/* CAMPS ESPECÍFICS DE DOCENT */}
                {tipusNou === "DOCENT" && (
                  <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 grid grid-cols-1 md:grid-cols-4 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">ID_Docent</label>
                      <input
                        type="text"
                        name="codiDocent"
                        placeholder="Ex: DOC-014"
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Nivell de Permisos *</label>
                      <select
                        name="nivellDocent"
                        value={nivellNou}
                        onChange={(e) => setNivellNou(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                      >
                        <option value="DOCENT">Nivell 1: Docent</option>
                        <option value="TUTOR">Nivell 2: Tutor / Orientació</option>
                        <option value="COORDINADOR">Nivell 3: Coordinació</option>
                        <option value="ADMINISTRADOR">Nivell 4: Direcció / Admin</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Càrrec / Rol_Nom</label>
                      <select
                        name="rolNom"
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                      >
                        {(ROLS_PER_NIVELL[nivellNou] || []).map((r) => (
                          <option key={r} value={r}>{r}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Adscripció STEAM / VALS</label>
                      <select
                        name="steamVals"
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                      >
                        <option value="Cap">Cap</option>
                        <option value="STEAM">STEAM</option>
                        <option value="VALS">VALS</option>
                        <option value="Ambdós">Ambdós (STEAM i VALS)</option>
                      </select>
                    </div>
                  </div>
                )}

                {/* CAMPS ESPECÍFICS D'ALUMNE */}
                {tipusNou === "ALUMNE" && (
                  <>
                  <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">ID_Alumne (RALC)</label>
                      <input
                        type="text"
                        name="codiAlumne"
                        placeholder="Ex: 1029384756"
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Curs / Grup Classe</label>
                      <select
                        name="grupId"
                        value={grupIdNou}
                        onChange={(event) => {
                          setGrupIdNou(event.target.value);
                          setDesdoblamentNou("");
                        }}
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                      >
                        <option value="">-- Sense grup assignat --</option>
                        {grups.map((g) => (
                          <option key={g.id} value={g.id}>{g.nom}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Desdoblament</label>
                      <select
                        name="desdoblament"
                        value={desdoblamentNou}
                        onChange={(event) => setDesdoblamentNou(event.target.value)}
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                      >
                        <option value="">-- Sense desdoblament --</option>
                        {grups.find((grup) => grup.id === grupIdNou)?.desdoblaments.map((desdoblament) => {
                          const grup = grups.find((item) => item.id === grupIdNou);
                          return (
                            <option key={desdoblament} value={desdoblament}>
                              {grup ? etiquetaDesdoblament(grup, desdoblament, grups) : desdoblament}
                            </option>
                          );
                        })}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">ID_carpeta (Drive)</label>
                      <input
                        type="text"
                        name="idCarpeta"
                        placeholder="ID carpeta Google Drive"
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">EVA</label>
                      <input
                        type="text"
                        name="eva"
                        placeholder="Entorn Virtual / Observacions"
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                      />
                    </div>
                  </div>
                  <FamilyAccessFields />
                  </>
                )}

                <button
                  type="submit"
                  disabled={isCreating}
                  className="bg-blue-600 hover:bg-blue-700 text-white px-5 py-2.5 rounded-lg text-sm font-semibold transition-colors cursor-pointer disabled:opacity-50"
                >
                  {isCreating ? "Desant a Neon..." : "💾 Desar i Crear Usuari"}
                </button>
              </form>
            </div>
          )}

          {/* PESTANYA 2: MODIFICAR USUARI */}
          {tabUsuaris === "modificar" && (
            <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm space-y-5">
              <div>
                <h2 className="text-lg font-bold text-slate-900">Modificar Usuari Existent</h2>
                <p className="text-sm text-slate-500 mt-1">
                  Cerca per nom, cognom, correu o número SACE per editar un compte.
                </p>
              </div>

              <input
                type="text"
                value={cerca}
                onChange={(e) => setCerca(e.target.value)}
                placeholder="Cerca per nom, correu o SACE..."
                className="w-full max-w-md rounded-lg border border-slate-300 px-3.5 py-2 text-sm"
              />

              <div className="overflow-x-auto border border-slate-200 rounded-lg">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                    <tr>
                      <th className="px-4 py-3">Nom</th>
                      <th className="px-4 py-3">Correu</th>
                      <th className="px-4 py-3">Tipus / Nivell</th>
                      <th className="px-4 py-3">SACE / Detall</th>
                      <th className="px-4 py-3">Estat</th>
                      <th className="px-4 py-3 text-right">Acció</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {usuarisFiltrats.map((u) => {
                      const sace =
                        u.fitxaDocent?.equips[0]?.numeroSace ||
                        u.fitxaAlumne?.equips[0]?.numeroSace ||
                        "—";
                      return (
                        <tr key={u.id} className="hover:bg-slate-50">
                          <td className="px-4 py-3 font-medium text-slate-900">{u.nom}</td>
                          <td className="px-4 py-3 text-slate-600">{u.email}</td>
                          <td className="px-4 py-3">
                            <span className="text-xs font-semibold px-2 py-0.5 rounded bg-blue-50 text-blue-700">
                              {u.tipus} {u.nivellDocent ? `· ${u.nivellDocent}` : ""}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-xs text-slate-600">
                            SACE: <strong>{sace}</strong>
                            {u.tipus === "FAMILIA" && u.fills && (
                              <span className="ml-2 text-slate-500">({u.fills.length} fills)</span>
                            )}
                          </td>
                          <td className="px-4 py-3">
                            <span
                              className={`text-xs font-semibold px-2 py-0.5 rounded ${
                                u.actiu ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700"
                              }`}
                            >
                              {u.actiu ? "ACTIU" : "INACTIU"}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-right">
                            <button
                              type="button"
                              onClick={() => {
                                setUsuariEditant(u);
                                setGrupIdEditant(u.fitxaAlumne?.grupId || "");
                                setDesdoblamentEditant(u.fitxaAlumne?.desdoblament || "");
                              }}
                              className="text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-800 px-3 py-1.5 rounded-lg cursor-pointer"
                            >
                              Editar
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* FORMULARI D'EDICIÓ DESPLEGAT */}
              {usuariEditant && (
                <form
                  action={handleActualitzar}
                  className="p-5 bg-slate-50 rounded-xl border-2 border-dashed border-blue-300 space-y-4"
                >
                  <div className="flex justify-between items-center">
                    <h3 className="font-bold text-slate-900">
                      Editant: <span className="text-blue-600">{usuariEditant.nom}</span> ({usuariEditant.tipus})
                    </h3>
                    <button
                      type="button"
                      onClick={() => setUsuariEditant(null)}
                      className="text-xs text-slate-500 hover:text-slate-800 cursor-pointer"
                    >
                      ✕ Tancar
                    </button>
                  </div>

                  <p className="text-xs text-slate-600">
                    El correu i la contrasenya són globals; canviar-los afecta els accessos d&apos;aquest compte a tots els centres.
                  </p>

                  <input type="hidden" name="id" value={usuariEditant.id} />

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Nom complet *</label>
                      <input
                        type="text"
                        name="nom"
                        defaultValue={usuariEditant.nom}
                        required
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Correu *</label>
                      <input
                        type="email"
                        name="email"
                        defaultValue={usuariEditant.email}
                        required
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Nova contrasenya (opcional)</label>
                      <input
                        type="password"
                        name="password"
                        placeholder="Deixar buit per mantenir"
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Estat del compte</label>
                      <select
                        name="actiu"
                        defaultValue={usuariEditant.actiu ? "true" : "false"}
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                      >
                        <option value="true">ACTIU</option>
                        <option value="false">INACTIU</option>
                      </select>
                    </div>

                    {usuariEditant.tipus !== "FAMILIA" && (
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">Codi Equip SACE</label>
                        <input
                          type="text"
                          name="sace"
                          defaultValue={
                            usuariEditant.fitxaDocent?.equips[0]?.numeroSace ||
                            usuariEditant.fitxaAlumne?.equips[0]?.numeroSace ||
                            ""
                          }
                          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                        />
                      </div>
                    )}

                    {usuariEditant.tipus === "DOCENT" && (
                      <>
                        <div>
                          <label className="block text-xs font-semibold text-slate-700 mb-1">Nivell de Permisos</label>
                          <select
                            name="nivellDocent"
                            defaultValue={usuariEditant.nivellDocent || "DOCENT"}
                            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                          >
                            <option value="DOCENT">Docent</option>
                            <option value="TUTOR">Tutor / Orientació</option>
                            <option value="COORDINADOR">Coordinació</option>
                            <option value="ADMINISTRADOR">Direcció / Administració</option>
                          </select>
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-slate-700 mb-1">Rol_Nom</label>
                          <input
                            type="text"
                            name="rolNom"
                            defaultValue={usuariEditant.fitxaDocent?.rolNom || ""}
                            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-slate-700 mb-1">STEAM / VALS</label>
                          <select
                            name="steamVals"
                            defaultValue={usuariEditant.fitxaDocent?.steamVals || "Cap"}
                            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                          >
                            <option value="Cap">Cap</option>
                            <option value="STEAM">STEAM</option>
                            <option value="VALS">VALS</option>
                            <option value="Ambdós">Ambdós</option>
                          </select>
                        </div>
                      </>
                    )}

                    {usuariEditant.tipus === "ALUMNE" && (
                      <>
                        <div>
                          <label className="block text-xs font-semibold text-slate-700 mb-1">Grup Classe</label>
                          <select
                            name="grupId"
                            value={grupIdEditant}
                            onChange={(event) => {
                              setGrupIdEditant(event.target.value);
                              setDesdoblamentEditant("");
                            }}
                            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                          >
                            <option value="">-- Sense grup --</option>
                            {grups.map((g) => (
                              <option key={g.id} value={g.id}>{g.nom}</option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-slate-700 mb-1">Desdoblament</label>
                          <select
                            name="desdoblament"
                            value={desdoblamentEditant}
                            onChange={(event) => setDesdoblamentEditant(event.target.value)}
                            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                          >
                            <option value="">-- Sense desdoblament --</option>
                            {grups.find((grup) => grup.id === grupIdEditant)?.desdoblaments.map((desdoblament) => {
                              const grup = grups.find((item) => item.id === grupIdEditant);
                              return (
                                <option key={desdoblament} value={desdoblament}>
                                  {grup ? etiquetaDesdoblament(grup, desdoblament, grups) : desdoblament}
                                </option>
                              );
                            })}
                            {desdoblamentEditant &&
                              !grups.find((grup) => grup.id === grupIdEditant)?.desdoblaments.includes(desdoblamentEditant) && (
                                <option value={desdoblamentEditant}>{desdoblamentEditant} (anterior)</option>
                              )}
                          </select>
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-slate-700 mb-1">ID_carpeta</label>
                          <input
                            type="text"
                            name="idCarpeta"
                            defaultValue={usuariEditant.fitxaAlumne?.idCarpeta || ""}
                            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                          />
                        </div>
                      </>
                    )}
                  </div>

                  {usuariEditant.tipus === "ALUMNE" && (
                    <FamilyAccessFields
                      key={usuariEditant.id}
                      families={usuariEditant.fitxaAlumne?.families || []}
                    />
                  )}

                  <div className="flex gap-3 pt-2">
                    <button
                      type="submit"
                      disabled={isPending}
                      className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg text-sm font-semibold cursor-pointer"
                    >
                      {isPending ? "Desant..." : "💾 Desar Canvis"}
                    </button>
                    <button
                      type="button"
                      onClick={() => setUsuariEditant(null)}
                      className="bg-white border border-slate-300 text-slate-700 px-4 py-2 rounded-lg text-sm font-semibold cursor-pointer"
                    >
                      Cancel·lar
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}
        </div>
      )}

      {/* ================================================================= */}
      {/* MÒDUL 2: CATÀLEG DE MATÈRIES                                     */}
      {/* ================================================================= */}
      {modulActiu === "materies" && (
        <MateriesMatriculaPanel
          materies={materies}
          nivells={nivells}
          grups={grups}
          curriculumMaterials={curriculumMaterials}
        />
      )}

      {modulActiu === "drive" && centre.hasDrive && (
        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="font-bold text-slate-900">Carpetes i Drive</h2>
          <p className="mt-1 text-sm text-slate-600">
            La gestió de carpetes només està disponible quan el mòdul Drive està activat per al centre.
          </p>
        </section>
      )}

      {/* ================================================================= */}
      {/* MÒDUL 3: GESTIÓ DE CENTRE                                         */}
      {/* ================================================================= */}
      {modulActiu === "centre" && (
        <div className="space-y-6">
          <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-2" role="tablist" aria-label="Gestió de Centre">
            {([
              ["parametres", "Paràmetres generals"],
              ["grups", "Crear grups"],
              ["moduls", "Activació de mòduls"],
            ] as const).map(([id, label]) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={tabCentre === id}
                aria-controls={`panel-centre-${id}`}
                onClick={() => { setTabCentre(id); setFeedback(null); }}
                className={`rounded-lg px-4 py-2 text-sm font-semibold transition-colors ${
                  tabCentre === id
                    ? "bg-blue-600 text-white"
                    : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

        {tabCentre === "parametres" && (
        <div id="panel-centre-parametres" role="tabpanel" className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
          <h2 className="text-lg font-bold text-slate-900">Paràmetres Generals del Centre</h2>
          <p className="text-sm text-slate-500 mt-1 mb-5">
            Configura el nom oficial, el curs lectiu actiu i els mòduls contractats.
          </p>

          <form action={handleGuardarCentre} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Nom del Centre *</label>
              <input
                type="text"
                name="nomCentre"
                defaultValue={centre.nom}
                required
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Any Lectiu Actiu *</label>
              <input
                type="text"
                name="cursActiu"
                defaultValue={centre.cursActiu}
                required
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div className="border-t border-slate-100 pt-4">
              <h3 className="text-sm font-semibold text-slate-900">Marc curricular i normativa educativa</h3>
              <p className="mt-1 text-xs text-slate-500">
                El currículum català vigent combina normativa específica per etapa; no s&apos;aplica un únic decret a totes les etapes.
              </p>
              <label className="mt-3 block text-xs font-semibold text-slate-700">
                Marc curricular del centre
                <select
                  name="marcCurricularId"
                  value={marcCurricularId}
                  onChange={(event) => setMarcCurricularId(event.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-normal"
                >
                  {marcsCurriculars.map((marc) => (
                    <option key={marc.id} value={marc.id}>{marc.nom}</option>
                  ))}
                </select>
              </label>
              <p className="mt-2 text-xs text-slate-600">
                {marcsCurriculars.find((marc) => marc.id === marcCurricularId)?.descripcio}
              </p>
              {marcCurricularId === "ALTRE" && (
                <label className="mt-3 block text-xs font-semibold text-slate-700">
                  Normativa aplicable
                  <input
                    name="normativaCurricularPersonalitzada"
                    defaultValue={centre.normativaCurricularPersonalitzada || ""}
                    maxLength={500}
                    required
                    placeholder="Ex.: decret, llei o adaptació curricular"
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-normal"
                  />
                </label>
              )}
            </div>

            <div className="border-t border-slate-100 pt-4">
              <h3 className="text-sm font-semibold text-slate-900">Identitat visual de l&apos;aplicació</h3>
              <p className="mt-1 text-xs text-slate-500">
                El logotip i els colors es mostraran als membres d&apos;aquest centre.
              </p>
              <label className="mt-3 block text-xs font-semibold text-slate-700">
                URL del logotip (opcional)
                <input
                  type="text"
                  name="logoUrl"
                  defaultValue={centre.logoUrl || ""}
                  placeholder="https://... o /logo.png"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-normal"
                />
              </label>
              <div className="mt-3 grid gap-3 sm:grid-cols-3">
                <AdminColorInput label="Color del menú" name="sidebarColor" value={centre.sidebarColor} />
                <AdminColorInput label="Fons principal" name="backgroundColor" value={centre.backgroundColor} />
                <AdminColorInput label="Accent dels botons" name="accentColor" value={centre.accentColor} />
              </div>
            </div>

            <div className="border-t border-slate-100 pt-4">
              <h3 className="text-sm font-semibold text-slate-900">Calendari del centre</h3>
              <p className="mt-1 text-xs text-slate-500">
                Tria on es gestionarà l&apos;agenda compartida del centre.
              </p>
              <label className="mt-3 block text-xs font-semibold text-slate-700">
                Proveïdor del calendari
                <select
                  name="agendaProvider"
                  value={agendaProvider}
                  onChange={(event) => setAgendaProvider(event.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-normal"
                >
                  <option value="APP">Calendari propi de l&apos;aplicació</option>
                  <option value="GOOGLE">Google Calendar</option>
                  <option value="MICROSOFT">Microsoft Outlook Calendar</option>
                </select>
              </label>
              {agendaProvider === "APP" ? (
                <p className="mt-2 rounded-lg bg-emerald-50 p-3 text-xs text-emerald-800">
                  L&apos;agenda del centre es desarà a l&apos;aplicació i estarà disponible per al professorat.
                </p>
              ) : (
                <>
                  <div className="mt-3 grid gap-3 sm:grid-cols-2">
                    <label className="text-xs font-semibold text-slate-700">
                      Identificador del calendari (opcional)
                      <input
                        name="agendaCalendarId"
                        defaultValue={centre.agendaCalendarId || ""}
                        maxLength={255}
                        className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-normal"
                        placeholder="ID del calendari"
                      />
                    </label>
                    <label className="text-xs font-semibold text-slate-700">
                      Compte del centre (opcional)
                      <input
                        name="agendaCalendarAccount"
                        type="email"
                        defaultValue={centre.agendaCalendarAccount || ""}
                        maxLength={254}
                        className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-normal"
                        placeholder="calendari@centre.cat"
                      />
                    </label>
                  </div>
                  <p className="mt-2 rounded-lg bg-amber-50 p-3 text-xs text-amber-800">
                    Els esdeveniments del calendari extern es mostraran a l&apos;agenda del centre. Desa aquesta configuració abans de connectar el compte OAuth.
                  </p>
                  {agendaProvider === centre.agendaProvider ? (
                    <Link
                      prefetch={false}
                      href={`/api/calendars/connect/${agendaProvider.toLowerCase()}?target=centre`}
                      className="mt-3 inline-flex rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
                    >
                      {centre.calendarConnection?.proveidor === agendaProvider
                        ? "Reautoritzar calendari"
                        : `Connectar ${agendaProvider === "GOOGLE" ? "Google" : "Microsoft"} Calendar`}
                    </Link>
                  ) : (
                    <p className="mt-3 text-xs text-slate-500">
                      Desa primer el proveïdor seleccionat per poder connectar-lo.
                    </p>
                  )}
                </>
              )}
              {centre.calendarConnection && (
                <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-lg bg-emerald-50 p-3">
                  <p className="text-xs text-emerald-900">
                    Connexió activa:{" "}
                    <strong>
                      {centre.calendarConnection.proveidor === "GOOGLE"
                        ? "Google Calendar"
                        : "Microsoft Calendar"}
                    </strong>
                    {centre.calendarConnection.compteEmail
                      ? ` (${centre.calendarConnection.compteEmail})`
                      : ""}
                    {centre.calendarConnection.proveidor !== agendaProvider
                      ? " — no coincideix amb el proveïdor seleccionat."
                      : ""}
                  </p>
                  <button
                    type="submit"
                    formAction={desconnectarCalendariCentreAction}
                    className="rounded-lg border border-emerald-300 bg-white px-3 py-2 text-xs font-medium text-emerald-900"
                  >
                    Desconnectar
                  </button>
                </div>
              )}
            </div>

            <button
              type="submit"
              disabled={isPending}
              className="bg-blue-600 hover:bg-blue-700 text-white px-5 py-2.5 rounded-lg text-sm font-semibold cursor-pointer"
            >
              {isPending ? "Desant..." : "💾 Desar Configuració"}
            </button>
          </form>
        </div>
        )}
        {tabCentre === "grups" && (
          <div id="panel-centre-grups" role="tabpanel" tabIndex={0}>
            <GrupsCentrePanel grups={grups} />
          </div>
        )}
        {tabCentre === "moduls" && (
          <div id="panel-centre-moduls" role="tabpanel" tabIndex={0}>
            <ConfigModulsPanel centre={centre} />
          </div>
        )}
        </div>
      )}
    </div>
  );
}

function AdminColorInput({
  label,
  name,
  value,
}: {
  label: string;
  name: string;
  value: string;
}) {
  return (
    <label className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 p-3 text-xs font-medium text-slate-700">
      {label}
      <input type="color" name={name} defaultValue={value} className="h-8 w-10 cursor-pointer" />
    </label>
  );
}