import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  BAKAT_QUESTIONS,
  DEFAULT_PERIOD_LABEL,
  MINAT_QUESTIONS,
  RIASEC_QUESTIONS,
} from "@/lib/riasec-instrument";
import { hasPermission, isBkStaff } from "@/lib/rbac";
import {
  DuplicateAssessmentError,
  findAssessmentByNisAndPeriod,
  getBkDashboardData,
  submitAssessment,
} from "@/lib/repository";
import { getSession, isSameOriginRequest } from "@/lib/session";
import { storageFailureDetails } from "@/lib/storage-diagnostics";

export const dynamic = "force-dynamic";

const MAX_BODY_BYTES = 32 * 1024;

const scoreMapSchema = z.record(z.string().regex(/^\d{1,3}$/), z.number().int().min(1).max(4));

const SubmitSchema = z.object({
  periodLabel: z.string().trim().min(4).max(32).optional(),
  nama: z.string().trim().min(2, "Nama lengkap minimal 2 karakter.").max(120),
  nis: z.string().trim().min(2, "NIS wajib terisi.").max(40),
  kelas: z.string().trim().min(2, "Kelas wajib diisi.").max(40),
  jenisKelamin: z.enum(["L", "P"]),
  minatAnswers: scoreMapSchema,
  bakatAnswers: scoreMapSchema,
  riasecAnswers: scoreMapSchema,
  openAnswers: z.object({
    citaCita: z.string().trim().min(2, "Cita-cita wajib diisi.").max(400),
    kegiatanFavorit: z.string().trim().min(2, "Kegiatan favorit wajib diisi.").max(400),
    prestasi: z.string().trim().min(1, "Prestasi wajib diisi (tulis 'Belum ada' jika belum).").max(400),
    keterampilan: z.string().trim().min(2, "Keterampilan yang ingin dikembangkan wajib diisi.").max(400),
    dukungan: z.string().trim().min(2, "Dukungan yang dibutuhkan wajib diisi.").max(600),
  }),
});

export async function GET(request: NextRequest) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json(
      { error: "Sesi tidak ditemukan. Silakan masuk lewat Humanis Insight." },
      { status: 401 },
    );
  }

  const periodLabel = request.nextUrl.searchParams.get("periode")?.trim() || DEFAULT_PERIOD_LABEL;
  const kelas = request.nextUrl.searchParams.get("kelas")?.trim() || "";

  try {
    if (isBkStaff(session.role)) {
      const raw = await getBkDashboardData({ periodLabel, kelas });
      const data = hasPermission(session.role, "bk:detail")
        ? raw
        : { ...raw, recentAssessments: [], assessments: [] };
      return NextResponse.json({ data }, { headers: { "cache-control": "no-store" } });
    }

    // Siswa hanya boleh membaca hasil miliknya sendiri berdasarkan NIS sesi.
    const nis = session.nis || session.username || "";
    if (!nis) {
      return NextResponse.json(
        { data: { existing: null, profileUnlinked: true } },
        { headers: { "cache-control": "no-store" } },
      );
    }
    const existing = await findAssessmentByNisAndPeriod(nis, periodLabel);
    return NextResponse.json(
      { data: { existing, profileUnlinked: false } },
      { headers: { "cache-control": "no-store" } },
    );
  } catch (error) {
    const diagnostic = storageFailureDetails(error);
    console.error('[riasec] assessments GET failed', diagnostic);
    return NextResponse.json(
      {
        error: "Data RIASEC sedang tidak dapat dibaca. Coba muat ulang beberapa saat lagi.",
        ...(session.role === 'ADMIN_IT' || session.role === 'KEPALA_SEKOLAH' ? { diagnostic } : {}),
      },
      { status: 503, headers: { 'cache-control': 'no-store' } },
    );
  }
}

export async function POST(request: NextRequest) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ error: "Permintaan ditolak karena asal tidak cocok." }, { status: 403 });
  }

  const session = await getSession();
  if (!session) {
    return NextResponse.json(
      { error: "Sesi berakhir. Silakan masuk ulang melalui Humanis Insight." },
      { status: 401 },
    );
  }
  if (session.role === "KEPALA_SEKOLAH") {
    return NextResponse.json(
      { error: "Mode pemantauan Kepala Sekolah tidak mengirim asesmen siswa." },
      { status: 403 },
    );
  }

  const isStudent = session.role === "SISWA";
  const studentNis = session.nis || session.username || "";
  if (isStudent && !studentNis) {
    return NextResponse.json(
      { error: "Akun siswa Anda belum terhubung dengan NIS di Humanis Insight. Hubungi Guru BK atau Admin." },
      { status: 403 },
    );
  }

  const text = await request.text().catch(() => "");
  if (Buffer.byteLength(text, "utf8") > MAX_BODY_BYTES) {
    return NextResponse.json({ error: "Ukuran data asesmen terlalu besar." }, { status: 413 });
  }

  let raw: unknown = null;
  try {
    raw = JSON.parse(text);
  } catch {
    return NextResponse.json({ error: "Format payload tidak valid." }, { status: 400 });
  }

  const parsed = SubmitSchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Isian asesmen belum lengkap." },
      { status: 400 },
    );
  }

  const minatNums: Record<number, number> = {};
  for (const q of MINAT_QUESTIONS) {
    const v = parsed.data.minatAnswers[String(q.id)];
    if (!v) {
      return NextResponse.json(
        { error: `Pernyataan Minat nomor ${q.id} belum dijawab.` },
        { status: 400 },
      );
    }
    minatNums[q.id] = v;
  }

  const bakatNums: Record<number, number> = {};
  for (const q of BAKAT_QUESTIONS) {
    const v = parsed.data.bakatAnswers[String(q.id)];
    if (!v) {
      return NextResponse.json(
        { error: `Pernyataan Bakat nomor ${q.id} belum dijawab.` },
        { status: 400 },
      );
    }
    bakatNums[q.id] = v;
  }

  const riasecNums: Record<number, number> = {};
  for (const q of RIASEC_QUESTIONS) {
    const v = parsed.data.riasecAnswers[String(q.id)];
    if (!v) {
      return NextResponse.json(
        { error: `Pernyataan RIASEC nomor ${q.id} belum dijawab.` },
        { status: 400 },
      );
    }
    riasecNums[q.id] = v;
  }

  try {
    const record = await submitAssessment({
      periodLabel: parsed.data.periodLabel || DEFAULT_PERIOD_LABEL,
      // Identitas siswa selalu diambil dari sesi SSO di server (tidak bisa diubah lewat browser).
      nis: isStudent ? studentNis : parsed.data.nis,
      nama: isStudent ? session.name : parsed.data.nama,
      kelas: parsed.data.kelas,
      jenisKelamin: parsed.data.jenisKelamin,
      minatAnswers: minatNums,
      bakatAnswers: bakatNums,
      riasecAnswers: riasecNums,
      openAnswers: parsed.data.openAnswers,
      submittedBySub: session.sub,
    });
    return NextResponse.json({ data: { record } }, { status: 201 });
  } catch (err) {
    if (err instanceof DuplicateAssessmentError) {
      return NextResponse.json(
        {
          error: "Anda sudah menyelesaikan asesmen pada periode ini. Asesmen hanya dapat dikirim 1 kali per periode.",
          data: { record: err.existing },
        },
        { status: 409 },
      );
    }
    return NextResponse.json(
      { error: "Gagal menyimpan hasil asesmen ke database. Jawaban Anda tetap aman, silakan coba kirim lagi." },
      { status: 503 },
    );
  }
}
