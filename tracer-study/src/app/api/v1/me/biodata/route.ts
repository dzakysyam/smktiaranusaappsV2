import { NextResponse } from 'next/server';
import { z } from 'zod';
import {
  assertSameOrigin,
  readSessionCookieFromRequest,
  verifySessionToken,
} from '@/lib/auth';
import { ACTIVITY_STATUSES, MAJOR_RELEVANCE_VALUES } from '@/lib/tracer-domain';
import { getReadyTracerStore, persistTracerRecords } from '@/lib/tracer-store';

export const dynamic = 'force-dynamic';

const BiodataUpdateSchema = z.object({
  graduationYear: z.coerce
    .number()
    .int('Tahun lulus harus berupa angka tahun.')
    .min(2005, 'Tahun lulus minimal 2005.')
    .max(2035, 'Tahun lulus maksimal 2035.')
    .optional(),
  activityStatus: z.enum(ACTIVITY_STATUSES),
  company: z.string().trim().max(140).optional().or(z.literal('')),
  position: z.string().trim().max(120).optional().or(z.literal('')),
  campus: z.string().trim().max(140).optional().or(z.literal('')),
  studyProgram: z.string().trim().max(120).optional().or(z.literal('')),
  majorRelevance: z.enum(MAJOR_RELEVANCE_VALUES).optional(),
  profileUrl: z
    .string()
    .trim()
    .url('Tautan profil harus berupa URL https yang valid.')
    .max(300)
    .optional()
    .or(z.literal('')),
  consentGiven: z.literal(true, {
    message: 'Persetujuan penggunaan data wajib dicentang sebelum menyimpan.',
  }),
});

/**
 * GET /api/v1/me/biodata
 * Khusus role SISWA: hanya mengembalikan biodata & status milik akun sendiri.
 */
export async function GET(request: Request) {
  const actor = verifySessionToken(readSessionCookieFromRequest(request));
  if (!actor) {
    return NextResponse.json(
      { error: { code: 'NOT_AUTHENTICATED', message: 'Sesi login diperlukan.' } },
      { status: 401 },
    );
  }
  if (actor.role !== 'SISWA' || !actor.alumniId) {
    return NextResponse.json(
      { error: { code: 'ACCESS_DENIED', message: 'Endpoint ini hanya untuk role Siswa / Alumni.' } },
      { status: 403 },
    );
  }

  const store = await getReadyTracerStore();
  const existed = Boolean(store.findById(actor.alumniId.trim().toUpperCase()));
  const record = store.ensureStudentRecord(actor.alumniId, actor.displayName);
  if (!record) {
    return NextResponse.json(
      { error: { code: 'NOT_FOUND', message: 'Biodata Anda belum terdaftar.' } },
      { status: 404 },
    );
  }
  if (!existed) await persistTracerRecords([record]);

  return NextResponse.json({ data: record }, { headers: { 'cache-control': 'no-store' } });
}

/**
 * POST /api/v1/me/biodata
 * Khusus role SISWA: memperbarui biodata & status kegiatan milik sendiri.
 * Status verifikasi otomatis menjadi BELUM_TERVERIFIKASI sampai BK memverifikasi.
 */
export async function POST(request: Request) {
  if (!assertSameOrigin(request)) {
    return NextResponse.json(
      { error: { code: 'CSRF_ORIGIN_MISMATCH', message: 'Asal permintaan tidak cocok.' } },
      { status: 403 },
    );
  }
  const actor = verifySessionToken(readSessionCookieFromRequest(request));
  if (!actor) {
    return NextResponse.json(
      { error: { code: 'NOT_AUTHENTICATED', message: 'Sesi login diperlukan.' } },
      { status: 401 },
    );
  }
  if (actor.role !== 'SISWA' || !actor.alumniId) {
    return NextResponse.json(
      { error: { code: 'ACCESS_DENIED', message: 'Endpoint ini hanya untuk role Siswa / Alumni.' } },
      { status: 403 },
    );
  }

  const body = await request.json().catch(() => null);
  const parsed = BiodataUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: {
          code: 'VALIDATION_ERROR',
          message: parsed.error.issues[0]?.message ?? 'Isian biodata tidak valid.',
        },
      },
      { status: 400 },
    );
  }

  const store = await getReadyTracerStore();
  const current = store.ensureStudentRecord(actor.alumniId, actor.displayName);
  if (!current) {
    return NextResponse.json(
      { error: { code: 'NOT_FOUND', message: 'Biodata Anda belum terdaftar.' } },
      { status: 404 },
    );
  }

  const result = store.submitAlumniUpdateChecked(current.updateToken, {
    graduationYear: parsed.data.graduationYear,
    activityStatus: parsed.data.activityStatus,
    company: parsed.data.company || null,
    position: parsed.data.position || null,
    campus: parsed.data.campus || null,
    studyProgram: parsed.data.studyProgram || null,
    majorRelevance: parsed.data.majorRelevance,
    profileUrl: parsed.data.profileUrl || null,
    consentGiven: parsed.data.consentGiven,
  });

  if (!result.ok) {
    const status =
      result.code === 'ALREADY_SUBMITTED' ? 409 : result.code === 'ACCOUNT_INACTIVE' ? 403 : 404;
    return NextResponse.json(
      { error: { code: result.code, message: result.message } },
      { status },
    );
  }

  await persistTracerRecords([result.record]);
  return NextResponse.json({ data: result.record });
}
