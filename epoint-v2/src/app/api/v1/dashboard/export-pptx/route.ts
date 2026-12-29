import { NextResponse } from "next/server";
import PptxGenJS from "pptxgenjs";
import { formatEpointRoleLabel } from "@/lib/rbac";
import { getDashboardData } from "@/lib/repository";
import { requireApiPermission } from "@/lib/session";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const NAVY = "173B63";
const NAVY_DARK = "0F2744";
const GOLD = "C9A24D";
const INK = "0F172A";
const SLATE = "475569";
const SURFACE = "F8FAFC";
const BORDER = "CBD5E1";
const WHITE = "FFFFFF";

function formatWibDate(now: Date): { display: string; stamp: string } {
  const parts = new Intl.DateTimeFormat("en-GB", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "Asia/Jakarta",
  }).formatToParts(now);
  const g = (t: string) => parts.find((p) => p.type === t)?.value ?? "00";
  return {
    display: `${g("day")}-${g("month")}-${g("year")} ${g("hour")}:${g("minute")} WIB`,
    stamp: `${g("year")}${g("month")}${g("day")}-${g("hour")}${g("minute")}`,
  };
}

export async function GET() {
  const auth = await requireApiPermission("epoint.read");
  if (!auth.ok) return auth.response;

  const data = await getDashboardData();
  const now = new Date();
  const { display: printedAt, stamp } = formatWibDate(now);
  const roleLabel = formatEpointRoleLabel(auth.session.role);
  const actorName = auth.session.name;

  const pptx = new PptxGenJS();
  pptx.layout = "LAYOUT_WIDE";
  pptx.author = actorName;
  pptx.company = "SMK Tiara Nusa One";
  pptx.subject = "Dashboard E-Point Kedisiplinan & Prestasi Siswa";
  pptx.title = "Dashboard E-Point SMK Tiara Nusa One";

  // =========================================================================
  // SLIDE 1: Cover
  // =========================================================================
  const slide1 = pptx.addSlide();
  slide1.background = { color: NAVY };
  slide1.addShape(pptx.ShapeType.rect, {
    x: 0,
    y: 0,
    w: 0.35,
    h: 7.5,
    fill: { color: GOLD },
    line: { color: GOLD },
  });
  slide1.addShape(pptx.ShapeType.rect, {
    x: 0.35,
    y: 6.75,
    w: 12.98,
    h: 0.75,
    fill: { color: NAVY_DARK },
    line: { color: NAVY_DARK },
  });

  slide1.addText("SMK TIARA NUSA ONE · SISTEM KEDISIPLINAN & PRESTASI", {
    x: 0.9,
    y: 1.15,
    w: 11.4,
    h: 0.4,
    fontSize: 12,
    bold: true,
    color: GOLD,
    charSpacing: 2,
  });
  slide1.addText("Dashboard E-Point SMK Tiara Nusa One", {
    x: 0.9,
    y: 1.75,
    w: 11.4,
    h: 1.2,
    fontSize: 34,
    bold: true,
    color: WHITE,
  });
  slide1.addText(
    "Ikhtisar Poin Kedisiplinan, Catatan Pelanggaran, Penghargaan Prestasi, dan Prioritas Pembinaan Siswa",
    {
      x: 0.9,
      y: 3.0,
      w: 10.8,
      h: 0.8,
      fontSize: 15.5,
      color: "E2E8F0",
    },
  );

  const metaCards = [
    { label: "Peran Pengguna", value: roleLabel },
    { label: "Dicetak Oleh", value: actorName },
    { label: "Tanggal Cetak", value: printedAt },
    { label: "Cakupan Data", value: `${data.kpi.totalSiswaAktif} Siswa Aktif Terpantau` },
  ];
  metaCards.forEach((m, idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const x = 0.9 + col * 5.7;
    const y = 4.25 + row * 1.05;
    slide1.addShape(pptx.ShapeType.roundRect, {
      x,
      y,
      w: 5.35,
      h: 0.88,
      fill: { color: NAVY_DARK },
      line: { color: "285284", width: 1 },
    });
    slide1.addText(m.label.toUpperCase(), {
      x: x + 0.2,
      y: y + 0.12,
      w: 4.95,
      h: 0.24,
      fontSize: 9,
      bold: true,
      color: GOLD,
    });
    slide1.addText(m.value, {
      x: x + 0.2,
      y: y + 0.38,
      w: 4.95,
      h: 0.36,
      fontSize: 13.5,
      bold: true,
      color: WHITE,
    });
  });

  slide1.addText("Kompetensi Keahlian MPLB & TJKT · Rumus Skor Baku: 100 - Poin Pelanggaran + Poin Prestasi", {
    x: 0.9,
    y: 6.95,
    w: 11.4,
    h: 0.35,
    fontSize: 10,
    color: "CBD5E1",
  });

  // =========================================================================
  // SLIDE 2: 4 KPI Cards + Distribusi Pelanggaran & Sebaran Jurusan
  // =========================================================================
  const slide2 = pptx.addSlide();
  slide2.background = { color: SURFACE };
  slide2.addShape(pptx.ShapeType.rect, {
    x: 0,
    y: 0,
    w: 13.33,
    h: 0.9,
    fill: { color: NAVY },
    line: { color: NAVY },
  });
  slide2.addText("Statistik Utama, Distribusi Pelanggaran & Sebaran Jurusan", {
    x: 0.6,
    y: 0.2,
    w: 9.5,
    h: 0.5,
    fontSize: 19.5,
    bold: true,
    color: WHITE,
  });
  slide2.addText(printedAt, {
    x: 9.8,
    y: 0.28,
    w: 2.95,
    h: 0.35,
    fontSize: 10,
    color: GOLD,
    align: "right",
  });

  const kpis = [
    {
      label: "Siswa Aktif Terpantau",
      value: String(data.kpi.totalSiswaAktif),
      sub: "Skor awal baku: 100 poin",
      accent: NAVY,
    },
    {
      label: "Catatan Pelanggaran",
      value: String(data.kpi.totalPelanggaran),
      sub: `Akumulasi pengurang: -${data.kpi.totalPoinPelanggaran} poin`,
      accent: "B91C1C",
    },
    {
      label: "Catatan Prestasi",
      value: String(data.kpi.totalPrestasi),
      sub: "Penghargaan dan keaktifan positif",
      accent: "15803D",
    },
    {
      label: "Perlu Pembinaan",
      value: String(data.kpi.totalPerluPembinaan),
      sub: "Siswa dengan skor di bawah 100",
      accent: "B45309",
    },
  ];

  kpis.forEach((k, idx) => {
    const x = 0.6 + idx * 3.08;
    slide2.addShape(pptx.ShapeType.roundRect, {
      x,
      y: 1.18,
      w: 2.9,
      h: 1.55,
      fill: { color: WHITE },
      line: { color: BORDER, width: 1 },
    });
    slide2.addShape(pptx.ShapeType.rect, {
      x,
      y: 1.18,
      w: 2.9,
      h: 0.08,
      fill: { color: k.accent },
      line: { color: k.accent },
    });
    slide2.addText(k.label, {
      x: x + 0.16,
      y: 1.35,
      w: 2.58,
      h: 0.3,
      fontSize: 10.5,
      bold: true,
      color: SLATE,
    });
    slide2.addText(k.value, {
      x: x + 0.16,
      y: 1.68,
      w: 2.58,
      h: 0.52,
      fontSize: 26,
      bold: true,
      color: INK,
    });
    slide2.addText(k.sub, {
      x: x + 0.16,
      y: 2.25,
      w: 2.58,
      h: 0.38,
      fontSize: 8.5,
      color: SLATE,
    });
  });

  const totalSev = Math.max(1, data.breakdown.ringan + data.breakdown.sedang + data.breakdown.berat);
  const pct = (n: number, tot: number) => `${Math.round((n / tot) * 100)}%`;

  slide2.addText("Distribusi Tingkat Pelanggaran", {
    x: 0.6,
    y: 3.05,
    w: 5.9,
    h: 0.35,
    fontSize: 13.5,
    bold: true,
    color: NAVY,
  });

  const sevRows: PptxGenJS.TableRow[] = [
    [
      { text: "Tingkat", options: { bold: true, color: WHITE, fill: { color: NAVY } } },
      { text: "Jumlah Kasus", options: { bold: true, color: WHITE, fill: { color: NAVY }, align: "right" } },
      { text: "Proporsi", options: { bold: true, color: WHITE, fill: { color: NAVY }, align: "right" } },
    ],
    [
      { text: "Ringan", options: { bold: true, color: INK } },
      { text: `${data.breakdown.ringan} kasus`, options: { align: "right", color: INK } },
      { text: data.kpi.totalPelanggaran ? pct(data.breakdown.ringan, totalSev) : "0%", options: { align: "right", color: SLATE } },
    ],
    [
      { text: "Sedang", options: { bold: true, color: "B45309" } },
      { text: `${data.breakdown.sedang} kasus`, options: { align: "right", color: INK } },
      { text: data.kpi.totalPelanggaran ? pct(data.breakdown.sedang, totalSev) : "0%", options: { align: "right", color: SLATE } },
    ],
    [
      { text: "Berat", options: { bold: true, color: "B91C1C" } },
      { text: `${data.breakdown.berat} kasus`, options: { align: "right", color: INK } },
      { text: data.kpi.totalPelanggaran ? pct(data.breakdown.berat, totalSev) : "0%", options: { align: "right", color: SLATE } },
    ],
  ];

  slide2.addTable(sevRows, {
    x: 0.6,
    y: 3.48,
    w: 5.85,
    colW: [2.25, 2.0, 1.6],
    fontSize: 11,
    border: { type: "solid", color: BORDER, pt: 0.5 },
    fill: { color: WHITE },
    margin: [0.1, 0.14, 0.1, 0.14],
    rowH: 0.58,
  });

  const totalJur = Math.max(1, data.breakdown.mplbKasus + data.breakdown.tjktKasus);
  slide2.addText("Sebaran Pelanggaran per Jurusan", {
    x: 6.85,
    y: 3.05,
    w: 5.9,
    h: 0.35,
    fontSize: 13.5,
    bold: true,
    color: NAVY,
  });

  const jurRows: PptxGenJS.TableRow[] = [
    [
      { text: "Program Keahlian", options: { bold: true, color: WHITE, fill: { color: NAVY } } },
      { text: "Jumlah Kasus", options: { bold: true, color: WHITE, fill: { color: NAVY }, align: "right" } },
      { text: "Proporsi", options: { bold: true, color: WHITE, fill: { color: NAVY }, align: "right" } },
    ],
    [
      { text: "MPLB", options: { bold: true, color: INK } },
      { text: `${data.breakdown.mplbKasus} kasus`, options: { align: "right", color: INK } },
      { text: data.kpi.totalPelanggaran ? pct(data.breakdown.mplbKasus, totalJur) : "0%", options: { align: "right", color: SLATE } },
    ],
    [
      { text: "TJKT", options: { bold: true, color: INK } },
      { text: `${data.breakdown.tjktKasus} kasus`, options: { align: "right", color: INK } },
      { text: data.kpi.totalPelanggaran ? pct(data.breakdown.tjktKasus, totalJur) : "0%", options: { align: "right", color: SLATE } },
    ],
    [
      { text: "Total Tercatat", options: { bold: true, color: NAVY, fill: { color: "F1F5F9" } } },
      { text: `${data.breakdown.mplbKasus + data.breakdown.tjktKasus} kasus`, options: { bold: true, align: "right", color: NAVY, fill: { color: "F1F5F9" } } },
      { text: data.kpi.totalPelanggaran ? "100%" : "0%", options: { bold: true, align: "right", color: NAVY, fill: { color: "F1F5F9" } } },
    ],
  ];

  slide2.addTable(jurRows, {
    x: 6.85,
    y: 3.48,
    w: 5.88,
    colW: [2.28, 2.0, 1.6],
    fontSize: 11,
    border: { type: "solid", color: BORDER, pt: 0.5 },
    fill: { color: WHITE },
    margin: [0.1, 0.14, 0.1, 0.14],
    rowH: 0.58,
  });

  slide2.addText("E-Point V2 · SMK Tiara Nusa One", {
    x: 0.6,
    y: 7.05,
    w: 8,
    h: 0.3,
    fontSize: 9,
    color: SLATE,
  });
  slide2.addText("Halaman 2 / 3", {
    x: 11.2,
    y: 7.05,
    w: 1.5,
    h: 0.3,
    fontSize: 9,
    color: SLATE,
    align: "right",
  });

  // =========================================================================
  // SLIDE 3: Top Siswa Perlu Pembinaan & Top Siswa Berprestasi
  // =========================================================================
  const slide3 = pptx.addSlide();
  slide3.background = { color: SURFACE };
  slide3.addShape(pptx.ShapeType.rect, {
    x: 0,
    y: 0,
    w: 13.33,
    h: 0.9,
    fill: { color: NAVY },
    line: { color: NAVY },
  });
  slide3.addText("Siswa Prioritas Pembinaan & Siswa Berprestasi", {
    x: 0.6,
    y: 0.2,
    w: 9.5,
    h: 0.5,
    fontSize: 19.5,
    bold: true,
    color: WHITE,
  });
  slide3.addText(`Peran: ${roleLabel}`, {
    x: 9.8,
    y: 0.28,
    w: 2.95,
    h: 0.35,
    fontSize: 10,
    color: GOLD,
    align: "right",
  });

  slide3.addText("Top Siswa Perlu Pembinaan", {
    x: 0.6,
    y: 1.1,
    w: 5.9,
    h: 0.35,
    fontSize: 13,
    bold: true,
    color: "B91C1C",
  });

  const pembinaanRows: PptxGenJS.TableRow[] = [
    [
      { text: "Siswa", options: { bold: true, color: WHITE, fill: { color: "991B1B" } } },
      { text: "Kelas", options: { bold: true, color: WHITE, fill: { color: "991B1B" } } },
      { text: "Skor", options: { bold: true, color: WHITE, fill: { color: "991B1B" }, align: "right" } },
      { text: "Predikat", options: { bold: true, color: WHITE, fill: { color: "991B1B" } } },
    ],
  ];

  if (data.perluPembinaan.length === 0) {
    pembinaanRows.push([
      {
        text: "Belum ada siswa dengan catatan pelanggaran.",
        options: { colspan: 4, align: "center", color: SLATE, italic: true },
      },
    ]);
  } else {
    data.perluPembinaan.slice(0, 8).forEach((s, idx) => {
      const fill = idx % 2 === 1 ? "FEF2F2" : WHITE;
      pembinaanRows.push([
        { text: `${s.nama} (${s.nis})`.slice(0, 34), options: { color: INK, fill: { color: fill } } },
        { text: s.namaKelas, options: { color: SLATE, fill: { color: fill } } },
        { text: String(s.skor), options: { bold: true, align: "right", color: "B91C1C", fill: { color: fill } } },
        { text: s.predikat.label, options: { color: INK, fill: { color: fill } } },
      ]);
    });
  }

  slide3.addTable(pembinaanRows, {
    x: 0.6,
    y: 1.5,
    w: 5.9,
    colW: [2.45, 1.25, 0.75, 1.45],
    fontSize: 9.2,
    border: { type: "solid", color: BORDER, pt: 0.5 },
    margin: [0.06, 0.08, 0.06, 0.08],
    rowH: 0.5,
  });

  slide3.addText("Top Siswa Berprestasi", {
    x: 6.82,
    y: 1.1,
    w: 5.9,
    h: 0.35,
    fontSize: 13,
    bold: true,
    color: "15803D",
  });

  const prestasiRows: PptxGenJS.TableRow[] = [
    [
      { text: "Siswa", options: { bold: true, color: WHITE, fill: { color: "166534" } } },
      { text: "Kelas", options: { bold: true, color: WHITE, fill: { color: "166534" } } },
      { text: "Prestasi", options: { bold: true, color: WHITE, fill: { color: "166534" }, align: "right" } },
      { text: "Skor", options: { bold: true, color: WHITE, fill: { color: "166534" }, align: "right" } },
    ],
  ];

  if (data.siswaBerprestasi.length === 0) {
    prestasiRows.push([
      {
        text: "Belum ada catatan prestasi siswa.",
        options: { colspan: 4, align: "center", color: SLATE, italic: true },
      },
    ]);
  } else {
    data.siswaBerprestasi.slice(0, 8).forEach((s, idx) => {
      const fill = idx % 2 === 1 ? "F0FDF4" : WHITE;
      prestasiRows.push([
        { text: `${s.nama} (${s.nis})`.slice(0, 34), options: { color: INK, fill: { color: fill } } },
        { text: s.namaKelas, options: { color: SLATE, fill: { color: fill } } },
        { text: `+${s.totalPrestasi}`, options: { bold: true, align: "right", color: "15803D", fill: { color: fill } } },
        { text: String(s.skor), options: { bold: true, align: "right", color: INK, fill: { color: fill } } },
      ]);
    });
  }

  slide3.addTable(prestasiRows, {
    x: 6.82,
    y: 1.5,
    w: 5.9,
    colW: [2.65, 1.35, 1.0, 0.9],
    fontSize: 9.2,
    border: { type: "solid", color: BORDER, pt: 0.5 },
    margin: [0.06, 0.08, 0.06, 0.08],
    rowH: 0.5,
  });

  slide3.addText(`Dicetak oleh ${actorName} (${roleLabel}) · ${printedAt}`, {
    x: 0.6,
    y: 7.05,
    w: 9.5,
    h: 0.3,
    fontSize: 9,
    color: SLATE,
  });
  slide3.addText("Halaman 3 / 3", {
    x: 11.2,
    y: 7.05,
    w: 1.5,
    h: 0.3,
    fontSize: 9,
    color: SLATE,
    align: "right",
  });

  const buffer = (await pptx.write({ outputType: "nodebuffer" })) as Buffer;
  const filename = `Dashboard-EPoint-SMKTiaraNusa_${stamp}.pptx`;

  return new NextResponse(new Uint8Array(buffer), {
    status: 200,
    headers: {
      "content-type": "application/vnd.openxmlformats-officedocument.presentationml.presentation",
      "content-disposition": `attachment; filename="${filename}"`,
      "cache-control": "no-store",
    },
  });
}
