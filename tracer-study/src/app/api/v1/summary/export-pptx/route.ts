import { NextResponse } from 'next/server';
import PptxGenJS from 'pptxgenjs';
import { readSessionCookieFromRequest, verifySessionToken } from '@/lib/auth';
import {
  ACTIVITY_STATUSES,
  ACTIVITY_STATUS_LABELS,
  MAJOR_RELEVANCE_LABELS,
  MAJOR_RELEVANCE_VALUES,
  TRACER_ROLE_LABELS,
  VERIFICATION_STATUS_LABELS,
  type MetricRatio,
} from '@/lib/tracer-domain';
import { getReadyTracerStore } from '@/lib/tracer-store';

export const dynamic = 'force-dynamic';

const NAVY = '123568';
const INK = '18181B';
const MUTED = '52525B';
const CREAM = 'F8F5EE';
const WHITE = 'FFFFFF';
const BORDER = 'E4E4E7';
const GREEN = '059669';
const AMBER = 'D97706';

function fmtPct(r: MetricRatio): string {
  return r.percent === null ? 'Belum tersedia' : `${String(r.percent).replace('.', ',')}%`;
}

/**
 * GET /api/v1/summary/export-pptx
 * Ekspor presentasi PowerPoint (.pptx) langsung dari Dashboard Tracer Study untuk SEMUA role.
 */
