import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { hasPermission } from "@/lib/rbac";
import { DEFAULT_PERIOD_LABEL } from "@/lib/riasec-instrument";
import {
  findAssessmentByNisAndPeriod,
  findAssessmentDraft,
  saveAssessmentDraft,
} from "@/lib/repository";
import { getSession, isSameOriginRequest } from "@/lib/session";

export const dynamic = "force-dynamic";

const DraftSchema = z.object({
  periodLabel: z.string().trim().min(4).max(32).optional(),
  nama: z.string().trim().max(120).optional().default(""),
  nis: z.string().trim().max(40).optional().default(""),
  kelas: z.string().trim().max(40).optional().default(""),
  jenisKelamin: z.enum(["L", "P"]).optional().default("L"),
  currentStep: z.number().int().min(1).max(6).optional().default(1),
  minatAnswers: z.record(z.string().regex(/^\d{1,3}$/), z.number().int().min(1).max(4)).optional().default({}),
  bakatAnswers: z.record(z.string().regex(/^\d{1,3}$/), z.number().int().min(1).max(4)).optional().default({}),
  riasecAnswers: z.record(z.string().regex(/^\d{1,3}$/), z.number().int().min(1).max(4)).optional().default({}),
  openAnswers: z
    .object({
      citaCita: z.string().max(400).optional().default(""),
      kegiatanFavorit: z.string().max(400).optional().default(""),
      prestasi: z.string().max(400).optional().default(""),
      keterampilan: z.string().max(400).optional().default(""),
      dukungan: z.string().max(600).optional().default(""),
    })
    .optional()
    .default({ citaCita: "", kegiatanFavorit: "", prestasi: "", keterampilan: "", dukungan: "" }),
});

export async function GET(request: NextRequest) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Sesi diperlukan." }, { status: 401 });
  }
  if (session.role === "KEPALA_SEKOLAH") {
    return NextResponse.json(
      { error: "Draf pengisian hanya dapat dilihat siswa terkait dan Guru BK berwenang." },
      { status: 403 },
    );
  }

  const periodLabel = request.nextUrl.searchParams.get("periode")?.trim() || DEFAULT_PERIOD_LABEL;
  const requestedNis = request.nextUrl.searchParams.get("nis")?.trim() || "";
  const isAuthorizedBk = hasPermission(session.role, "bk:detail");
  const targetNis = isAuthorizedBk && requestedNis ? requestedNis : session.nis || session.username || "";

  if (!targetNis) {
    return NextResponse.json({ data: { draft: null } }, { headers: { "cache-control": "no-store" } });
  }

  const draft = await findAssessmentDraft(targetNis, periodLabel);
  return NextResponse.json({ data: { draft } }, { headers: { "cache-control": "no-store" } });
}

export async function PUT(request: NextRequest) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ error: "Asal permintaan tidak valid." }, { status: 403 });
  }
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Sesi berakhir. Silakan masuk ulang." }, { status: 401 });
  }
  if (!hasPermission(session.role, "assessment:submit")) {
    return NextResponse.json(
      { error: "Mode pemantauan Kepala Sekolah tidak menyimpan draf pengisian." },
      { status: 403 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Format data draf tidak valid." }, { status: 400 });
  }

  const parsed = DraftSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Isian draf tidak valid." }, { status: 400 });
  }

  const data = parsed.data;
  const periodLabel = data.periodLabel || DEFAULT_PERIOD_LABEL;
  const nis = session.role === "SISWA" ? session.nis || session.username || "" : data.nis || session.nis || session.username || "";
  if (!nis) {
    return NextResponse.json({ error: "NIS akun belum terhubung untuk menyimpan draf." }, { status: 400 });
  }

  const alreadySubmitted = await findAssessmentByNisAndPeriod(nis, periodLabel);
  if (alreadySubmitted) {
    return NextResponse.json({ error: "Asesmen final sudah dikirim dan tidak dapat diubah lagi." }, { status: 409 });
  }

  const toNumMap = (m: Record<string, number>) => {
    const out: Record<number, number> = {};
    for (const [k, v] of Object.entries(m)) out[Number(k)] = v;
    return out;
  };

  const draft = await saveAssessmentDraft({
    nis,
    periodLabel,
    nama: session.role === "SISWA" ? session.name : data.nama || session.name,
    kelas: data.kelas,
    jenisKelamin: data.jenisKelamin,
    currentStep: data.currentStep,
    minatAnswers: toNumMap(data.minatAnswers),
    bakatAnswers: toNumMap(data.bakatAnswers),
    riasecAnswers: toNumMap(data.riasecAnswers),
    openAnswers: data.openAnswers,
    ownerSub: session.sub,
  });

  return NextResponse.json({ data: { draft } }, { headers: { "cache-control": "no-store" } });
}
