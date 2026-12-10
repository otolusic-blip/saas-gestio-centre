import type { ReactNode } from "react";
import ProjectesNav from "./ProjectesNav";

export default function ProjectesLayout({ children }: { children: ReactNode }) {
  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold">Projectes i situacions d&apos;aprenentatge</h1>
      </header>
      <ProjectesNav />
      {children}
    </div>
  );
}
