"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const PESTANYES = [
  { href: "/projectes/gestio", nom: "Gestió" },
  { href: "/projectes/creacio", nom: "Creació" },
];

export default function ProjectesNav() {
  const pathname = usePathname();
  return (
    <nav className="flex gap-2 border-b">
      {PESTANYES.map((pestanya) => {
        const activa = pathname === pestanya.href;
        return (
          <Link
            key={pestanya.href}
            href={pestanya.href}
            className={`-mb-px border-b-2 px-4 py-2 text-sm ${
              activa
                ? "border-slate-900 font-semibold text-slate-900"
                : "border-transparent text-slate-500 hover:text-slate-900"
            }`}
          >
            {pestanya.nom}
          </Link>
        );
      })}
    </nav>
  );
}
