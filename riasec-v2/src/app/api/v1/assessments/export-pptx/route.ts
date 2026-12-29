import { NextRequest, NextResponse } from "next/server";
import PptxGenJS from "pptxgenjs";
import { hasPermission, isBkStaff, roleLabel } from "@/lib/rbac";
import { findAssessmentByNisAndPeriod, getBkDashboardData } from "@/lib/repository";
import {
  DEFAULT_PERIOD_LABEL,
  getMinatCategory,
  MINAT_CATEGORIES,
  RIASEC_META,
  type RiasecCode,
} from "@/lib/riasec-instrument";
import { getSession } from "@/lib/session";

export const dynamic = "force-dynamic";

const FOREST = "0B5146";
const EMERALD = "1D7347";
const MINT = "E7F2EF";
const SAND = "F7F6F1";
const GOLD = "FFE4A3";
const GOLD_INK = "4A3400";
const AMBER = "B45309";
const INK = "182820";
const MUTED = "45594F";
const BORDER = "D9E1D9";
const WHITE = "FFFFFF";

const CODES: readonly RiasecCode[] = ["R", "I", "A", "S", "E", "C"];

function nowWibLabel(): string {
  return (
    new Date().toLocaleString("id-ID", {
      timeZone: "Asia/Jakarta",
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }) + " WIB"
  );
}

