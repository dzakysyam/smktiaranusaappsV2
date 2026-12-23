/**
 * Parser dan generator template CSV (kompatibel Microsoft Excel UTF-8 BOM)
 * untuk impor data Siswa, Petugas/Guru, dan Kelas tanpa data sintetis/demo.
 */

export type JenisTemplateCsv = "siswa" | "petugas" | "kelas";

export type BarisSiswaCsv = {
  nis: string;
  nama: string;
  jenisKelamin: "L" | "P" | null;
  kelasNama: string | null;
  status: "AKTIF" | "LULUS" | "KELUAR";
};

export type BarisPetugasCsv = {
  username: string;
  nama: string;
  admin: boolean;
  piket: boolean;
  sekretarisKelasNama: string | null;
  aktif: boolean;
};

export type BarisKelasCsv = {
  nama: string;
  waliUsername: string | null;
  aktif: boolean;
};

const TEMPLATES: Record<JenisTemplateCsv, { filename: string; header: string }> = {
  siswa: {
    filename: "template-impor-siswa-presta.csv",
    header: "NIS;Nama Lengkap;Jenis Kelamin (L/P);Kelas;Status (AKTIF/LULUS/KELUAR)\r\n",
  },
  petugas: {
    filename: "template-impor-petugas-presta.csv",
    header: "Username Humanis;Nama Lengkap;Peran (ADMIN/PIKET/SEKRETARIS/GURU);Sekretaris Kelas;Aktif (YA/TIDAK)\r\n",
  },
  kelas: {
    filename: "template-impor-kelas-presta.csv",
    header: "Nama Kelas;Username Wali Kelas;Aktif (YA/TIDAK)\r\n",
  },
};

export function buatTemplateCsv(jenis: JenisTemplateCsv): { filename: string; content: string } {
  const def = TEMPLATES[jenis];
  return {
    filename: def.filename,
    content: `\uFEFF${def.header}`,
  };
}

function splitCsvLine(line: string, delimiter: string): string[] {
  const cells: string[] = [];
  let cur = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]!;
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      cells.push(cur.trim());
      cur = "";
    } else {
      cur += ch;
    }
  }
  cells.push(cur.trim());
  return cells;
}

function normHeader(h: string): string {
  return h
    .replace(/^\uFEFF/, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_|_$/g, "");
}

export function parseCsvTabel(rawText: string): { headers: string[]; rows: Record<string, string>[] } {
  const clean = rawText.replace(/^\uFEFF/, "").replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  const lines = clean.split("\n").filter((l) => l.trim().length > 0);
  if (lines.length === 0) return { headers: [], rows: [] };
  const first = lines[0]!;
  const semi = (first.match(/;/g) ?? []).length;
  const comma = (first.match(/,/g) ?? []).length;
  const tab = (first.match(/\t/g) ?? []).length;
  const delimiter = tab >= semi && tab > comma ? "\t" : semi >= comma ? ";" : ",";

  const headers = splitCsvLine(first, delimiter).map(normHeader);
  const rows: Record<string, string>[] = [];
  for (let i = 1; i < lines.length; i++) {
    const vals = splitCsvLine(lines[i]!, delimiter);
    if (vals.every((v) => !v)) continue;
    const obj: Record<string, string> = {};
    for (let c = 0; c < headers.length; c++) {
      const key = headers[c];
      if (key) obj[key] = vals[c] ?? "";
    }
    rows.push(obj);
  }
  return { headers, rows };
}

function pickField(row: Record<string, string>, keys: readonly string[]): string {
  for (const k of keys) {
    if (row[k] !== undefined && row[k] !== "") return row[k]!;
  }
  // Cocokkan per kata utuh agar "nis" tidak menangkap kolom "jenis_kelamin".
  for (const [k, v] of Object.entries(row)) {
    if (v && keys.some((target) => k === target || k.split("_").includes(target) || (target.includes("_") && k.includes(target)))) return v;
  }
  return "";
}

function mapJk(raw: string): "L" | "P" | null {
  const s = raw.trim().toUpperCase();
  if (s === "L" || s.startsWith("LAKI")) return "L";
  if (s === "P" || s.startsWith("PEREMPUAN")) return "P";
  return null;
}

function mapStatusSiswa(raw: string): "AKTIF" | "LULUS" | "KELUAR" {
  const s = raw.trim().toUpperCase();
  if (s === "LULUS") return "LULUS";
  if (s === "KELUAR" || s === "NONAKTIF" || s === "PINDAH") return "KELUAR";
  return "AKTIF";
}

function mapBoolYa(raw: string, fallback = true): boolean {
  const s = raw.trim().toLowerCase();
  if (!s) return fallback;
  if (/^(0|false|tidak|no|nonaktif|n)$/.test(s)) return false;
  return true;
}

