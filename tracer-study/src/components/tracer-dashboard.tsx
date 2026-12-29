'use client';

import { TracerLandingPage } from '@/components/tracer-landing';
import { LandingSkeletonOverlay } from '@/components/landing-skeleton';
import Link from 'next/link';
import { useState } from 'react';
import ActivityRibbon from '@/components/bits/activity-ribbon';
import {
  ACTIVITY_STATUSES,
  ACTIVITY_STATUS_LABELS,
  MAJOR_RELEVANCE_LABELS,
  MAJOR_RELEVANCE_VALUES,
  type MetricRatio,
  type TracerActor,
  type TracerAggregateSummary,
} from '@/lib/tracer-domain';

function formatPercent(ratio: MetricRatio): string {
  if (ratio.percent === null) {
    return 'Belum tersedia';
  }
  return `${String(ratio.percent).replace('.', ',')}%`;
}

export function TracerLoginGate({
  humanisPortalUrl,
  oidcConfigured = true,
}: {
  humanisPortalUrl: string;
  oidcConfigured?: boolean;
}) {
  return (
    <>
      <LandingSkeletonOverlay label="Memuat pratinjau Tracer Study" />
      <TracerLandingPage
        humanisPortalUrl={humanisPortalUrl}
        oidcConfigured={oidcConfigured}
      />
    </>
  );
}

/**
 * Halaman Dashboard Tracer Study (terpisah dari halaman Sistem Verifikasi).
 * Statistik agregat dibagikan otomatis ke Dashboard Tracer Study di Humanis Insight.
 */
