import { randomUUID } from 'node:crypto';
import { NextResponse } from 'next/server';
import {
  assertSameOrigin,
  readSessionCookieFromRequest,
  verifySessionToken,
} from '@/lib/auth';
import { signTracerServiceJwt } from '@/lib/oidc';
import { canManageTracer } from '@/lib/tracer-domain';
import { getReadyTracerStore, persistTracerPushLog } from '@/lib/tracer-store';

export const dynamic = 'force-dynamic';

/**
 * POST /api/v1/reports/push
 * Mengirim HANYA statistik agregat Tracer Study ke Humanis Insight menggunakan RS256 service+jwt.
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
  if (!canManageTracer(actor.role)) {
    return NextResponse.json(
      {
        error: {
          code: 'ACCESS_DENIED',
          message: 'Hanya petugas Tracer Study (TU/BK) atau Admin IT yang berwenang mengirim ringkasan laporan ke Humanis Insight.',
        },
      },
      { status: 403 },
    );
  }

  const store = await getReadyTracerStore();
  const summary = store.getSummary();
  const version = store.nextReportVersion();
  const period = process.env.TRACER_REPORT_PERIOD?.trim() || 'annual:2026/2027';
  const now = new Date().toISOString();

  const humanisUrl = process.env.HUMANIS_API_URL?.trim().replace(/\/$/, '');
  const serviceKey = process.env.SERVICE_PRIVATE_KEY_PEM?.trim();
  const issuer = process.env.OIDC_ISSUER?.trim() || humanisUrl || '';
  const audience = process.env.OIDC_SERVICE_AUDIENCE?.trim() || 'smk-tiara-nusa-services';

  const payload = {
    sourceSystem: 'TRACER_STUDY',
    reportId: `tracer-study-${period.replace(/[^a-zA-Z0-9_-]/g, '-')}`,
    period,
    version,
    status: 'DIAJUKAN',
    summary: {
      title: `Ringkasan Agregat Tracer Study (${summary.totalGraduates} Lulusan)`,
      totalGraduates: summary.totalGraduates,
      verifiedRatePercent: summary.verificationRate.percent,
      unknownCount: summary.unknownCount,
      respondedCount: summary.respondedCount,
    },
    sourceUpdatedAt: now,
  };

  if (!humanisUrl || !serviceKey) {
    const entry = {
      version,
      period,
      status: 'PENDING' as const,
      message:
        'HUMANIS_API_URL atau SERVICE_PRIVATE_KEY_PEM belum dikonfigurasi. Payload agregat belum terkirim.',
      pushedAt: now,
      pushedBy: actor.displayName,
    };
    store.recordPush(entry);
    await persistTracerPushLog(entry);
    return NextResponse.json({ data: { entry, payload } }, { status: 202 });
  }

  try {
    const token = signTracerServiceJwt({
      privateKeyPem: serviceKey,
      issuer,
      audience,
      scope: 'reports:submit',
    });

    const res = await fetch(`${humanisUrl}/api/v1/integrations/reports`, {
      method: 'POST',
      redirect: 'error',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${token}`,
        'idempotency-key': randomUUID(),
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(5000),
    });

    if (res.ok) {
      const receipt = (await res.json().catch(() => null)) as { acceptedVersion?: number } | null;
      if (receipt?.acceptedVersion === version) {
        const entry = {
          version,
          period,
          status: 'CONFIRMED' as const,
          message: 'Ringkasan agregat dikonfirmasi oleh Humanis Insight.',
          pushedAt: now,
          pushedBy: actor.displayName,
        };
        store.recordPush(entry);
    await persistTracerPushLog(entry);
        return NextResponse.json({ data: { entry, payload } }, { status: 200 });
      }
    }

    const entry = {
      version,
      period,
      status: 'FAILED' as const,
      message: `Humanis Insight mengembalikan status HTTP ${res.status}.`,
      pushedAt: now,
      pushedBy: actor.displayName,
    };
    store.recordPush(entry);
    await persistTracerPushLog(entry);
    return NextResponse.json({ data: { entry, payload } }, { status: 502 });
  } catch {
    const entry = {
      version,
      period,
      status: 'FAILED' as const,
      message: 'Gagal menghubungi server Humanis Insight.',
      pushedAt: now,
      pushedBy: actor.displayName,
    };
    store.recordPush(entry);
    await persistTracerPushLog(entry);
    return NextResponse.json({ data: { entry, payload } }, { status: 502 });
  }
}
