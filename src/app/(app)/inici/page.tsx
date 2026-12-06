import { auth } from "@/auth";
import { redirect } from "next/navigation";
import Link from "next/link";

export default async function IniciPage() {
  const session = await auth();
  const user = session?.user as Record<string, unknown> | undefined;

  if (!user) redirect("/login");

  const tipus = String(user.tipus || "DOCENT");
  const nivellDocent = user.nivellDocent ? String(user.nivellDocent) : null;
  const esAdmin =
    tipus === "SUPERADMIN" ||
    (tipus === "DOCENT" && nivellDocent === "ADMINISTRADOR");

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          Hola, {String(user.name || "usuari/ària")}
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          Resum del teu espai a {String(user.centreNom || "el centre")}
        </p>
      </div>

      {(tipus === "DOCENT" || tipus === "SUPERADMIN") && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
            <h2 className="font-semibold text-slate-900">📅 El meu horari</h2>
            <p className="text-sm text-slate-500 mt-1">
              Consulta les teves classes, aules i guàrdies assignades.
            </p>
          </div>

          {(nivellDocent === "TUTOR" ||
            nivellDocent === "COORDINADOR" ||
            esAdmin) && (
            <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
              <h2 className="font-semibold text-slate-900">
                👥 Acció Tutorial i Alumnat
              </h2>
              <p className="text-sm text-slate-500 mt-1">
                Seguiment del grup tutoritzat, faltes i entrevistes amb famílies.
              </p>
            </div>
          )}

          {(nivellDocent === "COORDINADOR" || esAdmin) && (
            <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
              <h2 className="font-semibold text-slate-900">
                📊 Coordinació Pedagògica
              </h2>
              <p className="text-sm text-slate-500 mt-1">
                Programacions didàctiques, reunions de departament i avaluacions.
              </p>
            </div>
          )}

          {esAdmin && (
            <Link
              href="/administracio"
              className="bg-blue-50 hover:bg-blue-100 p-5 rounded-xl border border-blue-200 transition-colors block"
            >
              <h2 className="font-semibold text-blue-900">
                ⚙️ Administració i Usuaris →
              </h2>
              <p className="text-sm text-blue-700 mt-1">
                Dona d&apos;alta docents, alumnes, famílies i configura el centre.
              </p>
            </Link>
          )}
        </div>
      )}

      {tipus === "FAMILIA" && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
            <h2 className="font-semibold text-slate-900">
              👨‍👩‍👧‍👦 Seguiment dels fills/es
            </h2>
            <p className="text-sm text-slate-500 mt-1">
              Consulta l&apos;assistència, justificants de faltes i butlletins de notes.
            </p>
          </div>
          <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
            <h2 className="font-semibold text-slate-900">
              ✉️ Comunicacions del centre
            </h2>
            <p className="text-sm text-slate-500 mt-1">
              Autoritzacions de sortides, circulars i missatges amb la tutoria.
            </p>
          </div>
        </div>
      )}

      {tipus === "ALUMNE" && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
            <h2 className="font-semibold text-slate-900">
              📚 El meu horari i assignatures
            </h2>
            <p className="text-sm text-slate-500 mt-1">
              Consulta les classes d&apos;avui, l&apos;aula i el professorat.
            </p>
          </div>
          <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
            <h2 className="font-semibold text-slate-900">
              📝 Qualificacions i tasques
            </h2>
            <p className="text-sm text-slate-500 mt-1">
              Revisa les teves notes parcials i l&apos;expedient del curs.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}