export function TracerDashboardView({
  initialSummary,
  actor,
}: {
  initialSummary: TracerAggregateSummary;
  actor: TracerActor;
}) {
  const [summary, setSummary] = useState<TracerAggregateSummary>(initialSummary);
  const [yearFilter, setYearFilter] = useState<string>('ALL');
  const [majorFilter, setMajorFilter] = useState<string>('ALL');
  const [loading, setLoading] = useState(false);
  const [pushing, setPushing] = useState(false);
  const [pushFeedback, setPushFeedback] = useState<{
    tone: 'ok' | 'error';
    message: string;
  } | null>(null);

  async function pushReportToHumanis() {
    setPushing(true);
    setPushFeedback(null);
    try {
      const res = await fetch('/api/v1/reports/push', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
      });
      const body = (await res.json().catch(() => null)) as {
        data?: { entry?: { status?: string; message?: string; version?: number } };
        error?: { message?: string };
      } | null;

      if (!res.ok) {
        setPushFeedback({
          tone: 'error',
          message:
            body?.data?.entry?.message ??
            body?.error?.message ??
            'Gagal mengirim ringkasan laporan ke Humanis Insight',
        });
        return;
      }

      const entry = body?.data?.entry;
      setPushFeedback({
        tone: entry?.status === 'CONFIRMED' ? 'ok' : 'error',
        message: entry?.version
          ? `Versi ${entry.version}: ${entry.message ?? 'Laporan tercatat'}`
          : (entry?.message ?? 'Ringkasan laporan dikirim ke Humanis Insight'),
      });
    } catch {
      setPushFeedback({
        tone: 'error',
        message: 'Tidak dapat menghubungi server Tracer Study untuk mengirim laporan',
      });
    } finally {
      setPushing(false);
    }
  }

  async function applyFilter(nextYear: string, nextMajor: string) {
    setLoading(true);
    try {
      const res = await fetch(
        `/api/v1/summary?year=${encodeURIComponent(nextYear)}&major=${encodeURIComponent(nextMajor)}`,
      );
      const body = (await res.json().catch(() => null)) as {
        data?: TracerAggregateSummary;
      } | null;
      if (res.ok && body?.data) {
        setSummary(body.data);
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="stack">
      <div className="row-between">
        <div>
          <div className="row" style={{ gap: '8px', alignItems: 'center' }}>
            <h1>Dashboard Tracer Study</h1>
            {summary.isDemo ? (
              <span className="pill" style={{ background: '#fef3c7', color: '#92400e', fontWeight: 700 }}>
                Data Uji
              </span>
            ) : null}
          </div>
          <p className="muted">
            Ringkasan statistik lulusan per angkatan dan jurusan. Data agregat ini dibaca langsung
            oleh Dashboard Tracer Study di Humanis Insight.
          </p>
        </div>

        <div className="row">
          <select
            aria-label="Filter tahun lulus"
            className="select"
            style={{ width: 'auto' }}
            disabled={loading}
            value={yearFilter}
            onChange={(e) => {
              setYearFilter(e.target.value);
              void applyFilter(e.target.value, majorFilter);
            }}
          >
            <option value="ALL">Semua Angkatan</option>
            {summary.availableYears.map((y) => (
              <option key={y} value={String(y)}>
                Angkatan {y}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter jurusan"
            className="select"
            style={{ width: 'auto' }}
            disabled={loading}
            value={majorFilter}
            onChange={(e) => {
              setMajorFilter(e.target.value);
              void applyFilter(yearFilter, e.target.value);
            }}
          >
            <option value="ALL">Semua Jurusan</option>
            {summary.availableMajors.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>

          <a
            href={`/api/v1/summary/export-pptx?year=${encodeURIComponent(yearFilter)}&major=${encodeURIComponent(majorFilter)}`}
            className="btn btn-secondary"
          >
            Unduh PowerPoint (.pptx)
          </a>

          <a
            href={`/api/v1/alumni/export?format=xlsx&year=${encodeURIComponent(yearFilter)}&major=${encodeURIComponent(majorFilter)}`}
            className="btn btn-secondary"
          >
            Unduh Excel (.xlsx)
          </a>

          <a
            href={`/api/v1/alumni/export?format=csv&year=${encodeURIComponent(yearFilter)}&major=${encodeURIComponent(majorFilter)}`}
            className="btn btn-secondary"
          >
            Unduh CSV
          </a>

          {actor.role === 'BK' || actor.role === 'TATA_USAHA' || actor.role === 'ADMIN_IT' ? (
            <button
              type="button"
              className="btn btn-secondary"
              disabled={pushing}
              onClick={() => void pushReportToHumanis()}
            >
              {pushing ? 'Mengirim...' : 'Kirim Laporan ke Humanis'}
            </button>
          ) : null}

          <Link href="/verifikasi" className="btn btn-primary">
            {actor.role === 'BK' || actor.role === 'TATA_USAHA' || actor.role === 'ADMIN_IT' ? 'Buka Sistem Verifikasi' : 'Pantau Verifikasi'}
          </Link>
        </div>
      </div>

      {pushFeedback ? (
        <div role="status" className={pushFeedback.tone === 'ok' ? 'alert-ok' : 'alert-error'}>
          {pushFeedback.message}
        </div>
      ) : null}

      {/* 4 Kartu KPI */}
      <section className="grid-4" aria-label="Ringkasan statistik tracer study">
        <div className="card">
          <div className="row-between">
            <span className="muted">Total Lulusan</span>
            <span className="badge badge-blue">Basis Pembagi</span>
          </div>
          <p className="kpi-value tabular">{summary.totalGraduates}</p>
          <p className="muted">Lulusan terdaftar pada filter terpilih</p>
        </div>

        <div className="card">
          <div className="row-between">
            <span className="muted">Terverifikasi BK</span>
            <span className="badge badge-green">{formatPercent(summary.verificationRate)}</span>
          </div>
          <p className="kpi-value tabular">{summary.verifiedCount}</p>
          <p className="muted tabular">
            Pembagi: {summary.verifiedCount} dari {summary.totalGraduates} lulusan
          </p>
        </div>

        <div className="card">
          <div className="row-between">
            <span className="muted">Menunggu Verifikasi</span>
            <span className="badge badge-yellow">Antrean BK</span>
          </div>
          <p className="kpi-value tabular">{summary.unverifiedCount}</p>
          <p className="muted">Formulir siswa/alumni yang perlu ditinjau</p>
        </div>

        <div className="card">
          <div className="row-between">
            <span className="muted">Belum Diketahui</span>
            <span className="badge">
              {formatPercent(summary.activityDistribution.BELUM_DIKETAHUI)}
            </span>
          </div>
          <p className="kpi-value tabular">{summary.unknownCount}</p>
          <p className="muted">Belum merespons (tidak dianggap menganggur)</p>
        </div>
      </section>

      {/* Grafik Interaktif Analisis Aktivitas Alumni */}
      <section aria-label="Grafik analisis aktivitas alumni">
        <ActivityRibbon
          label="Analisis Sebaran Aktivitas Lulusan"
          unit="alumni"
          color="#10b981"
          height={132}
          strokeWidth={2.25}
          rounded
          showGrid
          showDelta
          showRange
          data={[
            { label: 'Bekerja', value: summary.activityDistribution.BEKERJA.count },
            { label: 'Kuliah', value: summary.activityDistribution.KULIAH.count },
            { label: 'Wirausaha', value: summary.activityDistribution.WIRAUSAHA.count },
            { label: 'Kombinasi', value: summary.activityDistribution.KOMBINASI.count },
            { label: 'Belum Kerja', value: summary.activityDistribution.BELUM_BEKERJA_KULIAH.count },
            { label: 'Belum Respon', value: summary.activityDistribution.BELUM_DIKETAHUI.count },
          ]}
        />
      </section>

      {/* Distribusi Kegiatan & Kesesuaian Jurusan */}
      <section className="grid-2">
        <div className="card stack">
          <div>
            <h2>Distribusi Kegiatan Alumni</h2>
            <p className="muted">
              Persentase kategori kegiatan dihitung dari responden yang sudah menyatakan status.
            </p>
          </div>
          <div className="stack" style={{ gap: '0.75rem' }}>
            {ACTIVITY_STATUSES.map((status) => {
              const item = summary.activityDistribution[status];
              return (
                <div key={status}>
                  <div className="row-between" style={{ fontSize: '13px' }}>
                    <span>{ACTIVITY_STATUS_LABELS[status]}</span>
                    <span className="tabular" style={{ fontWeight: 600 }}>
                      {item.count} / {item.denominator} ({formatPercent(item)})
                    </span>
                  </div>
                  <div className="progress-track">
                    <div className="progress-fill" style={{ width: `${item.percent ?? 0}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="card stack">
          <div>
            <h2>Kesesuaian Jurusan</h2>
            <p className="muted">
              Dinilai dan dapat dikoreksi oleh tim BK dengan alasan yang terdokumentasi.
            </p>
          </div>
          <div className="stack" style={{ gap: '0.75rem' }}>
            {MAJOR_RELEVANCE_VALUES.map((rel) => {
              const item = summary.relevanceDistribution[rel];
              return (
                <div key={rel}>
                  <div className="row-between" style={{ fontSize: '13px' }}>
                    <span>{MAJOR_RELEVANCE_LABELS[rel]}</span>
                    <span className="tabular" style={{ fontWeight: 600 }}>
                      {item.count} / {item.denominator} ({formatPercent(item)})
                    </span>
                  </div>
                  <div className="progress-track">
                    <div className="progress-fill" style={{ width: `${item.percent ?? 0}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
}
