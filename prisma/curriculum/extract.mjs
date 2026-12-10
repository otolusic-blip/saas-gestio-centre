import { mkdir, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import * as cheerio from "cheerio";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";

const curriculumId = "CAT-LOMLOE-VIGENT";
const dataPath = resolve("prisma/curriculum/catalog.json");
const baseXtec = "https://xtec.gencat.cat";
const batxBase = "/ca/curriculum/batxillerat/curriculum-171-2022/";

const basicSources = [
  {
    etapa: "Primària",
    url: `${baseXtec}/ca/curriculum/primaria/curriculum-175-2022/`,
    nivells: [
      "1r Primària",
      "2n Primària",
      "3r Primària",
      "4t Primària",
      "5è Primària",
      "6è Primària",
    ],
  },
  {
    etapa: "ESO",
    url: `${baseXtec}/ca/curriculum/eso/curriculum-175-2022/`,
    nivells: ["1r ESO", "2n ESO", "3r ESO", "4t ESO"],
  },
];

const batxIndexUrls = [
  `${baseXtec}${batxBase}materies-comunes/`,
  `${baseXtec}${batxBase}materies-obligatories-de-modalitat/`,
  `${baseXtec}${batxBase}materies-de-modalitat/`,
  `${baseXtec}${batxBase}materies-optatives/`,
];

const infantDecreeUrl =
  "https://portaldogc.gencat.cat/utilsEADOP/PDF/8851/1955221.pdf";

function clean(value) {
  return value.replace(/\u00a0/g, " ").replace(/\s+/g, " ").trim();
}

function slug(value) {
  return clean(value)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

async function fetchText(url) {
  const response = await fetch(url, { signal: AbortSignal.timeout(45_000) });
  if (!response.ok) throw new Error(`No s'ha pogut descarregar ${url}: HTTP ${response.status}`);
  return response.text();
}

async function fetchPdfText(url) {
  const response = await fetch(url, { signal: AbortSignal.timeout(60_000) });
  if (!response.ok) throw new Error(`No s'ha pogut descarregar ${url}: HTTP ${response.status}`);
  const loadingTask = getDocument({
    data: new Uint8Array(await response.arrayBuffer()),
    standardFontDataUrl: new URL(
      "../../node_modules/pdfjs-dist/standard_fonts/",
      import.meta.url,
    ).toString(),
  });
  const document = await loadingTask.promise;
  const pages = [];
  for (let number = 1; number <= document.numPages; number += 1) {
    const page = await document.getPage(number);
    const content = await page.getTextContent();
    pages.push(content.items.map((item) => item.str).join(" "));
  }
  await loadingTask.destroy();
  return pages.join("\n").replace(/\s+/g, " ").trim();
}

function levelsForSubject(etapa, title, sourcePath = "") {
  if (etapa === "Primària") {
    return basicSources[0].nivells;
  }
  if (etapa === "ESO") {
    if (/\b4t\b|\(4t\)/i.test(title)) return ["4t ESO"];
    if (/\b1r\s*-\s*3r\b|\(1r-3r\)/i.test(title)) {
      return ["1r ESO", "2n ESO", "3r ESO"];
    }
    if ([
      "Cultura Científica",
      "Economia Bàsica",
      "Formació i Orientació Personal i Professional",
      "Llatí: Llengua i Cultura",
      "Filosofia",
      "Digitalització",
    ].includes(title)) {
      return ["4t ESO"];
    }
    return basicSources[1].nivells;
  }
  if (sourcePath.includes("materies-optatives")) {
    if (sourcePath.includes("primer-curs")) return ["1r Batxillerat"];
    if (sourcePath.includes("segon-curs")) return ["2n Batxillerat"];
  }
  const normalizedTitle = title.toLowerCase();
  if (["història", "història de la filosofia"].includes(normalizedTitle)) {
    return ["2n Batxillerat"];
  }
  if (normalizedTitle === "educació física" || normalizedTitle === "filosofia") {
    return ["1r Batxillerat"];
  }
  return ["1r Batxillerat", "2n Batxillerat"];
}

function splitSubjectTitles(etapa, title) {
  const cleaned = clean(title);
  if (cleaned.includes(";")) {
    return cleaned.split(";").map((nom) => ({ nom: clean(nom), suffix: "" }));
  }
  if (cleaned.startsWith("Aranès i Literatura a l’Aran")) {
    return [
      { nom: "Aranès i Literatura a l’Aran", suffix: "" },
      { nom: "Llengua Castellana i Literatura", suffix: "" },
      { nom: "Llengua Catalana i Literatura", suffix: "" },
    ];
  }
  if (
    etapa === "ESO" &&
    cleaned.startsWith("Educació Plàstica, Visual i Audiovisual")
  ) {
    return [
      { nom: "Educació Plàstica, Visual i Audiovisual", suffix: "1r-3r" },
      { nom: "Expressió Artística", suffix: "4t" },
    ];
  }
  return [{ nom: cleaned, suffix: "" }];
}

function curriculumType(etapa, title, category = "") {
  if (etapa === "Infantil") return "EIX";
  if (etapa === "Primària") return "AREA";
  if (category.includes("comunes")) return "COMUNA";
  if (category.includes("optatives")) return "OPTATIVA";
  if (category.includes("obligatories")) return "OBLIGATORIA_DE_MODALITAT";
  if (category.includes("materies-de-modalitat")) return "MATÈRIA_DE_MODALITAT";
  return "MATÈRIA";
}

function htmlCompetencies(section, $) {
  const competencies = [];
  const criteria = [];
  const markers = section.find("p").filter((_, element) =>
    /^Competència(?: específica)?\s+\d+$/i.test(clean($(element).text())),
  );

  markers.each((index, element) => {
    const marker = $(element);
    const number = clean(marker.text()).match(/\d+/)?.[0];
    if (!number) return;
    const description = clean(marker.next("p").text());
    if (!description) return;

    const code = `CE${number}`;
    competencies.push({ codi: code, descripcio: description, ordre: Number(number) });
    const table = section.find("table[summary]").filter((_, tableElement) =>
      new RegExp(`^Competència(?: específica)? ${number}$`, "i").test(
        clean($(tableElement).attr("summary") || ""),
      ),
    ).first();
    if (!table.length) return;

    const scopes = table.find("thead th").map((_, header) =>
      clean($(header).text()),
    ).get();
    table.find("tbody tr").each((_, row) => {
      $(row).find("td").each((cellIndex, cell) => {
        const scope = scopes[cellIndex] || "Segons la normativa";
        const paragraphs = $(cell).find("p").map((__, paragraph) =>
          clean($(paragraph).text()),
        ).get().filter(Boolean);
        const texts = paragraphs.length
          ? paragraphs
          : clean($(cell).text())
              .split(/(?=\b\d+\.\d+\s+)/)
              .map(clean)
              .filter(Boolean);
        for (const text of texts) {
          const criterion = text.match(/^(\d+(?:\.\d+)?)\s+([\s\S]+)$/);
          if (!criterion) continue;
          criteria.push({
            codi: criterion[1],
            descripcio: criterion[2],
            abastCurricular: scope,
            competenciaCodi: code,
            ordre: criteria.length,
          });
        }
      });
    });
  });
  return { competencies, criteria };
}

function htmlKnowledge(section, $) {
  const sabers = [];
  const markers = section.find("p").filter((_, element) =>
    /^Sabers(?:\s|$)/i.test(clean($(element).text())),
  );
  const seen = new Set();
  markers.each((_, element) => {
    const marker = $(element);
    let scope = "Etapa completa";
    let block = "Sabers";
    marker.nextAll().each((__, sibling) => {
      const node = $(sibling);
      const tag = (node.get(0)?.tagName || "").toLowerCase();
      const text = clean(node.text());
      if (!text) return;
      if (tag === "p") {
        if (/^(primer|segon|tercer|quart|cinquè|sisè|1r|2n|3r|4t)/i.test(text)) {
          scope = text;
          return;
        }
        if (/^(sentit|comunicació|educació|resolució|vida activa|valors|les llengües|context|gèneres)/i.test(text) && text.length < 120) {
          block = text;
          return;
        }
        if (/^(els sabers|per tal de facilitar|les situacions d’aprenentatge)/i.test(text)) return;
        if (text.length > 35) {
          const key = `${scope}\u0000${block}\u0000${text}`;
          if (!seen.has(key)) {
            seen.add(key);
            sabers.push({
              bloc: block,
              descripcio: text,
              abastCurricular: scope,
              ordre: sabers.length,
            });
          }
        }
        return;
      }
      if (tag === "ul" || tag === "ol") {
        node.find("li").each((___, item) => {
          const description = clean($(item).text());
          const key = `${scope}\u0000${block}\u0000${description}`;
          if (description && !seen.has(key)) {
            seen.add(key);
            sabers.push({
              bloc: block,
              descripcio: description,
              abastCurricular: scope,
              ordre: sabers.length,
            });
          }
        });
      }
    });
  });
  return sabers;
}

function parsePdfCurriculum(text) {
  const competencies = [];
  const competencyPattern =
    /Competència(?: específica)?\s+(\d+)\.?\s+([\s\S]*?)(?=Criteris d['’]avaluació|Competència(?: específica)?\s+\d+|Sabers|$)/gi;
  for (const match of text.matchAll(competencyPattern)) {
    const description = clean(match[2]);
    if (!description) continue;
    const code = `CE${match[1]}`;
    if (!competencies.some((item) => item.codi === code)) {
      competencies.push({
        codi: code,
        descripcio: description,
        ordre: Number(match[1]),
      });
    }
  }

  const saberStart = text.lastIndexOf("Sabers");
  const saberText = saberStart >= 0 ? clean(text.slice(saberStart + "Sabers".length)) : "";
  const sabers = saberText
    ? [{
        bloc: "Sabers",
        descripcio: saberText,
        abastCurricular: "Segons la normativa de l’etapa",
        ordre: 0,
      }]
    : [];
  return { competencies, criteria: [], sabers };
}

function parseInfantSabers(text) {
  const start = text.indexOf("Sabers");
  if (start < 0) return [];

  const section = text.slice(start + "Sabers".length);
  const cycles = [...section.matchAll(/\b(Primer|Segon) cicle\b/g)];
  const block = clean(section.slice(0, cycles[0]?.index ?? 0)) || "Sabers";
  const sabers = [];

  for (let index = 0; index < cycles.length; index += 1) {
    const cycle = cycles[index];
    const end = cycles[index + 1]?.index ?? section.length;
    const content = section.slice(cycle.index + cycle[0].length, end);
    for (const description of content
      .split(/\s+-\s+/)
      .map(clean)
      .filter((item) => item.length > 10 && !/^(?:DL B|ISSN|Núm\.|CVE-DOGC|https?:)/i.test(item))) {
      sabers.push({
        bloc: block,
        descripcio: description,
        abastCurricular: `${cycle[1]} cicle`,
        ordre: sabers.length,
      });
    }
  }
  return sabers;
}

function addSubject(subjects, {
  etapa,
  name,
  levels,
  scope,
  type,
  sourceUrl,
  content,
  competencies,
  criteria,
  sabers,
}) {
  const code = `CAT-${slug(etapa)}-${slug(type)}-${slug(name)}`;
  const existing = subjects.find((item) => item.codi === code);
  if (existing) {
    existing.nivells = [...new Set([...existing.nivells, ...levels])];
    if (competencies.length > existing.competencies.length) {
      existing.competencies = competencies.map((item) => ({
        id: `${code}:${item.codi}`,
        ...item,
      }));
    }
    if (criteria.length > existing.criteris.length) {
      const competencyIds = new Map(
        existing.competencies.map((item) => [item.codi, item.id]),
      );
      existing.criteris = criteria.map((item, index) => ({
        id: `${code}:CR:${index + 1}`,
        ...item,
        competenciaEspecificaId: item.competenciaCodi
          ? competencyIds.get(item.competenciaCodi) || null
          : null,
      }));
    }
    if (sabers.length > existing.sabers.length) {
      existing.sabers = sabers.map((item, index) => ({
        id: `${code}:SB:${index + 1}`,
        ...item,
      }));
    }
    if (content.length > existing.contingutOficial.length) {
      existing.contingutOficial = content;
      existing.fontUrl = sourceUrl;
    }
    return;
  }
  const competencyIds = new Map(
    competencies.map((item) => [item.codi, `${code}:${item.codi}`]),
  );
  subjects.push({
    id: code,
    codi: code,
    codiOficial: null,
    nom: name,
    etapa,
    nivells: levels,
    abastCurricular: scope,
    tipus: type,
    marcCurricularId: curriculumId,
    fontUrl: sourceUrl,
    contingutOficial: content,
    ordre: subjects.length,
    competencies: competencies.map((item) => ({
      id: competencyIds.get(item.codi),
      ...item,
    })),
    criteris: criteria.map((item, index) => ({
      id: `${code}:CR:${index + 1}`,
      ...item,
      competenciaEspecificaId: item.competenciaCodi
        ? competencyIds.get(item.competenciaCodi) || null
        : null,
    })),
    sabers: sabers.map((item, index) => ({
      id: `${code}:SB:${index + 1}`,
      ...item,
    })),
  });
}

function levelsForBasicSubject(etapa, title) {
  const titleLower = title.toLocaleLowerCase("ca");
  if (etapa === "Primària") return basicSources[0].nivells;
  if (titleLower.includes("1r-3r") || titleLower.includes("(1r-3r)")) {
    return ["1r ESO", "2n ESO", "3r ESO"];
  }
  if (titleLower.includes("(4t)") || titleLower.includes(" (4t)")) return ["4t ESO"];
  if ([
    "cultura científica",
    "economia bàsica",
    "formació i orientació personal i professional",
    "llatí: llengua i cultura",
    "filosofia",
    "digitalització",
  ].includes(titleLower)) {
    return ["4t ESO"];
  }
  return basicSources[1].nivells;
}

async function collectBasicCatalog(subjects) {
  for (const source of basicSources) {
    const $ = cheerio.load(await fetchText(source.url));
    const panels = $(".panel").filter((_, element) =>
      $(element).find(".panel-heading h2").length > 0,
    );
    if (!panels.length) throw new Error(`No s'han trobat matèries a ${source.url}`);

    for (const element of panels.toArray()) {
      const panel = $(element);
      const title = clean(panel.find(".panel-heading h2").first().text());
      const section = panel.find(".panel-collapse").first();
      let content = clean(section.text());
      if (!title || !content) continue;
      const sourceLink = section.find('a[href$=".pdf"]').first().attr("href");
      const sourceUrl = sourceLink
        ? new URL(sourceLink, baseXtec).toString()
        : source.url;
      const parsed = htmlCompetencies(section, $);
      let sabers = htmlKnowledge(section, $);
      if (sourceLink && (!parsed.competencies.length || !sabers.length)) {
        const pdfText = await fetchPdfText(sourceUrl);
        const parsedPdf = parsePdfCurriculum(pdfText);
        if (parsedPdf.competencies.length > parsed.competencies.length) {
          parsed.competencies = parsedPdf.competencies;
        }
        if (parsedPdf.sabers.length > sabers.length) sabers = parsedPdf.sabers;
        if (pdfText.length > content.length) content = pdfText;
      }

      for (const entry of splitSubjectTitles(source.etapa, title)) {
        const levels = entry.suffix
          ? source.etapa === "ESO" && entry.suffix === "4t"
            ? ["4t ESO"]
            : ["1r ESO", "2n ESO", "3r ESO"]
          : levelsForBasicSubject(source.etapa, title);
        addSubject(subjects, {
          etapa: source.etapa,
          name: entry.nom,
          levels,
          scope: entry.suffix || "Etapa completa",
          type: curriculumType(source.etapa, title),
          sourceUrl,
          content,
          competencies: parsed.competencies,
          criteria: parsed.criteria,
          sabers,
        });
      }
    }
  }
}

function categoryFromPath(path) {
  const index = path.indexOf("materies-");
  return index < 0 ? "" : path.slice(index);
}

async function collectBatxPages() {
  const pending = [...batxIndexUrls];
  const visited = new Set();
  const pages = [];
  while (pending.length) {
    const url = pending.shift();
    if (visited.has(url)) continue;
    visited.add(url);
    if (visited.size > 80) throw new Error("El rastreig de pàgines de batxillerat ha superat el límit.");
    const $ = cheerio.load(await fetchText(url));
    pages.push({ url, $, path: new URL(url).pathname });
    $('a[href]').each((_, element) => {
      const href = $(element).attr("href");
      if (!href || !href.startsWith(batxBase) || href.toLowerCase().endsWith(".pdf")) return;
      const childUrl = new URL(href, baseXtec);
      childUrl.hash = "";
      const childPath = childUrl.toString();
      if (!visited.has(childPath)) pending.push(childPath);
    });
  }
  return pages;
}

async function collectBatxCatalog(subjects) {
  const pages = await collectBatxPages();
  const pdfLinks = new Map();
  for (const page of pages) {
    const panels = page.$(".panel").filter((_, element) =>
      page.$(element).find(".panel-heading h2").length > 0,
    );
    panels.each((_, element) => {
      const panel = page.$(element);
      const title = clean(panel.find(".panel-heading h2").first().text());
      const section = panel.find(".panel-collapse").first();
      const content = clean(section.text());
      if (!title || !content) return;
      const sourceLink = section.find('a[href$=".pdf"]').first().attr("href");
      const sourceUrl = sourceLink
        ? new URL(sourceLink, page.url).toString()
        : page.url;
      const parsed = htmlCompetencies(section, page.$);
      const sabers = htmlKnowledge(section, page.$);
      const category = categoryFromPath(page.path);
      for (const entry of splitSubjectTitles("Batxillerat", title)) {
        addSubject(subjects, {
          etapa: "Batxillerat",
          name: entry.nom,
          levels: levelsForSubject("Batxillerat", entry.nom, category),
          scope: category || "Etapa completa",
          type: curriculumType("Batxillerat", entry.nom, category),
          sourceUrl,
          content,
          competencies: parsed.competencies,
          criteria: parsed.criteria,
          sabers,
        });
      }
    });

    page.$('a[href$=".pdf"]').each((_, element) => {
      const href = page.$(element).attr("href");
      const name = clean(page.$(element).text());
      if (!href || !name || !href.includes("curriculum-171-2022")) return;
      if (
        /pla de suport individualitzat|proposta de programació/i.test(name) ||
        /Models-PI|Programacio_SA_ODS/i.test(href)
      ) return;
      const url = new URL(href, page.url).toString();
      if (!pdfLinks.has(url)) {
        pdfLinks.set(url, {
          name,
          category: categoryFromPath(page.path),
          sourcePage: page.url,
        });
      }
    });
  }

  for (const [url, metadata] of pdfLinks) {
    const text = await fetchPdfText(url);
    const parsed = parsePdfCurriculum(text);
    const names = splitSubjectTitles("Batxillerat", metadata.name);
    for (const entry of names) {
      const category = metadata.category;
      addSubject(subjects, {
        etapa: "Batxillerat",
        name: entry.nom,
        levels: levelsForSubject("Batxillerat", entry.nom, category),
        scope: category || "Etapa completa",
        type: curriculumType("Batxillerat", entry.nom, category),
        sourceUrl: url,
        content: text,
        competencies: parsed.competencies,
        criteria: parsed.criteria,
        sabers: parsed.sabers,
      });
    }
  }
}

async function collectInfantCatalog(subjects) {
  const text = await fetchPdfText(infantDecreeUrl);
  const start = text.indexOf("Annex 2 Eixos de desenvolupament i aprenentatge");
  const end = text.indexOf("Annex 3", start);
  if (start < 0 || end < 0) {
    throw new Error("No s'han pogut identificar els annexos curriculars del Decret 21/2023.");
  }
  const annex = text.slice(start, end);
  const axes = [
    "Un infant que creix amb autonomia i confiança",
    "Un infant que es comunica amb diferents llenguatges",
    "Un infant que descobreix l'entorn amb curiositat",
    "Un infant que forma part de la diversitat del món",
  ];
  for (let index = 0; index < axes.length; index += 1) {
    const code = index + 1;
    const marker = `Eix ${code}. ${axes[index]}`;
    const axisStart = annex.indexOf(marker);
    if (axisStart < 0) {
      throw new Error(`No s'ha trobat l'eix curricular ${code} al Decret 21/2023.`);
    }
    const nextAxis = annex.indexOf(`Eix ${code + 1}.`, axisStart + marker.length);
    const axisText = clean(annex.slice(axisStart, nextAxis < 0 ? annex.length : nextAxis));
    const parsed = parsePdfCurriculum(axisText);
    parsed.sabers = parseInfantSabers(axisText);
    const codeInternal = `CAT-INFANTIL-EIX-${code}`;
    const competencyIds = new Map(
      parsed.competencies.map((item) => [item.codi, `${codeInternal}:${item.codi}`]),
    );
    const subject = {
      id: codeInternal,
      codi: codeInternal,
      codiOficial: null,
      nom: marker,
      etapa: "Infantil",
      nivells: ["I3", "I4", "I5"],
      abastCurricular: "Etapa completa; sabers diferenciats per cicle",
      tipus: "EIX",
      marcCurricularId: curriculumId,
      fontUrl: infantDecreeUrl,
      contingutOficial: axisText,
      ordre: subjects.length,
      competencies: parsed.competencies.map((item) => ({
        id: competencyIds.get(item.codi),
        ...item,
      })),
      criteris: parsed.criteria.map((item, criterionIndex) => ({
        id: `${codeInternal}:CR:${criterionIndex + 1}`,
        ...item,
        competenciaEspecificaId: item.competenciaCodi
          ? competencyIds.get(item.competenciaCodi) || null
          : null,
      })),
      sabers: parsed.sabers.map((item, saberIndex) => ({
        id: `${codeInternal}:SB:${saberIndex + 1}`,
        ...item,
      })),
    };
    subjects.push(subject);
  }
}

const subjects = [];
await collectInfantCatalog(subjects);
await collectBasicCatalog(subjects);
await collectBatxCatalog(subjects);

const uniqueSubjects = [...new Map(subjects.map((subject) => [subject.codi, subject])).values()];
const summary = Object.fromEntries(
  ["Infantil", "Primària", "ESO", "Batxillerat"].map((etapa) => {
    const records = uniqueSubjects.filter((subject) => subject.etapa === etapa);
    return [etapa, {
      materies: records.length,
      competencies: records.reduce((sum, item) => sum + item.competencies.length, 0),
      criteria: records.reduce((sum, item) => sum + item.criteris.length, 0),
      sabers: records.reduce((sum, item) => sum + item.sabers.length, 0),
    }];
  }),
);
for (const [etapa, stats] of Object.entries(summary)) {
  if (!stats.materies || !stats.competencies || !stats.sabers) {
    throw new Error(`Cobertura curricular incompleta per a ${etapa}: ${JSON.stringify(stats)}`);
  }
}
if (uniqueSubjects.some((subject) =>
  /pla de suport individualitzat|proposta de programació/i.test(subject.nom)
)) {
  throw new Error("S'ha detectat un document de suport que no és una matèria curricular.");
}

await mkdir(dirname(dataPath), { recursive: true });
await writeFile(
  dataPath,
  `${JSON.stringify({ curriculumId, extractedAt: new Date().toISOString(), summary, subjects: uniqueSubjects }, null, 2)}\n`,
);
console.log(JSON.stringify({ dataPath, summary }, null, 2));
