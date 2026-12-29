import PptxGenJS from "pptxgenjs";
import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { LABEL_PERAN } from "@/domain/akses";
import { LABEL_STATUS_RAPOR } from "@/domain/rapor";
import { LABEL_STATUS_TL } from "@/domain/tindak-lanjut";
import { aktorDariRequest, galat, tanganiGalat } from "@/lib/api";
import { ringkasanDasbor } from "@/lib/layanan";
import { formatNilai } from "@/lib/utils";

export const dynamic = "force-dynamic";

const NAVY = "0F172A";
const PRIMARY = "1E3A8A";
const ACCENT = "2563EB";
const LIGHT_BG = "F8FAFC";
const CARD_BG = "FFFFFF";
const BORDER = "CBD5E1";
const TEXT_DARK = "0F172A";
const TEXT_MUTED = "475569";
const GREEN = "15803D";
const AMBER = "B45309";
const RED = "B91C1C";

function tanggalCetakId(d: Date): string {
  return d.toLocaleString("id-ID", {
    day: "2-digit",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Jakarta",
  }) + " WIB";
}

function tambahHeaderSlide(slide: PptxGenJS.Slide, judul: string, subjudul: string, hal: string) {
  slide.background = { color: LIGHT_BG };
  slide.addShape("rect", { x: 0, y: 0, w: 13.33, h: 0.92, fill: { color: NAVY } });
  slide.addShape("rect", { x: 0, y: 0.92, w: 13.33, h: 0.06, fill: { color: ACCENT } });
  slide.addText(judul, {
    x: 0.55,
    y: 0.14,
    w: 9.8,
    h: 0.38,
    fontSize: 19,
    bold: true,
    color: "FFFFFF",
    fontFace: "Calibri",
  });
  slide.addText(subjudul, {
    x: 0.55,
    y: 0.52,
    w: 9.8,
    h: 0.28,
    fontSize: 10.5,
    color: "CBD5E1",
    fontFace: "Calibri",
  });
  slide.addText("SMK TIARA NUSA ONE · eRapor", {
    x: 10.2,
    y: 0.22,
    w: 2.6,
    h: 0.28,
    align: "right",
    fontSize: 9.5,
    bold: true,
    color: "93C5FD",
    fontFace: "Calibri",
  });
  slide.addText(hal, {
    x: 10.2,
    y: 0.52,
    w: 2.6,
    h: 0.24,
    align: "right",
    fontSize: 9,
    color: "94A3B8",
    fontFace: "Calibri",
  });
}

function tambahKartuKpi(
  slide: PptxGenJS.Slide,
  x: number,
  y: number,
  w: number,
  h: number,
  label: string,
  nilai: string,
  keterangan: string,
  warnaAksen: string,
) {
  slide.addShape("roundRect", {
    x,
    y,
    w,
    h,
    rectRadius: 0.12,
    fill: { color: CARD_BG },
    line: { color: BORDER, width: 1 },
  });
  slide.addShape("rect", { x, y, w, h: 0.08, fill: { color: warnaAksen } });
  slide.addText(label, {
    x: x + 0.18,
    y: y + 0.18,
    w: w - 0.36,
    h: 0.26,
    fontSize: 10.5,
    bold: true,
    color: TEXT_MUTED,
    fontFace: "Calibri",
  });
  slide.addText(nilai, {
    x: x + 0.18,
    y: y + 0.48,
    w: w - 0.36,
    h: 0.5,
    fontSize: 26,
    bold: true,
    color: TEXT_DARK,
    fontFace: "Calibri",
  });
  slide.addText(keterangan, {
    x: x + 0.18,
    y: y + 1.04,
    w: w - 0.36,
    h: 0.4,
    fontSize: 9.5,
    color: TEXT_MUTED,
    fontFace: "Calibri",
  });
}

