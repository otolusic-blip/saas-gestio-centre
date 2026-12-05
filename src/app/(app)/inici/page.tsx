export default function IniciPage() {
  return (
    <div className="space-y-6">
      <div className="bg-gradient-to-r from-blue-600 to-indigo-700 rounded-xl p-8 text-white shadow-sm">
        <h1 className="text-2xl font-bold mb-1">
          Benvingut/da al Sistema de Gestió del Centre
        </h1>
        <p className="text-blue-100 text-sm">
          Estructura base operativa. Tria una secció del menú esquerre per començar.
        </p>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-6 text-sm text-slate-600">
        Aquí anirem carregant cada mòdul pas a pas amb el teu control directe sobre el codi.
      </div>
    </div>
  );
}