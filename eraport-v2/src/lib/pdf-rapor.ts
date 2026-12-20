/**
 * Generator PDF 1.4 murni TypeScript untuk pratinjau/unduh DRAF rapor siswa.
 * Tanpa dependensi eksternal, tanpa kop/cap/tanda tangan palsu.
 * Format resmi, kop, cap sekolah, dan tanda tangan menunggu pengesahan sekolah.
 */
import { LABEL_KETUNTASAN, type StatusKetuntasan } from "@/domain/nilai";

export type BarisPdfRapor = {
  readonly mapel: string;
  readonly kelompok: string;
  readonly nilai: number | null;
  readonly ambang: number | null;
  readonly istilah: string | null;
  readonly ketuntasan: StatusKetuntasan;
};

export type DataPdfRapor = {
  readonly nis: string;
  readonly nama: string;
  readonly kelas: string;
  readonly program: string;
  readonly periodeLabel: string;
  readonly statusRapor: string;
  readonly rataRata: number | null;
  readonly baris: readonly BarisPdfRapor[];
  readonly dicetakPada: string;
};

/** Escaping teks PDF WinAnsi/ASCII aman. Karakter di luar ASCII diganti padanan terdekat. */
function pdfText(input: string): string {
  const ascii = input
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\u00B7/g, "|")
    .replace(/[^\x20-\x7E]/g, " ");
  return ascii.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
}

function fmtNum(v: number | null): string {
  if (v === null) return "-";
  return v.toFixed(2).replace(".", ",");
}

function potong(s: string, maks: number): string {
  return s.length <= maks ? s : `${s.slice(0, maks - 3)}...`;
}

function buatHalamanCommands(items: string[]): string {
  return items.join("\n");
}

function teks(font: "F1" | "F2", size: number, x: number, y: number, isi: string): string {
  return `BT /${font} ${size} Tf ${x} ${y} Td (${pdfText(isi)}) Tj ET`;
}

function garis(x1: number, y1: number, x2: number, y2: number, w = 0.5): string {
  return `${w} w ${x1} ${y1} m ${x2} ${y2} l S`;
}

function kotakIsi(x: number, y: number, w: number, h: number, r: number, g: number, b: number): string {
  return `${r} ${g} ${b} rg ${x} ${y} ${w} ${h} re f 0 0 0 rg`;
}

