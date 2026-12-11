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
import { assegurarAlumnesQuadernTutoria } from "@/lib/quadern-tutoria";
import { assegurarQuadernProjecte } from "@/lib/projectes-sa-quadern";
import CreacioProjecteClient from "./CreacioProjecteClient";
import TipusQuadernSelector from "./TipusQuadernSelector";
import NotaCelQuadern from "./NotaCelQuadern";
import ProjecteSeccionsClient from "./ProjecteSeccionsClient";
import PestanyaLlibre from "./PestanyaLlibre";
import QuadernTutoriaSeccio from "./QuadernTutoriaSeccio";
import ActivarQualificacioFinalModal from "./ActivarQualificacioFinalModal";
import QualificacioFinalSeccio from "./QualificacioFinalSeccio";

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

  const quadernsTutoria = await prisma.quadernPersonal.findMany({
    where: { espaiId, tipus: "TUTORIA" },
    select: { id: true },
  });
  for (const quadern of quadernsTutoria) {
    await assegurarAlumnesQuadernTutoria(quadern.id);
  }

  // Els alumnes dels grups s'han de reflectir al quadern de cada projecte, també si s'han afegit després de crear-lo.
  const projectesEspai = await prisma.projecteSA.findMany({
    where: { espaiId },
    select: { id: true },
  });
  for (const projecte of projectesEspai) {
    await assegurarQuadernProjecte(projecte.id);
  }

  const quaderns = await prisma.quadernPersonal.findMany({
    where: { espaiId },
    orderBy: { createdAt: "desc" },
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
            select: { tipus: true, materiaCurricularId: true, materia: { select: { nom: true } } },
          },
        },
      },
      qualificacionsFinals: {
        include: { materia: { select: { nom: true } }, activitats: true, alumnes: true },
      },
    },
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
      : quadernSeleccionatInicial?.tipus ?? "AVALUACIO";
  const quadernsVisibles = quaderns.filter((quadern) => quadern.tipus === tipusSeleccionat);
  const quadernSeleccionatIdVisible = quadernsVisibles.some((quadern) => quadern.id === quadernParam)
    ? quadernParam
    : quadernsVisibles[0]?.id;
  const quadernSeleccionat = quadernsVisibles.find((quadern) => quadern.id === quadernSeleccionatIdVisible);
  const teQualificacioFinal = (quadernSeleccionat?.qualificacionsFinals.length ?? 0) > 0;
  const subSeleccionada =
    subParam === SUBPESTANYA_QUALIFICACIO_FINAL.id && teQualificacioFinal
      ? SUBPESTANYA_QUALIFICACIO_FINAL.id
      : SUBPESTANYES.find((item) => item.id === subParam)?.id ?? "avaluacio";
  const dadesCreacio = await carregarDadesCreacio(espaiId);
  const dadesProjecte = quadernSeleccionat?.projecteId
    ? await carregarDadesProjecte(quadernSeleccionat.projecteId, espaiId)
    : null;
  // Les subpestanyes de planificació i configuració només existeixen per als quaderns de projecte.
  const subActiva = dadesProjecte ? subSeleccionada : "avaluacio";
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
          <nav className="flex items-end gap-1 overflow-x-auto pb-px" aria-label="Pestanyes de quaderns">
            {quadernsVisibles.map((quadern) => (
              <PestanyaLlibre
                key={quadern.id}
                href={`/quaderns-personals?tipus=${tipusSeleccionat}&quadern=${quadern.id}`}
                activa={quadern.id === quadernSeleccionatIdVisible}
              >
                {quadern.nom}
              </PestanyaLlibre>
            ))}
          </nav>
          <div className="space-y-5">
          {quadernsVisibles.filter((quadern) => quadern.id === quadernSeleccionatIdVisible).map((quadern) => {
            const esProjecte = quadern.projecteId !== null;
            if (quadern.tipus === "TUTORIA") {
              return (
                <section key={quadern.id}>
                  <QuadernTutoriaSeccio
                    quadernId={quadern.id}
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
            <section key={quadern.id} className="space-y-4 rounded-b-xl rounded-t-none border border-slate-200 bg-white p-5 shadow-sm">
              <div>
                <h2 className="text-lg font-bold text-slate-900">{quadern.nom}</h2>
                <p className="text-xs text-slate-500">
                  {quadern.alumnes.length} alumnes · {quadern.avaluacions.length} avaluacions
                </p>
              </div>

              {esProjecte && (
                <nav className="flex flex-wrap gap-2 rounded-lg bg-slate-100 p-1" aria-label="Subpestanyes del projecte">
                  {(quadern.qualificacionsFinals.length > 0
                    ? [...SUBPESTANYES, SUBPESTANYA_QUALIFICACIO_FINAL]
                    : SUBPESTANYES
                  ).map((item) => (
                    <Link
                      key={item.id}
                      href={`/quaderns-personals?quadern=${quadern.id}&sub=${item.id}`}
                      className={`rounded-md px-3 py-1.5 text-sm font-medium ${
                        item.id === subActiva ? "bg-white text-blue-700 shadow-sm" : "text-slate-500 hover:text-slate-800"
                      }`}
                    >
                      {item.label}
                    </Link>
                  ))}
                </nav>
              )}

              {esProjecte && dadesProjecte && subActiva !== "final" && (
                <ProjecteSeccionsClient seccio={subActiva} {...dadesProjecte} />
              )}
              {esProjecte && subActiva === "final" && qualificacioFinalDades && (
                <QualificacioFinalSeccio
                  qualificacions={qualificacioFinalDades.qualificacions}
                  avaluacions={qualificacioFinalDades.avaluacions}
                  alumnes={qualificacioFinalDades.alumnes}
                />
              )}
              {(!esProjecte || !dadesProjecte || subActiva === "avaluacio") && (
              <>
              {esProjecte && (
                <ActivarQualificacioFinalModal
                  quadernId={quadern.id}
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
                <div className="overflow-x-auto rounded-lg border border-slate-200">
                  <table className="w-full min-w-[720px] text-left text-sm">
                    <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                      <tr>
                        <th className="px-3 py-3">Alumne</th>
                        {quadern.avaluacions.map((avaluacio) => (
                          <th key={avaluacio.id} className="px-3 py-3">
                            {avaluacio.nom} / {avaluacio.puntuacioMaxima.toString()}
                          </th>
                        ))}
                        {!esProjecte && <th className="px-3 py-3">Mitjana / 10</th>}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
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

                        return (
                          <tr key={alumne.id} className="align-top">
                            <td className="px-3 py-3 font-medium text-slate-900">{alumne.nom} {alumne.cognoms}</td>
                            {quadern.avaluacions.map((avaluacio) => {
                              const nota = alumne.notes.find((item) => item.avaluacioId === avaluacio.id);
                              const tipus = avaluacio.activitat?.tipus;
                              const codis =
                                tipus === "FET_NO_FET" ? CODIS_FET_NO_FET : tipus === "QUALIFICABLE" ? CODIS_QUALIFICABLE : null;
                              return (
                                <td key={avaluacio.id} className="px-3 py-3">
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
                              <td className="px-3 py-3 font-semibold text-slate-800">{mitjana === null ? "—" : mitjana.toFixed(2)}</td>
                            )}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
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