function safeFilePart(s: string): string {
  return s.replace(/[^a-zA-Z0-9._-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "riasec";
}

export async function GET(request: NextRequest) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json(
      { error: "Sesi tidak ditemukan. Silakan masuk lewat Humanis Insight." },
      { status: 401 },
    );
  }

  const periodLabel =
    request.nextUrl.searchParams.get("period")?.trim() ||
    request.nextUrl.searchParams.get("periode")?.trim() ||
    DEFAULT_PERIOD_LABEL;
  const kelas = request.nextUrl.searchParams.get("kelas")?.trim() || "";

  const pptx = new PptxGenJS();
  pptx.layout = "LAYOUT_WIDE";
  pptx.author = "RIASEC Minat & Bakat — SMK Tiara Nusa One";
  pptx.company = "SMK Tiara Nusa One";

  const generatedAt = nowWibLabel();
  const roleText = roleLabel(session.role);

  // Mode 1: SISWA — 2-slide personal RIASEC & Minat Bakat result deck
  if (!isBkStaff(session.role)) {
    const nis = session.nis || session.username || "";
    if (!nis) {
      return NextResponse.json(
        { error: "Akun siswa belum terhubung ke NIS di Humanis Insight." },
        { status: 400 },
      );
    }
    const record = await findAssessmentByNisAndPeriod(nis, periodLabel);
    if (!record) {
      return NextResponse.json(
        { error: `Hasil asesmen periode ${periodLabel} belum ditemukan.` },
        { status: 404 },
      );
    }

    const domMeta = RIASEC_META[record.dominant];
    pptx.title = `Hasil RIASEC ${record.nama} (${record.hollandCode})`;

    // Slide 1: Cover + Kode Holland
    const s1 = pptx.addSlide();
    s1.background = { color: FOREST };
    s1.addShape(pptx.ShapeType.rect, { x: 0, y: 0, w: 0.25, h: 7.5, fill: { color: GOLD } });
    s1.addText("SMK TIARA NUSA ONE · BIMBINGAN & KONSELING", {
      x: 0.85, y: 0.85, w: 11.2, h: 0.4, fontSize: 13, bold: true, color: GOLD, charSpacing: 2,
    });
    s1.addText("Hasil Refleksi Minat & Bakat RIASEC", {
      x: 0.85, y: 1.45, w: 11.4, h: 0.85, fontSize: 34, bold: true, color: WHITE,
    });
    s1.addText(record.nama, {
      x: 0.85, y: 2.38, w: 8.2, h: 0.6, fontSize: 24, bold: true, color: "D1FAE5",
    });
    s1.addText(`NIS ${record.nis}  ·  Kelas ${record.kelas}  ·  Periode ${record.periodLabel}`, {
      x: 0.85, y: 3.0, w: 8.5, h: 0.42, fontSize: 15, color: "E2E8F0",
    });

    // Big Holland Code Badge
    s1.addShape(pptx.ShapeType.roundRect, {
      x: 9.6, y: 2.15, w: 3.0, h: 2.1, fill: { color: GOLD }, rectRadius: 0.16,
    });
    s1.addText("KODE HOLLAND", {
      x: 9.7, y: 2.35, w: 2.8, h: 0.35, fontSize: 11, bold: true, color: GOLD_INK, align: "center",
    });
    s1.addText(record.hollandCode, {
      x: 9.7, y: 2.75, w: 2.8, h: 0.95, fontSize: 48, bold: true, color: GOLD_INK, align: "center",
    });
    s1.addText(`Dominan: ${record.dominant}`, {
      x: 9.7, y: 3.78, w: 2.8, h: 0.35, fontSize: 12, bold: true, color: FOREST, align: "center",
    });

    // Dominant Type description card
    s1.addShape(pptx.ShapeType.roundRect, {
      x: 0.85, y: 4.55, w: 11.75, h: 1.95, fill: { color: "0E6254" }, rectRadius: 0.12,
    });
    s1.addText(`Tipe Kepribadian Dominan: ${domMeta.name}`, {
      x: 1.15, y: 4.75, w: 11.15, h: 0.4, fontSize: 16, bold: true, color: GOLD,
    });
    s1.addText(domMeta.description, {
      x: 1.15, y: 5.2, w: 11.15, h: 0.72, fontSize: 13, color: WHITE,
    });
    s1.addText(`Contoh bidang karir: ${domMeta.careerExamples.join(" · ")}`, {
      x: 1.15, y: 5.95, w: 11.15, h: 0.4, fontSize: 11.5, color: "D1FAE5",
    });

    s1.addText(`Dihasilkan oleh Portal RIASEC SMK Tiara Nusa One · ${generatedAt}`, {
      x: 0.85, y: 6.9, w: 11.7, h: 0.3, fontSize: 10, color: "A7F3D0",
    });

    // Slide 2: Skor 6 Tipe RIASEC + Top Minat & Bakat
    const s2 = pptx.addSlide();
    s2.background = { color: SAND };
    s2.addShape(pptx.ShapeType.rect, { x: 0, y: 0, w: 13.333, h: 0.9, fill: { color: FOREST } });
    s2.addText(`Profil Skor RIASEC, Minat & Bakat — ${record.nama}`, {
      x: 0.6, y: 0.22, w: 9.5, h: 0.45, fontSize: 18, bold: true, color: WHITE,
    });
    s2.addText(`Kode Holland: ${record.hollandCode}`, {
      x: 10.2, y: 0.25, w: 2.55, h: 0.4, fontSize: 13, bold: true, color: GOLD, align: "right",
    });

    // Left: 6 RIASEC Scores Table
    s2.addText("Skor 6 Tipe RIASEC Holland (Maks. 24)", {
      x: 0.6, y: 1.12, w: 6.2, h: 0.35, fontSize: 13, bold: true, color: FOREST,
    });
    const sortedCodes = [...CODES].sort((a, b) => (record.riasecScores[b] ?? 0) - (record.riasecScores[a] ?? 0));
    const riasecRows: PptxGenJS.TableRow[] = [
      [
        { text: "Kode", options: { bold: true, color: WHITE, fill: { color: FOREST }, align: "center" } },
        { text: "Tipe Kepribadian", options: { bold: true, color: WHITE, fill: { color: FOREST } } },
        { text: "Skor", options: { bold: true, color: WHITE, fill: { color: FOREST }, align: "right" } },
        { text: "%", options: { bold: true, color: WHITE, fill: { color: FOREST }, align: "right" } },
      ],
    ];
    sortedCodes.forEach((code, idx) => {
      const score = record.riasecScores[code] ?? 0;
      const pct = Math.round((score / 24) * 100);
      const bg = idx === 0 ? MINT : idx % 2 === 0 ? WHITE : "F1F5F2";
      riasecRows.push([
        { text: code, options: { bold: true, align: "center", fill: { color: bg }, color: FOREST } },
        { text: RIASEC_META[code].name, options: { bold: idx < 3, fill: { color: bg }, color: INK } },
        { text: `${score} / 24`, options: { align: "right", fill: { color: bg }, color: INK } },
        { text: `${pct}%`, options: { align: "right", bold: true, fill: { color: bg }, color: FOREST } },
      ]);
    });
    s2.addTable(riasecRows, {
      x: 0.6, y: 1.52, w: 6.0, colW: [0.85, 3.15, 1.05, 0.95],
      fontSize: 11, border: { pt: 0.5, color: BORDER }, rowH: 0.42, valign: "middle",
    });

    // Right: Top Minat Categories
    s2.addText("Skor 8 Aspek Minat (Maks. 20)", {
      x: 6.95, y: 1.12, w: 5.8, h: 0.35, fontSize: 13, bold: true, color: FOREST,
    });
    const sortedMinat = [...MINAT_CATEGORIES].sort(
      (a, b) => (record.minatScores[b.key] ?? 0) - (record.minatScores[a.key] ?? 0),
    );
    const minatRows: PptxGenJS.TableRow[] = [
      [
        { text: "Kategori Minat", options: { bold: true, color: WHITE, fill: { color: EMERALD } } },
        { text: "Skor", options: { bold: true, color: WHITE, fill: { color: EMERALD }, align: "right" } },
        { text: "Kategori", options: { bold: true, color: WHITE, fill: { color: EMERALD } } },
      ],
    ];
    sortedMinat.forEach((cat, idx) => {
      const score = record.minatScores[cat.key] ?? 0;
      const bg = idx % 2 === 0 ? WHITE : "F1F5F2";
      minatRows.push([
        { text: cat.label, options: { fill: { color: bg }, color: INK, bold: idx < 3 } },
        { text: `${score}/20`, options: { align: "right", fill: { color: bg }, color: FOREST, bold: true } },
        { text: getMinatCategory(score), options: { fill: { color: bg }, color: MUTED } },
      ]);
    });
    s2.addTable(minatRows, {
      x: 6.95, y: 1.52, w: 5.78, colW: [2.88, 1.15, 1.75],
      fontSize: 10.5, border: { pt: 0.5, color: BORDER }, rowH: 0.34, valign: "middle",
    });

    // Bottom: Top 3 Bakat + Langkah Eksplorasi
    s2.addShape(pptx.ShapeType.roundRect, {
      x: 0.6, y: 4.88, w: 12.13, h: 1.95, fill: { color: WHITE }, line: { color: BORDER, pt: 0.75 }, rectRadius: 0.1,
    });
    s2.addShape(pptx.ShapeType.rect, { x: 0.6, y: 4.88, w: 0.14, h: 1.95, fill: { color: FOREST } });
    s2.addText("Tiga Indikasi Bakat Teratas", {
      x: 0.95, y: 5.02, w: 11.5, h: 0.32, fontSize: 12, bold: true, color: FOREST,
    });
    s2.addText(record.topTalents.join("  ·  ") || "–", {
      x: 0.95, y: 5.36, w: 11.5, h: 0.38, fontSize: 15, bold: true, color: INK,
    });
    s2.addText("Rekomendasi Langkah Eksplorasi:", {
      x: 0.95, y: 5.8, w: 11.5, h: 0.28, fontSize: 11, bold: true, color: MUTED,
    });
    s2.addText(domMeta.explorationSteps.slice(0, 2).map((s, i) => `${i + 1}. ${s}`).join("   "), {
      x: 0.95, y: 6.08, w: 11.5, h: 0.6, fontSize: 10.5, color: INK,
    });

    s2.addText(`SMK Tiara Nusa One · Layanan Bimbingan & Konseling · ${generatedAt}`, {
      x: 0.6, y: 7.05, w: 12.1, h: 0.3, fontSize: 9, color: MUTED,
    });

    const buf = (await pptx.write({ outputType: "nodebuffer" })) as Buffer;
    const filename = `riasec-hasil-${safeFilePart(record.nis)}-${safeFilePart(record.periodLabel)}.pptx`;
    return new NextResponse(new Uint8Array(buf), {
      status: 200,
      headers: {
        "content-type": "application/vnd.openxmlformats-officedocument.presentationml.presentation",
        "content-disposition": `attachment; filename="${filename}"`,
        "cache-control": "no-store",
      },
    });
  }

  // Mode 2: Staff (ADMIN_IT, KEPALA_SEKOLAH, BK) — 3-slide branded deck
  const canViewDetails = hasPermission(session.role, "bk:detail");
  const data = await getBkDashboardData({ periodLabel, kelas });
  const scopeLabel = kelas ? `Kelas ${kelas}` : "Semua Kelas";
  const belumPct = data.totalSiswa > 0 ? Math.round((data.belumAsesmen / data.totalSiswa) * 1000) / 10 : 0;

  pptx.title = `Laporan RIASEC SMK Tiara Nusa One (${data.periodLabel})`;

  // Slide 1: Cover
  const s1 = pptx.addSlide();
  s1.background = { color: FOREST };
  s1.addShape(pptx.ShapeType.rect, { x: 0, y: 0, w: 0.25, h: 7.5, fill: { color: GOLD } });
  s1.addShape(pptx.ShapeType.rect, { x: 10.4, y: 0, w: 2.933, h: 7.5, fill: { color: "083E35" } });

  s1.addText("SMK TIARA NUSA ONE · BIMBINGAN & KONSELING", {
    x: 0.85, y: 0.95, w: 9.2, h: 0.4, fontSize: 13, bold: true, color: GOLD, charSpacing: 2,
  });
  s1.addText("Laporan Asesmen\nMinat & Bakat RIASEC", {
    x: 0.85, y: 1.55, w: 9.3, h: 1.75, fontSize: 38, bold: true, color: WHITE,
  });
  s1.addText(`Periode ${data.periodLabel}  ·  ${scopeLabel}`, {
    x: 0.85, y: 3.45, w: 9.2, h: 0.55, fontSize: 20, bold: true, color: "D1FAE5",
  });
  s1.addText(`${data.totalSiswa} siswa aktif · ${data.sudahAsesmen} sudah asesmen · ${data.availableClasses.length} kelas terpantau`, {
    x: 0.85, y: 4.05, w: 9.2, h: 0.45, fontSize: 14, color: "E2E8F0",
  });

  // Right cover highlight
  s1.addText("PARTISIPASI", {
    x: 10.6, y: 2.35, w: 2.55, h: 0.35, fontSize: 11, bold: true, color: GOLD, align: "center",
  });
  s1.addText(`${data.participationPct}%`, {
    x: 10.55, y: 2.75, w: 2.65, h: 0.9, fontSize: 38, bold: true, color: WHITE, align: "center",
  });
  s1.addText(`${data.sudahAsesmen} / ${data.totalSiswa} Siswa`, {
    x: 10.6, y: 3.7, w: 2.55, h: 0.4, fontSize: 13, color: "A7F3D0", align: "center", bold: true,
  });

  s1.addShape(pptx.ShapeType.roundRect, {
    x: 0.85, y: 5.15, w: 8.8, h: 1.15, fill: { color: "0E6254" }, rectRadius: 0.1,
  });
  s1.addText(`Disusun oleh: ${session.name} (${roleText})`, {
    x: 1.1, y: 5.32, w: 8.3, h: 0.38, fontSize: 13, bold: true, color: WHITE,
  });
  s1.addText(`Waktu ekspor: ${generatedAt} · Sumber data: Portal RIASEC SMK Tiara Nusa One`, {
    x: 1.1, y: 5.75, w: 8.3, h: 0.35, fontSize: 11, color: "A7F3D0",
  });

  // Slide 2: 4 KPI Cards + RIASEC R/I/A/S/E/C Distribution Table
  const s2 = pptx.addSlide();
  s2.background = { color: SAND };
  s2.addShape(pptx.ShapeType.rect, { x: 0, y: 0, w: 13.333, h: 0.9, fill: { color: FOREST } });
  s2.addText("Ringkasan Partisipasi & Distribusi Tipe RIASEC", {
    x: 0.6, y: 0.22, w: 8.8, h: 0.45, fontSize: 19, bold: true, color: WHITE,
  });
  s2.addText(`${data.periodLabel} · ${scopeLabel}`, {
    x: 9.4, y: 0.25, w: 3.35, h: 0.4, fontSize: 12, color: GOLD, align: "right", bold: true,
  });

  const kpis = [
    { label: "Total Siswa Aktif", value: String(data.totalSiswa), sub: scopeLabel, color: FOREST },
    { label: "Sudah Asesmen", value: String(data.sudahAsesmen), sub: `${data.participationPct}% partisipasi`, color: EMERALD },
    { label: "Belum Asesmen", value: String(data.belumAsesmen), sub: `${belumPct}% perlu tindak lanjut`, color: AMBER },
    { label: "Kelas Terpantau", value: String(data.availableClasses.length), sub: `Periode ${data.periodLabel}`, color: "2563EB" },
  ];
  kpis.forEach((k, idx) => {
    const x = 0.6 + idx * 3.09;
    s2.addShape(pptx.ShapeType.roundRect, {
      x, y: 1.12, w: 2.88, h: 1.45, fill: { color: WHITE }, line: { color: BORDER, pt: 0.75 }, rectRadius: 0.1,
    });
    s2.addShape(pptx.ShapeType.rect, { x, y: 1.12, w: 2.88, h: 0.1, fill: { color: k.color } });
    s2.addText(k.label, { x: x + 0.18, y: 1.32, w: 2.52, h: 0.3, fontSize: 11, bold: true, color: MUTED });
    s2.addText(k.value, { x: x + 0.18, y: 1.64, w: 2.52, h: 0.52, fontSize: 28, bold: true, color: INK });
    s2.addText(k.sub, { x: x + 0.18, y: 2.18, w: 2.52, h: 0.28, fontSize: 9.5, color: MUTED });
  });

  s2.addText("Distribusi Tipe Dominan Holland (R · I · A · S · E · C)", {
    x: 0.6, y: 2.82, w: 12.1, h: 0.35, fontSize: 13, bold: true, color: FOREST,
  });

  const distRows: PptxGenJS.TableRow[] = [
    [
      { text: "Kode", options: { bold: true, color: WHITE, fill: { color: FOREST }, align: "center" } },
      { text: "Tipe Kepribadian Holland", options: { bold: true, color: WHITE, fill: { color: FOREST } } },
      { text: "Karakteristik Singkat", options: { bold: true, color: WHITE, fill: { color: FOREST } } },
      { text: "Jumlah Siswa", options: { bold: true, color: WHITE, fill: { color: FOREST }, align: "right" } },
      { text: "Persentase", options: { bold: true, color: WHITE, fill: { color: FOREST }, align: "right" } },
    ],
  ];
  const totalAssessed = Math.max(1, data.assessments.length);
  CODES.forEach((code, idx) => {
    const count = data.typeCounts[code] ?? 0;
    const pct = data.assessments.length > 0 ? Math.round((count / totalAssessed) * 1000) / 10 : 0;
    const bg = idx % 2 === 0 ? WHITE : MINT;
    distRows.push([
      { text: code, options: { bold: true, align: "center", fill: { color: bg }, color: FOREST } },
      { text: RIASEC_META[code].name, options: { bold: true, fill: { color: bg }, color: INK } },
      { text: RIASEC_META[code].description.slice(0, 78) + (RIASEC_META[code].description.length > 78 ? "…" : ""), options: { fill: { color: bg }, color: MUTED } },
      { text: String(count), options: { align: "right", bold: true, fill: { color: bg }, color: INK } },
      { text: `${pct}%`, options: { align: "right", bold: true, fill: { color: bg }, color: FOREST } },
    ]);
  });

  s2.addTable(distRows, {
    x: 0.6, y: 3.22, w: 12.13, colW: [0.85, 2.55, 5.93, 1.45, 1.35],
    fontSize: 10.5, border: { pt: 0.5, color: BORDER }, rowH: 0.48, valign: "middle",
  });

  s2.addText(`SMK Tiara Nusa One · Portal RIASEC · ${generatedAt}`, {
    x: 0.6, y: 7.05, w: 12.1, h: 0.3, fontSize: 9, color: MUTED,
  });

  // Slide 3: Per-Class Completion & Latest Assessments Table
  const s3 = pptx.addSlide();
  s3.background = { color: SAND };
  s3.addShape(pptx.ShapeType.rect, { x: 0, y: 0, w: 13.333, h: 0.9, fill: { color: FOREST } });
  s3.addText("Progres Penyelesaian Per Kelas & Asesmen Terbaru", {
    x: 0.6, y: 0.22, w: 8.8, h: 0.45, fontSize: 19, bold: true, color: WHITE,
  });
  s3.addText(`${data.periodLabel} · ${scopeLabel}`, {
    x: 9.4, y: 0.25, w: 3.35, h: 0.4, fontSize: 12, color: GOLD, align: "right", bold: true,
  });

  // Left Table: Progres Per Kelas
  s3.addText("Rekap Penyelesaian Per Kelas", {
    x: 0.6, y: 1.08, w: 5.9, h: 0.32, fontSize: 12.5, bold: true, color: FOREST,
  });
  const classRows: PptxGenJS.TableRow[] = [
    [
      { text: "Kelas", options: { bold: true, color: WHITE, fill: { color: FOREST } } },
      { text: "Total", options: { bold: true, color: WHITE, fill: { color: FOREST }, align: "right" } },
      { text: "Sudah", options: { bold: true, color: WHITE, fill: { color: FOREST }, align: "right" } },
      { text: "Belum", options: { bold: true, color: WHITE, fill: { color: FOREST }, align: "right" } },
      { text: "% Selesai", options: { bold: true, color: WHITE, fill: { color: FOREST }, align: "right" } },
    ],
  ];
  const shownClasses = data.classProgress.slice(0, 13);
  if (shownClasses.length === 0) {
    classRows.push([
      { text: "Belum ada data kelas.", options: { colspan: 5, align: "center", color: MUTED } },
    ]);
  } else {
    shownClasses.forEach((c, idx) => {
      const bg = idx % 2 === 0 ? WHITE : MINT;
      classRows.push([
        { text: c.kelas, options: { bold: true, fill: { color: bg }, color: INK } },
        { text: String(c.totalSiswa), options: { align: "right", fill: { color: bg }, color: MUTED } },
        { text: String(c.sudahAsesmen), options: { align: "right", fill: { color: bg }, color: EMERALD, bold: true } },
        { text: String(c.belumAsesmen), options: { align: "right", fill: { color: bg }, color: c.belumAsesmen > 0 ? AMBER : MUTED } },
        { text: `${c.persenSudah}%`, options: { align: "right", bold: true, fill: { color: bg }, color: FOREST } },
      ]);
    });
  }
  s3.addTable(classRows, {
    x: 0.6, y: 1.44, w: 5.85, colW: [1.95, 0.85, 0.9, 0.9, 1.25],
    fontSize: 10, border: { pt: 0.5, color: BORDER }, rowH: 0.34, valign: "middle",
  });

  // Right Table: Asesmen Terbaru
  s3.addText(canViewDetails ? "Asesmen Terbaru" : "Catatan Privasi", {
    x: 6.75, y: 1.08, w: 5.95, h: 0.32, fontSize: 12.5, bold: true, color: FOREST,
  });
  if (!canViewDetails) {
    s3.addShape(pptx.ShapeType.roundRect, {
      x: 6.75, y: 1.44, w: 5.98, h: 2.4, fill: { color: WHITE }, line: { color: BORDER, pt: 0.75 }, rectRadius: 0.1,
    });
    s3.addText(
      "Rincian hasil individu siswa dilindungi kebijakan privasi BK. Tabel progres kelas di sebelah kiri menampilkan rekap agregat sekolah secara menyeluruh.",
      { x: 7.0, y: 1.7, w: 5.48, h: 1.8, fontSize: 11.5, color: MUTED },
    );
  } else {
    const latestRows: PptxGenJS.TableRow[] = [
      [
        { text: "NIS", options: { bold: true, color: WHITE, fill: { color: EMERALD } } },
        { text: "Nama Siswa", options: { bold: true, color: WHITE, fill: { color: EMERALD } } },
        { text: "Kelas", options: { bold: true, color: WHITE, fill: { color: EMERALD } } },
        { text: "Holland", options: { bold: true, color: WHITE, fill: { color: EMERALD }, align: "center" } },
      ],
    ];
    const latest = data.assessments.slice(0, 12);
    if (latest.length === 0) {
      latestRows.push([
        { text: "Belum ada pengisian asesmen.", options: { colspan: 4, align: "center", color: MUTED } },
      ]);
    } else {
      latest.forEach((a, idx) => {
        const bg = idx % 2 === 0 ? WHITE : "F1F5F2";
        latestRows.push([
          { text: a.nis, options: { fill: { color: bg }, color: MUTED } },
          { text: a.nama.slice(0, 26), options: { bold: true, fill: { color: bg }, color: INK } },
          { text: a.kelas, options: { fill: { color: bg }, color: MUTED } },
          { text: a.hollandCode, options: { bold: true, align: "center", fill: { color: bg }, color: FOREST } },
        ]);
      });
    }
    s3.addTable(latestRows, {
      x: 6.75, y: 1.44, w: 5.98, colW: [1.45, 2.33, 1.3, 0.9],
      fontSize: 9.8, border: { pt: 0.5, color: BORDER }, rowH: 0.34, valign: "middle",
    });
  }

  s3.addText(`SMK Tiara Nusa One · Portal RIASEC · ${generatedAt}`, {
    x: 0.6, y: 7.05, w: 12.1, h: 0.3, fontSize: 9, color: MUTED,
  });

  const buf = (await pptx.write({ outputType: "nodebuffer" })) as Buffer;
  const fileSuffix = `${safeFilePart(data.periodLabel)}${kelas ? `-${safeFilePart(kelas)}` : ""}`;
  return new NextResponse(new Uint8Array(buf), {
    status: 200,
    headers: {
      "content-type": "application/vnd.openxmlformats-officedocument.presentationml.presentation",
      "content-disposition": `attachment; filename="riasec-laporan-${fileSuffix}.pptx"`,
      "cache-control": "no-store",
    },
  });
}