export async function GET(request: Request) {
  const actor = verifySessionToken(readSessionCookieFromRequest(request));
  if (!actor) {
    return NextResponse.json(
      { error: { code: 'NOT_AUTHENTICATED', message: 'Sesi login diperlukan.' } },
      { status: 401 },
    );
  }

  const store = await getReadyTracerStore();
  const pptx = new PptxGenJS();
  pptx.layout = 'LAYOUT_WIDE';
  pptx.author = 'Tracer Study - SMK Tiara Nusa One';
  pptx.company = 'SMK Tiara Nusa One';

  const tanggalCetak = new Intl.DateTimeFormat('id-ID', {
    dateStyle: 'long',
    timeZone: 'Asia/Jakarta',
  }).format(new Date());

  if (actor.role === 'SISWA' && actor.alumniId) {
    const rec = store.ensureStudentRecord(actor.alumniId, actor.displayName);
    pptx.title = `Ringkasan Tracer Study - ${rec.fullName}`;

    const s1 = pptx.addSlide();
    s1.background = { color: NAVY };
    s1.addText('SMK TIARA NUSA ONE · TRACER STUDY', {
      x: 0.8,
      y: 1.3,
      w: 11.5,
      h: 0.45,
      fontSize: 13,
      bold: true,
      color: '93C5FD',
      fontFace: 'Calibri',
      charSpacing: 3,
    });
    s1.addText('Ringkasan Biodata & Status Alumni', {
      x: 0.8,
      y: 1.9,
      w: 11.5,
      h: 1.0,
      fontSize: 34,
      bold: true,
      color: WHITE,
      fontFace: 'Calibri',
    });
    s1.addText(`${rec.fullName} (${rec.alumniId}) · Angkatan ${rec.graduationYear} · ${rec.major}`, {
      x: 0.8,
      y: 3.1,
      w: 11.5,
      h: 0.5,
      fontSize: 16,
      color: CREAM,
      fontFace: 'Calibri',
    });
    s1.addText(`Role: ${TRACER_ROLE_LABELS[actor.role]}\nTanggal cetak: ${tanggalCetak}`, {
      x: 0.8,
      y: 4.3,
      w: 9,
      h: 0.9,
      fontSize: 13,
      color: 'E2E8F0',
      fontFace: 'Calibri',
    });

    const s2 = pptx.addSlide();
    s2.background = { color: CREAM };
    s2.addText('Status Tracer Study Saya', {
      x: 0.7,
      y: 0.5,
      w: 11.8,
      h: 0.6,
      fontSize: 24,
      bold: true,
      color: NAVY,
      fontFace: 'Calibri',
    });

    const rows: PptxGenJS.TableRow[] = [
      [
        { text: 'Informasi', options: { bold: true, fill: { color: NAVY }, color: WHITE } },
        { text: 'Keterangan', options: { bold: true, fill: { color: NAVY }, color: WHITE } },
      ],
      [{ text: 'ID Alumni', options: { bold: true, color: INK } }, { text: rec.alumniId, options: { color: INK } }],
      [{ text: 'Nama Lengkap', options: { bold: true, color: INK } }, { text: rec.fullName, options: { color: INK } }],
      [{ text: 'Tahun Lulus / Jurusan', options: { bold: true, color: INK } }, { text: `${rec.graduationYear} / ${rec.major}`, options: { color: INK } }],
      [{ text: 'Status Kegiatan', options: { bold: true, color: INK } }, { text: ACTIVITY_STATUS_LABELS[rec.activityStatus], options: { color: NAVY, bold: true } }],
      [{ text: 'Status Verifikasi BK', options: { bold: true, color: INK } }, { text: VERIFICATION_STATUS_LABELS[rec.verificationStatus], options: { color: GREEN, bold: true } }],
      [{ text: 'Perusahaan / Usaha', options: { bold: true, color: INK } }, { text: [rec.company, rec.position].filter(Boolean).join(' — ') || '-', options: { color: INK } }],
      [{ text: 'Kampus / Prodi', options: { bold: true, color: INK } }, { text: [rec.campus, rec.studyProgram].filter(Boolean).join(' — ') || '-', options: { color: INK } }],
      [{ text: 'Kesesuaian Jurusan', options: { bold: true, color: INK } }, { text: MAJOR_RELEVANCE_LABELS[rec.majorRelevance], options: { color: INK } }],
    ];

    s2.addTable(rows, {
      x: 0.7,
      y: 1.4,
      w: 11.9,
      fontSize: 12,
      fontFace: 'Calibri',
      border: { type: 'solid', color: BORDER, pt: 0.5 },
      fill: { color: WHITE },
      rowH: 0.52,
      colW: [3.6, 8.3],
    });

    const buffer = (await pptx.write({ outputType: 'nodebuffer' })) as Buffer;
    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        'content-type': 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
        'content-disposition': `attachment; filename="tracer-study-${rec.alumniId.toLowerCase()}.pptx"`,
        'cache-control': 'no-store',
      },
    });
  }

  const url = new URL(request.url);
  const yearParam = url.searchParams.get('year');
  const majorParam = url.searchParams.get('major');
  const graduationYear: number | 'ALL' =
    yearParam && yearParam !== 'ALL' && /^\d{4}$/.test(yearParam) ? Number(yearParam) : 'ALL';
  const major: string | 'ALL' = majorParam && majorParam !== 'ALL' ? majorParam.trim().toUpperCase() : 'ALL';

  const summary = store.getSummary({ graduationYear, major });
  const filterLabel = `Angkatan: ${graduationYear === 'ALL' ? 'Semua' : graduationYear}  |  Jurusan: ${major === 'ALL' ? 'Semua' : major}`;

  pptx.title = `Dashboard Tracer Study - SMK Tiara Nusa One`;

  // Slide 1: Cover
  const slide1 = pptx.addSlide();
  slide1.background = { color: NAVY };
  slide1.addText('SMK TIARA NUSA ONE · TRACER STUDY', {
    x: 0.8,
    y: 1.3,
    w: 11.5,
    h: 0.45,
    fontSize: 13,
    bold: true,
    color: '93C5FD',
    fontFace: 'Calibri',
    charSpacing: 3,
  });
  slide1.addText('Laporan Dashboard Tracer Study Alumni', {
    x: 0.8,
    y: 1.9,
    w: 11.5,
    h: 1.1,
    fontSize: 36,
    bold: true,
    color: WHITE,
    fontFace: 'Calibri',
  });
  slide1.addText(filterLabel, {
    x: 0.8,
    y: 3.15,
    w: 11,
    h: 0.5,
    fontSize: 18,
    color: CREAM,
    fontFace: 'Calibri',
  });
  slide1.addShape(pptx.ShapeType.line, {
    x: 0.8,
    y: 4.1,
    w: 3.2,
    h: 0,
    line: { color: '60A5FA', width: 2 },
  });
  slide1.addText(
    `Disiapkan oleh: ${actor.displayName} (${TRACER_ROLE_LABELS[actor.role]})\nTanggal cetak: ${tanggalCetak}`,
    {
      x: 0.8,
      y: 4.4,
      w: 10,
      h: 0.9,
      fontSize: 13,
      color: 'E2E8F0',
      fontFace: 'Calibri',
    },
  );

  // Slide 2: KPI & Distribusi Kegiatan
  const slide2 = pptx.addSlide();
  slide2.background = { color: CREAM };
  slide2.addText('Ringkasan KPI & Distribusi Kegiatan Alumni', {
    x: 0.7,
    y: 0.45,
    w: 11.8,
    h: 0.55,
    fontSize: 24,
    bold: true,
    color: NAVY,
    fontFace: 'Calibri',
  });
  slide2.addText(filterLabel, {
    x: 0.7,
    y: 0.98,
    w: 11.8,
    h: 0.32,
    fontSize: 11,
    color: MUTED,
    fontFace: 'Calibri',
  });

  const kpis = [
    { label: 'Total Lulusan', value: String(summary.totalGraduates), sub: 'Basis pembagi', accent: NAVY },
    { label: 'Terverifikasi BK', value: String(summary.verifiedCount), sub: fmtPct(summary.verificationRate), accent: GREEN },
    { label: 'Menunggu Verifikasi', value: String(summary.unverifiedCount), sub: 'Antrean BK', accent: AMBER },
    { label: 'Belum Diketahui', value: String(summary.unknownCount), sub: fmtPct(summary.activityDistribution.BELUM_DIKETAHUI), accent: MUTED },
  ];

  kpis.forEach((card, idx) => {
    const x = 0.7 + idx * 3.05;
    slide2.addShape(pptx.ShapeType.roundRect, {
      x,
      y: 1.5,
      w: 2.8,
      h: 1.55,
      fill: { color: WHITE },
      line: { color: BORDER, width: 1 },
      rectRadius: 0.08,
    });
    slide2.addText(card.label, {
      x: x + 0.18,
      y: 1.65,
      w: 2.44,
      h: 0.35,
      fontSize: 11,
      bold: true,
      color: MUTED,
      fontFace: 'Calibri',
    });
    slide2.addText(card.value, {
      x: x + 0.18,
      y: 2.02,
      w: 2.44,
      h: 0.55,
      fontSize: 26,
      bold: true,
      color: card.accent,
      fontFace: 'Calibri',
    });
    slide2.addText(card.sub, {
      x: x + 0.18,
      y: 2.62,
      w: 2.44,
      h: 0.3,
      fontSize: 10,
      color: MUTED,
      fontFace: 'Calibri',
    });
  });

  const actRows: PptxGenJS.TableRow[] = [
    [
      { text: 'Kategori Kegiatan Alumni', options: { bold: true, fill: { color: NAVY }, color: WHITE } },
      { text: 'Jumlah', options: { bold: true, fill: { color: NAVY }, color: WHITE, align: 'right' } },
      { text: 'Pembagi', options: { bold: true, fill: { color: NAVY }, color: WHITE, align: 'right' } },
      { text: 'Persentase', options: { bold: true, fill: { color: NAVY }, color: WHITE, align: 'right' } },
    ],
  ];
  for (const status of ACTIVITY_STATUSES) {
    const r = summary.activityDistribution[status];
    actRows.push([
      { text: ACTIVITY_STATUS_LABELS[status], options: { color: INK } },
      { text: String(r.count), options: { align: 'right', color: INK } },
      { text: String(r.denominator), options: { align: 'right', color: MUTED } },
      { text: fmtPct(r), options: { align: 'right', bold: true, color: NAVY } },
    ]);
  }
  slide2.addTable(actRows, {
    x: 0.7,
    y: 3.35,
    w: 11.9,
    fontSize: 11,
    fontFace: 'Calibri',
    border: { type: 'solid', color: BORDER, pt: 0.5 },
    fill: { color: WHITE },
    rowH: 0.44,
    colW: [6.4, 1.7, 1.7, 2.1],
  });

  // Slide 3: Kesesuaian Jurusan
  const slide3 = pptx.addSlide();
  slide3.background = { color: CREAM };
  slide3.addText('Analisis Kesesuaian Jurusan Lulusan', {
    x: 0.7,
    y: 0.45,
    w: 11.8,
    h: 0.55,
    fontSize: 24,
    bold: true,
    color: NAVY,
    fontFace: 'Calibri',
  });
  slide3.addText(`Tingkat respons: ${fmtPct(summary.responseRate)} (${summary.respondedCount}/${summary.totalGraduates})`, {
    x: 0.7,
    y: 1.0,
    w: 11.8,
    h: 0.35,
    fontSize: 12,
    color: MUTED,
    fontFace: 'Calibri',
  });

  const relRows: PptxGenJS.TableRow[] = [
    [
      { text: 'Tingkat Kesesuaian Jurusan', options: { bold: true, fill: { color: NAVY }, color: WHITE } },
      { text: 'Jumlah', options: { bold: true, fill: { color: NAVY }, color: WHITE, align: 'right' } },
      { text: 'Basis Pembagi', options: { bold: true, fill: { color: NAVY }, color: WHITE, align: 'right' } },
      { text: 'Persentase', options: { bold: true, fill: { color: NAVY }, color: WHITE, align: 'right' } },
    ],
  ];
  for (const rel of MAJOR_RELEVANCE_VALUES) {
    const r = summary.relevanceDistribution[rel];
    relRows.push([
      { text: MAJOR_RELEVANCE_LABELS[rel], options: { color: INK } },
      { text: String(r.count), options: { align: 'right', color: INK } },
      { text: String(r.denominator), options: { align: 'right', color: MUTED } },
      { text: fmtPct(r), options: { align: 'right', bold: true, color: NAVY } },
    ]);
  }
  slide3.addTable(relRows, {
    x: 0.7,
    y: 1.65,
    w: 11.9,
    fontSize: 12,
    fontFace: 'Calibri',
    border: { type: 'solid', color: BORDER, pt: 0.5 },
    fill: { color: WHITE },
    rowH: 0.58,
    colW: [6.2, 1.8, 1.8, 2.1],
  });

  const buffer = (await pptx.write({ outputType: 'nodebuffer' })) as Buffer;
  const suffix = graduationYear === 'ALL' ? 'semua-angkatan' : `angkatan-${graduationYear}`;

  return new NextResponse(new Uint8Array(buffer), {
    status: 200,
    headers: {
      'content-type': 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
      'content-disposition': `attachment; filename="dashboard-tracer-study-${suffix}.pptx"`,
      'cache-control': 'no-store',
    },
  });
}
