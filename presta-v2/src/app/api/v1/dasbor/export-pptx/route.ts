import { NextResponse } from "next/server";
import PptxGenJS from "pptxgenjs";
import { labelPeran, petugasPresta } from "@/domain/akses";
import { LABEL_STATUS } from "@/domain/presensi";
import { formatTanggalPanjang, geserTanggal, isTanggal, waktuSekolah } from "@/domain/waktu";
import { jsonGalat, param, rute } from "@/lib/api";
import { laporan, ringkasan, riwayatSiswa } from "@/lib/layanan";

export const dynamic = "force-dynamic";

const NAVY = "0F2547";
const BLUE = "1D4ED8";
const SKY = "EFF6FF";
const GOLD = "F59E0B";
const EMERALD = "059669";
const ORANGE = "EA580C";
const TEAL = "0284C7";
const VIOLET = "7C3AED";
const RED = "DC2626";
const SLATE = "475569";
const LIGHT_BG = "F8FAFC";
const BORDER = "CBD5E1";
const WHITE = "FFFFFF";

function fmtPct(v: number | null): string {
  return v === null ? "–" : `${String(v).replace(".", ",")}%`;
}

function nowWibLabel(): string {
  return new Date().toLocaleString("id-ID", {
    timeZone: "Asia/Jakarta",
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }) + " WIB";
}

