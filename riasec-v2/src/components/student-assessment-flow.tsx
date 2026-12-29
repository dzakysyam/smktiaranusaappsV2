"use client";

import { useMemo, useState } from "react";
import { AlertCircle, ArrowLeft, ArrowRight, CheckCircle2, Presentation, Printer } from "lucide-react";
import {
  BAKAT_QUESTIONS,
  computeRiasecResult,
  DEFAULT_PERIOD_LABEL,
  getMinatCategory,
  MINAT_CATEGORIES,
  MINAT_QUESTIONS,
  OPEN_QUESTIONS,
  RIASEC_META,
  RIASEC_QUESTIONS,
  SCALE_MINAT_BAKAT,
  SCALE_RIASEC,
  type OpenAnswers,
  type RiasecCode,
} from "@/lib/riasec-instrument";
import type { AssessmentDraftRecord, AssessmentRecord } from "@/lib/repository";

type StepId = 1 | 2 | 3 | 4 | 5 | 6;

const STEPS: readonly { id: StepId; label: string; short: string }[] = [
  { id: 1, label: "Identitas", short: "Identitas" },
  { id: 2, label: "Aspek Minat (40)", short: "Minat" },
  { id: 3, label: "Aspek Bakat (8)", short: "Bakat" },
  { id: 4, label: "RIASEC (36)", short: "RIASEC" },
  { id: 5, label: "Refleksi (5)", short: "Refleksi" },
  { id: 6, label: "Review & Kirim", short: "Review" },
];

const CLASS_OPTIONS = [
  "X TJKT 1",
  "X TJKT 2",
  "X MPLB 1",
  "X MPLB 2",
  "XI TJKT 1",
  "XI TJKT 2",
  "XI MPLB 1",
  "XI MPLB 2",
  "XII TJKT 1",
  "XII TJKT 2",
  "XII MPLB 1",
  "XII MPLB 2",
];

const CODES: readonly RiasecCode[] = ["R", "I", "A", "S", "E", "C"];