/** Menghasilkan dokumen PDF 1.4 valid (`%PDF-1.4`). */
export function bangunPdfRaporDraf(data: DataPdfRapor): Uint8Array {
  const pageW = 595.28; // A4 width (pt)
  const pageH = 841.89; // A4 height (pt)
  const marginX = 42;
  const maxBarisPerHalaman = 24;

  const chunks: BarisPdfRapor[][] = [];
  for (let i = 0; i < data.baris.length; i += maxBarisPerHalaman) {
    chunks.push(data.baris.slice(i, i + maxBarisPerHalaman));
  }
  if (!chunks.length) chunks.push([]);

  const streams: string[] = chunks.map((slice, pageIdx) => {
    const ops: string[] = [];
    let y = pageH - 46;

    // Header netral berlabel DRAF (tanpa kop/cap/TTD palsu)
    ops.push(kotakIsi(marginX, y - 42, pageW - marginX * 2, 48, 0.96, 0.96, 0.97));
    ops.push(garis(marginX, y - 42, pageW - marginX, y - 42, 1));
    ops.push(teks("F2", 13, marginX + 12, y - 16, "eRapor SMK Tiara Nusa One - DRAF PRATINJAU (BELUM RESMI)"));
    ops.push(teks("F1", 8.5, marginX + 12, y - 32, "Bukan dokumen rapor resmi bertanda tangan. Format resmi, kop, cap, dan TTD menunggu pengesahan sekolah."));
    y -= 66;

    // Identitas siswa
    ops.push(teks("F2", 9.5, marginX, y, `Nama Siswa   : ${potong(data.nama, 42)}`));
    ops.push(teks("F2", 9.5, 320, y, `Periode : ${potong(data.periodeLabel, 30)}`));
    y -= 15;
    ops.push(teks("F1", 9.5, marginX, y, `NIS          : ${potong(data.nis, 32)}`));
    ops.push(teks("F1", 9.5, 320, y, `Kelas   : ${potong(data.kelas, 24)}`));
    y -= 15;
    ops.push(teks("F1", 9.5, marginX, y, `Program      : ${potong(data.program, 42)}`));
    ops.push(teks("F1", 9.5, 320, y, `Status  : ${potong(data.statusRapor, 24)}`));
    y -= 24;

    // Header tabel
    ops.push(kotakIsi(marginX, y - 16, pageW - marginX * 2, 20, 0.93, 0.93, 0.95));
    ops.push(garis(marginX, y + 4, pageW - marginX, y + 4, 0.6));
    ops.push(garis(marginX, y - 16, pageW - marginX, y - 16, 0.6));
    ops.push(teks("F2", 8.5, marginX + 6, y - 9, "No"));
    ops.push(teks("F2", 8.5, marginX + 30, y - 9, "Mata Pelajaran"));
    ops.push(teks("F2", 8.5, 318, y - 9, "Nilai"));
    ops.push(teks("F2", 8.5, 370, y - 9, "Ambang"));
    ops.push(teks("F2", 8.5, 434, y - 9, "Keterangan"));
    y -= 32;

    if (slice.length === 0) {
      ops.push(teks("F1", 9, marginX + 10, y, "Belum ada nilai final pada periode ini."));
      y -= 20;
    } else {
      slice.forEach((b, idx) => {
        const nomor = pageIdx * maxBarisPerHalaman + idx + 1;
        const ambangLabel = b.ambang !== null ? `${b.istilah ?? "KKM"} ${fmtNum(b.ambang)}` : "-";
        ops.push(teks("F1", 8.5, marginX + 6, y, String(nomor)));
        ops.push(teks("F1", 8.5, marginX + 30, y, potong(b.mapel, 44)));
        ops.push(teks("F2", 8.5, 318, y, fmtNum(b.nilai)));
        ops.push(teks("F1", 8.5, 370, y, ambangLabel));
        ops.push(teks("F1", 8, 434, y, potong(LABEL_KETUNTASAN[b.ketuntasan], 24)));
        ops.push(garis(marginX, y - 5, pageW - marginX, y - 5, 0.25));
        y -= 19;
      });
    }

    // Ringkasan rata-rata di halaman terakhir
    if (pageIdx === chunks.length - 1) {
      y -= 8;
      ops.push(kotakIsi(marginX, y - 16, pageW - marginX * 2, 22, 0.96, 0.96, 0.97));
      ops.push(teks("F2", 9.5, marginX + 8, y - 8, "Rata-rata Nilai Akhir Final"));
      ops.push(teks("F2", 9.5, 318, y - 8, fmtNum(data.rataRata)));
      y -= 38;
      ops.push(teks("F1", 8, marginX, y, "Catatan: Kolom tanda tangan kepala sekolah, wali kelas, dan cap resmi sengaja dikosongkan sampai format resmi disahkan."));
    }

    // Footer halaman
    ops.push(garis(marginX, 46, pageW - marginX, 46, 0.4));
    ops.push(teks("F1", 7.5, marginX, 34, `Pratinjau dibuat sistem: ${data.dicetakPada} | eRapor v2 SMK Tiara Nusa One (DRAF)`));
    ops.push(teks("F1", 7.5, pageW - marginX - 66, 34, `Halaman ${pageIdx + 1}/${chunks.length}`));

    return buatHalamanCommands(ops);
  });

  // Susun objek PDF 1.4
  const objects: string[] = [];
  const addObj = (body: string) => {
    objects.push(body);
    return objects.length;
  };

  const catalogId = addObj(""); // placeholder 1
  const pagesId = addObj(""); // placeholder 2
  const f1Id = addObj("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>");
  const f2Id = addObj("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>");

  const pageIds: number[] = [];
  for (const content of streams) {
    const len = Buffer.byteLength(content, "latin1");
    const contentId = addObj(`<< /Length ${len} >>\nstream\n${content}\nendstream`);
    const pageId = addObj(
      `<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 ${pageW} ${pageH}] /Resources << /Font << /F1 ${f1Id} 0 R /F2 ${f2Id} 0 R >> >> /Contents ${contentId} 0 R >>`,
    );
    pageIds.push(pageId);
  }

  objects[catalogId - 1] = `<< /Type /Catalog /Pages ${pagesId} 0 R >>`;
  objects[pagesId - 1] = `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(" ")}] /Count ${pageIds.length} >>`;

  const header = "%PDF-1.4\n";
  const parts: string[] = [header];
  const offsets: number[] = [0];
  let cursor = Buffer.byteLength(header, "latin1");

  objects.forEach((body, idx) => {
    offsets.push(cursor);
    const chunk = `${idx + 1} 0 obj\n${body}\nendobj\n`;
    parts.push(chunk);
    cursor += Buffer.byteLength(chunk, "latin1");
  });

  const xrefOffset = cursor;
  parts.push(`xref\n0 ${objects.length + 1}\n`);
  parts.push("0000000000 65535 f \n");
  for (let i = 1; i <= objects.length; i++) {
    parts.push(`${String(offsets[i]).padStart(10, "0")} 00000 n \n`);
  }
  parts.push(`trailer\n<< /Size ${objects.length + 1} /Root ${catalogId} 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`);

  return new Uint8Array(Buffer.from(parts.join(""), "latin1"));
}
