export interface CsvPreview {
  fields: string[];
  records: Record<string, string>[];
}

const DELIMITERS = [",", ";", "\t"] as const;

function firstLine(text: string): string {
  const index = text.indexOf("\n");
  return index === -1 ? text : text.slice(0, index);
}

function detectDelimiter(text: string): string {
  const line = firstLine(text);
  let best: string = ",";
  let bestCount = -1;

  for (const delimiter of DELIMITERS) {
    let count = 0;
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const char = line[i];
      if (char === '"') {
        if (inQuotes && line[i + 1] === '"') {
          i++;
          continue;
        }
        inQuotes = !inQuotes;
      } else if (char === delimiter && !inQuotes) {
        count++;
      }
    }
    if (count > bestCount) {
      bestCount = count;
      best = delimiter;
    }
  }

  return best;
}

/** Parses a CSV header and up to `limit` data rows without extra dependencies. */
export function parseCsvPreview(text: string, limit: number): CsvPreview {
  if (!text) return { fields: [], records: [] };

  const delimiter = detectDelimiter(text);
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;

  const pushField = () => {
    row.push(field);
    field = "";
  };
  const pushRow = () => {
    pushField();
    rows.push(row);
    row = [];
  };

  for (let i = 0; i < text.length; i++) {
    const char = text[i];

    if (inQuotes) {
      if (char === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += char;
      }
      continue;
    }

    if (char === '"' && field.length === 0) {
      inQuotes = true;
    } else if (char === delimiter) {
      pushField();
    } else if (char === "\n") {
      pushRow();
      if (rows.length > limit) break;
    } else if (char !== "\r") {
      field += char;
    }
  }

  if (rows.length <= limit && (field.length > 0 || row.length > 0)) {
    pushRow();
  }

  if (rows.length === 0) return { fields: [], records: [] };

  const fields = rows[0].map((name, index) => {
    const trimmed = name.trim();
    return trimmed.length > 0 ? trimmed : `columna_${index + 1}`;
  });

  const records: Record<string, string>[] = [];
  for (let r = 1; r < rows.length && records.length < limit; r++) {
    const values = rows[r];
    if (values.length === 1 && values[0] === "") continue;

    const record: Record<string, string> = {};
    fields.forEach((name, index) => {
      record[name] = values[index] ?? "";
    });
    records.push(record);
  }

  return { fields, records };
}