function ResultReflectionView({ record }: { record: AssessmentRecord }) {
  const computed = useMemo(
    () =>
      computeRiasecResult(
        record.rawAnswers.minat,
        record.rawAnswers.bakat,
        record.rawAnswers.riasec,
      ),
    [record],
  );
  const dominantMeta = RIASEC_META[record.dominant];
  const maxRiasecScore = 24; // 6 soal x skala 4

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      {/* Header Kode Holland */}
      <section className="rounded-2xl border border-[#D9E1D9] bg-white p-6 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-[#0B5146]">
              Hasil Refleksi RIASEC · Periode {record.periodLabel}
            </p>
            <h2 className="mt-2 text-2xl font-bold text-[#182820] sm:text-3xl">
              Kode Holland Anda:{" "}
              <span className="tabular rounded-lg bg-[#FFE4A3] px-2.5 py-0.5 text-[#4A3400]">
                {record.hollandCode}
              </span>
            </h2>
            <p className="mt-2 text-sm text-[#45594F]">
              {record.nama} · NIS {record.nis} · {record.kelas}
            </p>
          </div>
          <div className="no-print flex flex-wrap items-center gap-2">
            <a
              href={`/api/v1/assessments/export-pptx?period=${encodeURIComponent(record.periodLabel)}`}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#0B5146] px-4 py-2 text-sm font-semibold text-white no-underline hover:bg-[#083E35]"
            >
              <Presentation size={16} aria-hidden="true" />
              <span>Unduh PowerPoint (.pptx)</span>
            </a>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-[#D9E1D9] bg-[#F7F6F1] px-4 py-2 text-sm font-semibold text-[#182820] hover:bg-[#E7F2EF]"
            >
              <Printer size={16} aria-hidden="true" />
              <span>Cetak hasil</span>
            </button>
          </div>
        </div>

        <div className="mt-5 rounded-xl border border-[#D9E1D9] bg-[#F7F6F1] p-4">
          <p className="text-sm font-bold text-[#0B5146]">Tipe Dominan: {dominantMeta.name}</p>
          <p className="mt-1.5 text-sm leading-relaxed text-[#182820]">
            {dominantMeta.description}
          </p>
          {computed.tiedNote ? (
            <p className="mt-2 rounded-lg bg-[#FFE4A3]/60 px-3 py-2 text-xs font-medium text-[#4A3400]">
              {computed.tiedNote}
            </p>
          ) : null}
        </div>
      </section>

      {/* Grafik Batang Horizontal Berlabel untuk 6 Skor Holland */}
      <section className="print-avoid-break rounded-2xl border border-[#D9E1D9] bg-white p-6">
        <h3 className="text-lg font-bold text-[#182820]">Enam Skor Minat Holland (Maks. 24)</h3>
        <p className="mt-1 text-xs text-[#45594F]">
          Diurutkan dari skor tertinggi ke terendah berdasarkan 36 pernyataan RIASEC (skala 1–4).
        </p>

        <div className="mt-5 space-y-3.5" role="list" aria-label="Daftar skor enam tipe Holland">
          {computed.rankedCodes.map((code) => {
            const score = record.riasecScores[code] ?? 0;
            const pct = Math.round((score / maxRiasecScore) * 100);
            const meta = RIASEC_META[code];
            return (
              <div key={code} role="listitem">
                <div className="flex items-baseline justify-between gap-2 text-sm">
                  <span className="font-semibold text-[#182820]">
                    {code} · {meta.name}
                  </span>
                  <span className="tabular font-bold text-[#0B5146]">
                    {score} / {maxRiasecScore} ({pct}%)
                  </span>
                </div>
                <div
                  className="mt-1.5 h-3 w-full overflow-hidden rounded-full bg-[#F7F6F1]"
                  aria-hidden="true"
                >
                  <div
                    className="h-full rounded-full"
                    style={{ width: `${pct}%`, backgroundColor: meta.color }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Langkah Eksplorasi Konkret + Diskusi BK */}
      <section className="print-avoid-break rounded-2xl border border-[#D9E1D9] bg-white p-6">
        <h3 className="text-lg font-bold text-[#182820]">Langkah Eksplorasi yang Bisa Dicoba</h3>
        <ul className="mt-3 space-y-2.5 text-sm leading-relaxed text-[#182820]">
          {dominantMeta.explorationSteps.map((step, i) => (
            <li key={step} className="flex items-start gap-2.5">
              <span className="tabular mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#E7F2EF] text-xs font-bold text-[#0B5146]">
                {i + 1}
              </span>
              <span>{step}</span>
            </li>
          ))}
        </ul>

        <div className="mt-4">
          <p className="text-xs font-semibold text-[#45594F]">Contoh jalur bidang &amp; pekerjaan terkait:</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {dominantMeta.careerExamples.map((career) => (
              <span
                key={career}
                className="rounded-lg border border-[#D9E1D9] bg-[#F7F6F1] px-3 py-1 text-xs font-medium text-[#182820]"
              >
                {career}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* Ringkasan Minat (8 Kategori) & 3 Bakat Teratas */}
      <section className="print-avoid-break rounded-2xl border border-[#D9E1D9] bg-white p-6">
        <h3 className="text-lg font-bold text-[#182820]">Ringkasan Aspek Minat &amp; Bakat</h3>
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          {MINAT_CATEGORIES.map((cat) => {
            const score = record.minatScores[cat.key] ?? 0;
            const level = getMinatCategory(score);
            return (
              <div
                key={cat.key}
                className="flex items-center justify-between rounded-xl border border-[#D9E1D9] bg-[#F7F6F1] px-3.5 py-2.5 text-sm"
              >
                <span className="font-medium text-[#182820]">{cat.label}</span>
                <span className="tabular text-xs font-semibold text-[#0B5146]">
                  {score}/20 · {level}
                </span>
              </div>
            );
          })}
        </div>

        <div className="mt-5 border-t border-[#D9E1D9] pt-4">
          <p className="text-xs font-semibold text-[#45594F]">Tiga indikasi bakat teratas:</p>
          <p className="mt-1 text-sm font-semibold text-[#182820]">
            {record.topTalents.join(" · ")}
          </p>
        </div>

        <p className="mt-4 rounded-xl bg-[#E7F2EF] px-4 py-3 text-xs leading-relaxed text-[#0B5146]">
          Gunakan hasil ini sebagai bahan refleksi dan bawa saat sesi konseling bersama Guru BK SMK Tiara Nusa One. Asesmen periode {record.periodLabel} sudah tersimpan dan berlaku satu kali per periode.
        </p>
      </section>
    </div>
  );
}

export function StudentAssessmentFlow({
  session,
  existingRecord,
  existingDraft = null,
  isProfileUnlinked,
}: {
  session: { name: string; nis?: string; role: string };
  existingRecord: AssessmentRecord | null;
  existingDraft?: AssessmentDraftRecord | null;
  isProfileUnlinked: boolean;
}) {
  const [savedRecord, setSavedRecord] = useState<AssessmentRecord | null>(existingRecord);
  const [step, setStep] = useState<StepId>((existingDraft?.currentStep as StepId) || 1);
  const isStudent = session.role === "SISWA";

  const [nama, setNama] = useState(existingDraft?.nama || (isStudent ? session.name : ""));
  const [nis, setNis] = useState(existingDraft?.nis || (isStudent ? session.nis || "" : ""));
  const [kelas, setKelas] = useState(existingDraft?.kelas || "");
  const [jenisKelamin, setJenisKelamin] = useState<"L" | "P">(existingDraft?.jenisKelamin || "L");

  const [minatAnswers, setMinatAnswers] = useState<Record<number, number>>(existingDraft?.minatAnswers ?? {});
  const [bakatAnswers, setBakatAnswers] = useState<Record<number, number>>(existingDraft?.bakatAnswers ?? {});
  const [riasecAnswers, setRiasecAnswers] = useState<Record<number, number>>(existingDraft?.riasecAnswers ?? {});
  const [openAnswers, setOpenAnswers] = useState<OpenAnswers>(
    existingDraft?.openAnswers ?? {
      citaCita: "",
      kegiatanFavorit: "",
      prestasi: "",
      keterampilan: "",
      dukungan: "",
    },
  );

  const [submitting, setSubmitting] = useState(false);
  const [savingDraft, setSavingDraft] = useState(false);
  const [draftNote, setDraftNote] = useState<string | null>(
    existingDraft ? "Draf pengisian sebelumnya dipulihkan." : null,
  );
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  if (savedRecord) {
    return <ResultReflectionView record={savedRecord} />;
  }

  if (isStudent && isProfileUnlinked) {
    return (
      <div className="mx-auto max-w-xl rounded-2xl border border-[#fecdca] bg-white p-6">
        <div className="flex items-start gap-3">
          <AlertCircle className="mt-0.5 shrink-0 text-[#b42318]" size={22} />
          <div>
            <h2 className="text-lg font-bold text-[#182820]">Profil siswa belum terhubung ke NIS</h2>
            <p className="mt-2 text-sm leading-relaxed text-[#45594F]">
              Akun SSO Anda ({session.name}) belum memiliki nomor NIS yang terhubung di Humanis Insight. Agar hasil asesmen tercatat tepat pada data kelas Anda, hubungi Guru BK atau Admin Sekolah untuk melengkapi NIS akun.
            </p>
          </div>
        </div>
      </div>
    );
  }

  const minatCount = Object.keys(minatAnswers).length;
  const bakatCount = Object.keys(bakatAnswers).length;
  const riasecCount = Object.keys(riasecAnswers).length;
  const openCount = OPEN_QUESTIONS.filter((q) => openAnswers[q.key].trim().length > 0).length;

  const totalAnswered = minatCount + bakatCount + riasecCount + openCount;
  const totalItems =
    MINAT_QUESTIONS.length + BAKAT_QUESTIONS.length + RIASEC_QUESTIONS.length + OPEN_QUESTIONS.length;
  const identityComplete = nama.trim().length >= 2 && nis.trim().length >= 2 && kelas.trim().length >= 2;

  const missingSteps: { step: StepId; message: string }[] = [];
  if (!identityComplete) missingSteps.push({ step: 1, message: "Lengkapi Identitas (Nama, NIS, dan Kelas)." });
  if (minatCount < MINAT_QUESTIONS.length) {
    missingSteps.push({
      step: 2,
      message: `Aspek Minat masih kurang ${MINAT_QUESTIONS.length - minatCount} pernyataan.`,
    });
  }
  if (bakatCount < BAKAT_QUESTIONS.length) {
    missingSteps.push({
      step: 3,
      message: `Aspek Bakat masih kurang ${BAKAT_QUESTIONS.length - bakatCount} pernyataan.`,
    });
  }
  if (riasecCount < RIASEC_QUESTIONS.length) {
    missingSteps.push({
      step: 4,
      message: `Skala RIASEC masih kurang ${RIASEC_QUESTIONS.length - riasecCount} pernyataan.`,
    });
  }
  if (openCount < OPEN_QUESTIONS.length) {
    missingSteps.push({
      step: 5,
      message: `Pertanyaan Refleksi masih kurang ${OPEN_QUESTIONS.length - openCount} isian.`,
    });
  }

  function goToStep(next: StepId) {
    setErrorBanner(null);
    setStep(next);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function handleNext() {
    setErrorBanner(null);
    if (step === 1 && !identityComplete) {
      setErrorBanner("Mohon lengkapi Nama, NIS, dan Kelas sebelum melanjutkan.");
      return;
    }
    if (step < 6) {
      goToStep((step + 1) as StepId);
    }
  }

  async function handleSaveDraft() {
    if (savingDraft || submitting) return;
    if (!nis.trim()) {
      setErrorBanner("Isi NIS terlebih dahulu sebelum menyimpan draf.");
      return;
    }
    setSavingDraft(true);
    setErrorBanner(null);
    setDraftNote(null);
    try {
      const res = await fetch("/api/v1/assessments/draft", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          periodLabel: DEFAULT_PERIOD_LABEL,
          nama: nama.trim(),
          nis: nis.trim(),
          kelas: kelas.trim(),
          jenisKelamin,
          currentStep: step,
          minatAnswers,
          bakatAnswers,
          riasecAnswers,
          openAnswers,
        }),
      });
      const body = (await res.json().catch(() => null)) as { error?: string } | null;
      if (!res.ok) {
        setErrorBanner(body?.error ?? "Draf belum berhasil disimpan.");
        return;
      }
      setDraftNote("Draf tersimpan (khusus Anda & Guru BK, belum masuk hasil final).");
    } catch {
      setErrorBanner("Gagal terhubung ke server saat menyimpan draf.");
    } finally {
      setSavingDraft(false);
    }
  }

  async function handleFinalSubmit() {
    if (submitting) return;
    setErrorBanner(null);
    if (missingSteps.length > 0) {
      setErrorBanner("Masih ada bagian yang belum lengkap. Pilih bagian yang kurang pada daftar review di bawah.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch("/api/v1/assessments", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          periodLabel: DEFAULT_PERIOD_LABEL,
          nama: nama.trim(),
          nis: nis.trim(),
          kelas: kelas.trim(),
          jenisKelamin,
          minatAnswers,
          bakatAnswers,
          riasecAnswers,
          openAnswers: {
            citaCita: openAnswers.citaCita.trim(),
            kegiatanFavorit: openAnswers.kegiatanFavorit.trim(),
            prestasi: openAnswers.prestasi.trim(),
            keterampilan: openAnswers.keterampilan.trim(),
            dukungan: openAnswers.dukungan.trim(),
          },
        }),
      });
      const body = (await res.json().catch(() => null)) as {
        data?: { record?: AssessmentRecord };
        error?: string;
      } | null;
      if (res.status === 409 && body?.data?.record) {
        setSavedRecord(body.data.record);
        window.scrollTo({ top: 0, behavior: "smooth" });
        return;
      }
      if (!res.ok || !body?.data?.record) {
        setErrorBanner(body?.error ?? "Gagal menyimpan asesmen. Jawaban Anda masih tersimpan di halaman ini.");
        return;
      }
      setSavedRecord(body.data.record);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch {
      setErrorBanner("Koneksi bermasalah saat mengirim. Jawaban Anda tetap tersimpan, silakan klik kirim ulang.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl pb-24">
      {/* Stepper ringkas USWDS/GOV.UK style */}
      <nav aria-label="Tahapan asesmen" className="mb-6 rounded-2xl border border-[#D9E1D9] bg-white p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-semibold text-[#0B5146]">
            Langkah {step} dari 6 · {STEPS[step - 1]!.label}
          </span>
          <span className="tabular font-semibold text-[#45594F]">
            {totalAnswered}/{totalItems} terjawab ({Math.round((totalAnswered / totalItems) * 100)}%)
          </span>
        </div>

        <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-[#F7F6F1]" aria-hidden="true">
          <div
            className="h-full rounded-full bg-[#0B5146] transition-all duration-200"
            style={{ width: `${Math.round((totalAnswered / totalItems) * 100)}%` }}
          />
        </div>

        <ol className="mt-3 grid grid-cols-3 gap-1.5 sm:grid-cols-6">
          {STEPS.map((s) => {
            const active = s.id === step;
            return (
              <li key={s.id}>
                <button
                  type="button"
                  onClick={() => goToStep(s.id)}
                  aria-current={active ? "step" : undefined}
                  className={`flex min-h-[38px] w-full items-center justify-center rounded-lg px-2 text-xs font-semibold transition ${
                    active
                      ? "bg-[#0B5146] text-white"
                      : "bg-[#F7F6F1] text-[#45594F] hover:bg-[#E7F2EF] hover:text-[#0B5146]"
                  }`}
                >
                  {s.id}. {s.short}
                </button>
              </li>
            );
          })}
        </ol>
      </nav>

      {errorBanner ? (
        <div
          role="alert"
          className="mb-5 flex items-start gap-2.5 rounded-xl border border-[#fecdca] bg-[#fef3f2] p-4 text-sm font-medium text-[#b42318]"
        >
          <AlertCircle size={18} className="mt-0.5 shrink-0" />
          <span>{errorBanner}</span>
        </div>
      ) : null}
      {draftNote ? (
        <div
          role="status"
          className="mb-5 rounded-xl border border-[#b7e4c7] bg-[#eef7f1] px-4 py-3 text-xs font-semibold text-[#145534]"
        >
          {draftNote}
        </div>
      ) : null}

      {/* STEP 1: IDENTITAS */}
      {step === 1 ? (
        <section className="rounded-2xl border border-[#D9E1D9] bg-white p-5 sm:p-6">
          <h2 className="text-xl font-bold text-[#182820]">1. Konfirmasi Identitas Siswa</h2>
          <p className="mt-1 text-sm text-[#45594F]">
            Identitas akun diambil dari sesi SSO Humanis Insight. Pastikan kelas dan jenis kelamin sesuai sebelum mulai mengisi.
          </p>

          <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="field-nama" className="block text-sm font-semibold text-[#182820]">
                Nama Lengkap
              </label>
              <input
                id="field-nama"
                type="text"
                value={nama}
                readOnly={isStudent}
                onChange={(e) => setNama(e.target.value)}
                placeholder="Nama lengkap siswa"
                className={`mt-1.5 min-h-[44px] w-full rounded-xl border border-[#D9E1D9] px-3.5 text-sm ${
                  isStudent ? "bg-[#F7F6F1] text-[#45594F]" : "bg-white text-[#182820]"
                }`}
              />
            </div>

            <div>
              <label htmlFor="field-nis" className="block text-sm font-semibold text-[#182820]">
                NIS {isStudent ? "(Terkunci dari SSO)" : ""}
              </label>
              <input
                id="field-nis"
                type="text"
                value={nis}
                readOnly={isStudent}
                onChange={(e) => setNis(e.target.value)}
                placeholder="Contoh: 2627.10.001"
                className={`tabular mt-1.5 min-h-[44px] w-full rounded-xl border border-[#D9E1D9] px-3.5 text-sm ${
                  isStudent ? "bg-[#F7F6F1] text-[#45594F]" : "bg-white text-[#182820]"
                }`}
              />
            </div>

            <div>
              <label htmlFor="field-kelas" className="block text-sm font-semibold text-[#182820]">
                Kelas
              </label>
              <select
                id="field-kelas"
                value={kelas}
                onChange={(e) => setKelas(e.target.value)}
                className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#D9E1D9] bg-white px-3.5 text-sm text-[#182820]"
              >
                <option value="">Pilih kelas...</option>
                {CLASS_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="field-jk" className="block text-sm font-semibold text-[#182820]">
                Jenis Kelamin
              </label>
              <select
                id="field-jk"
                value={jenisKelamin}
                onChange={(e) => setJenisKelamin(e.target.value as "L" | "P")}
                className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#D9E1D9] bg-white px-3.5 text-sm text-[#182820]"
              >
                <option value="L">Laki-laki</option>
                <option value="P">Perempuan</option>
              </select>
            </div>
          </div>
        </section>
      ) : null}

      {/* STEP 2: ASPEK MINAT (40 SOAL, SKALA 1-4) */}
      {step === 2 ? (
        <section className="space-y-5">
          <div className="rounded-2xl border border-[#D9E1D9] bg-white p-5">
            <h2 className="text-xl font-bold text-[#182820]">2. Aspek Minat (40 Pernyataan)</h2>
            <p className="mt-1 text-sm text-[#45594F]">
              Pilih tingkat kesesuaian setiap pernyataan dengan dirimu: <strong>1 = Tidak Sesuai</strong>,{" "}
              <strong>2 = Kurang Sesuai</strong>, <strong>3 = Sesuai</strong>, <strong>4 = Sangat Sesuai</strong>.
            </p>
          </div>

          {MINAT_CATEGORIES.map((cat) => {
            const qs = MINAT_QUESTIONS.filter((q) => q.category === cat.key);
            const answered = qs.filter((q) => Boolean(minatAnswers[q.id])).length;
            return (
              <div key={cat.key} className="rounded-2xl border border-[#D9E1D9] bg-white p-5">
                <div className="flex items-center justify-between border-b border-[#D9E1D9] pb-3">
                  <h3 className="text-base font-bold text-[#0B5146]">{cat.label}</h3>
                  <span className="tabular text-xs font-semibold text-[#45594F]">
                    {answered}/{qs.length} terjawab
                  </span>
                </div>
                <div className="mt-4 space-y-4">
                  {qs.map((q) => (
                    <fieldset key={q.id} className="border-b border-[#F7F6F1] pb-4 last:border-b-0 last:pb-0">
                      <legend className="text-sm font-medium text-[#182820]">
                        <span className="tabular mr-1.5 font-bold text-[#0B5146]">{q.id}.</span>
                        {q.text}
                      </legend>
                      <div className="mt-2.5 grid grid-cols-2 gap-2 sm:grid-cols-4">
                        {SCALE_MINAT_BAKAT.map((opt) => {
                          const checked = minatAnswers[q.id] === opt.val;
                          return (
                            <label
                              key={opt.val}
                              className={`flex min-h-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-xl border px-2.5 py-2 text-center text-xs font-semibold transition ${
                                checked
                                  ? "border-[#0B5146] bg-[#0B5146] text-white"
                                  : "border-[#D9E1D9] bg-[#F7F6F1] text-[#182820] hover:border-[#0B5146]"
                              }`}
                            >
                              <input
                                type="radio"
                                name={`minat-${q.id}`}
                                value={opt.val}
                                checked={checked}
                                onChange={() =>
                                  setMinatAnswers((prev) => ({ ...prev, [q.id]: opt.val }))
                                }
                                className="sr-only"
                              />
                              <span className="tabular">{opt.val}</span>
                              <span>· {opt.short}</span>
                            </label>
                          );
                        })}
                      </div>
                    </fieldset>
                  ))}
                </div>
              </div>
            );
          })}
        </section>
      ) : null}

      {/* STEP 3: ASPEK BAKAT (8 SOAL, SKALA 1-4) */}
      {step === 3 ? (
        <section className="rounded-2xl border border-[#D9E1D9] bg-white p-5 sm:p-6">
          <h2 className="text-xl font-bold text-[#182820]">3. Aspek Bakat (8 Pernyataan)</h2>
          <p className="mt-1 text-sm text-[#45594F]">
            Pilih skala <strong>1 (Tidak Sesuai)</strong> sampai <strong>4 (Sangat Sesuai)</strong> untuk menggambarkan kekuatanmu.
          </p>

          <div className="mt-5 space-y-5">
            {BAKAT_QUESTIONS.map((q) => (
              <fieldset key={q.id} className="border-b border-[#D9E1D9] pb-5 last:border-b-0 last:pb-0">
                <legend className="text-sm font-semibold text-[#0B5146]">
                  {q.id}. {q.aspect}
                </legend>
                <p className="mt-0.5 text-sm text-[#182820]">{q.text}</p>
                <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {SCALE_MINAT_BAKAT.map((opt) => {
                    const checked = bakatAnswers[q.id] === opt.val;
                    return (
                      <label
                        key={opt.val}
                        className={`flex min-h-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-xl border px-2.5 py-2 text-center text-xs font-semibold transition ${
                          checked
                            ? "border-[#0B5146] bg-[#0B5146] text-white"
                            : "border-[#D9E1D9] bg-[#F7F6F1] text-[#182820] hover:border-[#0B5146]"
                        }`}
                      >
                        <input
                          type="radio"
                          name={`bakat-${q.id}`}
                          value={opt.val}
                          checked={checked}
                          onChange={() => setBakatAnswers((prev) => ({ ...prev, [q.id]: opt.val }))}
                          className="sr-only"
                        />
                        <span className="tabular">{opt.val}</span>
                        <span>· {opt.short}</span>
                      </label>
                    );
                  })}
                </div>
              </fieldset>
            ))}
          </div>
        </section>
      ) : null}

      {/* STEP 4: RIASEC HOLLAND (36 SOAL, SKALA 1-4) */}
      {step === 4 ? (
        <section className="space-y-5">
          <div className="rounded-2xl border border-[#D9E1D9] bg-white p-5">
            <h2 className="text-xl font-bold text-[#182820]">4. Skala RIASEC Holland (36 Pernyataan)</h2>
            <p className="mt-1 text-sm text-[#45594F]">
              Pilih skala kesukaanmu: <strong>1 = Tidak Suka</strong>, <strong>2 = Kurang Suka</strong>,{" "}
              <strong>3 = Suka</strong>, <strong>4 = Sangat Suka</strong>.
            </p>
          </div>

          {CODES.map((code) => {
            const qs = RIASEC_QUESTIONS.filter((q) => q.code === code);
            const answered = qs.filter((q) => Boolean(riasecAnswers[q.id])).length;
            const meta = RIASEC_META[code];
            return (
              <div key={code} className="rounded-2xl border border-[#D9E1D9] bg-white p-5">
                <div className="flex items-center justify-between border-b border-[#D9E1D9] pb-3">
                  <h3 className="text-base font-bold text-[#182820]">
                    {code} · {meta.name}
                  </h3>
                  <span className="tabular text-xs font-semibold text-[#45594F]">
                    {answered}/{qs.length} terjawab
                  </span>
                </div>
                <div className="mt-4 space-y-4">
                  {qs.map((q) => (
                    <fieldset key={q.id} className="border-b border-[#F7F6F1] pb-4 last:border-b-0 last:pb-0">
                      <legend className="text-sm font-medium text-[#182820]">
                        <span className="tabular mr-1.5 font-bold text-[#0B5146]">{q.id}.</span>
                        {q.text}
                      </legend>
                      <div className="mt-2.5 grid grid-cols-2 gap-2 sm:grid-cols-4">
                        {SCALE_RIASEC.map((opt) => {
                          const checked = riasecAnswers[q.id] === opt.val;
                          return (
                            <label
                              key={opt.val}
                              className={`flex min-h-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-xl border px-2.5 py-2 text-center text-xs font-semibold transition ${
                                checked
                                  ? "border-[#0B5146] bg-[#0B5146] text-white"
                                  : "border-[#D9E1D9] bg-[#F7F6F1] text-[#182820] hover:border-[#0B5146]"
                              }`}
                            >
                              <input
                                type="radio"
                                name={`riasec-${q.id}`}
                                value={opt.val}
                                checked={checked}
                                onChange={() =>
                                  setRiasecAnswers((prev) => ({ ...prev, [q.id]: opt.val }))
                                }
                                className="sr-only"
                              />
                              <span className="tabular">{opt.val}</span>
                              <span>· {opt.short}</span>
                            </label>
                          );
                        })}
                      </div>
                    </fieldset>
                  ))}
                </div>
              </div>
            );
          })}
        </section>
      ) : null}

      {/* STEP 5: PERTANYAAN TERBUKA (5 ISIAN) */}
      {step === 5 ? (
        <section className="rounded-2xl border border-[#D9E1D9] bg-white p-5 sm:p-6">
          <h2 className="text-xl font-bold text-[#182820]">5. Pertanyaan Terbuka &amp; Refleksi</h2>
          <p className="mt-1 text-sm text-[#45594F]">
            Jawaban berikut membantu Guru BK memahami cita-cita dan dukungan yang paling relevan untukmu.
          </p>

          <div className="mt-5 space-y-4">
            {OPEN_QUESTIONS.map((q) => (
              <div key={q.key}>
                <label htmlFor={`open-${q.key}`} className="block text-sm font-semibold text-[#182820]">
                  {q.number}. {q.label}
                </label>
                {q.multiline ? (
                  <textarea
                    id={`open-${q.key}`}
                    rows={3}
                    value={openAnswers[q.key]}
                    onChange={(e) =>
                      setOpenAnswers((prev) => ({ ...prev, [q.key]: e.target.value }))
                    }
                    placeholder={q.placeholder}
                    className="mt-1.5 w-full rounded-xl border border-[#D9E1D9] bg-white p-3 text-sm text-[#182820]"
                  />
                ) : (
                  <input
                    id={`open-${q.key}`}
                    type="text"
                    value={openAnswers[q.key]}
                    onChange={(e) =>
                      setOpenAnswers((prev) => ({ ...prev, [q.key]: e.target.value }))
                    }
                    placeholder={q.placeholder}
                    className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#D9E1D9] bg-white px-3.5 text-sm text-[#182820]"
                  />
                )}
              </div>
            ))}
          </div>
        </section>
      ) : null}

      {/* STEP 6: REVIEW (GOV.UK CHECK ANSWERS PATTERN) */}
      {step === 6 ? (
        <section className="space-y-5">
          <div className="rounded-2xl border border-[#D9E1D9] bg-white p-5 sm:p-6">
            <h2 className="text-xl font-bold text-[#182820]">6. Review Sebelum Mengirim</h2>
            <p className="mt-1 text-sm text-[#45594F]">
              Periksa kelengkapan setiap bagian di bawah. Setelah dikirim, asesmen periode {DEFAULT_PERIOD_LABEL} hanya dapat diisi satu kali.
            </p>

            {missingSteps.length > 0 ? (
              <div
                role="alert"
                className="mt-4 rounded-xl border border-[#fecdca] bg-[#fef3f2] p-4 text-sm text-[#b42318]"
              >
                <p className="font-bold">Bagian berikut perlu dilengkapi terlebih dahulu:</p>
                <ul className="mt-2 list-disc space-y-1 pl-5">
                  {missingSteps.map((m) => (
                    <li key={m.step}>
                      <button
                        type="button"
                        onClick={() => goToStep(m.step)}
                        className="font-semibold underline hover:text-[#182820]"
                      >
                        {m.message}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            <dl className="mt-5 divide-y divide-[#D9E1D9] border-t border-[#D9E1D9] text-sm">
              {[
                {
                  label: "1. Identitas Siswa",
                  value: identityComplete ? `${nama} (${nis}) · ${kelas}` : "Belum lengkap",
                  done: identityComplete,
                  target: 1 as StepId,
                },
                {
                  label: "2. Aspek Minat",
                  value: `${minatCount} / ${MINAT_QUESTIONS.length} pernyataan terjawab`,
                  done: minatCount === MINAT_QUESTIONS.length,
                  target: 2 as StepId,
                },
                {
                  label: "3. Aspek Bakat",
                  value: `${bakatCount} / ${BAKAT_QUESTIONS.length} pernyataan terjawab`,
                  done: bakatCount === BAKAT_QUESTIONS.length,
                  target: 3 as StepId,
                },
                {
                  label: "4. Skala RIASEC",
                  value: `${riasecCount} / ${RIASEC_QUESTIONS.length} pernyataan terjawab`,
                  done: riasecCount === RIASEC_QUESTIONS.length,
                  target: 4 as StepId,
                },
                {
                  label: "5. Pertanyaan Refleksi",
                  value: `${openCount} / ${OPEN_QUESTIONS.length} isian terjawab`,
                  done: openCount === OPEN_QUESTIONS.length,
                  target: 5 as StepId,
                },
              ].map((row) => (
                <div
                  key={row.label}
                  className="flex flex-wrap items-center justify-between gap-3 py-3.5"
                >
                  <div>
                    <dt className="font-semibold text-[#182820]">{row.label}</dt>
                    <dd className="tabular mt-0.5 text-xs text-[#45594F]">{row.value}</dd>
                  </div>
                  <div className="flex items-center gap-3">
                    {row.done ? (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#0B5146]">
                        <CheckCircle2 size={15} /> Lengkap
                      </span>
                    ) : (
                      <span className="text-xs font-semibold text-[#b42318]">Belum lengkap</span>
                    )}
                    <button
                      type="button"
                      onClick={() => goToStep(row.target)}
                      className="rounded-lg border border-[#D9E1D9] px-3 py-1.5 text-xs font-semibold text-[#0B5146] hover:bg-[#E7F2EF]"
                    >
                      {row.done ? "Ubah" : "Lengkapi"}
                    </button>
                  </div>
                </div>
              ))}
            </dl>
          </div>
        </section>
      ) : null}

      {/* Sticky Bottom Action Bar agar tidak tertutup keyboard ponsel */}
      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-[#D9E1D9] bg-white/95 px-4 py-3 backdrop-blur-sm lg:sticky lg:bottom-4 lg:mt-6 lg:rounded-2xl lg:border">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-3">
          {step > 1 ? (
            <button
              type="button"
              onClick={() => goToStep((step - 1) as StepId)}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-[#D9E1D9] bg-[#F7F6F1] px-5 text-sm font-semibold text-[#182820] hover:bg-[#E7F2EF]"
            >
              <ArrowLeft size={16} />
              <span>Sebelumnya</span>
            </button>
          ) : (
            <span />
          )}

          <div className="flex flex-wrap items-center gap-2">
            {session.role !== "KEPALA_SEKOLAH" ? (
              <button
                type="button"
                disabled={savingDraft || submitting}
                onClick={handleSaveDraft}
                className="inline-flex min-h-[44px] items-center rounded-full border border-[#D9E1D9] bg-white px-4 text-xs font-semibold text-[#0B5146] hover:bg-[#E7F2EF] disabled:opacity-50"
              >
                <span>{savingDraft ? "Menyimpan draf..." : "Simpan Draf"}</span>
              </button>
            ) : null}

            {step < 6 ? (
              <button
                type="button"
                onClick={handleNext}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-[#0B5146] px-6 text-sm font-semibold text-white hover:bg-[#083E35]"
              >
                <span>Selanjutnya</span>
                <ArrowRight size={16} />
              </button>
            ) : (
              <button
                type="button"
                disabled={submitting || missingSteps.length > 0}
                onClick={handleFinalSubmit}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#0B5146] px-7 text-sm font-semibold text-white hover:bg-[#083E35] disabled:opacity-50"
              >
                <span>{submitting ? "Menyimpan asesmen..." : "Kirim asesmen"}</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
