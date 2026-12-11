export interface DashboardModule {
  id: string;
  nom: string;
  descripcio: string;
  icona: string;
  seccio: string;
  href: string;
  implementat: boolean;
}

type DashboardRole = {
  contextType: string;
  tipus: string;
  nivellDocent?: string | null;
  hasGrupsClasse?: boolean;
  hasGestion: boolean;
  hasHorarios: boolean;
};

function moduleItem(
  id: string,
  nom: string,
  descripcio: string,
  icona: string,
  seccio: string,
  href = `/inici#${id}`,
  implementat = false,
): DashboardModule {
  return { id, nom, descripcio, icona, seccio, href, implementat };
}

export function getDashboardModules(user: DashboardRole): DashboardModule[] {
  if (user.contextType === "PERSONAL") {
    return [
      moduleItem("agenda", "Agenda i horaris", "Consulta i organitza l'agenda personal.", "🗓️", "Agenda", "/agenda-personal", true),
      moduleItem("notes", "Quadern virtual", "Gestiona els quaderns, avaluacions i qualificacions.", "📊", "Gestions acadèmiques", "/quaderns-personals", true),
      moduleItem("grups-docents", "Grups de docents", "Crea grups Premium amb agenda i avaluacions compartides.", "👥", "Espai personal", "/grups-docents", true),
      moduleItem("crear-grup", "Crear/modificar grups", "Crea grups d'aula o modifica'n les matèries, l'horari i els alumnes.", "➕", "Espai personal", "/grups-personals", true),
    ];
  }

  if (user.contextType === "GROUP") {
    return [
      moduleItem("agenda-grup", "Agenda compartida", "Organitza reunions i esdeveniments del grup.", "🗓️", "Grup de docents", "/agenda-grups", true),
      moduleItem("avaluacions-grup", "Avaluacions en codocència", "Comparteix quaderns, avaluacions i qualificacions.", "📊", "Grup de docents", "/avaluacions-grup", true),
      moduleItem("comunicacions", "Comunicacions", "Comunica't amb l'alumnat i les famílies del grup.", "✉️", "Comunicació"),
    ];
  }

  if (user.contextType === "PLATAFORMA") {
    return [
      moduleItem("plataforma", "Consola de plataforma", "Administra els centres de la plataforma.", "🛠️", "Plataforma", "/plataforma", true),
    ];
  }

  if (user.tipus === "DOCENT" || user.tipus === "SUPERADMIN") {
    const items: DashboardModule[] = [
      moduleItem("agenda", "Agenda i horaris", "Consulta classes, tasques i horaris.", "🗓️", "Agenda", "/agenda-horaris", true),
    ];
    items.push(moduleItem("missatges", "Comunicacions", "Comunica't amb l'alumnat i les famílies.", "✉️", "Comunicació"));
    if (user.hasGestion) {
      items.push(
        moduleItem("llista", "Passar llista", "Consulta els grups i registra l'assistència.", "✅", "Gestions acadèmiques"),
      );
      if (user.nivellDocent === "TUTOR") {
        items.push(moduleItem("tutoria", "Gestions de tutoria", "Fes seguiment del grup tutoritzat.", "👥", "Gestions acadèmiques"));
      }
      items.push(moduleItem("projectes", "Quaderns virtuals", "Gestiona els projectes i les situacions d'aprenentatge.", "📚", "Gestions acadèmiques"));
    }
    items.push(moduleItem("incidencies", "Incidències", "Consulta i comunica incidències del centre.", "⚠️", "Centre"));
    if (user.tipus === "SUPERADMIN" || user.nivellDocent === "ADMINISTRADOR") {
      items.push(moduleItem("administracio", "Administració", "Gestiona el centre, els usuaris i els mòduls.", "⚙️", "Centre", "/administracio", true));
    }
    return items;
  }

  if (user.tipus === "ALUMNE") {
    const items: DashboardModule[] = [
      moduleItem("agenda", "Agenda i horaris", "Consulta l'agenda i l'horari de classe.", "🗓️", "Agenda", "/agenda-horaris", true),
    ];
    if (user.hasGestion) {
      items.push(
        moduleItem("projectes", "Quaderns virtuals", "Consulta els projectes i les situacions d'aprenentatge.", "📚", "Gestions acadèmiques"),
        moduleItem("informes", "Informes i notes", "Consulta els informes i les qualificacions.", "📊", "Gestions acadèmiques"),
        moduleItem("matricula", "Matrícula", "Consulta la matrícula i les matèries.", "📝", "Gestions acadèmiques"),
      );
    }
    items.push(moduleItem("incidencies", "Incidències", "Comunica una incidència al centre.", "⚠️", "Centre"));
    return items;
  }

  if (user.tipus === "FAMILIA") {
    const items: DashboardModule[] = [];
    if (user.hasGestion) {
      items.push(
        moduleItem("projectes", "Quaderns virtuals", "Consulta els projectes i les situacions d'aprenentatge.", "📚", "Gestions acadèmiques"),
        moduleItem("informes", "Informes i notes", "Consulta els informes i les qualificacions.", "📊", "Gestions acadèmiques"),
        moduleItem("fitxa-alumne", "Fitxa de l'alumne", "Consulta la informació de l'alumne vinculat.", "🧒", "Alumnat"),
      );
    }
    items.push(
      moduleItem("missatges", "Comunicacions", "Comunica't amb el centre i el professorat.", "✉️", "Comunicació"),
      moduleItem("incidencies", "Incidències", "Comunica una incidència al centre.", "⚠️", "Centre"),
    );
    return items;
  }

  return [];
}

export function getVisibleDashboardIds(
  config: unknown,
  contextId: string,
): string[] | null {
  if (!config || typeof config !== "object" || Array.isArray(config)) return null;
  const selected = (config as Record<string, unknown>)[contextId];
  if (!Array.isArray(selected)) return null;
  return selected.filter((item): item is string => typeof item === "string");
}
