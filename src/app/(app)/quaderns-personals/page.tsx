import { auth } from "@/auth";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import {
  CODIS_FET_NO_FET,
  CODIS_QUALIFICABLE,
  NOTA_NUMERICA_MINIMA,
  NOTA_NUMERICA_MAXIMA,
} from "@/lib/avaluacio-codis";
import { crearQuadernTutoriaAction } from "../personal/actions";
import { carregarDadesCreacio, carregarDadesProjecte } from "@/lib/projectes-sa-gestio";
import { colorNota } from "@/lib/qualificacio-final";
import CreacioProjecteClient from "./CreacioProjecteClient";
import TipusQuadernSelector from "./TipusQuadernSelector";
import NotaCelQuadern from "./NotaCelQuadern";
import { NotesQuadernProvider } from "./NotesQuadernProvider";
import ProjecteSeccionsClient from "./ProjecteSeccionsClient";
import RubricaSeccio from "./RubricaSeccio";
import PestanyaLlibre from "./PestanyaLlibre";
import QuadernTutoriaSeccio from "./QuadernTutoriaSeccio";
import ActivarQualificacioFinalModal from "./ActivarQualificacioFinalModal";
import QualificacioFinalSeccio from "./QualificacioFinalSeccio";
import SeguimentSeccio from "./SeguimentSeccio";
import { carregarDadesSeguiment } from "@/lib/seguiment-dades";
import { classesColorQuadern } from "@/lib/quadern-colors";

const SUBPESTANYA_QUALIFICACIO_FINAL = { id: "final", label: "Qualificació final" } as const;

const SUBPESTANYES = [
  { id: "avaluacio", label: "Avaluació i qualificació" },
  { id: "planificacio", label: "Planificació" },
  { id: "configuracio", label: "Configuració general" },
] as const;