export function rencanakanImporSiswaCsv(rawText: string): {
  baris: BarisSiswaCsv[];
  kelasUnik: string[];
  peringatan: string[];
} {
  const { rows } = parseCsvTabel(rawText);
  const baris: BarisSiswaCsv[] = [];
  const kelasSet = new Set<string>();
  const seenNis = new Set<string>();
  const peringatan: string[] = [];

  rows.forEach((row, idx) => {
    const lineNo = idx + 2;
    const nis = (row.nis ?? row.nomor_induk_siswa ?? row.no_induk_siswa ?? pickField(row, ["nis"])).trim();
    const nama = pickField(row, ["nama_lengkap", "nama_siswa", "nama"]).replace(/\s+/g, " ");
    const jkRaw = pickField(row, ["jenis_kelamin", "jk", "gender"]);
    const kelasRaw = pickField(row, ["kelas", "nama_kelas", "rombel"]).replace(/\s+/g, " ").toUpperCase();
    const statusRaw = pickField(row, ["status"]);

    if (!nis || !nama) {
      peringatan.push(`Baris ${lineNo}: dilewati karena NIS atau Nama kosong.`);
      return;
    }
    if (!/^[0-9A-Za-z.\-/]{3,25}$/.test(nis)) {
      peringatan.push(`Baris ${lineNo} (${nis}): format NIS tidak valid (3-25 karakter).`);
      return;
    }
    if (seenNis.has(nis)) {
      peringatan.push(`Baris ${lineNo} (${nis}): duplikat di berkas CSV, memakai entri pertama.`);
      return;
    }
    seenNis.add(nis);
    if (kelasRaw) kelasSet.add(kelasRaw);
    baris.push({
      nis,
      nama,
      jenisKelamin: mapJk(jkRaw),
      kelasNama: kelasRaw || null,
      status: mapStatusSiswa(statusRaw),
    });
  });

  return { baris, kelasUnik: Array.from(kelasSet).sort(), peringatan };
}

export function rencanakanImporPetugasCsv(rawText: string): {
  baris: BarisPetugasCsv[];
  peringatan: string[];
} {
  const { rows } = parseCsvTabel(rawText);
  const baris: BarisPetugasCsv[] = [];
  const seen = new Set<string>();
  const peringatan: string[] = [];

  rows.forEach((row, idx) => {
    const lineNo = idx + 2;
    const username = pickField(row, ["username_humanis", "username", "nama_pengguna"]).toLowerCase();
    const nama = pickField(row, ["nama_lengkap", "nama"]).replace(/\s+/g, " ");
    const peranRaw = pickField(row, ["peran", "role", "tugas"]).toLowerCase();
    const sekreKelas = pickField(row, ["sekretaris_kelas", "kelas"]).replace(/\s+/g, " ").toUpperCase();
    const aktifRaw = pickField(row, ["aktif", "status"]);

    if (!username || !nama) {
      peringatan.push(`Baris ${lineNo}: dilewati karena Username atau Nama kosong.`);
      return;
    }
    if (!/^[a-z0-9._@-]{3,80}$/.test(username)) {
      peringatan.push(`Baris ${lineNo} (${username}): username tidak valid.`);
      return;
    }
    if (seen.has(username)) {
      peringatan.push(`Baris ${lineNo} (${username}): duplikat di CSV, dilewati.`);
      return;
    }
    seen.add(username);
    baris.push({
      username,
      nama,
      admin: peranRaw.includes("admin"),
      piket: peranRaw.includes("piket"),
      sekretarisKelasNama: peranRaw.includes("sekre") && sekreKelas ? sekreKelas : null,
      aktif: mapBoolYa(aktifRaw, true),
    });
  });

  return { baris, peringatan };
}

export function rencanakanImporKelasCsv(rawText: string): {
  baris: BarisKelasCsv[];
  peringatan: string[];
} {
  const { rows } = parseCsvTabel(rawText);
  const baris: BarisKelasCsv[] = [];
  const seen = new Set<string>();
  const peringatan: string[] = [];

  rows.forEach((row, idx) => {
    const lineNo = idx + 2;
    const nama = pickField(row, ["nama_kelas", "kelas", "nama"]).replace(/\s+/g, " ").toUpperCase();
    const wali = pickField(row, ["username_wali_kelas", "wali_kelas", "wali"]).toLowerCase();
    const aktifRaw = pickField(row, ["aktif", "status"]);

    if (!nama || nama.length < 2) {
      peringatan.push(`Baris ${lineNo}: dilewati karena nama kelas tidak valid.`);
      return;
    }
    if (seen.has(nama)) {
      peringatan.push(`Baris ${lineNo} (${nama}): duplikat di CSV, dilewati.`);
      return;
    }
    seen.add(nama);
    baris.push({
      nama,
      waliUsername: wali && /^[a-z0-9._@-]{3,80}$/.test(wali) ? wali : null,
      aktif: mapBoolYa(aktifRaw, true),
    });
  });

  return { baris, peringatan };
}
