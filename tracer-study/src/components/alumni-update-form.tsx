'use client';

import Link from 'next/link';
import { useState } from 'react';
import {
  ACTIVITY_STATUSES,
  ACTIVITY_STATUS_LABELS,
  MAJOR_RELEVANCE_LABELS,
  MAJOR_RELEVANCE_VALUES,
  VERIFICATION_STATUS_LABELS,
  type ActivityStatus,
  type MajorRelevance,
  type VerificationStatus,
} from '@/lib/tracer-domain';

type AlumniFormInitial = {
  readonly token: string;
  readonly alumniId: string;
  readonly fullName: string;
  readonly graduationYear: number;
  readonly major: string;
  readonly activityStatus: ActivityStatus;
  readonly company: string | null;
  readonly position: string | null;
  readonly campus: string | null;
  readonly studyProgram: string | null;
  readonly majorRelevance: MajorRelevance;
  readonly profileUrl: string | null;
  readonly consentGiven: boolean;
  readonly verificationStatus?: VerificationStatus;
  readonly submittedAt?: string | null;
  readonly alreadySubmitted?: boolean;
  readonly isActive?: boolean;
};

/**
 * Formulir singkat pembaruan status alumni yang nyaman diisi dari HP.
 */
export function AlumniUpdateForm({ initial }: { initial: AlumniFormInitial }) {
  const [graduationYear, setGraduationYear] = useState<number>(initial.graduationYear);
  const [activityStatus, setActivityStatus] = useState<ActivityStatus>(initial.activityStatus);
  const [company, setCompany] = useState(initial.company ?? '');
  const [position, setPosition] = useState(initial.position ?? '');
  const [campus, setCampus] = useState(initial.campus ?? '');
  const [studyProgram, setStudyProgram] = useState(initial.studyProgram ?? '');
  const [majorRelevance, setMajorRelevance] = useState<MajorRelevance>(initial.majorRelevance);
  const [profileUrl, setProfileUrl] = useState(initial.profileUrl ?? '');
  const [consentGiven, setConsentGiven] = useState(initial.consentGiven);
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(Boolean(initial.alreadySubmitted));
  const [error, setError] = useState<string | null>(null);
  const isInactive = initial.isActive === false;

  const showEmployment = activityStatus === 'BEKERJA' || activityStatus === 'KOMBINASI';
  const showStudy = activityStatus === 'KULIAH' || activityStatus === 'KOMBINASI';
  const showEntrepreneur = activityStatus === 'WIRAUSAHA';
  const showRelevance = showEmployment || showStudy || showEntrepreneur;

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch(`/api/v1/update/${encodeURIComponent(initial.token)}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          graduationYear,
          activityStatus,
          company: showEmployment || showEntrepreneur ? company : '',
          position: showEmployment || showEntrepreneur ? position : '',
          campus: showStudy ? campus : '',
          studyProgram: showStudy ? studyProgram : '',
          majorRelevance: showRelevance ? majorRelevance : 'BELUM_DAPAT_DINILAI',
          profileUrl,
          consentGiven,
        }),
      });
      const body = (await res.json().catch(() => null)) as {
        error?: { message?: string };
      } | null;

      if (!res.ok) {
        setError(body?.error?.message ?? 'Gagal mengirim pembaruan status.');
        return;
      }

      setDone(true);
    } catch {
      setError('Tidak dapat menghubungi server. Coba lagi beberapa saat.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="narrow stack">
      <div className="card stack">
        <div>
          <span className="badge badge-blue">Formulir Singkat Alumni</span>
          <h1 style={{ marginTop: '0.5rem', fontSize: '1.45rem' }}>
            Pembaruan Status Tracer Study
          </h1>
          <p className="muted" style={{ marginTop: '0.35rem' }}>
            {initial.fullName} · Angkatan {initial.graduationYear} · Jurusan {initial.major} (ID:{' '}
            {initial.alumniId})
          </p>
        </div>

        {isInactive ? (
          <div className="stack">
            <div className="alert-error">
              Data alumni ini sedang berstatus <strong>Nonaktif</strong>. Pengisian formulir tidak
              tersedia. Hubungi sekolah jika memerlukan aktivasi kembali.
            </div>
            <Link href="/" className="btn btn-secondary">
              Kembali ke Beranda Tracer Study
            </Link>
          </div>
        ) : done ? (
          <div className="stack">
            <div className="alert-ok">
              Formulir Tracer Study untuk <strong>{initial.fullName}</strong> sudah tercatat
              (pengisian hanya 1 kali). Status saat ini:{' '}
              <strong>
                {VERIFICATION_STATUS_LABELS[initial.verificationStatus ?? 'BELUM_TERVERIFIKASI']}
              </strong>
              . Hubungi Guru BK atau Admin jika perlu pembaruan data.
            </div>
            <div className="grid-2" style={{ gap: '0.65rem', fontSize: '14px' }}>
              <div>
                <div className="muted">Kegiatan Tercatat</div>
                <div style={{ fontWeight: 600 }}>{ACTIVITY_STATUS_LABELS[activityStatus]}</div>
              </div>
              <div>
                <div className="muted">Kesesuaian Jurusan</div>
                <div style={{ fontWeight: 600 }}>{MAJOR_RELEVANCE_LABELS[majorRelevance]}</div>
              </div>
            </div>
            <Link href="/" className="btn btn-secondary">
              Lihat Ringkasan Agregat Sekolah
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="stack" style={{ gap: '0.9rem' }}>
            <div className="field">
              <label htmlFor="alu-grad-year">Lulusan tahun berapa?</label>
              <input
                id="alu-grad-year"
                type="number"
                min={2005}
                max={2035}
                required
                className="input"
                value={graduationYear}
                onChange={(e) => setGraduationYear(Number(e.target.value) || initial.graduationYear)}
                placeholder="Contoh: 2025"
              />
            </div>

            <div className="field">
              <label htmlFor="alu-status">
                1. Kegiatan saat ini (kerja, kuliah, berwirausaha, atau kerja sambil kuliah)
              </label>
              <select
                id="alu-status"
                className="select"
                value={activityStatus}
                onChange={(e) => setActivityStatus(e.target.value as ActivityStatus)}
              >
                {ACTIVITY_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {ACTIVITY_STATUS_LABELS[s]}
                  </option>
                ))}
              </select>
            </div>

            {showEmployment ? (
              <>
                <div className="field">
                  <label htmlFor="alu-company">2. Kerjanya dimana? (Nama perusahaan / tempat kerja)</label>
                  <input
                    id="alu-company"
                    className="input"
                    value={company}
                    onChange={(e) => setCompany(e.target.value)}
                    placeholder="Contoh: PT Teknologi Nusantara, Depok"
                  />
                </div>
                <div className="field">
                  <label htmlFor="alu-position">Posisi / jabatan (opsional)</label>
                  <input
                    id="alu-position"
                    className="input"
                    value={position}
                    onChange={(e) => setPosition(e.target.value)}
                    placeholder="Contoh: Staf IT Support"
                  />
                </div>
              </>
            ) : null}

            {showStudy ? (
              <>
                <div className="field">
                  <label htmlFor="alu-campus">3. Kuliahnya dimana? (Nama kampus / perguruan tinggi)</label>
                  <input
                    id="alu-campus"
                    className="input"
                    value={campus}
                    onChange={(e) => setCampus(e.target.value)}
                    placeholder="Contoh: Politeknik Negeri Jakarta"
                  />
                </div>
                <div className="field">
                  <label htmlFor="alu-prodi">Program studi (opsional)</label>
                  <input
                    id="alu-prodi"
                    className="input"
                    value={studyProgram}
                    onChange={(e) => setStudyProgram(e.target.value)}
                    placeholder="Contoh: Teknik Informatika"
                  />
                </div>
              </>
            ) : null}

            {showEntrepreneur ? (
              <>
                <div className="field">
                  <label htmlFor="alu-biz-type">4. Berwirausaha / dagang apa?</label>
                  <input
                    id="alu-biz-type"
                    className="input"
                    value={position}
                    onChange={(e) => setPosition(e.target.value)}
                    placeholder="Contoh: Servis komputer, kuliner, atau toko online"
                  />
                </div>
                <div className="field">
                  <label htmlFor="alu-biz-loc">Dimana lokasi usahanya?</label>
                  <input
                    id="alu-biz-loc"
                    className="input"
                    value={company}
                    onChange={(e) => setCompany(e.target.value)}
                    placeholder="Contoh: Jl. Raya Bogor, Depok / Online"
                  />
                </div>
              </>
            ) : null}

            {showRelevance ? (
              <div className="field">
                <label htmlFor="alu-relevance">
                  Apakah sesuai dengan jurusan waktu sekolah ({initial.major})?
                </label>
                <select
                  id="alu-relevance"
                  className="select"
                  value={majorRelevance}
                  onChange={(e) => setMajorRelevance(e.target.value as MajorRelevance)}
                >
                  {MAJOR_RELEVANCE_VALUES.map((r) => (
                    <option key={r} value={r}>
                      {MAJOR_RELEVANCE_LABELS[r]}
                    </option>
                  ))}
                </select>
              </div>
            ) : null}

            <div className="field">
              <label htmlFor="alu-url">Tautan profil profesional (opsional)</label>
              <input
                id="alu-url"
                type="url"
                className="input"
                value={profileUrl}
                onChange={(e) => setProfileUrl(e.target.value)}
                placeholder="https://..."
              />
            </div>

            <label className="row" style={{ alignItems: 'flex-start', fontSize: '13px' }}>
              <input
                type="checkbox"
                checked={consentGiven}
                onChange={(e) => setConsentGiven(e.target.checked)}
                style={{ marginTop: '3px' }}
              />
              <span>
                Saya menyetujui informasi ini digunakan oleh SMK Tiara Nusa One untuk evaluasi
                Tracer Study dan laporan agregat sekolah.
              </span>
            </label>

            {error ? (
              <div role="alert" className="alert-error">
                {error}
              </div>
            ) : null}

            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting ? 'Mengirim...' : 'Kirim Pembaruan Status'}
            </button>
          </form>
        )}
      </div>
    </main>
  );
}
