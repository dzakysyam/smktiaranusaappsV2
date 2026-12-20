export type SqlValue = string | number | null;
export type SqlRow = Record<string, SqlValue>;

function unescapeChar(ch: string): string {
  switch (ch) {
    case "n":
      return "\n";
    case "r":
      return "\r";
    case "t":
      return "\t";
    case "0":
      return "\0";
    case "b":
      return "\b";
    case "Z":
      return "\x1a";
    default:
      return ch;
  }
}

function skipWhitespaceAndComments(sql: string, pos: number): number {
  const len = sql.length;
  let i = pos;
  while (i < len) {
    const ch = sql[i]!;
    if (ch === " " || ch === "\t" || ch === "\n" || ch === "\r") {
      i++;
      continue;
    }
    if (ch === "-" && sql[i + 1] === "-") {
      const nl = sql.indexOf("\n", i + 2);
      i = nl === -1 ? len : nl + 1;
      continue;
    }
    if (ch === "#") {
      const nl = sql.indexOf("\n", i + 1);
      i = nl === -1 ? len : nl + 1;
      continue;
    }
    if (ch === "/" && sql[i + 1] === "*") {
      const end = sql.indexOf("*/", i + 2);
      i = end === -1 ? len : end + 2;
      continue;
    }
    break;
  }
  return i;
}

function readIdentifier(sql: string, pos: number): { name: string; next: number } | null {
  let i = skipWhitespaceAndComments(sql, pos);
  if (i >= sql.length) return null;
  if (sql[i] === "`" || sql[i] === '"') {
    const quote = sql[i]!;
    i++;
    let out = "";
    while (i < sql.length) {
      const ch = sql[i]!;
      if (ch === quote) {
        if (sql[i + 1] === quote) {
          out += quote;
          i += 2;
          continue;
        }
        return { name: out, next: i + 1 };
      }
      out += ch;
      i++;
    }
    return null;
  }
  const start = i;
  while (i < sql.length && /[A-Za-z0-9_$]/.test(sql[i]!)) i++;
  if (i === start) return null;
  return { name: sql.slice(start, i), next: i };
}

function parseCreateTableColumns(sql: string): Map<string, string[]> {
  const map = new Map<string, string[]>();
  const re = /CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?`?([A-Za-z0-9_]+)`?\s*\(([\s\S]*?)\)\s*(?:ENGINE|;)/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(sql)) !== null) {
    const table = m[1]!;
    const body = m[2]!;
    const cols: string[] = [];
    for (const line of body.split(/\r?\n/)) {
      const trimmed = line.trim();
      const colMatch = /^`([A-Za-z0-9_]+)`\s+/.exec(trimmed);
      if (colMatch) cols.push(colMatch[1]!);
    }
    if (cols.length > 0) map.set(table, cols);
  }
  return map;
}

function parseSqlToken(sql: string, pos: number): { value: SqlValue; next: number } {
  let i = skipWhitespaceAndComments(sql, pos);
  if (sql[i] === "'") {
    i++;
    let out = "";
    while (i < sql.length) {
      const ch = sql[i]!;
      if (ch === "\\") {
        const nextCh = sql[i + 1];
        if (nextCh === undefined) {
          i++;
          break;
        }
        out += unescapeChar(nextCh);
        i += 2;
        continue;
      }
      if (ch === "'") {
        if (sql[i + 1] === "'") {
          out += "'";
          i += 2;
          continue;
        }
        i++;
        break;
      }
      out += ch;
      i++;
    }
    return { value: out, next: i };
  }

  const start = i;
  while (i < sql.length && sql[i] !== "," && sql[i] !== ")") i++;
  const raw = sql.slice(start, i).trim();
  if (/^null$/i.test(raw) || raw === "") {
    return { value: null, next: i };
  }
  if (/^-?\d+(?:\.\d+)?$/.test(raw)) {
    const num = Number(raw);
    if (Number.isFinite(num)) return { value: num, next: i };
  }
  return { value: raw, next: i };
}

function parseTuple(sql: string, pos: number): { values: SqlValue[]; next: number } | null {
  let i = skipWhitespaceAndComments(sql, pos);
  if (sql[i] !== "(") return null;
  i++;
  const values: SqlValue[] = [];
  while (i < sql.length) {
    i = skipWhitespaceAndComments(sql, i);
    if (sql[i] === ")") {
      return { values, next: i + 1 };
    }
    const tok = parseSqlToken(sql, i);
    values.push(tok.value);
    i = skipWhitespaceAndComments(sql, tok.next);
    if (sql[i] === ",") {
      i++;
      continue;
    }
    if (sql[i] === ")") {
      return { values, next: i + 1 };
    }
    break;
  }
  return null;
}

/**
 * Membaca pernyataan INSERT dari dump MySQL/phpMyAdmin menjadi Map<namaTabel, baris[]>.
 * Menangani escape backslash (`\'`, `\\`), kutip ganda (`''`), NULL, angka, serta tanda `;` di dalam string.
 */
export function bacaDump(sql: string, tabelFilter?: readonly string[]): Map<string, SqlRow[]> {
  const hasil = new Map<string, SqlRow[]>();
  const want = tabelFilter ? new Set(tabelFilter.map((t) => t.toLowerCase())) : null;
  const schemaCols = parseCreateTableColumns(sql);

  const insertRe = /\bINSERT\s+(?:IGNORE\s+)?INTO\s+/gi;
  let match: RegExpExecArray | null;
  let cursor = 0;

  while ((match = insertRe.exec(sql)) !== null) {
    if (match.index < cursor) continue;
    const tbl = readIdentifier(sql, match.index + match[0].length);
    if (!tbl) continue;

    const tableName = tbl.name;
    const tableKey = tableName.toLowerCase();
    let i = skipWhitespaceAndComments(sql, tbl.next);

    let columns: string[] | null = null;
    if (sql[i] === "(") {
      i++;
      columns = [];
      while (i < sql.length) {
        i = skipWhitespaceAndComments(sql, i);
        if (sql[i] === ")") {
          i++;
          break;
        }
        const col = readIdentifier(sql, i);
        if (!col) break;
        columns.push(col.name);
        i = skipWhitespaceAndComments(sql, col.next);
        if (sql[i] === ",") {
          i++;
          continue;
        }
        if (sql[i] === ")") {
          i++;
          break;
        }
        break;
      }
      i = skipWhitespaceAndComments(sql, i);
    }

    const valuesSlice = sql.slice(i, i + 6);
    if (!/^values$/i.test(valuesSlice)) {
      continue;
    }
    i += 6;

    const colNames = columns ?? schemaCols.get(tableName) ?? [];
    const include = !want || want.has(tableKey);
    const rows = include ? (hasil.get(tableName) ?? []) : null;

    while (i < sql.length) {
      i = skipWhitespaceAndComments(sql, i);
      if (sql[i] === ";") {
        i++;
        break;
      }
      const tuple = parseTuple(sql, i);
      if (!tuple) break;
      i = skipWhitespaceAndComments(sql, tuple.next);
      if (rows) {
        const row: SqlRow = {};
        for (let c = 0; c < tuple.values.length; c++) {
          const key = colNames[c] ?? `col_${c}`;
          row[key] = tuple.values[c] ?? null;
        }
        rows.push(row);
      }
      if (sql[i] === ",") {
        i++;
        continue;
      }
      if (sql[i] === ";") {
        i++;
        break;
      }
      break;
    }

    if (rows && !hasil.has(tableName)) {
      hasil.set(tableName, rows);
    }
    cursor = i;
    insertRe.lastIndex = i;
  }

  return hasil;
}
