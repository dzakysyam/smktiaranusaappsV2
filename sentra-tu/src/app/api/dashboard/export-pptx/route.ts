import { NextRequest, NextResponse } from "next/server";
import PptxGenJS from "pptxgenjs";
import { actor, respond } from "@/lib/request";
import { store } from "@/lib/prisma-store";
import { financeStore } from "@/lib/prisma-finance-store";
import {
  buildFinanceOverview,
  buildRows,
  cashSeries,
  comparePeriods,
  followUps,
  formatShortDate,
  granularityLabel,
  letterSegments,
  periodNames,
  reportSegments,
  syncSegments,
  waitingLabel,
  workSeries,
  type Granularity,
} from "@/lib/dashboard-model";
import { ROLE_LABEL } from "@/lib/roles";
import { formatActorName, formatRupiah } from "@/lib/ui-labels";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const NAVY = "123568";
const NAVY_DARK = "0C2449";
const GOLD = "C9A24D";
const SLATE = "475569";
const INK = "0F172A";
const SURFACE = "F8FAFC";
const BORDER = "CBD5E1";
const WHITE = "FFFFFF";

function parseGranularity(raw: string | null): Granularity {
  const v = (raw ?? "weekly").trim().toLowerCase();
  if (v === "daily" || v === "harian") return "harian";
  if (v === "monthly" || v === "bulanan") return "bulanan";
  return "mingguan";
}

function settled<T>(result: PromiseSettledResult<T>): T | null {
  return result.status === "fulfilled" ? result.value : null;
}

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
  const g = (t: string) => parts.find(p => p.type === t)?.value ?? "00";
  return {
    display: `${g("day")}-${g("month")}-${g("year")} ${g("hour")}:${g("minute")} WIB`,
    stamp: `${g("year")}${g("month")}${g("day")}-${g("hour")}${g("minute")}`,
  };
}

