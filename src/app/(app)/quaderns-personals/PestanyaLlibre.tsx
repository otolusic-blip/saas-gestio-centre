import Link from "next/link";
import type { ReactNode } from "react";

// Pestanya de llibre horitzontal rectangular amb cantons superiors arrodonits. La targeta la tapa per la part inferior.
export default function PestanyaLlibre({
  href,
  activa,
  children,
}: {
  href: string;
  activa: boolean;
  children: ReactNode;
}) {
  return (
    <Link
      href={href}
      aria-current={activa ? "page" : undefined}
      className={`relative block shrink-0 whitespace-nowrap rounded-t-xl border border-b-0 border-slate-300 px-5 pb-2 pt-1.5 text-sm font-medium ${
        activa ? "relative z-10 -mb-px bg-white text-blue-700" : "bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-slate-900"
      }`}
    >
      {children}
    </Link>
  );
}
