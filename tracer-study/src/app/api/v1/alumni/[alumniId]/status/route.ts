import { NextResponse } from 'next/server';
import { z } from 'zod';
import {
  assertSameOrigin,
  readSessionCookieFromRequest,
  verifySessionToken,
} from '@/lib/auth';
import { canToggleAlumniStatus } from '@/lib/tracer-domain';
import { getReadyTracerStore, persistTracerRecords } from '@/lib/tracer-store';

export const dynamic = 'force-dynamic';

const StatusPatchSchema = z
  .object({
    isActive: z.boolean().optional(),
    submissionLocked: z.boolean().optional(),
  })
  .refine((v) => v.isActive !== undefined || v.submissionLocked !== undefined, {
    message: 'Minimal satu status (isActive atau submissionLocked) harus dikirim.',
  });

/**
 * PATCH /api/v1/alumni/[alumniId]/status
 * Mengatur status Aktif/Nonaktif data alumni atau membuka kunci pengisian formulir 1x.
 * Diizinkan untuk Kepala Sekolah, Admin IT, BK, dan Tata Usaha.
 */
export async function PATCH(
  request: Request,
  context: { params: Promise<{ alumniId: string }> },
) {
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
  if (!canToggleAlumniStatus(actor.role)) {
    return NextResponse.json(
      {
        error: {
          code: 'ACCESS_DENIED',
          message: 'Role Anda tidak memiliki izin mengatur status aktif/nonaktif alumni.',
        },
      },
      { status: 403 },
    );
  }

  const body = await request.json().catch(() => null);
  const parsed = StatusPatchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: {
          code: 'VALIDATION_ERROR',
          message: parsed.error.issues[0]?.message ?? 'Permintaan perubahan status tidak valid.',
        },
      },
      { status: 400 },
    );
  }

  const { alumniId } = await context.params;
  const store = await getReadyTracerStore();
  const updated = store.setAlumniStatus(alumniId, parsed.data, actor.displayName);
  if (!updated) {
    return NextResponse.json(
      { error: { code: 'NOT_FOUND', message: 'Data alumni tidak ditemukan.' } },
      { status: 404 },
    );
  }
  await persistTracerRecords([updated]);

  const responseData =
    actor.role === 'KEPALA_SEKOLAH'
      ? (() => {
          const { updateToken: _redacted, ...rest } = updated;
          void _redacted;
          return rest;
        })()
      : updated;

  return NextResponse.json({ data: responseData });
}
