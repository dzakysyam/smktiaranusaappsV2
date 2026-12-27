import { randomUUID } from "node:crypto";
import { NextRequest } from "next/server";
import { parseFinanceWorkbook, type ImportRowError } from "@/lib/finance-import";
import { prisma } from "@/lib/prisma";
import { actor, csrf, guard } from "@/lib/request";
import { DomainError, isTuHeadRole } from "@/lib/workflow";

const MAX_BYTES = 5 * 1024 * 1024;

function kindFromJenis(jenis: "PANGKAL" | "SPP" | "KEGIATAN"): "SPMB" | "SPP" | "TAHUNAN" {
  if (jenis === "PANGKAL") return "SPMB";
  if (jenis === "KEGIATAN") return "TAHUNAN";
  return "SPP";
}

export async function POST(req: NextRequest) {
  return guard(req, async () => {
    csrf(req);
    const user = actor(req);
    if (user.role !== "tu_staff" && !isTuHeadRole(user.role)) {
      throw new DomainError(403, "Hanya Staff TU atau Kepala TU yang berwenang mengimpor data keuangan");
    }
    const form = await req.formData();
    const mode = String(form.get("mode") ?? "preview") === "commit" ? "commit" : "preview";
    const file = form.get("file");
    if (!(file instanceof File) || file.size === 0) {
      throw new DomainError(400, "File Excel (.xlsx) wajib diunggah");
    }
    if (file.size > MAX_BYTES) {
      throw new DomainError(400, "Ukuran file maksimal 5 MB");
    }
    const lowerName = file.name.toLowerCase();
    if (!lowerName.endsWith(".xlsx")) {
      throw new DomainError(400, "Gunakan template resmi berformat .xlsx");
    }

    const bytes = new Uint8Array(await file.arrayBuffer());
    const parsed = await parseFinanceWorkbook(bytes);
    const errors: ImportRowError[] = [...parsed.errors];

    // Collect all NIS referenced across sheets and verify against official master siswa (NEVER auto-create!).
    const allNis = Array.from(
      new Set([
        ...parsed.tagihan.map((r) => r.nis),
        ...parsed.pembayaran.map((r) => r.nis),
        ...parsed.alokasi.map((r) => r.nis),
        ...parsed.saldoAwal.map((r) => r.nis),
      ]),
    );
    const students = allNis.length
      ? await prisma.student.findMany({
          where: { nis: { in: allNis }, deletedAt: null },
          select: { id: true, nis: true, studentRef: true, tingkat: true, status: true },
        })
      : [];
    const studentByNis = new Map(students.map((s) => [s.nis, s]));

    for (const r of parsed.tagihan) {
      if (!studentByNis.has(r.nis)) {
        errors.push({ sheet: "Tagihan", row: r.row, column: "nis", message: `NIS ${r.nis} tidak ditemukan di master siswa resmi` });
      }
    }
    for (const r of parsed.pembayaran) {
      if (!studentByNis.has(r.nis)) {
        errors.push({ sheet: "Pembayaran", row: r.row, column: "nis", message: `NIS ${r.nis} tidak ditemukan di master siswa resmi` });
      }
    }
    for (const r of parsed.alokasi) {
      if (!studentByNis.has(r.nis)) {
        errors.push({ sheet: "Alokasi", row: r.row, column: "nis", message: `NIS ${r.nis} tidak ditemukan di master siswa resmi` });
      }
    }
    for (const r of parsed.saldoAwal) {
      if (!studentByNis.has(r.nis)) {
        errors.push({ sheet: "Saldo_Awal", row: r.row, column: "nis", message: `NIS ${r.nis} tidak ditemukan di master siswa resmi` });
      }
    }

    // Check existing payment references & receipts in DB to guarantee idempotency & never overwrite verified rows.
    const refs = parsed.pembayaran.map((r) => r.reference);
    const existingPayments = refs.length
      ? await prisma.studentPayment.findMany({
          where: { reference: { in: refs } },
          select: { id: true, reference: true, status: true },
        })
      : [];
    const existingRefSet = new Set(existingPayments.map((p) => p.reference));

    const summary = {
      tarifCount: parsed.tarif.length,
      tagihanCount: parsed.tagihan.length,
      pembayaranCount: parsed.pembayaran.length,
      pembayaranSkippedExisting: parsed.pembayaran.filter((r) => existingRefSet.has(r.reference)).length,
      alokasiCount: parsed.alokasi.length,
      saldoAwalCount: parsed.saldoAwal.length,
      errorCount: errors.length,
      matchedStudents: studentByNis.size,
      totalReferencedNis: allNis.length,
    };

    if (mode === "preview") {
      return {
        mode: "preview",
        canCommit: errors.length === 0,
        summary,
        errors: errors.slice(0, 200),
      };
    }

    if (errors.length > 0) {
      throw new DomainError(400, `Import dibatalkan: masih terdapat ${errors.length} error validasi pada file`);
    }

    const batchId = `FIN-IMP-${randomUUID().slice(0, 8).toUpperCase()}`;
    const imported = await prisma.$transaction(async (tx) => {
      let tarifSaved = 0;
      let tagihanSaved = 0;
      let pembayaranSaved = 0;
      let alokasiSaved = 0;
      let saldoAwalSaved = 0;

      for (const r of parsed.tarif) {
        const jurusanKey = r.jurusan ?? "ALL";
        await tx.tariffRule.upsert({
          where: {
            jenis_angkatan_tingkat_tahunAjaran_jurusanKey: {
              jenis: r.jenis,
              angkatan: r.angkatan,
              tingkat: r.tingkat,
              tahunAjaran: r.tahunAjaran,
              jurusanKey,
            },
          },
          create: {
            jenis: r.jenis,
            angkatan: r.angkatan,
            tingkat: r.tingkat,
            tahunAjaran: r.tahunAjaran,
            jurusan: r.jurusan,
            jurusanKey,
            nominal: r.nominal,
            dibuatOleh: user.subject,
            catatan: r.catatan ?? `Import ${batchId}`,
          },
          update: {
            nominal: r.nominal,
            catatan: r.catatan ?? `Import ${batchId}`,
          },
        });
        tarifSaved++;
      }

      for (const r of parsed.tagihan) {
        const st = studentByNis.get(r.nis)!;
        const studentRef = st.studentRef ?? `NIS-${st.nis}`;
        const kind = kindFromJenis(r.jenis);
        const existing = await tx.studentCharge.findUnique({
          where: { studentRef_kind_period: { studentRef, kind, period: r.period } },
        });
        if (!existing) {
          await tx.studentCharge.create({
            data: {
              studentRef,
              studentId: st.id,
              kind,
              jenis: r.jenis,
              period: r.period,
              tahunAjaran: r.tahunAjaran,
              tingkatSaatTerbit: st.tingkat,
              amount: r.nominal,
              nominalTerbit: r.nominal,
              alasanKoreksi: r.catatan ?? `Import ${batchId}`,
              createdBy: user.subject,
            },
          });
          tagihanSaved++;
        }
      }

      for (const r of parsed.saldoAwal) {
        const st = studentByNis.get(r.nis)!;
        const studentRef = st.studentRef ?? `NIS-${st.nis}`;
        const kind = kindFromJenis(r.jenis);
        const period = `SALDO-${r.period}`;
        const existing = await tx.studentCharge.findUnique({
          where: { studentRef_kind_period: { studentRef, kind, period } },
        });
        if (!existing) {
          await tx.studentCharge.create({
            data: {
              studentRef,
              studentId: st.id,
              kind,
              jenis: r.jenis,
              period,
              tahunAjaran: r.tahunAjaran,
              tingkatSaatTerbit: st.tingkat,
              amount: r.nominal,
              nominalTerbit: r.nominal,
              alasanKoreksi: r.catatan ?? `Saldo awal ${batchId}`,
              createdBy: user.subject,
            },
          });
          saldoAwalSaved++;
        }
      }

      for (const r of parsed.pembayaran) {
        if (existingRefSet.has(r.reference)) continue;
        const st = studentByNis.get(r.nis)!;
        const studentRef = st.studentRef ?? `NIS-${st.nis}`;
        const kind = kindFromJenis(r.jenis);
        const charge = await tx.studentCharge.findUnique({
          where: { studentRef_kind_period: { studentRef, kind, period: r.period } },
        });
        if (!charge) {
          throw new DomainError(400, `Tagihan ${r.jenis} periode ${r.period} untuk NIS ${r.nis} tidak ditemukan (baris ${r.row})`);
        }
        const payment = await tx.studentPayment.create({
          data: {
            chargeId: charge.id,
            studentId: st.id,
            amount: r.nominal,
            reference: r.reference,
            receiptNo: r.receiptNo,
            metode: r.metode,
            tanggalBayar: new Date(`${r.tanggalBayar}T12:00:00+07:00`),
            recordedBy: user.subject,
            status: r.status,
            verifiedBy: r.status === "VERIFIED" ? user.subject : null,
            reason: `Import ${batchId}`,
          },
        });
        await tx.paymentAllocation.upsert({
          where: { paymentId_chargeId: { paymentId: payment.id, chargeId: charge.id } },
          create: { paymentId: payment.id, chargeId: charge.id, nominal: r.nominal },
          update: {},
        });
        pembayaranSaved++;
      }

      for (const r of parsed.alokasi) {
        const st = studentByNis.get(r.nis)!;
        const studentRef = st.studentRef ?? `NIS-${st.nis}`;
        const kind = kindFromJenis(r.jenis);
        const [pay, charge] = await Promise.all([
          tx.studentPayment.findUnique({ where: { reference: r.reference } }),
          tx.studentCharge.findUnique({ where: { studentRef_kind_period: { studentRef, kind, period: r.period } } }),
        ]);
        if (!pay || !charge) continue;
        await tx.paymentAllocation.upsert({
          where: { paymentId_chargeId: { paymentId: pay.id, chargeId: charge.id } },
          create: { paymentId: pay.id, chargeId: charge.id, nominal: r.nominal },
          update: {},
        });
        alokasiSaved++;
      }

      await tx.financeAudit.create({
        data: {
          targetId: batchId,
          action: "FINANCE_IMPORT_COMMITTED",
          actorId: user.subject,
        },
      });

      return { tarifSaved, tagihanSaved, pembayaranSaved, alokasiSaved, saldoAwalSaved };
    });

    return {
      mode: "commit",
      batchId,
      summary,
      imported,
    };
  });
}
