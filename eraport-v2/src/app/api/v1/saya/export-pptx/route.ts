import PptxGenJS from "pptxgenjs";
import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { LABEL_KETUNTASAN } from "@/domain/nilai";
import { aktorDariRequest, tanganiGalat } from "@/lib/api";
import { nilaiSaya } from "@/lib/layanan";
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

export async function GET(req: NextRequest) {
  const h = await aktorDariRequest(req);
  if (!h.ok) return h.res;

  const q = req.nextUrl.searchParams;
  const periodeId = (q.get("periodeId") ?? q.get("periode") ?? "").trim() || undefined;

  try {
    const sekarang = new Date();
    const data = await nilaiSaya(h.store, h.aktor);
    const terbit = data.periode.filter((p) => p.terbit);
    const dipilih =
      (periodeId ? data.periode.find((p) => p.periode.id === periodeId) : undefined) ??
      terbit[terbit.length - 1] ??
      data.periode[data.periode.length - 1];

    const periodeLabel = dipilih?.periode.label ?? "Belum ada periode aktif";
    const statusRaporText = dipilih?.terbit ? "Sudah Terbit" : "Belum Terbit";

    const pptx = new PptxGenJS();
    pptx.layout = "LAYOUT_WIDE";
    pptx.author = data.siswa.nama;
    pptx.company = "SMK Tiara Nusa One";
    pptx.title = `Ringkasan Akademik Siswa - ${data.siswa.nama}`;
    pptx.subject = periodeLabel;

    // ===================== SLIDE 1: COVER + IDENTITAS & STATUS RAPOR =====================
    const s1 = pptx.addSlide();
    s1.background = { color: NAVY };
    s1.addShape("rect", { x: 0, y: 0, w: 0.28, h: 7.5, fill: { color: ACCENT } });
    s1.addShape("roundRect", {
      x: 0.85,
      y: 0.75,
      w: 3.8,
      h: 0.42,
      rectRadius: 0.2,
      fill: { color: PRIMARY },
    });
    s1.addText("SMK TIARA NUSA ONE · eRAPOR SISWA", {
      x: 0.95,
      y: 0.81,
      w: 3.6,
      h: 0.3,
      fontSize: 10.5,
      bold: true,
      color: "DBEAFE",
      fontFace: "Calibri",
    });

    s1.addText("Ringkasan Akademik Siswa", {
      x: 0.85,
      y: 1.45,
      w: 11.5,
      h: 0.85,
      fontSize: 36,
      bold: true,
      color: "FFFFFF",
      fontFace: "Calibri",
    });
    s1.addText(periodeLabel, {
      x: 0.85,
      y: 2.3,
      w: 11.5,
      h: 0.42,
      fontSize: 16,
      color: "93C5FD",
      fontFace: "Calibri",
    });

    // Kartu Identitas Siswa
    s1.addShape("roundRect", {
      x: 0.85,
      y: 3.1,
      w: 5.75,
      h: 3.2,
      rectRadius: 0.14,
      fill: { color: "1E293B" },
      line: { color: "334155", width: 1 },
    });
    s1.addText("Identitas Peserta Didik", {
      x: 1.15,
      y: 3.32,
      w: 5.15,
      h: 0.34,
      fontSize: 13,
      bold: true,
      color: "93C5FD",
      fontFace: "Calibri",
    });
    s1.addText(
      [
        { text: "Nama Lengkap\n", options: { fontSize: 10, color: "94A3B8" } },
        { text: `${data.siswa.nama}\n\n`, options: { fontSize: 16, bold: true, color: "FFFFFF" } },
        { text: "NIS: ", options: { fontSize: 11.5, bold: true, color: "94A3B8" } },
        { text: `${data.siswa.nis}\n`, options: { fontSize: 11.5, color: "E2E8F0" } },
        { text: "Kelas / Jurusan: ", options: { fontSize: 11.5, bold: true, color: "94A3B8" } },
        { text: `${data.siswa.kelas} · ${data.siswa.program}\n`, options: { fontSize: 11.5, color: "E2E8F0" } },
        { text: "Wali Kelas: ", options: { fontSize: 11.5, bold: true, color: "94A3B8" } },
        { text: data.siswa.waliKelas ?? "Belum ditetapkan", options: { fontSize: 11.5, color: "E2E8F0" } },
      ],
      {
        x: 1.15,
        y: 3.78,
        w: 5.15,
        h: 2.3,
        fontFace: "Calibri",
        lineSpacingMultiple: 1.2,
      },
    );

    // Kartu Status Rapor & Peringkat
    s1.addShape("roundRect", {
      x: 6.9,
      y: 3.1,
      w: 5.55,
      h: 3.2,
      rectRadius: 0.14,
      fill: { color: "1E293B" },
      line: { color: "334155", width: 1 },
    });
    s1.addText("Status Rapor & Capaian", {
      x: 7.2,
      y: 3.32,
      w: 4.95,
      h: 0.34,
      fontSize: 13,
      bold: true,
      color: "93C5FD",
      fontFace: "Calibri",
    });
    const peringkatTeks = data.peringkatJurusan?.peringkat
      ? `#${data.peringkatJurusan.peringkat} dari ${data.peringkatJurusan.jumlahDiperingkat} siswa (${data.peringkatJurusan.program})`
      : data.peringkatJurusan?.belumLengkap
        ? `Menunggu ${data.peringkatJurusan.belumLengkap} nilai final`
        : "Menunggu nilai final lengkap";

    s1.addText(
      [
        { text: "Status Rapor Periode Ini\n", options: { fontSize: 10, color: "94A3B8" } },
        {
          text: `${statusRaporText}\n\n`,
          options: { fontSize: 18, bold: true, color: dipilih?.terbit ? "4ADE80" : "FBBF24" },
        },
        { text: "Rata-rata Nilai Akhir: ", options: { fontSize: 12, bold: true, color: "94A3B8" } },
        { text: `${formatNilai(dipilih?.rataRata ?? null)}\n`, options: { fontSize: 12, bold: true, color: "FFFFFF" } },
        { text: "Peringkat Jurusan: ", options: { fontSize: 12, bold: true, color: "94A3B8" } },
        { text: `${peringkatTeks}\n`, options: { fontSize: 11.5, color: "E2E8F0" } },
        { text: "Diekspor: ", options: { fontSize: 10.5, bold: true, color: "94A3B8" } },
        { text: tanggalCetakId(sekarang), options: { fontSize: 10.5, color: "CBD5E1" } },
      ],
      {
        x: 7.2,
        y: 3.78,
        w: 4.95,
        h: 2.3,
        fontFace: "Calibri",
        lineSpacingMultiple: 1.25,
      },
    );

    // ===================== SLIDE 2: TABEL NILAI & RATA-RATA =====================
    const s2 = pptx.addSlide();
    s2.background = { color: LIGHT_BG };
    s2.addShape("rect", { x: 0, y: 0, w: 13.33, h: 0.92, fill: { color: NAVY } });
    s2.addShape("rect", { x: 0, y: 0.92, w: 13.33, h: 0.06, fill: { color: ACCENT } });
    s2.addText("Daftar Nilai per Mata Pelajaran", {
      x: 0.55,
      y: 0.14,
      w: 9.2,
      h: 0.38,
      fontSize: 19,
      bold: true,
      color: "FFFFFF",
      fontFace: "Calibri",
    });
    s2.addText(`${data.siswa.nama} (NIS ${data.siswa.nis}) · ${data.siswa.kelas} · ${periodeLabel}`, {
      x: 0.55,
      y: 0.52,
      w: 9.8,
      h: 0.28,
      fontSize: 10.5,
      color: "CBD5E1",
      fontFace: "Calibri",
    });
    s2.addText("Slide 2 / 2", {
      x: 10.6,
      y: 0.32,
      w: 2.2,
      h: 0.3,
      align: "right",
      fontSize: 10,
      color: "93C5FD",
      fontFace: "Calibri",
    });

    if (!dipilih || !dipilih.terbit) {
      s2.addShape("roundRect", {
        x: 0.85,
        y: 2.1,
        w: 11.63,
        h: 2.2,
        rectRadius: 0.14,
        fill: { color: CARD_BG },
        line: { color: BORDER, width: 1 },
      });
      s2.addText("Rapor periode ini belum diterbitkan", {
        x: 1.2,
        y: 2.55,
        w: 10.9,
        h: 0.45,
        fontSize: 18,
        bold: true,
        color: TEXT_DARK,
        align: "center",
        fontFace: "Calibri",
      });
      s2.addText("Rincian nilai mata pelajaran akan tampil otomatis setelah wali kelas menerbitkan rapor yang disetujui Kepala Sekolah.", {
        x: 1.4,
        y: 3.15,
        w: 10.5,
        h: 0.65,
        fontSize: 12.5,
        color: TEXT_MUTED,
        align: "center",
        fontFace: "Calibri",
      });
    } else {
      // Kartu ringkas rata-rata
      s2.addShape("roundRect", {
        x: 0.55,
        y: 1.15,
        w: 12.23,
        h: 0.68,
        rectRadius: 0.1,
        fill: { color: CARD_BG },
        line: { color: BORDER, width: 1 },
      });
      const jumlahTuntas = dipilih.nilai.filter((n) => n.ketuntasan === "TUNTAS").length;
      s2.addText(
        `Rata-rata Nilai Akhir: ${formatNilai(dipilih.rataRata)}   ·   Total Mapel: ${dipilih.nilai.length}   ·   Tuntas: ${jumlahTuntas}`,
        {
          x: 0.8,
          y: 1.28,
          w: 11.7,
          h: 0.4,
          fontSize: 13,
          bold: true,
          color: PRIMARY,
          fontFace: "Calibri",
          valign: "middle",
        },
      );

      const nilaiTampil = dipilih.nilai.slice(0, 14);
      const rowsNilai: PptxGenJS.TableRow[] = [
        [
          { text: "No", options: { bold: true, color: "FFFFFF", fill: { color: PRIMARY }, align: "center" } },
          { text: "Mata Pelajaran", options: { bold: true, color: "FFFFFF", fill: { color: PRIMARY } } },
          { text: "Nilai Akhir", options: { bold: true, color: "FFFFFF", fill: { color: PRIMARY }, align: "right" } },
          { text: "Ambang", options: { bold: true, color: "FFFFFF", fill: { color: PRIMARY }, align: "right" } },
          { text: "Keterangan", options: { bold: true, color: "FFFFFF", fill: { color: PRIMARY }, align: "center" } },
        ],
        ...(nilaiTampil.length > 0
          ? nilaiTampil.map((n, i) => {
              const bg = i % 2 === 1 ? "F1F5F9" : CARD_BG;
              const bawah = n.ketuntasan === "DI_BAWAH";
              return [
                { text: String(i + 1), options: { align: "center" as const, fill: { color: bg } } },
                { text: n.mapel, options: { bold: true, fill: { color: bg } } },
                {
                  text: formatNilai(n.nilai),
                  options: { align: "right" as const, bold: true, color: bawah ? RED : TEXT_DARK, fill: { color: bg } },
                },
                {
                  text: n.ambang !== null ? `${n.istilah} ${formatNilai(n.ambang)}` : "–",
                  options: { align: "right" as const, color: TEXT_MUTED, fill: { color: bg } },
                },
                {
                  text: LABEL_KETUNTASAN[n.ketuntasan],
                  options: {
                    align: "center" as const,
                    bold: true,
                    color: bawah ? RED : n.ketuntasan === "TUNTAS" ? GREEN : TEXT_MUTED,
                    fill: { color: bg },
                  },
                },
              ];
            })
          : [[{ text: "Belum ada nilai final pada periode ini.", options: { colspan: 5, color: TEXT_MUTED } }]]),
      ];

      s2.addTable(rowsNilai, {
        x: 0.55,
        y: 1.98,
        w: 12.23,
        colW: [0.65, 5.28, 1.5, 1.9, 2.9],
        fontSize: 10,
        fontFace: "Calibri",
        color: TEXT_DARK,
        border: { type: "solid", pt: 0.5, color: BORDER },
        margin: [0.05, 0.08, 0.05, 0.08],
      });

      if (dipilih.nilai.length > nilaiTampil.length) {
        s2.addText(`Menampilkan ${nilaiTampil.length} dari ${dipilih.nilai.length} mata pelajaran.`, {
          x: 0.55,
          y: 7.05,
          w: 12.2,
          h: 0.25,
          fontSize: 8.5,
          italic: true,
          color: TEXT_MUTED,
          fontFace: "Calibri",
        });
      }
    }

    const buffer = (await pptx.write({ outputType: "nodebuffer" })) as Buffer;
    const nisSlug = data.siswa.nis.replace(/[^a-z0-9-]+/gi, "-");
    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "content-type": "application/vnd.openxmlformats-officedocument.presentationml.presentation",
        "content-disposition": `attachment; filename="ringkasan-rapor-${nisSlug}.pptx"`,
        "cache-control": "private, no-store",
      },
    });
  } catch (e) {
    return tanganiGalat(e);
  }
}
