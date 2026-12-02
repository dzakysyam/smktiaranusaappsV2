import { NextRequest } from "next/server";
import { actor, csrf, guard } from "@/lib/request";
import { importStudents, parseCsvRows, parseExcelRows } from "@/lib/students";
import { studentStore } from "@/lib/prisma-student-store";
import { DomainError } from "@/lib/workflow";

export async function POST(req: NextRequest) {
  return guard(req, async () => {
    csrf(req);
    const user = actor(req);
    const mode = req.nextUrl.searchParams.get("mode") === "commit" ? "commit" : "preview";
    const contentType = req.headers.get("content-type") ?? "";

    if (contentType.includes("multipart/form-data")) {
      const form = await req.formData();
      const file = form.get("file");
      if (!(file instanceof File)) {
        throw new DomainError(400, "Unggah berkas CSV atau XLSX terlebih dahulu");
      }
      if (file.size > 5 * 1024 * 1024) {
        throw new DomainError(400, "Ukuran berkas maksimal 5 MB");
      }
      const lower = file.name.toLowerCase();
      const buf = new Uint8Array(await file.arrayBuffer());
      const rows = lower.endsWith(".xlsx")
        ? await parseExcelRows(buf)
        : parseCsvRows(new TextDecoder("utf-8").decode(buf));
      return importStudents(studentStore, user, rows, mode);
    }

    const body = (await req.json()) as { csvText?: string; mode?: "preview" | "commit" };
    if (typeof body?.csvText !== "string" || !body.csvText.trim()) {
      throw new DomainError(400, "Isi CSV atau unggah berkas Excel tidak boleh kosong");
    }
    const rows = parseCsvRows(body.csvText);
    return importStudents(studentStore, user, rows, body.mode === "commit" ? "commit" : mode);
  });
}