export async function GET(req: NextRequest) {
  const h = await aktorDariRequest(req);
  if (!h.ok) return h.res;

  if (h.aktor.peran === "SISWA") {
    return galat(403, "Siswa dapat mengunduh ringkasan PowerPoint melalui halaman Dasbor & Rapor Saya.");
  }

  const q = req.nextUrl.searchParams;
  const periodeId = (q.get("periodeId") ?? q.get("periode") ?? "").trim() || undefined;
  const kelasId = (q.get("kelasId") ?? q.get("kelas") ?? "").trim() || undefined;

  try {
    const sekarang = new Date();
    const data = await ringkasanDasbor(h.store, h.aktor, sekarang, { periodeId, kelasId });
    const periodeLabel = data.periode?.label ?? "Periode aktif belum ditetapkan";
    const peranLabel = LABEL_PERAN[h.aktor.peran];
    const cakupanLabel = data.cakupanLabel ?? "-";

    const pptx = new PptxGenJS();
    pptx.layout = "LAYOUT_WIDE";
    pptx.author = h.aktor.nama;
    pptx.company = "SMK Tiara Nusa One";
    pptx.title = `Ringkasan Dasbor eRapor - ${peranLabel}`;
    pptx.subject = periodeLabel;

    // ===================== SLIDE 1: COVER =====================
    const s1 = pptx.addSlide();
    s1.background = { color: NAVY };
    s1.addShape("rect", { x: 0, y: 0, w: 0.28, h: 7.5, fill: { color: ACCENT } });
    s1.addShape("roundRect", {
      x: 0.85,
      y: 0.9,
      w: 3.6,
      h: 0.42,
      rectRadius: 0.2,
      fill: { color: PRIMARY },
    });
    s1.addText("SMK TIARA NUSA ONE · eRAPOR", {
      x: 0.95,
      y: 0.96,
      w: 3.4,
      h: 0.3,
      fontSize: 10.5,
      bold: true,
      color: "DBEAFE",
      fontFace: "Calibri",
    });

    const isPimpinan = "capaian" in data;
    s1.addText(
      isPimpinan ? "Laporan Ringkasan\nDasbor Akademik" : "Ringkasan Akademik &\nTindak Lanjut Siswa",
      {
        x: 0.85,
        y: 1.7,
        w: 11.4,
        h: 1.7,
        fontSize: 38,
        bold: true,
        color: "FFFFFF",
        fontFace: "Calibri",
      },
    );
    s1.addText(`${periodeLabel}  ·  Cakupan: ${cakupanLabel}`, {
      x: 0.85,
      y: 3.55,
      w: 11.4,
      h: 0.45,
      fontSize: 16,
      color: "93C5FD",
      fontFace: "Calibri",
    });

    s1.addShape("roundRect", {
      x: 0.85,
      y: 4.65,
      w: 11.5,
      h: 1.65,
      rectRadius: 0.14,
      fill: { color: "1E293B" },
      line: { color: "334155", width: 1 },
    });
    s1.addText(
      [
        { text: "Disusun untuk: ", options: { bold: true, color: "94A3B8" } },
        { text: `${h.aktor.nama} (${peranLabel})\n`, options: { bold: true, color: "FFFFFF" } },
        { text: "Periode Akademik: ", options: { bold: true, color: "94A3B8" } },
        { text: `${periodeLabel}\n`, options: { color: "E2E8F0" } },
        { text: "Waktu Ekspor: ", options: { bold: true, color: "94A3B8" } },
        { text: tanggalCetakId(sekarang), options: { color: "E2E8F0" } },
      ],
      {
        x: 1.15,
        y: 4.88,
        w: 10.9,
        h: 1.25,
        fontSize: 13,
        fontFace: "Calibri",
        lineSpacingMultiple: 1.35,
      },
    );

    if (isPimpinan) {
      // ===================== PIMPINAN / ADMIN_IT =====================
      const totalFinal = data.kelengkapan.reduce((sum, k) => sum + k.final, 0);
      const totalNilai = data.kelengkapan.reduce((sum, k) => sum + k.total, 0);
      const persenFinal = totalNilai > 0 ? Math.round((totalFinal / totalNilai) * 100) : 0;
      const raporSiap = data.kelengkapan.filter((k) => k.status === "DISETUJUI" || k.status === "TERBIT").length;

      // SLIDE 2: 4 KPI Cards + Distribusi Nilai
      const s2 = pptx.addSlide();
      tambahHeaderSlide(
        s2,
        "Indikator Utama & Distribusi Nilai Final",
        `${periodeLabel} · Cakupan: ${cakupanLabel}`,
        "Slide 2 / 3",
      );

      const cardW = 2.88;
      const gap = 0.23;
      const startX = 0.55;
      tambahKartuKpi(
        s2,
        startX,
        1.28,
        cardW,
        1.55,
        "Siswa Aktif",
        String(data.hitungan.siswaAktif),
        `${data.hitungan.siswaNonaktif} nonaktif · ${data.hitungan.kelas} kelas`,
        ACCENT,
      );
      tambahKartuKpi(
        s2,
        startX + (cardW + gap) * 1,
        1.28,
        cardW,
        1.55,
        "Kelengkapan Nilai",
        `${persenFinal}%`,
        `${totalFinal}/${totalNilai} nilai final · ${data.hitungan.mapel} mapel`,
        GREEN,
      );
      tambahKartuKpi(
        s2,
        startX + (cardW + gap) * 2,
        1.28,
        cardW,
        1.55,
        "Kesiapan Rapor",
        `${raporSiap}/${data.kelengkapan.length}`,
        data.raporMenunggu > 0 ? `${data.raporMenunggu} kelas menunggu tinjauan` : "Semua pengajuan ditinjau",
        "7C3AED",
      );
      tambahKartuKpi(
        s2,
        startX + (cardW + gap) * 3,
        1.28,
        cardW,
        1.55,
        "Di Bawah Ambang",
        String(data.bawahAmbang.jumlahSiswa),
        `${data.bawahAmbang.jumlahEntri} nilai mapel perlu perhatian`,
        data.bawahAmbang.jumlahSiswa > 0 ? AMBER : GREEN,
      );

      // Panel Distribusi Nilai
      s2.addShape("roundRect", {
        x: 0.55,
        y: 3.12,
        w: 12.23,
        h: 3.92,
        rectRadius: 0.12,
        fill: { color: CARD_BG },
        line: { color: BORDER, width: 1 },
      });
      s2.addText("Distribusi Nilai Akhir Final (< 70, 70–79, 80–89, 90–100)", {
        x: 0.8,
        y: 3.3,
        w: 8.5,
        h: 0.34,
        fontSize: 14,
        bold: true,
        color: TEXT_DARK,
        fontFace: "Calibri",
      });
      const totalEntriDist = data.capaian.distribusiNilai.reduce((acc, d) => acc + d.jumlah, 0);
      s2.addText(`Total entri nilai final: ${totalEntriDist}`, {
        x: 9.2,
        y: 3.32,
        w: 3.3,
        h: 0.3,
        align: "right",
        fontSize: 10.5,
        color: TEXT_MUTED,
        fontFace: "Calibri",
      });

      const warnaDist = [RED, AMBER, ACCENT, GREEN];
      const maxDist = Math.max(1, ...data.capaian.distribusiNilai.map((d) => d.jumlah));
      data.capaian.distribusiNilai.forEach((item, idx) => {
        const yRow = 3.88 + idx * 0.72;
        const pct = totalEntriDist > 0 ? Math.round((item.jumlah / totalEntriDist) * 100) : 0;
        const barW = totalEntriDist > 0 ? Math.max(0.18, (item.jumlah / maxDist) * 7.6) : 0.18;

        s2.addText(`Rentang ${item.rentang}`, {
          x: 0.85,
          y: yRow,
          w: 1.9,
          h: 0.36,
          fontSize: 12,
          bold: true,
          color: TEXT_DARK,
          fontFace: "Calibri",
          valign: "middle",
        });
        s2.addShape("roundRect", {
          x: 2.85,
          y: yRow + 0.05,
          w: 7.6,
          h: 0.28,
          rectRadius: 0.14,
          fill: { color: "E2E8F0" },
        });
        if (item.jumlah > 0) {
          s2.addShape("roundRect", {
            x: 2.85,
            y: yRow + 0.05,
            w: barW,
            h: 0.28,
            rectRadius: 0.14,
            fill: { color: warnaDist[idx] ?? ACCENT },
          });
        }
        s2.addText(`${item.jumlah} entri (${pct}%)`, {
          x: 10.6,
          y: yRow,
          w: 1.9,
          h: 0.36,
          align: "right",
          fontSize: 11.5,
          bold: true,
          color: TEXT_DARK,
          fontFace: "Calibri",
          valign: "middle",
        });
      });

      // SLIDE 3: Perbandingan Kesiapan Rapor per Kelas & Capaian Mata Pelajaran
      const s3 = pptx.addSlide();
      tambahHeaderSlide(
        s3,
        "Kesiapan Rapor per Kelas & Capaian Mata Pelajaran",
        `${periodeLabel} · Cakupan: ${cakupanLabel}`,
        "Slide 3 / 3",
      );

      s3.addText("Perbandingan Kesiapan Rapor per Kelas", {
        x: 0.55,
        y: 1.18,
        w: 6.0,
        h: 0.34,
        fontSize: 13,
        bold: true,
        color: TEXT_DARK,
        fontFace: "Calibri",
      });
      const kelasTampil = data.kelengkapan.slice(0, 11);
      const rowsKelas: PptxGenJS.TableRow[] = [
        [
          { text: "Kelas", options: { bold: true, color: "FFFFFF", fill: { color: PRIMARY } } },
          { text: "Jurusan", options: { bold: true, color: "FFFFFF", fill: { color: PRIMARY } } },
          { text: "Final", options: { bold: true, color: "FFFFFF", fill: { color: PRIMARY }, align: "right" } },
          { text: "Status", options: { bold: true, color: "FFFFFF", fill: { color: PRIMARY }, align: "center" } },
        ],
        ...(kelasTampil.length > 0
          ? kelasTampil.map((k, i) => [
              { text: k.kelas, options: { bold: true, fill: { color: i % 2 === 1 ? "F1F5F9" : CARD_BG } } },
              { text: k.program, options: { fill: { color: i % 2 === 1 ? "F1F5F9" : CARD_BG } } },
              { text: `${k.persen}% (${k.final}/${k.total})`, options: { align: "right" as const, fill: { color: i % 2 === 1 ? "F1F5F9" : CARD_BG } } },
              { text: LABEL_STATUS_RAPOR[k.status], options: { align: "center" as const, fill: { color: i % 2 === 1 ? "F1F5F9" : CARD_BG } } },
            ])
          : [[{ text: "Belum ada data kelas pada periode ini.", options: { colspan: 4, color: TEXT_MUTED } }]]),
      ];
      s3.addTable(rowsKelas, {
        x: 0.55,
        y: 1.56,
        w: 6.1,
        colW: [1.55, 1.35, 1.65, 1.55],
        fontSize: 9.5,
        fontFace: "Calibri",
        color: TEXT_DARK,
        border: { type: "solid", pt: 0.5, color: BORDER },
        margin: [0.05, 0.08, 0.05, 0.08],
      });
      if (data.kelengkapan.length > kelasTampil.length) {
        s3.addText(`Menampilkan ${kelasTampil.length} dari ${data.kelengkapan.length} kelas.`, {
          x: 0.55,
          y: 6.95,
          w: 6.1,
          h: 0.25,
          fontSize: 8.5,
          italic: true,
          color: TEXT_MUTED,
          fontFace: "Calibri",
        });
      }

      s3.addText("Capaian per Mata Pelajaran", {
        x: 6.9,
        y: 1.18,
        w: 5.88,
        h: 0.34,
        fontSize: 13,
        bold: true,
        color: TEXT_DARK,
        fontFace: "Calibri",
      });
      const mapelTampil = data.capaian.perMapel.slice(0, 11);
      const rowsMapel: PptxGenJS.TableRow[] = [
        [
          { text: "Mata Pelajaran", options: { bold: true, color: "FFFFFF", fill: { color: PRIMARY } } },
          { text: "Rata-rata", options: { bold: true, color: "FFFFFF", fill: { color: PRIMARY }, align: "right" } },
          { text: "Ketuntasan", options: { bold: true, color: "FFFFFF", fill: { color: PRIMARY }, align: "right" } },
        ],
        ...(mapelTampil.length > 0
          ? mapelTampil.map((m, i) => [
              { text: m.label, options: { fill: { color: i % 2 === 1 ? "F1F5F9" : CARD_BG } } },
              { text: formatNilai(m.rata), options: { align: "right" as const, bold: true, fill: { color: i % 2 === 1 ? "F1F5F9" : CARD_BG } } },
              {
                text: m.persenTuntas === null ? "Ambang belum ada" : `${m.persenTuntas}% (${m.istilah})`,
                options: { align: "right" as const, fill: { color: i % 2 === 1 ? "F1F5F9" : CARD_BG } },
              },
            ])
          : [[{ text: "Belum ada capaian mata pelajaran.", options: { colspan: 3, color: TEXT_MUTED } }]]),
      ];
      s3.addTable(rowsMapel, {
        x: 6.9,
        y: 1.56,
        w: 5.88,
        colW: [3.18, 1.15, 1.55],
        fontSize: 9.5,
        fontFace: "Calibri",
        color: TEXT_DARK,
        border: { type: "solid", pt: 0.5, color: BORDER },
        margin: [0.05, 0.08, 0.05, 0.08],
      });
      if (data.capaian.perMapel.length > mapelTampil.length) {
        s3.addText(`Menampilkan ${mapelTampil.length} dari ${data.capaian.perMapel.length} mata pelajaran.`, {
          x: 6.9,
          y: 6.95,
          w: 5.88,
          h: 0.25,
          fontSize: 8.5,
          italic: true,
          color: TEXT_MUTED,
          fontFace: "Calibri",
        });
      }
    } else {
      // ===================== GURU / BK =====================
      const bawah = "bawahAmbang" in data ? data.bawahAmbang : { jumlahSiswa: 0, jumlahEntri: 0 };
      const ujian = "ujian" in data ? data.ujian : null;
      const tl = "tindakLanjut" in data ? data.tindakLanjut : null;

      // SLIDE 2: 4 KPI Cards
      const s2 = pptx.addSlide();
      tambahHeaderSlide(
        s2,
        "Ringkasan Pemantauan Akademik",
        `${periodeLabel} · ${peranLabel} · ${cakupanLabel}`,
        "Slide 2 / 3",
      );

      const cardW = 2.88;
      const gap = 0.23;
      const startX = 0.55;
      tambahKartuKpi(
        s2,
        startX,
        1.45,
        cardW,
        1.65,
        "Di Bawah Kriteria",
        String(bawah.jumlahSiswa),
        `${bawah.jumlahEntri} nilai mapel di bawah ambang`,
        bawah.jumlahSiswa > 0 ? RED : GREEN,
      );
      tambahKartuKpi(
        s2,
        startX + (cardW + gap) * 1,
        1.45,
        cardW,
        1.65,
        "Tidak Ikut Ujian",
        String(ujian?.TIDAK_IKUT ?? 0),
        `${ujian?.SUSULAN_DIJADWALKAN ?? 0} susulan dijadwalkan · ${ujian?.BELUM_DIVERIFIKASI ?? 0} belum diverifikasi`,
        (ujian?.TIDAK_IKUT ?? 0) > 0 ? AMBER : ACCENT,
      );
      tambahKartuKpi(
        s2,
        startX + (cardW + gap) * 2,
        1.45,
        cardW,
        1.65,
        "Tindak Lanjut Terbuka",
        String(tl?.terbuka ?? 0),
        `${tl?.selesai ?? 0} tindak lanjut telah selesai`,
        ACCENT,
      );
      tambahKartuKpi(
        s2,
        startX + (cardW + gap) * 3,
        1.45,
        cardW,
        1.65,
        "Untuk Ditangani",
        String(tl?.untukSaya ?? 0),
        "Penanggung jawab tindak lanjut Anda",
        "7C3AED",
      );

      s2.addShape("roundRect", {
        x: 0.55,
        y: 3.5,
        w: 12.23,
        h: 3.25,
        rectRadius: 0.12,
        fill: { color: CARD_BG },
        line: { color: BORDER, width: 1 },
      });
      s2.addText("Ringkasan Cakupan & Status Ujian", {
        x: 0.8,
        y: 3.72,
        w: 11.7,
        h: 0.34,
        fontSize: 14,
        bold: true,
        color: TEXT_DARK,
        fontFace: "Calibri",
      });

      const ringkasanTeks: string[] = [
        `• Peran: ${peranLabel} — ${h.aktor.nama}`,
        `• Cakupan Data: ${cakupanLabel}`,
        `• Catatan Ujian: ${ujian?.TIDAK_IKUT ?? 0} tidak ikut, ${ujian?.SUSULAN_DIJADWALKAN ?? 0} susulan dijadwalkan, ${ujian?.SUSULAN_SELESAI ?? 0} susulan selesai, ${ujian?.BELUM_DIVERIFIKASI ?? 0} belum diverifikasi.`,
      ];
      if ("mengajar" in data) {
        ringkasanTeks.push(`• Penugasan Periode Ini: ${data.mengajar.length} pasangan mapel/kelas diampu · ${data.wali.length} kelas binaan (wali kelas).`);
      } else {
        ringkasanTeks.push("• Fokus BK: pemantauan siswa di bawah kriteria, catatan ujian, dan perkembangan tindak lanjut akademik.");
      }
      s2.addText(ringkasanTeks.join("\n"), {
        x: 0.85,
        y: 4.2,
        w: 11.6,
        h: 2.3,
        fontSize: 12.5,
        color: TEXT_MUTED,
        fontFace: "Calibri",
        lineSpacingMultiple: 1.45,
      });

      // SLIDE 3: Mapel Diampu / Kelas Binaan & Tindak Lanjut Terbaru
      const s3 = pptx.addSlide();
      tambahHeaderSlide(
        s3,
        "mengajar" in data ? "Mapel Diampu, Kelas Binaan & Tindak Lanjut Terbaru" : "Tindak Lanjut Akademik Terbaru",
        `${periodeLabel} · ${h.aktor.nama}`,
        "Slide 3 / 3",
      );

      if ("mengajar" in data) {
        s3.addText("Mapel Diampu & Kelas Binaan", {
          x: 0.55,
          y: 1.18,
          w: 6.2,
          h: 0.34,
          fontSize: 13,
          bold: true,
          color: TEXT_DARK,
          fontFace: "Calibri",
        });
        const daftarTugas: Array<{ label: string; kelas: string; progres: string; keterangan: string }> = [
          ...data.wali.map((w) => ({
            label: `Wali Kelas`,
            kelas: w.kelas,
            progres: `${w.persen}% (${w.final}/${w.total})`,
            keterangan: LABEL_STATUS_RAPOR[w.status],
          })),
          ...data.mengajar.map((m) => ({
            label: m.mapel,
            kelas: m.kelas,
            progres: `${m.persen}% (${m.final}/${m.total})`,
            keterangan: m.terkunci ? "Terkunci" : m.ambang ? `${m.ambang.istilah} ${formatNilai(m.ambang.nilai)}` : "Aktif",
          })),
        ].slice(0, 11);

        const rowsTugas: PptxGenJS.TableRow[] = [
          [
            { text: "Mapel / Peran", options: { bold: true, color: "FFFFFF", fill: { color: PRIMARY } } },
            { text: "Kelas", options: { bold: true, color: "FFFFFF", fill: { color: PRIMARY } } },
            { text: "Final", options: { bold: true, color: "FFFFFF", fill: { color: PRIMARY }, align: "right" } },
            { text: "Info", options: { bold: true, color: "FFFFFF", fill: { color: PRIMARY }, align: "center" } },
          ],
          ...(daftarTugas.length > 0
            ? daftarTugas.map((t, i) => [
                { text: t.label, options: { bold: true, fill: { color: i % 2 === 1 ? "F1F5F9" : CARD_BG } } },
                { text: t.kelas, options: { fill: { color: i % 2 === 1 ? "F1F5F9" : CARD_BG } } },
                { text: t.progres, options: { align: "right" as const, fill: { color: i % 2 === 1 ? "F1F5F9" : CARD_BG } } },
                { text: t.keterangan, options: { align: "center" as const, fill: { color: i % 2 === 1 ? "F1F5F9" : CARD_BG } } },
              ])
            : [[{ text: "Belum ada penugasan mengajar atau wali kelas pada periode aktif.", options: { colspan: 4, color: TEXT_MUTED } }]]),
        ];

        s3.addTable(rowsTugas, {
          x: 0.55,
          y: 1.56,
          w: 6.45,
          colW: [2.25, 1.35, 1.5, 1.35],
          fontSize: 9.5,
          fontFace: "Calibri",
          color: TEXT_DARK,
          border: { type: "solid", pt: 0.5, color: BORDER },
          margin: [0.05, 0.07, 0.05, 0.07],
        });

        s3.addText("Tindak Lanjut Terbaru", {
          x: 7.25,
          y: 1.18,
          w: 5.53,
          h: 0.34,
          fontSize: 13,
          bold: true,
          color: TEXT_DARK,
          fontFace: "Calibri",
        });
        const tlList = tl?.terbaru ?? [];
        const rowsTl: PptxGenJS.TableRow[] = [
          [
            { text: "Siswa", options: { bold: true, color: "FFFFFF", fill: { color: PRIMARY } } },
            { text: "Mapel", options: { bold: true, color: "FFFFFF", fill: { color: PRIMARY } } },
            { text: "Status", options: { bold: true, color: "FFFFFF", fill: { color: PRIMARY }, align: "center" } },
          ],
          ...(tlList.length > 0
            ? tlList.map((t, i) => [
                { text: t.siswa, options: { bold: true, fill: { color: i % 2 === 1 ? "F1F5F9" : CARD_BG } } },
                { text: t.mapel, options: { fill: { color: i % 2 === 1 ? "F1F5F9" : CARD_BG } } },
                { text: LABEL_STATUS_TL[t.status], options: { align: "center" as const, fill: { color: i % 2 === 1 ? "F1F5F9" : CARD_BG } } },
              ])
            : [[{ text: "Belum ada tindak lanjut tercatat pada periode ini.", options: { colspan: 3, color: TEXT_MUTED } }]]),
        ];
        s3.addTable(rowsTl, {
          x: 7.25,
          y: 1.56,
          w: 5.53,
          colW: [2.05, 1.98, 1.5],
          fontSize: 9.5,
          fontFace: "Calibri",
          color: TEXT_DARK,
          border: { type: "solid", pt: 0.5, color: BORDER },
          margin: [0.05, 0.07, 0.05, 0.07],
        });
      } else {
        // BK full-width Tindak Lanjut Terbaru table
        s3.addText("Daftar Tindak Lanjut Terbaru (Cakupan Sekolah)", {
          x: 0.55,
          y: 1.18,
          w: 12.2,
          h: 0.34,
          fontSize: 13.5,
          bold: true,
          color: TEXT_DARK,
          fontFace: "Calibri",
        });
        const tlList = tl?.terbaru ?? [];
        const rowsTl: PptxGenJS.TableRow[] = [
          [
            { text: "No", options: { bold: true, color: "FFFFFF", fill: { color: PRIMARY }, align: "center" } },
            { text: "Nama Siswa", options: { bold: true, color: "FFFFFF", fill: { color: PRIMARY } } },
            { text: "Mata Pelajaran", options: { bold: true, color: "FFFFFF", fill: { color: PRIMARY } } },
            { text: "Status Tindak Lanjut", options: { bold: true, color: "FFFFFF", fill: { color: PRIMARY }, align: "center" } },
          ],
          ...(tlList.length > 0
            ? tlList.map((t, i) => [
                { text: String(i + 1), options: { align: "center" as const, fill: { color: i % 2 === 1 ? "F1F5F9" : CARD_BG } } },
                { text: t.siswa, options: { bold: true, fill: { color: i % 2 === 1 ? "F1F5F9" : CARD_BG } } },
                { text: t.mapel, options: { fill: { color: i % 2 === 1 ? "F1F5F9" : CARD_BG } } },
                { text: LABEL_STATUS_TL[t.status], options: { align: "center" as const, fill: { color: i % 2 === 1 ? "F1F5F9" : CARD_BG } } },
              ])
            : [[{ text: "Belum ada tindak lanjut tercatat pada periode ini.", options: { colspan: 4, color: TEXT_MUTED } }]]),
        ];
        s3.addTable(rowsTl, {
          x: 0.55,
          y: 1.6,
          w: 12.23,
          colW: [0.8, 4.3, 4.3, 2.83],
          fontSize: 10.5,
          fontFace: "Calibri",
          color: TEXT_DARK,
          border: { type: "solid", pt: 0.5, color: BORDER },
          margin: [0.06, 0.1, 0.06, 0.1],
        });
      }
    }

    const buffer = (await pptx.write({ outputType: "nodebuffer" })) as Buffer;
    const roleSlug = h.aktor.peran.toLowerCase();
    const periodeSlug = (data.periode?.id ?? "aktif").replace(/[^a-z0-9-]+/gi, "-");
    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "content-type": "application/vnd.openxmlformats-officedocument.presentationml.presentation",
        "content-disposition": `attachment; filename="dasbor-eraport-${roleSlug}-${periodeSlug}.pptx"`,
        "cache-control": "private, no-store",
      },
    });
  } catch (e) {
    return tanganiGalat(e);
  }
}
