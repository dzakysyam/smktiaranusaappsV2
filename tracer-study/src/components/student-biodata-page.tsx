'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import {
  ACTIVITY_STATUSES,
  ACTIVITY_STATUS_LABELS,
  isAlumniActive,
  isAlumniSubmitted,
  MAJOR_RELEVANCE_LABELS,
  MAJOR_RELEVANCE_VALUES,
  VERIFICATION_STATUS_LABELS,
  type ActivityStatus,
  type AlumniRecord,
  type MajorRelevance,
} from '@/lib/tracer-domain';
import { AccountMenu, useProfileShell } from './profile-menu';

/**
 * Halaman Biodata & Formulir Tracer Study khusus role SISWA / Alumni.
 * Siswa hanya dapat melihat dan memperbarui data milik akunnya sendiri.
 */
export function StudentBiodataPage({ initialRecord }: { initialRecord: AlumniRecord }) {
  const router = useRouter();
  const [record, setRecord] = useState<AlumniRecord>(initialRecord);
  const [graduationYear, setGraduationYear] = useState<number>(initialRecord.graduationYear);
  const [activityStatus, setActivityStatus] = useState<ActivityStatus>(initialRecord.activityStatus);
  const [company, setCompany] = useState(initialRecord.company ?? '');
  const [position, setPosition] = useState(initialRecord.position ?? '');
  const [campus, setCampus] = useState(initialRecord.campus ?? '');
  const [studyProgram, setStudyProgram] = useState(initialRecord.studyProgram ?? '');
  const [majorRelevance, setMajorRelevance] = useState<MajorRelevance>(
    initialRecord.majorRelevance,
  );
  const [profileUrl, setProfileUrl] = useState(initialRecord.profileUrl ?? '');
  const [consentGiven, setConsentGiven] = useState(initialRecord.consentGiven);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: 'ok' | 'error'; message: string } | null>(null);
  const { profile, setProfile, presence } = useProfileShell(false);

  const showEmployment = activityStatus === 'BEKERJA' || activityStatus === 'KOMBINASI';
  const showStudy = activityStatus === 'KULIAH' || activityStatus === 'KOMBINASI';
  const showEntrepreneur = activityStatus === 'WIRAUSAHA';
  const showRelevance = showEmployment || showStudy || showEntrepreneur;
  const alreadySubmitted = isAlumniSubmitted(record);
  const inactive = !isAlumniActive(record);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/v1/me/biodata', {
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
        data?: AlumniRecord;
        error?: { message?: string };
      } | null;

      if (!res.ok || !body?.data) {
        setFeedback({
          tone: 'error',
          message: body?.error?.message ?? 'Gagal menyimpan biodata Tracer Study.',
        });
        return;
      }

      setRecord(body.data);
      setFeedback({
        tone: 'ok',
        message:
          'Biodata dan status kegiatan Anda berhasil disimpan. Status saat ini Menunggu Verifikasi oleh BK.',
      });
    } catch {
      setFeedback({ tone: 'error', message: 'Tidak dapat menghubungi server.' });
    } finally {
      setBusy(false);
    }
  }

  async function handleLogout() {
    setBusy(true);
    try {
      await fetch('/api/v1/auth/session', { method: 'DELETE' });
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="narrow stack">
      <div className="row-between">
        <div>
          <span className="badge badge-blue">Role: Siswa / Alumni</span>
          <h1 style={{ marginTop: '0.4rem', fontSize: '1.5rem' }}>Biodata & Tracer Study Saya</h1>
        </div>
        <div className="row">
          <a href="/api/v1/summary/export-pptx" className="btn btn-secondary">
            Unduh PowerPoint (.pptx)
          </a>
          <AccountMenu
            name={record.fullName}
            role="Siswa / Alumni"
            preview={false}
            profile={profile}
            setProfile={setProfile}
            presence={presence}
            onLogout={busy ? undefined : () => void handleLogout()}
          />
        </div>
      </div>

      {/* Ringkasan Identitas & Status Verifikasi BK */}
      <section className="card stack" style={{ gap: '0.75rem' }}>
        <div className="row-between">
          <h2>Identitas Lulusan</h2>
          <span
            className={`badge ${
              record.verificationStatus === 'TERVERIFIKASI'
                ? 'badge-green'
                : record.verificationStatus === 'BELUM_TERVERIFIKASI'
                  ? 'badge-yellow'
                  : ''
            }`}
          >
            {VERIFICATION_STATUS_LABELS[record.verificationStatus]}
          </span>
        </div>

        <div className="grid-2" style={{ gap: '0.65rem', fontSize: '14px' }}>
          <div>
            <div className="muted">ID Alumni</div>
            <div className="tabular" style={{ fontWeight: 700, color: 'var(--navy)' }}>
              {record.alumniId}
            </div>
          </div>
          <div>
            <div className="muted">Nama Lengkap</div>
            <div style={{ fontWeight: 600 }}>{record.fullName}</div>
          </div>
          <div>
            <div className="muted">Tahun Lulus</div>
            <div className="tabular">{record.graduationYear}</div>
          </div>
          <div>
            <div className="muted">Jurusan</div>
            <div>{record.major}</div>
          </div>
        </div>

        {record.verificationStatus === 'TERVERIFIKASI' ? (
          <div className="alert-ok">
            Terverifikasi oleh <strong>{record.verifiedBy ?? 'BK'}</strong> · Kesesuaian jurusan:{' '}
            <strong>{MAJOR_RELEVANCE_LABELS[record.majorRelevance]}</strong>
            {record.relevanceReason ? ` (${record.relevanceReason})` : ''}
          </div>
        ) : null}
      </section>

      {feedback ? (
        <div
          role="status"
          aria-live="polite"
          className={feedback.tone === 'error' ? 'alert-error' : 'alert-ok'}
        >
          {feedback.message}
        </div>
      ) : null}

      {/* Formulir Biodata & Status Kegiatan */}
      <section className="card stack">
        <div>
          <h2>Formulir Status Kegiatan</h2>
          <p className="muted">
            Formulir Tracer Study hanya dapat diisi 1 kali per siswa/alumni agar data tetap akurat
            dan tidak ganda. Perubahan lanjutan dapat dibuka kuncinya oleh Guru BK atau Admin.
          </p>
        </div>

        {inactive ? (
          <div className="alert-error">
            Status data alumni Anda saat ini <strong>Nonaktif</strong>. Hubungi pihak sekolah jika
            perlu pengaktifan kembali.
          </div>
        ) : alreadySubmitted ? (
          <div className="stack" style={{ gap: '0.75rem' }}>
            <div className="alert-ok">
              Anda sudah mengisi formulir Tracer Study (pengisian dibatasi 1 kali). Formulir
              dikunci otomatis untuk mencegah pengisian ganda. Hubungi Guru BK/Admin bila perlu
              pembaruan data.
            </div>
            <div className="grid-2" style={{ gap: '0.65rem', fontSize: '14px' }}>
              <div>
                <div className="muted">Status Kegiatan Tercatat</div>
                <div style={{ fontWeight: 600 }}>{ACTIVITY_STATUS_LABELS[record.activityStatus]}</div>
              </div>
              <div>
                <div className="muted">Kesesuaian Jurusan</div>
                <div style={{ fontWeight: 600 }}>{MAJOR_RELEVANCE_LABELS[record.majorRelevance]}</div>
              </div>
              <div>
                <div className="muted">Perusahaan / Usaha</div>
                <div>{[record.company, record.position].filter(Boolean).join(' · ') || '-'}</div>
              </div>
              <div>
                <div className="muted">Kampus / Prodi</div>
                <div>{[record.campus, record.studyProgram].filter(Boolean).join(' · ') || '-'}</div>
              </div>
            </div>
          </div>
        ) : (
        <form onSubmit={handleSubmit} className="stack" style={{ gap: '0.9rem' }}>
          <div className="field">
            <label htmlFor="st-grad-year">Lulusan tahun berapa?</label>
            <input
              id="st-grad-year"
              type="number"
              min={2005}
              max={2035}
              required
              className="input"
              value={graduationYear}
              onChange={(e) => setGraduationYear(Number(e.target.value) || initialRecord.graduationYear)}
              placeholder="Contoh: 2025"
            />
          </div>

          <div className="field">
            <label htmlFor="st-status">
              1. Kegiatan saat ini (kerja, kuliah, berwirausaha, atau kerja sambil kuliah)
            </label>
            <select
              id="st-status"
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
                <label htmlFor="st-company">2. Kerjanya dimana? (Nama perusahaan / tempat kerja)</label>
                <input
                  id="st-company"
                  className="input"
                  value={company}
                  onChange={(e) => setCompany(e.target.value)}
                  placeholder="Contoh: PT Teknologi Nusantara, Depok"
                />
              </div>
              <div className="field">
                <label htmlFor="st-position">Posisi / jabatan (opsional)</label>
                <input
                  id="st-position"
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
                <label htmlFor="st-campus">3. Kuliahnya dimana? (Nama kampus / perguruan tinggi)</label>
                <input
                  id="st-campus"
                  className="input"
                  value={campus}
                  onChange={(e) => setCampus(e.target.value)}
                  placeholder="Contoh: Politeknik Negeri Jakarta"
                />
              </div>
              <div className="field">
                <label htmlFor="st-prodi">Program studi (opsional)</label>
                <input
                  id="st-prodi"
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
                <label htmlFor="st-biz-type">4. Berwirausaha / dagang apa?</label>
                <input
                  id="st-biz-type"
                  className="input"
                  value={position}
                  onChange={(e) => setPosition(e.target.value)}
                  placeholder="Contoh: Servis komputer, kuliner, atau toko online"
                />
              </div>
              <div className="field">
                <label htmlFor="st-biz-loc">Dimana lokasi usahanya?</label>
                <input
                  id="st-biz-loc"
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
              <label htmlFor="st-relevance">
                Apakah sesuai dengan jurusan waktu sekolah ({record.major})?
              </label>
              <select
                id="st-relevance"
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
            <label htmlFor="st-url">Tautan profil profesional (opsional)</label>
            <input
              id="st-url"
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
              Saya menyetujui data ini digunakan oleh SMK Tiara Nusa One untuk verifikasi BK dan
              laporan agregat Tracer Study sekolah.
            </span>
          </label>

          <button type="submit" className="btn btn-primary" disabled={busy}>
            {busy ? 'Menyimpan...' : 'Simpan Biodata & Kirim ke BK'}
          </button>
        </form>
        )}
      </section>
    </main>
  );
}
