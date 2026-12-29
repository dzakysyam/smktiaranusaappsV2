import ExcelJS from "exceljs";
import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { LABEL_STATUS_RAPOR } from "@/domain/rapor";
import { aktorDariRequest, galat, tanganiGalat } from "@/lib/api";
import { legerKelas } from "@/lib/layanan";
import { bangunCsv, gayaHeaderRow, workbookKeBytes } from "@/lib/spreadsheet";

export const dynamic = "force-dynamic";

function slugNama(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48) || "kelas";
}

export async function GET(req: NextRequest) {
  const h = await aktorDariRequest(req);
  if (!h.ok) return h.res;

  const q = req.nextUrl.searchParams;
  const format = (q.get("format") ?? "xlsx").trim().toLowerCase();
  const periodeId = (q.get("periodeId") ?? q.get("periode") ?? "").trim() || undefined;
  const kelasId = (q.get("kelasId") ?? q.get("kelas") ?? "").trim() || undefined;
  const mapelId = (q.get("mapelId") ?? q.get("mapel") ?? "").trim() || undefined;

  try {
    const data = await legerKelas(h.store, h.aktor, { kelasId, periodeId });
    if (!data.periode || !data.kelas) {
      return galat(404, "Data leger kelas belum tersedia untuk periode atau kelas yang dipilih.");
    }

    const mapelList = mapelId
      ? data.mapel.filter((m) => m.id === mapelId)
      : data.mapel;
    if (mapelId && mapelList.length === 0) {
      return galat(404, "Mata pelajaran tidak ditemukan pada leger kelas ini.");
    }

    const slug = `${slugNama(data.kelas.nama)}-${slugNama(data.periode.id)}`;
    const statusLabel = LABEL_STATUS_RAPOR[data.statusRapor];

    if (format === "csv") {
      const header = [
        "No",
        "NIS",
        "Nama Siswa",
        ...mapelList.map((m) => (m.ambang !== null ? `${m.nama} (${m.istilah} ${m.ambang})` : m.nama)),
        ...(mapelId ? ["Status Nilai", "Ketuntasan"] : ["Rata-rata Final", "Jumlah Final", "Di Bawah Ambang"]),
      ];
      const rows = data.barisSiswa.map((s, idx) => {
        const nilaiCols = mapelList.map((m) => {
          const sel = s.nilai[m.id];
          if (sel?.nilai === null || sel?.nilai === undefined) return "";
          return sel.status === "DRAF" ? `${sel.nilai} (draf)` : sel.nilai;
        });
        if (mapelId) {
          const sel = s.nilai[mapelList[0]!.id];
          return [
            idx + 1,
            s.nis,
            s.nama,
            ...nilaiCols,
            sel?.status ?? "KOSONG",
            sel?.ketuntasan ?? "-",
          ];
        }
        return [
          idx + 1,
          s.nis,
          s.nama,
          ...nilaiCols,
          s.rataRataFinal ?? "",
          s.jumlahFinal,
          s.bawahAmbang,
        ];
      });
      const csv = bangunCsv(header, rows);
      return new NextResponse(csv, {
        status: 200,
        headers: {
          "content-type": "text/csv; charset=utf-8",
          "content-disposition": `attachment; filename="leger-${slug}.csv"`,
          "cache-control": "private, no-store",
        },
      });
    }

    // XLSX dengan styling SMK Tiara Nusa One
    const wb = new ExcelJS.Workbook();
    wb.creator = "eRapor SMK Tiara Nusa One";
    wb.created = new Date();

    const ws = wb.addWorksheet("Leger_Nilai", {
      views: [{ state: "frozen", xSplit: 3, ySplit: 5 }],
    });

    const totalCols = 3 + mapelList.length + (mapelId ? 2 : 3);
    ws.mergeCells(1, 1, 1, totalCols);
    ws.getCell(1, 1).value = "SMK TIARA NUSA ONE — LEGER NILAI KELAS";
    ws.getCell(1, 1).font = { name: "Calibri", size: 13, bold: true, color: { argb: "FF0F172A" } };

    ws.mergeCells(2, 1, 2, totalCols);
    ws.getCell(2, 1).value = `Kelas: ${data.kelas.nama} (${data.kelas.program}) · Wali Kelas: ${data.kelas.wali ?? "Belum ditetapkan"} · Status Rapor: ${statusLabel}`;
    ws.getCell(2, 1).font = { name: "Calibri", size: 10, color: { argb: "FF475569" } };

    ws.mergeCells(3, 1, 3, totalCols);
    ws.getCell(3, 1).value = `Periode: ${data.periode.label}${mapelId ? ` · Mapel: ${mapelList[0]!.nama}` : ` · ${mapelList.length} Mata Pelajaran`}`;
    ws.getCell(3, 1).font = { name: "Calibri", size: 10, color: { argb: "FF475569" } };

    const headers = [
      "No",
      "NIS",
      "Nama Siswa",
      ...mapelList.map((m) => (m.ambang !== null ? `${m.nama}\n(${m.istilah} ${m.ambang})` : m.nama)),
      ...(mapelId ? ["Status Nilai", "Ketuntasan"] : ["Rata Final", "Jml Final", "Bawah Ambang"]),
    ];

    const headerRow = ws.getRow(5);
    headers.forEach((hText, i) => {
      headerRow.getCell(i + 1).value = hText;
    });
    gayaHeaderRow(headerRow);
    headerRow.height = 30;

    ws.getColumn(1).width = 6;
    ws.getColumn(2).width = 16;
    ws.getColumn(2).numFmt = "@";
    ws.getColumn(3).width = 28;
    for (let i = 0; i < mapelList.length; i++) {
      ws.getColumn(4 + i).width = 15;
    }
    if (mapelId) {
      ws.getColumn(4 + mapelList.length).width = 14;
      ws.getColumn(5 + mapelList.length).width = 18;
    } else {
      ws.getColumn(4 + mapelList.length).width = 13;
      ws.getColumn(5 + mapelList.length).width = 11;
      ws.getColumn(6 + mapelList.length).width = 14;
    }

    data.barisSiswa.forEach((s, idx) => {
      const rowNum = 6 + idx;
      const row = ws.getRow(rowNum);
      const isZebra = idx % 2 === 1;
      const fillBg = isZebra ? "FFF8FAFC" : "FFFFFFFF";

      row.getCell(1).value = idx + 1;
      row.getCell(1).alignment = { horizontal: "center", vertical: "middle" };
      row.getCell(2).value = s.nis;
      row.getCell(2).numFmt = "@";
      row.getCell(2).alignment = { horizontal: "left", vertical: "middle" };
      row.getCell(3).value = s.nama;
      row.getCell(3).alignment = { horizontal: "left", vertical: "middle" };

      mapelList.forEach((m, mi) => {
        const colIdx = 4 + mi;
        const sel = s.nilai[m.id];
        const cell = row.getCell(colIdx);
        if (sel?.nilai !== null && sel?.nilai !== undefined) {
          cell.value = sel.status === "DRAF" ? `${sel.nilai} (draf)` : sel.nilai;
          if (sel.status === "FINAL") cell.numFmt = "0.##";
        } else {
          cell.value = "–";
        }
        cell.alignment = { horizontal: "right", vertical: "middle" };
        if (sel?.ketuntasan === "DI_BAWAH") {
          cell.font = { name: "Calibri", size: 10, bold: true, color: { argb: "FFB91C1C" } };
        } else if (sel?.status === "DRAF") {
          cell.font = { name: "Calibri", size: 10, italic: true, color: { argb: "FFB45309" } };
        }
      });

      if (mapelId) {
        const sel = s.nilai[mapelList[0]!.id];
        row.getCell(4 + mapelList.length).value = sel?.status ?? "KOSONG";
        row.getCell(4 + mapelList.length).alignment = { horizontal: "center", vertical: "middle" };
        row.getCell(5 + mapelList.length).value =
          sel?.ketuntasan === "DI_BAWAH"
            ? "Di bawah ambang"
            : sel?.ketuntasan === "TUNTAS"
              ? "Tuntas"
              : sel?.ketuntasan === "NILAI_BELUM_FINAL"
                ? "Belum final"
                : "Belum ada nilai";
        row.getCell(5 + mapelList.length).alignment = { horizontal: "center", vertical: "middle" };
      } else {
        const cRata = row.getCell(4 + mapelList.length);
        cRata.value = s.rataRataFinal ?? "–";
        if (s.rataRataFinal !== null) cRata.numFmt = "0.00";
        cRata.alignment = { horizontal: "right", vertical: "middle" };
        cRata.font = { name: "Calibri", size: 10, bold: true };

        const cJml = row.getCell(5 + mapelList.length);
        cJml.value = s.jumlahFinal;
        cJml.alignment = { horizontal: "center", vertical: "middle" };

        const cBawah = row.getCell(6 + mapelList.length);
        cBawah.value = s.bawahAmbang;
        cBawah.alignment = { horizontal: "center", vertical: "middle" };
        if (s.bawahAmbang > 0) {
          cBawah.font = { name: "Calibri", size: 10, bold: true, color: { argb: "FFB91C1C" } };
        }
      }

      for (let c = 1; c <= totalCols; c++) {
        const cell = row.getCell(c);
        if (!cell.font) cell.font = { name: "Calibri", size: 10, color: { argb: "FF0F172A" } };
        cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: fillBg } };
        cell.border = {
          top: { style: "thin", color: { argb: "FFE2E8F0" } },
          left: { style: "thin", color: { argb: "FFE2E8F0" } },
          bottom: { style: "thin", color: { argb: "FFE2E8F0" } },
          right: { style: "thin", color: { argb: "FFE2E8F0" } },
        };
      }
    });

    const bytes = await workbookKeBytes(wb);
    return new NextResponse(Buffer.from(bytes), {
      status: 200,
      headers: {
        "content-type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "content-disposition": `attachment; filename="leger-${slug}.xlsx"`,
        "cache-control": "private, no-store",
      },
    });
  } catch (e) {
    return tanganiGalat(e);
  }
}
