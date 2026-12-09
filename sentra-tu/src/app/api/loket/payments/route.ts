import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { NextRequest } from "next/server";
import { z } from "zod";
import {
  listTodayCounterPayments,
  recordCounterPayment,
  type PaymentMetode,
} from "@/lib/counter-payments";
import { counterStore } from "@/lib/prisma-counter-store";
import { toPublicPayment } from "@/lib/public-dto";
import { actor, csrf, guard } from "@/lib/request";
import { DomainError } from "@/lib/workflow";

const jsonSchema = z
  .object({
    studentId: z.string().uuid(),
    chargeIds: z.array(z.string().uuid()).optional(),
    amount: z.number().int().positive().max(2_000_000_000),
    metode: z.enum(["TUNAI", "TRANSFER"]),
    reference: z.string().max(100).optional(),
  })
  .strict();

const UPLOAD_DIR = join(process.cwd(), ".uploads", "payment-proofs");
const ALLOWED_MIME: Readonly<Record<string, string>> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "application/pdf": "pdf",
};

function sniffProof(b: Uint8Array): "jpg" | "png" | "pdf" | null {
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "jpg";
  if (b.length >= 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return "png";
  if (b.length >= 5 && b[0] === 0x25 && b[1] === 0x50 && b[2] === 0x44 && b[3] === 0x46 && b[4] === 0x2d) return "pdf";
  return null;
}

export async function GET(req: NextRequest) {
  return guard(req, async () => {
    const user = actor(req);
    const studentId = req.nextUrl.searchParams.get("studentId");
    if (studentId) {
      const student = await counterStore.findStudentById(studentId);
      if (!student) throw new DomainError(404, "Murid tidak ditemukan");
      const [charges, payments] = await Promise.all([
        counterStore.listStudentOpenCharges(student),
        counterStore.listStudentPayments(student),
      ]);
      return {
        student,
        charges,
        payments: payments.map(p => toPublicPayment(p, user)),
      };
    }
    return (await listTodayCounterPayments(counterStore, user)).map(p => toPublicPayment(p, user));
  });
}

export async function POST(req: NextRequest) {
  return guard(req, async () => {
    csrf(req);
    const user = actor(req);
    const contentType = req.headers.get("content-type") ?? "";

    if (contentType.includes("multipart/form-data")) {
      const form = await req.formData();
      const studentId = String(form.get("studentId") ?? "");
      const amount = Number(form.get("amount") ?? 0);
      const metode = String(form.get("metode") ?? "TUNAI") as PaymentMetode;
      const reference = String(form.get("reference") ?? "").trim() || undefined;
      const chargeIdsRaw = form.getAll("chargeIds").map(String).filter(Boolean);
      const file = form.get("proof");
      let buktiPath: string | null = null;

      if (file instanceof File && file.size > 0) {
        if (file.size > 5 * 1024 * 1024) {
          throw new DomainError(400, "Ukuran bukti transfer maksimal 5 MB");
        }
        // Jenis berkas dibaca dari byte awal, bukan dari header yang dikirim browser.
        const bytes = new Uint8Array(await file.arrayBuffer());
        const ext = sniffProof(bytes);
        if (!ext || ALLOWED_MIME[file.type] === undefined) {
          throw new DomainError(400, "Format bukti harus JPG, PNG, atau PDF");
        }
        await mkdir(UPLOAD_DIR, { recursive: true });
        const filename = `${randomUUID()}.${ext}`;
        await writeFile(join(UPLOAD_DIR, filename), Buffer.from(bytes));
        buktiPath = filename;
      }

      const created = await recordCounterPayment(counterStore, user, {
        studentId,
        chargeIds: chargeIdsRaw.length ? chargeIdsRaw : undefined,
        amount,
        metode,
        reference,
        buktiPath,
      });
      return toPublicPayment(created, user);
    }

    const parsed = jsonSchema.safeParse(await req.json());
    if (!parsed.success) {
      throw new DomainError(400, parsed.error.issues[0]?.message || "Data pembayaran loket tidak valid");
    }
    const created = await recordCounterPayment(counterStore, user, parsed.data);
    return toPublicPayment(created, user);
  });
}
