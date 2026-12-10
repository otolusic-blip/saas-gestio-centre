export interface CsvRecord {
  line: number;
  values: Record<string, string>;
}

export interface ParsedCsv {
  headers: string[];
  records: CsvRecord[];
}

function normalizeHeader(value: string) {
  return value
    .trim()
    .toLocaleLowerCase("ca")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]/g, "");
}

function detectDelimiter(input: string) {
  const counts = new Map([[",", 0], [";", 0], ["\t", 0]]);
  let quoted = false;
  for (let index = 0; index < input.length; index += 1) {
    const character = input[index];
    if (character === '"') {
      if (quoted && input[index + 1] === '"') {
        index += 1;
      } else {
        quoted = !quoted;
      }
    } else if (!quoted && (character === "\n" || character === "\r")) {
      break;
    } else if (!quoted && counts.has(character)) {
      counts.set(character, (counts.get(character) || 0) + 1);
    }
  }

  return [...counts].sort((a, b) => b[1] - a[1])[0][1] > 0
    ? [...counts].sort((a, b) => b[1] - a[1])[0][0]
    : ",";
}

export function decodeCsv(bytes: Uint8Array) {
  if (bytes[0] === 0xff && bytes[1] === 0xfe) {
    return new TextDecoder("utf-16le").decode(bytes.slice(2));
  }
  if (bytes[0] === 0xfe && bytes[1] === 0xff) {
    return new TextDecoder("utf-16be").decode(bytes.slice(2));
  }
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder("windows-1252").decode(bytes);
  }
}

export function parseCsv(input: string): ParsedCsv {
  const text = input.startsWith("\uFEFF") ? input.slice(1) : input;
  const delimiter = detectDelimiter(text);
  const matrix: { line: number; cells: string[] }[] = [];
  let cells: string[] = [];
  let cell = "";
  let quoted = false;
  let line = 1;
  let rowLine = 1;

  for (let index = 0; index < text.length; index += 1) {
    const character = text[index];

    if (quoted) {
      if (character === '"') {
        if (text[index + 1] === '"') {
          cell += '"';
          index += 1;
        } else {
          quoted = false;
        }
      } else {
        cell += character;
        if (character === "\n") line += 1;
      }
      continue;
    }

    if (character === '"' && cell.length === 0) {
      quoted = true;
    } else if (character === delimiter) {
      cells.push(cell);
      cell = "";
    } else if (character === "\n" || character === "\r") {
      cells.push(cell);
      cell = "";
      if (cells.some((value) => value.trim() !== "")) {
        matrix.push({ line: rowLine, cells });
      }
      cells = [];
      if (character === "\r" && text[index + 1] === "\n") index += 1;
      line += 1;
      rowLine = line;
    } else {
      cell += character;
    }
  }

  if (quoted) {
    throw new Error(`CSV invàlid: cometes sense tancar a la línia ${rowLine}.`);
  }

  cells.push(cell);
  if (cells.some((value) => value.trim() !== "")) {
    matrix.push({ line: rowLine, cells });
  }

  if (matrix.length === 0) {
    throw new Error("El fitxer CSV és buit.");
  }

  const headers = matrix[0].cells.map(normalizeHeader);
  if (headers.some((header) => !header)) {
    throw new Error("La capçalera del CSV conté columnes sense nom.");
  }
  if (new Set(headers).size !== headers.length) {
    throw new Error("La capçalera del CSV conté noms de columna repetits.");
  }

  const records = matrix.slice(1).map(({ line: recordLine, cells: row }) => {
    if (row.length !== headers.length) {
      throw new Error(
        `CSV invàlid a la línia ${recordLine}: s'esperaven ${headers.length} columnes i n'hi ha ${row.length}.`
      );
    }

    return {
      line: recordLine,
      values: Object.fromEntries(
        headers.map((header, index) => [header, row[index].trim()])
      ),
    };
  });

  return { headers, records };
}