export async function GET(req: NextRequest) {
  try {
    const user = actor(req);
    const granularity = parseGranularity(req.nextUrl.searchParams.get("granularity"));
    const now = new Date();
    const nowIso = now.toISOString();
    const { display: printedAt, stamp } = formatWibDate(now);

    const [lettersRes, reportsRes, datesRes, chargesRes, paymentsRes] = await Promise.allSettled([
      store.listLetters(),
      store.listReports(),
      store.activityDates(),
      financeStore.chargesWithPayments(),
      financeStore.paymentTimeline(),
    ]);

    const letters = settled(lettersRes) ?? [];
    const reports = settled(reportsRes) ?? [];
    const rowMeta = settled(datesRes) ?? {};
    const charges = settled(chargesRes);
    const payments = settled(paymentsRes) ?? [];
    const financeSummary = charges ? buildFinanceOverview(charges) : null;

    const rows = buildRows(letters, reports, rowMeta);
    const queue = followUps(rows, payments, nowIso);
    const letterCompare = comparePeriods(workSeries(rows.filter(r => r.kind === "surat"), nowIso, granularity));
    const reportCompare = comparePeriods(workSeries(rows.filter(r => r.kind === "laporan"), nowIso, granularity));
    const cashCompare = comparePeriods(cashSeries(payments, nowIso, granularity));
    const names = periodNames[granularity];
    const roleLabel = ROLE_LABEL[user.role] ?? user.role;
    const actorName = formatActorName(user);

    const pptx = new PptxGenJS();
    pptx.layout = "LAYOUT_WIDE";
    pptx.author = actorName;
    pptx.company = "SMK Tiara Nusa One";
    pptx.subject = "Dashboard Operasional SENTRA TU";
    pptx.title = `Dashboard Operasional SENTRA TU (${granularityLabel[granularity]})`;

    // =========================================================================
    // SLIDE 1: Executive Cover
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

    slide1.addText("SMK TIARA NUSA ONE · SISTEM TATA USAHA", {
      x: 0.9,
      y: 1.15,
      w: 11.4,
      h: 0.4,
      fontSize: 12,
      bold: true,
      color: GOLD,
      charSpacing: 2,
    });
    slide1.addText("Dashboard Operasional SENTRA TU", {
      x: 0.9,
      y: 1.75,
      w: 11.4,
      h: 1.2,
      fontSize: 36,
      bold: true,
      color: WHITE,
    });
    slide1.addText(
      `Ringkasan Kinerja Surat Keluar, Laporan TU, dan Penerimaan Pembiayaan (${granularityLabel[granularity]} · ${names.current})`,
      {
        x: 0.9,
        y: 3.05,
        w: 10.8,
        h: 0.8,
        fontSize: 16,
        color: "E2E8F0",
      },
    );

    const metaCards = [
      { label: "Peran Pengguna", value: roleLabel },
      { label: "Periode Ringkasan", value: `${granularityLabel[granularity]} (${names.current})` },
      { label: "Dicetak Oleh", value: actorName },
      { label: "Tanggal Cetak", value: printedAt },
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
        line: { color: "264C84", width: 1 },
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

    slide1.addText("Jl. Situ Jatijajar No. 04, Tapos, Depok 16451 · Kompetensi Keahlian TJKT & MPLB", {
      x: 0.9,
      y: 6.95,
      w: 11.4,
      h: 0.35,
      fontSize: 10,
      color: "CBD5E1",
    });

    // =========================================================================
    // SLIDE 2: 4 KPI Cards + Status Breakdown Table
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
    slide2.addText("Indikator Utama & Ringkasan Status Operasional", {
      x: 0.6,
      y: 0.2,
      w: 9.5,
      h: 0.5,
      fontSize: 20,
      bold: true,
      color: WHITE,
    });
    slide2.addText(`${granularityLabel[granularity]} · ${printedAt}`, {
      x: 9.8,
      y: 0.28,
      w: 3.0,
      h: 0.35,
      fontSize: 10,
      color: GOLD,
      align: "right",
    });

    const kpis = [
      {
        label: "Perlu Ditindaklanjuti",
        value: String(queue.length),
        sub: queue.length > 0 ? "Termasuk antrean surat, laporan & cek bayar" : "Tidak ada antrean tertunda",
        accent: queue.length > 0 ? "B45309" : "0F766E",
      },
      {
        label: "Surat Diperbarui",
        value: String(letterCompare.current),
        sub: `${names.current} · Total ${letters.length} surat tercatat`,
        accent: NAVY,
      },
      {
        label: "Laporan Diperbarui",
        value: String(reportCompare.current),
        sub: `${names.current} · Total ${reports.length} laporan TU`,
        accent: NAVY,
      },
      {
        label: "Uang Masuk",
        value: formatRupiah(cashCompare.current),
        sub: `${names.current} · Pembayaran diterima`,
        accent: "0F766E",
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
        fontSize: k.value.length > 10 ? 18 : 24,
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

    slide2.addText("Ringkasan Distribusi Status Modul SENTRA", {
      x: 0.6,
      y: 3.0,
      w: 12.1,
      h: 0.35,
      fontSize: 14,
      bold: true,
      color: NAVY,
    });

    const letterSeg = letterSegments(letters);
    const reportSeg = reportSegments(reports);
    const syncSeg = syncSegments(reports);
    const totalPayments = financeSummary ? financeSummary.verifiedCount + financeSummary.pendingCount : 0;

    const statusRows: PptxGenJS.TableRow[] = [
      [
        { text: "Area Operasional", options: { bold: true, color: WHITE, fill: { color: NAVY } } },
        { text: "Total", options: { bold: true, color: WHITE, fill: { color: NAVY }, align: "right" } },
        { text: "Rincian Status", options: { bold: true, color: WHITE, fill: { color: NAVY } } },
      ],
      [
        { text: "Surat Keluar", options: { bold: true, color: INK } },
        { text: `${letters.length} surat`, options: { align: "right", color: INK } },
        { text: letterSeg.map(s => `${s.label}: ${s.count}`).join("  |  "), options: { color: SLATE } },
      ],
      [
        { text: "Laporan TU", options: { bold: true, color: INK } },
        { text: `${reports.length} laporan`, options: { align: "right", color: INK } },
        { text: reportSeg.map(s => `${s.label}: ${s.count}`).join("  |  "), options: { color: SLATE } },
      ],
      [
        { text: "Pengiriman Humanis", options: { bold: true, color: INK } },
        { text: `${reports.filter(r => r.syncStatus === "SENT").length} / ${reports.length}`, options: { align: "right", color: INK } },
        { text: syncSeg.map(s => `${s.label}: ${s.count}`).join("  |  "), options: { color: SLATE } },
      ],
      [
        { text: "Pembayaran Murid", options: { bold: true, color: INK } },
        { text: financeSummary ? `${totalPayments} transaksi` : "Belum tersedia", options: { align: "right", color: INK } },
        {
          text: financeSummary
            ? `Sudah dibayar: ${financeSummary.verifiedCount}  |  Menunggu cek: ${financeSummary.pendingCount}  |  Tagihan tercatat: ${financeSummary.totalCharges}`
            : "Belum ada data pembayaran tercatat",
          options: { color: SLATE },
        },
      ],
    ];

    slide2.addTable(statusRows, {
      x: 0.6,
      y: 3.45,
      w: 12.13,
      colW: [2.7, 2.0, 7.43],
      fontSize: 11,
      border: { type: "solid", color: BORDER, pt: 0.5 },
      fill: { color: WHITE },
      margin: [0.1, 0.14, 0.1, 0.14],
      rowH: 0.62,
    });

    slide2.addText("SENTRA Tata Usaha · SMK Tiara Nusa One", {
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
    // SLIDE 3: Daftar Pekerjaan Terbaru & Antrean Tindak Lanjut (Top 10)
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
    slide3.addText("Daftar Pekerjaan Terbaru & Antrean Tindak Lanjut", {
      x: 0.6,
      y: 0.2,
      w: 9.5,
      h: 0.5,
      fontSize: 20,
      bold: true,
      color: WHITE,
    });
    slide3.addText(`Top 10 Prioritas · ${roleLabel}`, {
      x: 9.8,
      y: 0.28,
      w: 3.0,
      h: 0.35,
      fontSize: 10,
      color: GOLD,
      align: "right",
    });

    const combinedTop: { jenis: string; pekerjaan: string; status: string; keterangan: string }[] = [];
    for (const q of queue.slice(0, 5)) {
      combinedTop.push({
        jenis: q.kind === "surat" ? "Antrean Surat" : q.kind === "laporan" ? "Antrean Laporan" : "Antrean Bayar",
        pekerjaan: q.title,
        status: q.statusLabel,
        keterangan: `${q.detail} (${waitingLabel(q.waitingDays)})`,
      });
    }
    const seenTitles = new Set(combinedTop.map(i => `${i.pekerjaan}::${i.status}`));
    for (const r of rows) {
      if (combinedTop.length >= 10) break;
      const key = `${r.title}::${r.statusLabel}`;
      if (seenTitles.has(key)) continue;
      seenTitles.add(key);
      combinedTop.push({
        jenis: r.kind === "surat" ? "Surat" : "Laporan",
        pekerjaan: r.title,
        status: r.syncLabel ? `${r.statusLabel} (${r.syncLabel})` : r.statusLabel,
        keterangan: r.updatedAt ? `${r.party} · ${formatShortDate(r.updatedAt)}` : r.party,
      });
    }

    const tableRows: PptxGenJS.TableRow[] = [
      [
        { text: "No", options: { bold: true, color: WHITE, fill: { color: NAVY }, align: "center" } },
        { text: "Jenis", options: { bold: true, color: WHITE, fill: { color: NAVY } } },
        { text: "Pekerjaan / Antrean", options: { bold: true, color: WHITE, fill: { color: NAVY } } },
        { text: "Status", options: { bold: true, color: WHITE, fill: { color: NAVY } } },
        { text: "Keterangan / Pembaruan", options: { bold: true, color: WHITE, fill: { color: NAVY } } },
      ],
    ];

    if (combinedTop.length === 0) {
      tableRows.push([
        {
          text: "Belum ada pekerjaan atau antrean tindak lanjut yang tercatat pada SENTRA.",
          options: { colspan: 5, align: "center", color: SLATE, italic: true },
        },
      ]);
    } else {
      combinedTop.slice(0, 10).forEach((item, idx) => {
        const rowFill = idx % 2 === 1 ? "F1F5F9" : WHITE;
        tableRows.push([
          { text: String(idx + 1), options: { align: "center", color: SLATE, fill: { color: rowFill } } },
          { text: item.jenis, options: { bold: true, color: NAVY, fill: { color: rowFill } } },
          { text: item.pekerjaan.slice(0, 68), options: { color: INK, fill: { color: rowFill } } },
          { text: item.status.slice(0, 32), options: { color: INK, fill: { color: rowFill } } },
          { text: item.keterangan.slice(0, 64), options: { color: SLATE, fill: { color: rowFill } } },
        ]);
      });
    }

    slide3.addTable(tableRows, {
      x: 0.6,
      y: 1.15,
      w: 12.13,
      colW: [0.55, 1.7, 3.65, 2.35, 3.88],
      fontSize: 9.5,
      border: { type: "solid", color: BORDER, pt: 0.5 },
      margin: [0.07, 0.1, 0.07, 0.1],
      rowH: 0.48,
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
    const filename = `Dashboard-SENTRA-TU-${granularityLabel[granularity]}_${stamp}.pptx`;

    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "content-type": "application/vnd.openxmlformats-officedocument.presentationml.presentation",
        "content-disposition": `attachment; filename="${filename}"`,
        "cache-control": "no-store",
      },
    });
  } catch (e) {
    return respond(e);
  }
}