function safeFilePart(s: string): string {
  return s.replace(/[^a-zA-Z0-9._-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "rekap";
}

export const GET = rute(async ({ aktor, store, request }) => {
  const isStaff = petugasPresta(aktor);
  const reqSiswaId = param(request, "siswaId")?.trim() || null;
  const dariParam = param(request, "dari")?.trim() || null;
  const sampaiParam = param(request, "sampai")?.trim() || null;
  const tanggalParam = param(request, "tanggal")?.trim() || null;
  const rentangParam = param(request, "rentang")?.trim() || null;
  const kelasIdParam = param(request, "kelasId")?.trim() || null;

  const pptx = new PptxGenJS();
  pptx.layout = "LAYOUT_WIDE";
  pptx.author = "PRESTA SMK Tiara Nusa One";
  pptx.company = "SMK Tiara Nusa One";

  const generatedAt = nowWibLabel();
  const peran = labelPeran(aktor);

  // Mode 1: Siswa sendiri atau permintaan ekspor riwayat 1 siswa (?siswaId=...)
  if (!isStaff || reqSiswaId) {
    const targetSiswaId = !isStaff ? aktor.siswaSayaId : reqSiswaId;
    if (!targetSiswaId) {
      return jsonGalat(403, "AKSES_DITOLAK", "Data siswa untuk akun ini tidak ditemukan.");
    }
    const data = await riwayatSiswa(store, aktor, targetSiswaId, {
      dari: dariParam,
      sampai: sampaiParam,
    });

    pptx.title = `Riwayat Presensi ${data.siswa.nama}`;
    const h = data.hitungan;

    // Slide 1: Cover Siswa
    const s1 = pptx.addSlide();
    s1.background = { color: NAVY };
    s1.addShape(pptx.ShapeType.rect, { x: 0, y: 0, w: 0.22, h: 7.5, fill: { color: GOLD } });
    s1.addText("SMK TIARA NUSA ONE · PRESTA", {
      x: 0.8, y: 0.9, w: 10.5, h: 0.4, fontSize: 13, bold: true, color: GOLD, charSpacing: 2,
    });
    s1.addText("Rekap Kehadiran Siswa", {
      x: 0.8, y: 1.5, w: 11.5, h: 0.9, fontSize: 38, bold: true, color: WHITE,
    });
    s1.addText(data.siswa.nama, {
      x: 0.8, y: 2.55, w: 11.5, h: 0.65, fontSize: 24, bold: true, color: "BFDBFE",
    });
    s1.addText(`NIS ${data.siswa.nis}  ·  Kelas ${data.kelas?.nama ?? "Tanpa kelas"}`, {
      x: 0.8, y: 3.25, w: 11.5, h: 0.45, fontSize: 16, color: "E2E8F0",
    });

    // Attendance rate highlight card on cover
    s1.addShape(pptx.ShapeType.roundRect, {
      x: 0.8, y: 4.15, w: 4.4, h: 1.55, fill: { color: BLUE }, rectRadius: 0.12,
    });
    s1.addText("TINGKAT KEHADIRAN", {
      x: 1.05, y: 4.35, w: 3.9, h: 0.3, fontSize: 11, bold: true, color: "DBEAFE",
    });
    s1.addText(fmtPct(data.tingkat), {
      x: 1.05, y: 4.7, w: 3.9, h: 0.75, fontSize: 36, bold: true, color: WHITE,
    });

    s1.addShape(pptx.ShapeType.roundRect, {
      x: 5.5, y: 4.15, w: 6.9, h: 1.55, fill: { color: "1E3A5F" }, rectRadius: 0.12,
    });
    s1.addText("PERIODE REKAP", {
      x: 5.75, y: 4.35, w: 6.4, h: 0.3, fontSize: 11, bold: true, color: "93C5FD",
    });
    s1.addText(`${formatTanggalPanjang(data.dari)} – ${formatTanggalPanjang(data.sampai)}`, {
      x: 5.75, y: 4.72, w: 6.4, h: 0.45, fontSize: 15, bold: true, color: WHITE,
    });
    s1.addText(`${data.harian.length} hari sekolah efektif · Diunduh oleh ${aktor.nama} (${peran})`, {
      x: 5.75, y: 5.2, w: 6.4, h: 0.35, fontSize: 11, color: "CBD5E1",
    });

    s1.addText(`Dihasilkan otomatis oleh PRESTA · ${generatedAt}`, {
      x: 0.8, y: 6.85, w: 11.5, h: 0.35, fontSize: 10, color: "94A3B8",
    });

    // Slide 2: Ringkasan 6 Status & Riwayat Harian Terbaru
    const s2 = pptx.addSlide();
    s2.background = { color: LIGHT_BG };
    s2.addShape(pptx.ShapeType.rect, { x: 0, y: 0, w: 13.333, h: 0.9, fill: { color: NAVY } });
    s2.addText(`Ringkasan & Riwayat Kehadiran — ${data.siswa.nama}`, {
      x: 0.6, y: 0.22, w: 9.5, h: 0.45, fontSize: 18, bold: true, color: WHITE,
    });
    s2.addText(`Tingkat Hadir: ${fmtPct(data.tingkat)}`, {
      x: 10.3, y: 0.25, w: 2.5, h: 0.4, fontSize: 13, bold: true, color: GOLD, align: "right",
    });

    const kpis = [
      { label: "Hadir", val: h.hadir, color: EMERALD },
      { label: "Terlambat", val: h.terlambat, color: ORANGE },
      { label: "Izin", val: h.izin, color: TEAL },
      { label: "Sakit", val: h.sakit, color: VIOLET },
      { label: "Tanpa Ket.", val: h.tanpaKeterangan, color: RED },
      { label: "Belum", val: h.belum, color: SLATE },
    ];
    kpis.forEach((k, idx) => {
      const x = 0.6 + idx * 2.04;
      s2.addShape(pptx.ShapeType.roundRect, {
        x, y: 1.15, w: 1.9, h: 1.05, fill: { color: WHITE }, line: { color: BORDER, pt: 0.75 }, rectRadius: 0.08,
      });
      s2.addShape(pptx.ShapeType.rect, { x, y: 1.15, w: 1.9, h: 0.08, fill: { color: k.color } });
      s2.addText(k.label, { x: x + 0.12, y: 1.3, w: 1.66, h: 0.28, fontSize: 10, bold: true, color: SLATE });
      s2.addText(String(k.val), { x: x + 0.12, y: 1.6, w: 1.66, h: 0.48, fontSize: 22, bold: true, color: NAVY });
    });

    s2.addText("Riwayat Kehadiran Terbaru (Maks. 12 Hari Sekolah Terakhir)", {
      x: 0.6, y: 2.38, w: 12.1, h: 0.35, fontSize: 12, bold: true, color: NAVY,
    });

    const historyRows: PptxGenJS.TableRow[] = [
      [
        { text: "Tanggal", options: { bold: true, color: WHITE, fill: { color: NAVY } } },
        { text: "Status", options: { bold: true, color: WHITE, fill: { color: NAVY } } },
        { text: "Masuk", options: { bold: true, color: WHITE, fill: { color: NAVY }, align: "center" } },
        { text: "Pulang", options: { bold: true, color: WHITE, fill: { color: NAVY }, align: "center" } },
        { text: "Keterangan", options: { bold: true, color: WHITE, fill: { color: NAVY } } },
      ],
    ];
    const recent = data.harian.slice(0, 12);
    if (recent.length === 0) {
      historyRows.push([
        { text: "Belum ada hari sekolah efektif pada rentang ini.", options: { colspan: 5, color: SLATE, align: "center" } },
      ]);
    } else {
      recent.forEach((r, idx) => {
        const bg = idx % 2 === 0 ? WHITE : SKY;
        const stLabel = r.terlambat ? `${LABEL_STATUS[r.status]} (+${r.menitTerlambat} mnt)` : LABEL_STATUS[r.status];
        historyRows.push([
          { text: r.label, options: { fill: { color: bg }, color: NAVY } },
          { text: stLabel, options: { fill: { color: bg }, bold: true, color: r.status === "HADIR" ? EMERALD : r.status === "TANPA_KETERANGAN" ? RED : SLATE } },
          { text: r.jamMasuk ?? "–", options: { fill: { color: bg }, align: "center", color: NAVY } },
          { text: r.jamPulang ?? "–", options: { fill: { color: bg }, align: "center", color: NAVY } },
          { text: (r.catatan ?? "–").slice(0, 55), options: { fill: { color: bg }, color: SLATE } },
        ]);
      });
    }

    s2.addTable(historyRows, {
      x: 0.6, y: 2.75, w: 12.13, colW: [3.2, 2.3, 1.2, 1.2, 4.23],
      fontSize: 10, border: { pt: 0.5, color: BORDER }, rowH: 0.32, valign: "middle",
    });

    s2.addText(`SMK Tiara Nusa One · PRESTA · ${generatedAt}`, {
      x: 0.6, y: 7.05, w: 12.1, h: 0.3, fontSize: 9, color: SLATE,
    });

    const buf = (await pptx.write({ outputType: "nodebuffer" })) as Buffer;
    const filename = `presta-kehadiran-${safeFilePart(data.siswa.nis)}-${data.sampai}.pptx`;
    return new NextResponse(new Uint8Array(buf), {
      status: 200,
      headers: {
        "content-type": "application/vnd.openxmlformats-officedocument.presentationml.presentation",
        "content-disposition": `attachment; filename="${filename}"`,
        "cache-control": "no-store",
      },
    });
  }

  // Mode 2: Staf (Admin Presta, Kepala Sekolah, Guru Piket, Wali Kelas, BK, Guru, Sekretaris Kelas)
  const w = waktuSekolah(new Date());
  let dari: string | null = dariParam && isTanggal(dariParam) ? dariParam : null;
  let sampai: string | null = sampaiParam && isTanggal(sampaiParam) ? sampaiParam : null;

  if (!dari && !sampai && rentangParam) {
    if (rentangParam === "7d") {
      sampai = w.tanggal;
      dari = geserTanggal(w.tanggal, -6);
    } else if (rentangParam === "30d") {
      sampai = w.tanggal;
      dari = geserTanggal(w.tanggal, -29);
    } else if (/^\d{4}-\d{2}-\d{2}[_,..]+\d{4}-\d{2}-\d{2}$/.test(rentangParam)) {
      const parts = rentangParam.split(/[_,.]+/).filter(Boolean);
      if (parts.length === 2 && isTanggal(parts[0]!) && isTanggal(parts[1]!)) {
        dari = parts[0]!;
        sampai = parts[1]!;
      }
    }
  }

  let periodLabel: string;
  let subInfo: string;
  let total: { total: number; hadir: number; terlambat: number; izin: number; sakit: number; tanpaKeterangan: number; belum: number };
  let tingkat: number | null;
  let perKelas: { nama: string; hitungan: typeof total; tingkat: number | null }[];
  let fileSuffix: string;

  if (dari && sampai) {
    const lap = await laporan(store, aktor, { dari, sampai, kelasId: kelasIdParam });
    periodLabel = dari === sampai ? formatTanggalPanjang(dari) : `${formatTanggalPanjang(dari)} – ${formatTanggalPanjang(sampai)}`;
    subInfo = `${lap.hariEfektif.length} hari sekolah efektif · ${lap.perKelas.length} kelas terpantau`;
    total = lap.total;
    tingkat = lap.tingkat;
    perKelas = lap.perKelas;
    fileSuffix = `${dari}_${sampai}`;
  } else {
    const ring = await ringkasan(store, aktor, tanggalParam);
    periodLabel = ring.labelTanggal;
    subInfo = `${ring.total.total.toLocaleString("id-ID")} siswa aktif · ${ring.perKelas.length} kelas · ${ring.kelasTerverifikasi}/${ring.perKelas.length} kelas terverifikasi`;
    total = ring.total;
    tingkat = ring.tingkat;
    perKelas = ring.perKelas;
    fileSuffix = ring.tanggal;
  }

  pptx.title = `Laporan Presensi PRESTA (${fileSuffix})`;

  // Slide 1: Cover
  const s1 = pptx.addSlide();
  s1.background = { color: NAVY };
  s1.addShape(pptx.ShapeType.rect, { x: 0, y: 0, w: 0.25, h: 7.5, fill: { color: GOLD } });
  s1.addShape(pptx.ShapeType.rect, { x: 10.6, y: 0, w: 2.733, h: 7.5, fill: { color: "17325D" } });

  s1.addText("SMK TIARA NUSA ONE", {
    x: 0.85, y: 0.95, w: 9.2, h: 0.4, fontSize: 14, bold: true, color: GOLD, charSpacing: 2.5,
  });
  s1.addText("Laporan Presensi Siswa\nPRESTA", {
    x: 0.85, y: 1.55, w: 9.3, h: 1.75, fontSize: 40, bold: true, color: WHITE,
  });
  s1.addText(periodLabel, {
    x: 0.85, y: 3.5, w: 9.3, h: 0.55, fontSize: 20, bold: true, color: "BFDBFE",
  });
  s1.addText(subInfo, {
    x: 0.85, y: 4.1, w: 9.3, h: 0.45, fontSize: 14, color: "CBD5E1",
  });

  // Right cover stat badge
  s1.addText("TINGKAT HADIR", {
    x: 10.85, y: 2.35, w: 2.25, h: 0.35, fontSize: 11, bold: true, color: "93C5FD", align: "center",
  });
  s1.addText(fmtPct(tingkat), {
    x: 10.75, y: 2.75, w: 2.45, h: 0.9, fontSize: 38, bold: true, color: WHITE, align: "center",
  });
  s1.addText(`${perKelas.length} Kelas`, {
    x: 10.85, y: 3.7, w: 2.25, h: 0.4, fontSize: 13, color: GOLD, align: "center", bold: true,
  });

  s1.addShape(pptx.ShapeType.roundRect, {
    x: 0.85, y: 5.15, w: 8.6, h: 1.15, fill: { color: "17325D" }, rectRadius: 0.1,
  });
  s1.addText(`Disusun oleh: ${aktor.nama} (${peran})`, {
    x: 1.1, y: 5.32, w: 8.1, h: 0.38, fontSize: 13, bold: true, color: WHITE,
  });
  s1.addText(`Waktu ekspor: ${generatedAt} · Cakupan data mengikuti hak akses akun`, {
    x: 1.1, y: 5.75, w: 8.1, h: 0.35, fontSize: 11, color: "94A3B8",
  });

  // Slide 2: 6 KPI Cards + Attendance Rate
  const s2 = pptx.addSlide();
  s2.background = { color: LIGHT_BG };
  s2.addShape(pptx.ShapeType.rect, { x: 0, y: 0, w: 13.333, h: 0.9, fill: { color: NAVY } });
  s2.addText("Ringkasan Indikator Kehadiran (KPI)", {
    x: 0.6, y: 0.22, w: 8.5, h: 0.45, fontSize: 20, bold: true, color: WHITE,
  });
  s2.addText(periodLabel, {
    x: 9.2, y: 0.25, w: 3.55, h: 0.4, fontSize: 12, color: "BFDBFE", align: "right",
  });

  // Attendance Rate Banner
  s2.addShape(pptx.ShapeType.roundRect, {
    x: 0.6, y: 1.15, w: 12.13, h: 1.25, fill: { color: BLUE }, rectRadius: 0.12,
  });
  s2.addText("TINGKAT KEHADIRAN KESELURUHAN", {
    x: 0.9, y: 1.32, w: 6.5, h: 0.3, fontSize: 11, bold: true, color: "DBEAFE",
  });
  s2.addText("Rumus: Hadir ÷ (Hadir + Izin + Sakit + Tanpa Keterangan). Terlambat tetap dihitung sebagai Hadir.", {
    x: 0.9, y: 1.72, w: 7.8, h: 0.45, fontSize: 11, color: "E0E7FF",
  });
  s2.addText(fmtPct(tingkat), {
    x: 9.2, y: 1.32, w: 3.25, h: 0.9, fontSize: 40, bold: true, color: WHITE, align: "right",
  });

  const kpiCards = [
    { label: "Hadir", value: total.hadir, note: "Total kehadiran tercatat (termasuk terlambat)", color: EMERALD },
    { label: "Terlambat", value: total.terlambat, note: "Datang melewati batas jam masuk", color: ORANGE },
    { label: "Izin", value: total.izin, note: "Izin terverifikasi wali kelas / piket", color: TEAL },
    { label: "Sakit", value: total.sakit, note: "Sakit terverifikasi wali kelas / piket", color: VIOLET },
    { label: "Tanpa Keterangan (TK)", value: total.tanpaKeterangan, note: "Tidak hadir tanpa keterangan / alpa", color: RED },
    { label: "Belum Presensi", value: total.belum, note: "Belum dipindai atau belum difinalisasi", color: SLATE },
  ];

  kpiCards.forEach((card, idx) => {
    const col = idx % 3;
    const row = Math.floor(idx / 3);
    const x = 0.6 + col * 4.12;
    const y = 2.68 + row * 2.1;
    s2.addShape(pptx.ShapeType.roundRect, {
      x, y, w: 3.88, h: 1.85, fill: { color: WHITE }, line: { color: BORDER, pt: 0.75 }, rectRadius: 0.1,
    });
    s2.addShape(pptx.ShapeType.rect, { x, y, w: 0.12, h: 1.85, fill: { color: card.color } });
    s2.addText(card.label, { x: x + 0.28, y: y + 0.2, w: 3.45, h: 0.35, fontSize: 13, bold: true, color: SLATE });
    s2.addText(card.value.toLocaleString("id-ID"), { x: x + 0.28, y: y + 0.62, w: 3.45, h: 0.68, fontSize: 34, bold: true, color: NAVY });
    s2.addText(card.note, { x: x + 0.28, y: y + 1.38, w: 3.45, h: 0.35, fontSize: 9.5, color: SLATE });
  });

  s2.addText(`SMK Tiara Nusa One · PRESTA · ${generatedAt}`, {
    x: 0.6, y: 7.05, w: 12.1, h: 0.3, fontSize: 9, color: SLATE,
  });

  // Slide 3: Rekap Per Kelas Table
  const s3 = pptx.addSlide();
  s3.background = { color: LIGHT_BG };
  s3.addShape(pptx.ShapeType.rect, { x: 0, y: 0, w: 13.333, h: 0.9, fill: { color: NAVY } });
  s3.addText("Rekap Kehadiran Per Kelas", {
    x: 0.6, y: 0.22, w: 8.5, h: 0.45, fontSize: 20, bold: true, color: WHITE,
  });
  s3.addText(`${perKelas.length} Kelas · ${periodLabel}`, {
    x: 8.5, y: 0.25, w: 4.25, h: 0.4, fontSize: 12, color: "BFDBFE", align: "right",
  });

  const maxRows = 15;
  const shownClasses = perKelas.slice(0, maxRows);
  const tableRows: PptxGenJS.TableRow[] = [
    [
      { text: "Kelas", options: { bold: true, color: WHITE, fill: { color: NAVY } } },
      { text: "Total", options: { bold: true, color: WHITE, fill: { color: NAVY }, align: "right" } },
      { text: "Hadir", options: { bold: true, color: WHITE, fill: { color: NAVY }, align: "right" } },
      { text: "Terlambat", options: { bold: true, color: WHITE, fill: { color: NAVY }, align: "right" } },
      { text: "Izin", options: { bold: true, color: WHITE, fill: { color: NAVY }, align: "right" } },
      { text: "Sakit", options: { bold: true, color: WHITE, fill: { color: NAVY }, align: "right" } },
      { text: "TK", options: { bold: true, color: WHITE, fill: { color: NAVY }, align: "right" } },
      { text: "Belum", options: { bold: true, color: WHITE, fill: { color: NAVY }, align: "right" } },
      { text: "% Hadir", options: { bold: true, color: WHITE, fill: { color: NAVY }, align: "right" } },
    ],
  ];

  if (shownClasses.length === 0) {
    tableRows.push([
      { text: "Belum ada data kelas pada cakupan ini.", options: { colspan: 9, align: "center", color: SLATE } },
    ]);
  } else {
    shownClasses.forEach((k, idx) => {
      const bg = idx % 2 === 0 ? WHITE : SKY;
      const h = k.hitungan;
      tableRows.push([
        { text: k.nama, options: { bold: true, fill: { color: bg }, color: NAVY } },
        { text: String(h.total), options: { align: "right", fill: { color: bg }, color: SLATE } },
        { text: String(h.hadir), options: { align: "right", fill: { color: bg }, color: EMERALD, bold: true } },
        { text: String(h.terlambat), options: { align: "right", fill: { color: bg }, color: ORANGE } },
        { text: String(h.izin), options: { align: "right", fill: { color: bg }, color: TEAL } },
        { text: String(h.sakit), options: { align: "right", fill: { color: bg }, color: VIOLET } },
        { text: String(h.tanpaKeterangan), options: { align: "right", fill: { color: bg }, color: RED } },
        { text: String(h.belum), options: { align: "right", fill: { color: bg }, color: SLATE } },
        { text: fmtPct(k.tingkat), options: { align: "right", bold: true, fill: { color: bg }, color: NAVY } },
      ]);
    });
    tableRows.push([
      { text: "TOTAL", options: { bold: true, fill: { color: "DBEAFE" }, color: NAVY } },
      { text: String(total.total), options: { align: "right", bold: true, fill: { color: "DBEAFE" }, color: NAVY } },
      { text: String(total.hadir), options: { align: "right", bold: true, fill: { color: "DBEAFE" }, color: EMERALD } },
      { text: String(total.terlambat), options: { align: "right", bold: true, fill: { color: "DBEAFE" }, color: ORANGE } },
      { text: String(total.izin), options: { align: "right", bold: true, fill: { color: "DBEAFE" }, color: TEAL } },
      { text: String(total.sakit), options: { align: "right", bold: true, fill: { color: "DBEAFE" }, color: VIOLET } },
      { text: String(total.tanpaKeterangan), options: { align: "right", bold: true, fill: { color: "DBEAFE" }, color: RED } },
      { text: String(total.belum), options: { align: "right", bold: true, fill: { color: "DBEAFE" }, color: SLATE } },
      { text: fmtPct(tingkat), options: { align: "right", bold: true, fill: { color: "DBEAFE" }, color: NAVY } },
    ]);
  }

  s3.addTable(tableRows, {
    x: 0.6, y: 1.15, w: 12.13, colW: [2.73, 1.1, 1.15, 1.25, 1.0, 1.0, 1.0, 1.2, 1.7],
    fontSize: 10.5, border: { pt: 0.5, color: BORDER }, rowH: 0.33, valign: "middle",
  });

  if (perKelas.length > maxRows) {
    s3.addText(`Menampilkan ${maxRows} dari ${perKelas.length} kelas. Unduh Excel (.xlsx) di halaman Laporan untuk daftar lengkap.`, {
      x: 0.6, y: 6.72, w: 12.1, h: 0.3, fontSize: 9.5, italic: true, color: SLATE,
    });
  }
  s3.addText(`SMK Tiara Nusa One · PRESTA · ${generatedAt}`, {
    x: 0.6, y: 7.05, w: 12.1, h: 0.3, fontSize: 9, color: SLATE,
  });

  const buf = (await pptx.write({ outputType: "nodebuffer" })) as Buffer;
  const filename = `presta-laporan-${safeFilePart(fileSuffix)}.pptx`;
  return new NextResponse(new Uint8Array(buf), {
    status: 200,
    headers: {
      "content-type": "application/vnd.openxmlformats-officedocument.presentationml.presentation",
      "content-disposition": `attachment; filename="${filename}"`,
      "cache-control": "no-store",
    },
  });
});
