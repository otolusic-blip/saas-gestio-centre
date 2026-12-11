import Link from "next/link";
import type { ReactNode } from "react";
import { classesColorQuadern } from "@/lib/quadern-colors";

// Pestanya de llibre horitzontal rectangular amb cantons superiors arrodonits. La targeta la tapa per la part inferior.
// La versió petita s'usa per a les subpestanyes dins de la targeta. La variant gris és la pestanya del quadern de tutoria.
export default function PestanyaLlibre({
  href,
  activa,
  color,
  petita = false,
  gris = false,
  children,
}: {
  href: string;
  activa: boolean;
  color?: string;
  petita?: boolean;
  gris?: boolean;
  children: ReactNode;
}) {
  const classes = classesColorQuadern(color ?? "TURQUESA");
  const mida = petita ? "px-3 pb-1 pt-1 text-xs" : "px-5 pb-2 pt-1.5 text-sm";
  const estil = gris
    ? activa
      ? "relative z-10 -mb-[2px] border-slate-400 bg-slate-300 text-slate-900"
      : "border-slate-300 bg-slate-200 text-slate-600 hover:bg-slate-300 hover:text-slate-900"
    : activa
      ? `relative z-10 -mb-[2px] ${classes.fons} ${classes.borde} ${classes.text}`
      : `${classes.borde} bg-white ${classes.text} hover:brightness-95`;
  return (
    <Link
      href={href}
      aria-current={activa ? "page" : undefined}
      className={`relative block shrink-0 whitespace-nowrap rounded-t-xl border-2 border-b-0 font-medium ${mida} ${estil}`}
    >
      {children}
    </Link>
  );
}