export default async function QuadernsPersonalsPage({
  searchParams,
}: {
  searchParams: Promise<{ quadern?: string; sub?: string; alumne?: string; tipus?: string }>;
}) {
  const session = await auth();
  const user = session?.user as Record<string, unknown> | undefined;
  const espaiId = String(user?.personalWorkspaceId || "");
  if (!user || user.contextType !== "PERSONAL" || !espaiId) redirect("/inici");

  const { quadern: quadernParam, sub: subParam, alumne: alumneParam, tipus: tipusParam } = await searchParams;

  // Matèries i docents correctors de cada projecte: decideixen si la capçalera mostra aquestes files.
  // Una sola consulta per a tots els projectes de l'espai (evita una consulta per projecte).
  const correctorsPerProjecte = await prisma.projecteSA.findMany({
    where: { espaiId },
    select: {
      id: true,
      espai: { select: { compte: { select: { id: true } } } },
      membres: { select: { compte: { select: { id: true } } } },
      materies: { select: { materiaCurricularId: true } },
    },
  });
  const configProjectes = new Map(
    correctorsPerProjecte.map((projecte) => {
      const ids = new Set([projecte.espai.compte.id, ...projecte.membres.map((item) => item.compte.id)]);
      return [projecte.id, { materies: projecte.materies.length, correctors: ids.size }] as const;
    }),
  );

  // Només es carreguen les dades completes del quadern seleccionat; les pestanyes necessiten noms i colors.
  const quaderns = await prisma.quadernPersonal.findMany({
    where: { espaiId },
    orderBy: { createdAt: "desc" },
    select: { id: true, nom: true, tipus: true, color: true, projecteId: true },
  });
  const grupsEspai = await prisma.grupPersonal.findMany({
    where: { espaiId },
    orderBy: { nom: "asc" },
    select: { id: true, nom: true },
  });

  const quadernSeleccionatInicial = quaderns.find((quadern) => quadern.id === quadernParam);
  // El tipus es llegeix del selector o, si no n'hi ha, del quadern obert; per defecte és l'avaluació.
  const tipusSeleccionat: "AVALUACIO" | "TUTORIA" =
    tipusParam === "TUTORIA" || tipusParam === "AVALUACIO"
      ? tipusParam
      : quadernSeleccionatInicial?.tipus === "TUTORIA"
        ? "TUTORIA"
        : "AVALUACIO";
  const quadernsVisibles = quaderns.filter((quadern) => quadern.tipus === tipusSeleccionat);
  const quadernSeleccionatIdVisible = quadernsVisibles.some((quadern) => quadern.id === quadernParam)
    ? quadernParam
    : quadernsVisibles[0]?.id;
  const quadernSeleccionat = quadernSeleccionatIdVisible
    ? await prisma.quadernPersonal.findUnique({
        where: { id: quadernSeleccionatIdVisible },
        include: {
      grup: { select: { id: true, nom: true } },
      alumnes: {
        orderBy: [{ cognoms: "asc" }, { nom: "asc" }],
        include: {
          notes: { include: { avaluacio: true } },
          entrades: { orderBy: { data: "desc" } },
        },
      },
      avaluacions: {
        orderBy: { data: "asc" },
        include: {
          activitat: {
              select: {
                tipus: true,
                materiaCurricularId: true,
                materia: { select: { nom: true } },
                corrector: { select: { email: true } },
                competencies: { select: { competencia: { select: { codi: true } } } },
              },
            },
        },
      },
      qualificacionsFinals: {
        include: { materia: { select: { nom: true } }, activitats: true, alumnes: true },
      },
    },
      })
    : null;
  const teQualificacioFinal = (quadernSeleccionat?.qualificacionsFinals.length ?? 0) > 0;
  const subSeleccionada =
    subParam === SUBPESTANYA_QUALIFICACIO_FINAL.id && teQualificacioFinal
      ? SUBPESTANYA_QUALIFICACIO_FINAL.id
      : SUBPESTANYES.find((item) => item.id === subParam)?.id ?? "avaluacio";
  const [dadesCreacio, dadesProjecte] = await Promise.all([
    carregarDadesCreacio(espaiId),
    quadernSeleccionat?.projecteId ? carregarDadesProjecte(quadernSeleccionat.projecteId, espaiId) : null,
  ]);
  // Les subpestanyes de planificació i configuració només existeixen per als quaderns de projecte.
  // Cada rúbrica té la seva subpestanya `rubrica:<id>` i cada seguiment `seguiment:<id>`, vàlides només si pertanyen al projecte.
  const rubricaIdSeleccionada = subParam?.startsWith("rubrica:") ? subParam.slice("rubrica:".length) : null;
  const rubricaActiva = dadesProjecte?.rubriques.find((rubrica) => rubrica.id === rubricaIdSeleccionada) ?? null;
  const seguimentIdSeleccionat = subParam?.startsWith("seguiment:") ? subParam.slice("seguiment:".length) : null;
  const seguimentActiuId = dadesProjecte?.seguiments.find((seguiment) => seguiment.id === seguimentIdSeleccionat)?.id ?? null;
  const dadesSeguiment = seguimentActiuId ? await carregarDadesSeguiment(seguimentActiuId, espaiId) : null;
  const subActiva = dadesProjecte
    ? rubricaActiva
      ? `rubrica:${rubricaActiva.id}`
      : seguimentActiuId
        ? `seguiment:${seguimentActiuId}`
        : subSeleccionada
    : "avaluacio";
  const pestanyesRubrica = (dadesProjecte?.rubriques ?? []).map((rubrica) => ({
    id: `rubrica:${rubrica.id}`,
    label: rubrica.nom,
  }));
  const pestanyesSeguiment = (dadesProjecte?.seguiments ?? []).map((seguiment) => ({
    id: `seguiment:${seguiment.id}`,
    label: seguiment.nom,
  }));
  const qualificacioFinalDades = quadernSeleccionat
    ? {
        avaluacions: quadernSeleccionat.avaluacions
          .filter((avaluacio) => avaluacio.activitat?.tipus !== "FET_NO_FET")
          .map((avaluacio) => ({
          id: avaluacio.id,
          nom: avaluacio.nom,
          materiaId: avaluacio.activitat?.materiaCurricularId ?? null,
          materiaNom: avaluacio.activitat?.materia?.nom ?? null,
          tipus: avaluacio.activitat?.tipus ?? null,
          puntuacioMaxima: avaluacio.puntuacioMaxima.toNumber(),
        })),
        alumnes: quadernSeleccionat.alumnes.map((alumne) => ({
          id: alumne.id,
          nom: alumne.nom,
          cognoms: alumne.cognoms ?? "",
          notes: Object.fromEntries(
            alumne.notes
              .filter((nota) => nota.valor !== null || nota.codi !== null)
              .map((nota) => [nota.avaluacioId, { valor: nota.valor?.toNumber() ?? null, codi: nota.codi }])
          ),
        })),
        qualificacions: quadernSeleccionat.qualificacionsFinals.map((qualificacio) => ({
          id: qualificacio.id,
          materiaId: qualificacio.materiaCurricularId,
          materiaNom: qualificacio.materia?.nom ?? null,
          escala: qualificacio.escala === 4 ? (4 as const) : (10 as const),
          comentariGeneral: qualificacio.comentariGeneral,
          comentarisActius: qualificacio.comentarisActius,
          activitats: qualificacio.activitats.map((item) => ({
            avaluacioId: item.avaluacioId,
            percentatge: item.percentatge.toNumber(),
          })),
          alumnes: qualificacio.alumnes.map((item) => ({
            alumneId: item.alumneId,
            assolimentCodi: item.assolimentCodi,
            assolimentValor: item.assolimentValor,
            comentari: item.comentari,
          })),
        })),
      }
    : null;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Quaderns virtuals</h1>
        <p className="mt-1 text-sm text-slate-500">
          Crea quaderns privats i organitza alumnes i notes. Cada projecte o situació d&apos;aprenentatge té la seva pestanya.
        </p>
      </div>

      <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <details className="rounded-lg border border-slate-200 bg-slate-50 p-4">
          <summary className="cursor-pointer text-sm font-semibold text-slate-800">Crear quadern</summary>
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            <form action={crearQuadernTutoriaAction} className="space-y-3 rounded-lg border border-slate-200 bg-white p-4">
              <h3 className="text-sm font-semibold text-slate-800">Quadern de seguiment tutorial</h3>
              <label className="block text-sm font-medium text-slate-700">
                Nom del quadern
                <input name="nom" required maxLength={120} placeholder="Tutoria 2n Batxillerat A" className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" />
              </label>
              <label className="block text-sm font-medium text-slate-700">
                Grup
                <select name="grupId" required defaultValue="" className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2">
                  <option value="" disabled>Selecciona un grup</option>
                  {grupsEspai.map((grup) => (
                    <option key={grup.id} value={grup.id}>{grup.nom}</option>
                  ))}
                </select>
              </label>
              <button type="submit" disabled={grupsEspai.length === 0} className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50">
                Crear quadern de tutoria
              </button>
              {grupsEspai.length === 0 && <p className="text-xs text-slate-500">Primer cal crear un grup.</p>}
            </form>
          </div>
        </details>

        <details className="rounded-lg border border-slate-200 bg-slate-50 p-4">
          <summary className="cursor-pointer text-sm font-semibold text-slate-800">Crear projecte / situació d&apos;aprenentatge</summary>
          <div className="mt-4">
            <CreacioProjecteClient grups={dadesCreacio.grups} competencies={dadesCreacio.competencies} />
          </div>
        </details>
      </div>

      {quaderns.length === 0 ? (
        <p className="rounded-xl border border-dashed border-slate-300 bg-white p-6 text-sm text-slate-500">
          Encara no has creat cap quadern.
        </p>
      ) : (
        <div className="space-y-0">
          <TipusQuadernSelector tipus={tipusSeleccionat} />
          <nav className="flex flex-wrap items-end gap-1" aria-label="Pestanyes de quaderns">
            {quadernsVisibles.map((quadern) => (
              <PestanyaLlibre
                key={quadern.id}
                href={`/quaderns-personals?tipus=${tipusSeleccionat}&quadern=${quadern.id}`}
                activa={quadern.id === quadernSeleccionatIdVisible}
                color={quadern.color}
                gris={tipusSeleccionat !== "AVALUACIO"}
              >
                {quadern.nom}
              </PestanyaLlibre>
            ))}
          </nav>
          <div className="space-y-5">
          {quadernSeleccionat && [quadernSeleccionat].map((quadern) => {
            const esProjecte = quadern.projecteId !== null;
            const configuracio = quadern.projecteId ? configProjectes.get(quadern.projecteId) : undefined;
            // Matèria i corrector només es mostren quan el projecte té més d'una matèria o més d'un docent.
            const mostrarMateria = esProjecte && (configuracio?.materies ?? 0) > 1;
            const mostrarCorrector = esProjecte && (configuracio?.correctors ?? 0) > 1;
            const filesCapcalera = [
              { etiqueta: "Nom", valor: (avaluacio: (typeof quadern.avaluacions)[number]) => avaluacio.nom },
              ...(mostrarMateria
                ? [{ etiqueta: "Matèria", valor: (avaluacio: (typeof quadern.avaluacions)[number]) => avaluacio.activitat?.materia?.nom ?? "—" }]
                : []),
              ...(esProjecte
                ? [{
                    etiqueta: "Competència",
                    valor: (avaluacio: (typeof quadern.avaluacions)[number]) =>
                      avaluacio.activitat?.competencies.map((item) => item.competencia.codi).join(", ") || "—",
                  }]
                : []),
              ...(mostrarCorrector
                ? [{ etiqueta: "Corrector", valor: (avaluacio: (typeof quadern.avaluacions)[number]) => avaluacio.activitat?.corrector?.email ?? "—" }]
                : []),
            ];
            if (quadern.tipus === "TUTORIA") {
              return (
                <section key={quadern.id}>
                  <QuadernTutoriaSeccio
                    quadernId={quadern.id}
                    color={quadern.color}
                    alumneParam={alumneParam}
                    nomGrup={quadern.grup?.nom ?? null}
                    alumnes={quadern.alumnes.map((alumne) => ({
                      id: alumne.id,
                      nom: alumne.nom,
                      cognoms: alumne.cognoms,
                      dataNaixement: alumne.dataNaixement,
                      tutor1Nom: alumne.tutor1Nom,
                      tutor1Telefon: alumne.tutor1Telefon,
                      tutor1Correu: alumne.tutor1Correu,
                      tutor2Nom: alumne.tutor2Nom,
                      tutor2Telefon: alumne.tutor2Telefon,
                      tutor2Correu: alumne.tutor2Correu,
                      plaIndividualitzat: alumne.plaIndividualitzat,
                      entrades: alumne.entrades,
                    }))}
                  />
                </section>
              );
            }
            return (
            <section key={quadern.id} className={`space-y-4 rounded-b-xl rounded-t-none border-2 bg-white p-5 shadow-sm ${classesColorQuadern(quadern.color).borde}`}>
              <div>
                <h2 className="text-lg font-bold text-slate-900">{quadern.nom}</h2>
                <p className="text-xs text-slate-500">
                  {quadern.alumnes.length} alumnes · {quadern.avaluacions.length} avaluacions
                </p>
              </div>

              {esProjecte && (
                <nav className="flex flex-wrap gap-2 rounded-lg bg-slate-100 p-1" aria-label="Subpestanyes del projecte">
                  {[
                    ...(quadern.qualificacionsFinals.length > 0
                      ? [...SUBPESTANYES, SUBPESTANYA_QUALIFICACIO_FINAL]
                      : SUBPESTANYES),
                    ...(quadern.id === quadernSeleccionat?.id ? [...pestanyesRubrica, ...pestanyesSeguiment] : []),
                  ].map((item) => (
                    <Link
                      key={item.id}
                      href={`/quaderns-personals?quadern=${quadern.id}&sub=${item.id}`}
                      className={`rounded-md px-3 py-1.5 text-sm font-medium ${
                        item.id === subActiva ? `bg-white shadow-sm ${classesColorQuadern(quadern.color).textActiu}` : "text-slate-500 hover:text-slate-800"
                      }`}
                    >
                      {item.label}
                    </Link>
                  ))}
                </nav>
              )}

              {esProjecte && dadesProjecte && rubricaActiva && (
                <RubricaSeccio
                  rubrica={rubricaActiva}
                  competencies={dadesProjecte.competencies}
                  projecteCompetenciaIds={dadesProjecte.projecte.competenciaIds}
                  activitats={dadesProjecte.activitats.filter((activitat) => rubricaActiva.activitatIds.includes(activitat.id))}
                  alumnes={dadesProjecte.alumnes}
                  color={quadern.color}
                />
              )}
              {esProjecte && dadesProjecte && !rubricaActiva && !dadesSeguiment && subActiva !== "final" && (
                <ProjecteSeccionsClient seccio={subActiva as "avaluacio" | "planificacio" | "configuracio"} {...dadesProjecte} colorQuadern={quadern.color} />
              )}
              {esProjecte && dadesSeguiment && (
                <SeguimentSeccio dades={dadesSeguiment} color={quadern.color} />
              )}
              {esProjecte && subActiva === "final" && qualificacioFinalDades && (
                <QualificacioFinalSeccio
                  qualificacions={qualificacioFinalDades.qualificacions}
                  avaluacions={qualificacioFinalDades.avaluacions}
                  alumnes={qualificacioFinalDades.alumnes}
                  color={quadern.color}
                />
              )}
              {(!esProjecte || !dadesProjecte || subActiva === "avaluacio") && (
              <>
              {esProjecte && (
                <ActivarQualificacioFinalModal
                  quadernId={quadern.id}
                  color={quadern.color}
                  avaluacions={quadern.avaluacions
                    .filter((avaluacio) => avaluacio.activitat?.tipus !== "FET_NO_FET")
                    .map((avaluacio) => ({
                    id: avaluacio.id,
                    nom: avaluacio.nom,
                    tipus: avaluacio.activitat?.tipus ?? null,
                    materiaNom: avaluacio.activitat?.materia?.nom ?? null,
                  }))}
                  escalaInicial={quadern.qualificacionsFinals[0]?.escala === 4 ? 4 : 10}
                  seleccionadesInicials={quadern.qualificacionsFinals.flatMap((item) =>
                    item.activitats.map((activitat) => activitat.avaluacioId)
                  )}
                  teQualificacio={quadern.qualificacionsFinals.length > 0}
                />
              )}
              {quadern.alumnes.length === 0 || quadern.avaluacions.length === 0 ? (
                <p className="text-sm text-slate-500">Afegeix alumnes i avaluacions per introduir notes.</p>
              ) : (
                <NotesQuadernProvider>
                <div className="overflow-x-auto rounded-lg border border-slate-200">
                  <table className="w-full min-w-[720px] border-collapse text-left text-sm">
                    <thead className={`${classesColorQuadern(quadern.color).capcalera} text-xs uppercase`}>
                      {filesCapcalera.map((fila, index) => (
                        <tr key={fila.etiqueta}>
                          <th className="border border-slate-300 px-3 py-2 font-semibold normal-case text-slate-400">{fila.etiqueta}</th>
                          {quadern.avaluacions.map((avaluacio) => (
                            <th key={avaluacio.id} className="border border-slate-300 px-3 py-2 align-middle">
                              {fila.valor(avaluacio)}
                            </th>
                          ))}
                          {index === 0 && !esProjecte && (
                            <th rowSpan={filesCapcalera.length} className="border border-slate-300 px-3 py-2 align-middle">Mitjana / 10</th>
                          )}
                        </tr>
                      ))}
                    </thead>
                    <tbody className="divide-y divide-slate-300">
                      {quadern.alumnes.map((alumne) => {
                        const notes = alumne.notes.filter((nota) => nota.valor !== null);
                        const pesTotal = notes.reduce((sum, nota) => sum + nota.avaluacio.pes.toNumber(), 0);
                        const mitjana = pesTotal
                          ? notes.reduce(
                              (sum, nota) =>
                                sum +
                                (nota.valor!.toNumber() / nota.avaluacio.puntuacioMaxima.toNumber()) *
                                  10 *
                                  nota.avaluacio.pes.toNumber(),
                              0
                            ) / pesTotal
                          : null;
                        const colorMitjana = colorNota(mitjana);

                        return (
                          <tr key={alumne.id} className="align-top">
                            <td className="border border-slate-300 px-3 py-2 align-middle font-medium text-slate-900">{alumne.nom} {alumne.cognoms}</td>
                            {quadern.avaluacions.map((avaluacio) => {
                              const nota = alumne.notes.find((item) => item.avaluacioId === avaluacio.id);
                              const tipus = avaluacio.activitat?.tipus;
                              const codis =
                                tipus === "FET_NO_FET" ? CODIS_FET_NO_FET : tipus === "QUALIFICABLE" ? CODIS_QUALIFICABLE : null;
                              return (
                                <td key={avaluacio.id} className="border border-slate-300 px-3 py-2 align-middle">
                                  <NotaCelQuadern
                                    avaluacioId={avaluacio.id}
                                    alumneId={alumne.id}
                                    codis={codis}
                                    valorInicial={nota?.valor?.toString() || ""}
                                    codiInicial={nota?.codi ?? ""}
                                    min={esProjecte ? NOTA_NUMERICA_MINIMA : 0}
                                    max={esProjecte ? NOTA_NUMERICA_MAXIMA : Number(avaluacio.puntuacioMaxima.toString())}
                                  />
                                </td>
                              );
                            })}
                            {!esProjecte && (
                              <td className={`border border-slate-300 px-3 py-2 align-middle text-center font-semibold ${colorMitjana ? `${colorMitjana.fons} ${colorMitjana.text}` : "text-slate-800"}`}>
                                {mitjana === null ? "—" : mitjana.toFixed(2)}
                              </td>
                            )}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                </NotesQuadernProvider>
              )}
              </>
              )}
            </section>
            );
          })}
          </div>
        </div>
      )}
    </div>
  );
}
