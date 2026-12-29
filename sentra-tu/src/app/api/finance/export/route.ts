import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  buildArrearsExcel,
  buildPeriodReportExcel,
  buildSingleStudentExcel,
} from "@/lib/excel-export";
import {
  loadAllStudentsArrearsFromDb,
  loadStudentRecapFromDb,
} from "@/lib/prisma-recap-loader";
import { loadPeriodFinanceReportFromDb, parseReportFilter } from "@/lib/prisma-report-loader";
import { actor, respond } from "@/lib/request";
import type { PembiayaanJenis } from "@/lib/tariffs";
import { DomainError } from "@/lib/workflow";

function stampWibNow(): string {
  const parts = new Intl.DateTimeFormat("en-GB", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "Asia/Jakarta",
  }).formatToParts(new Date());
  const g = (t: string) => parts.find(p => p.type === t)?.value ?? "00";
  return `${g("year")}${g("month")}${g("day")}-${g("hour")}${g("minute")}`;
}

function csvCell(value: unknown): string {
  let s = value === null || value === undefined ? "" : String(value);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  if (/[",\r\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

function toCsv(rows: readonly (readonly unknown[])[]): string {
  return `\uFEFF${rows.map(r => r.map(csvCell).join(",")).join("\r\n")}\r\n`;
}

export async function GET(req: NextRequest) {
  try {
    const user = actor(req);
    const sp = req.nextUrl.searchParams;
    const scope = sp.get("scope") ?? "report";
    const format = (sp.get("format") ?? "xlsx").toLowerCase();
    const isCsv = format === "csv";
    let filename = isCsv ? "Laporan-SENTRA.csv" : "Laporan-SENTRA.xlsx";
    let csvPayload: string | null = null;
    let binPayload: Buffer | null = null;

    if (scope === "arrears") {
      const jenisRaw = sp.get("jenis");
      const data = await loadAllStudentsArrearsFromDb(user, {
        jenis:
          jenisRaw === "PANGKAL" || jenisRaw === "SPP" || jenisRaw === "KEGIATAN"
            ? (jenisRaw as PembiayaanJenis)
            : undefined,
        tahunAjaran: sp.get("tahunAjaran") ?? undefined,
      });
      if (isCsv) {
        filename = `Rekap-Tunggakan-SENTRA_${stampWibNow()}.csv`;
        csvPayload = toCsv([
          ["NIS", "Nama Murid", "Rombel", "Status", "Pangkal", "SPP (Bulan)", "SPP (Nominal)", "Kegiatan", "Total Tunggakan"],
          ...data.rows.map(r => [
            r.nis,
            r.nama,
            r.rombel,
            r.status,
            r.pangkalArrears,
            r.sppMonthsDue,
            r.sppArrears,
            r.kegiatanArrears,
            r.totalArrears,
          ]),
        ]);
      } else {
        const built = await buildArrearsExcel(data.rows, user.subject);
        filename = built.filename;
        binPayload = built.buffer;
      }
    } else if (scope === "student") {
      const studentId = sp.get("studentId");
      if (!studentId) throw new DomainError(400, "studentId wajib diisi");
      const { recap } = await loadStudentRecapFromDb(user, studentId);
      if (isCsv) {
        filename = `Rekap-Murid-${recap.student.nis}_${stampWibNow()}.csv`;
        csvPayload = toCsv([
          ["NIS", "Nama Murid", "Rombel", "Pembiayaan", "Tagihan", "Dibayar", "Tunggakan", "Status"],
          ...recap.byJenis.map(j => [
            recap.student.nis,
            recap.student.nama,
            recap.student.rombel,
            j.jenis,
            j.billed,
            j.paid,
            j.remaining,
            j.status,
          ]),
        ]);
      } else {
        const built = await buildSingleStudentExcel(recap, user.subject);
        filename = built.filename;
        binPayload = built.buffer;
      }
    } else {
      const report = await loadPeriodFinanceReportFromDb(user, parseReportFilter(sp));
      if (isCsv) {
        filename = `${report.fileSlug}_${stampWibNow()}.csv`;
        csvPayload = toCsv([
          ["NIS", "Nama Murid", "Rombel", "Ditagihkan", "Diterima", "Tunggakan", "Realisasi", "Status"],
          ...report.studentDetails.map(st => [
            st.nis,
            st.nama,
            st.rombel,
            st.billed,
            st.received,
            st.arrears,
            st.percentText,
            st.status,
          ]),
        ]);
      } else {
        binPayload = await buildPeriodReportExcel(report, user.subject);
        filename = `${report.fileSlug}_${stampWibNow()}.xlsx`;
      }
    }

    await prisma.financeAudit.create({
      data: {
        targetId: filename,
        action: isCsv ? "CSV_EXPORTED" : "EXCEL_EXPORTED",
        actorId: user.subject,
      },
    });

    const headers = {
      "content-type": isCsv
        ? "text/csv; charset=utf-8"
        : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "content-disposition": `attachment; filename="${filename}"`,
      "cache-control": "no-store",
    };

    if (csvPayload !== null) {
      return new NextResponse(csvPayload, { status: 200, headers });
    }
    return new NextResponse(new Uint8Array(binPayload ?? Buffer.alloc(0)), { status: 200, headers });
  } catch (e) {
    return respond(e);
  }
}
