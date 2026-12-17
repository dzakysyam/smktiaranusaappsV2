"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, FileText, Printer } from "lucide-react";
import {
  BAKAT_QUESTIONS,
  getMinatCategory,
  MINAT_CATEGORIES,
  MINAT_QUESTIONS,
  OPEN_QUESTIONS,
  RIASEC_META,
  RIASEC_QUESTIONS,
  type RiasecCode,
} from "@/lib/riasec-instrument";
import type { AssessmentRecord } from "@/lib/repository";

const CODES: readonly RiasecCode[] = ["R", "I", "A", "S", "E", "C"];

export function StudentDetailView({ record }: { record: AssessmentRecord }) {
  const [tab, setTab] = useState<"ringkasan" | "jawaban">("ringkasan");
  const dominantMeta = RIASEC_META[record.dominant];

  return (
    <div className="space-y-6">
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/bk"
          className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-[#D9E1D9] bg-white px-4 text-sm font-semibold text-[#182820] hover:bg-[#E7F2EF]"
        >
          <ArrowLeft size={16} />
          <span>Kembali ke Dashboard BK</span>
        </Link>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-full border border-[#D9E1D9] bg-white p-1">
            <button
              type="button"
              onClick={() => setTab("ringkasan")}
              className={`min-h-[38px] rounded-full px-4 text-xs font-semibold ${
                tab === "ringkasan" ? "bg-[#0B5146] text-white" : "text-[#45594F]"
              }`}
            >
              Ringkasan Siswa
            </button>
            <button
              type="button"
              onClick={() => setTab("jawaban")}
              className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-full px-4 text-xs font-semibold ${
                tab === "jawaban" ? "bg-[#0B5146] text-white" : "text-[#45594F]"
              }`}
            >
              <FileText size={14} />
              <span>Rincian Jawaban (84)</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#0B5146] px-5 text-sm font-semibold text-white hover:bg-[#083E35]"
          >
            <Printer size={16} />
            <span>Cetak A4</span>
          </button>
        </div>
      </div>

      {/* Header Identitas Laporan */}
      <section className="rounded-2xl border border-[#D9E1D9] bg-white p-6">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#D9E1D9] pb-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-[#0B5146]">
              Laporan Individual RIASEC · SMK Tiara Nusa One
            </p>
            <h2 className="mt-1 text-2xl font-bold text-[#182820]">{record.nama}</h2>
            <p className="tabular mt-1 text-sm text-[#45594F]">
              NIS {record.nis} · Kelas {record.kelas} ·{" "}
              {record.jenisKelamin === "L" ? "Laki-laki" : "Perempuan"} · Periode {record.periodLabel}
            </p>
          </div>
          <div className="text-right">
            <span className="tabular inline-block rounded-xl bg-[#FFE4A3] px-4 py-2 text-2xl font-bold text-[#4A3400]">
              {record.hollandCode}
            </span>
            <p className="mt-1 text-xs text-[#45594F]">
              Diisi {new Date(record.createdAt).toLocaleDateString("id-ID")}
            </p>
          </div>
        </div>

        <p className="mt-4 text-sm leading-relaxed text-[#182820]">
          <strong>Tipe dominan {dominantMeta.name}:</strong> {dominantMeta.description}
        </p>
      </section>

      {tab === "ringkasan" ? (
        <>
          {/* Skor RIASEC */}
          <section className="print-avoid-break rounded-2xl border border-[#D9E1D9] bg-white p-6">
            <h3 className="text-base font-bold text-[#182820]">Skor Enam Tipe RIASEC (Maks. 24)</h3>
            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              {CODES.map((code) => {
                const score = record.riasecScores[code] ?? 0;
                const pct = Math.round((score / 24) * 100);
                return (
                  <div key={code} className="rounded-xl border border-[#D9E1D9] bg-[#F7F6F1] p-3.5">
                    <div className="flex items-center justify-between text-sm">
                      <span className="font-semibold text-[#182820]">
                        {code} · {RIASEC_META[code].name}
                      </span>
                      <span className="tabular font-bold text-[#0B5146]">{score}/24</span>
                    </div>
                    <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-white">
                      <div
                        className="h-full rounded-full"
                        style={{ width: `${pct}%`, backgroundColor: RIASEC_META[code].color }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* 8 Kategori Minat & 3 Bakat Teratas */}
          <section className="print-avoid-break grid grid-cols-1 gap-5 lg:grid-cols-2">
            <div className="rounded-2xl border border-[#D9E1D9] bg-white p-6">
              <h3 className="text-base font-bold text-[#182820]">Aspek Minat (8 Kategori · Maks. 20)</h3>
              <div className="mt-4 divide-y divide-[#D9E1D9] text-sm">
                {MINAT_CATEGORIES.map((cat) => {
                  const score = record.minatScores[cat.key] ?? 0;
                  return (
                    <div key={cat.key} className="flex items-center justify-between py-2.5">
                      <span className="font-medium text-[#182820]">{cat.label}</span>
                      <span className="tabular text-xs font-semibold text-[#0B5146]">
                        {score}/20 · {getMinatCategory(score)}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="rounded-2xl border border-[#D9E1D9] bg-white p-6">
              <h3 className="text-base font-bold text-[#182820]">Aspek Bakat (Multiple Intelligences)</h3>
              <p className="mt-1 text-xs text-[#45594F]">
                Tiga teratas: <strong>{record.topTalents.join(", ")}</strong>
              </p>
              <div className="mt-4 divide-y divide-[#D9E1D9] text-sm">
                {BAKAT_QUESTIONS.map((q) => (
                  <div key={q.id} className="flex items-center justify-between py-2.5">
                    <span className="font-medium text-[#182820]">{q.aspect}</span>
                    <span className="tabular font-bold text-[#0B5146]">
                      {record.bakatScores[q.key] ?? 0} / 4
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* 5 Jawaban Pertanyaan Terbuka */}
          <section className="print-avoid-break rounded-2xl border border-[#D9E1D9] bg-white p-6">
            <h3 className="text-base font-bold text-[#182820]">Jawaban Pertanyaan Terbuka</h3>
            <dl className="mt-4 space-y-3 text-sm">
              {OPEN_QUESTIONS.map((q) => (
                <div key={q.key} className="rounded-xl border border-[#D9E1D9] bg-[#F7F6F1] p-3.5">
                  <dt className="text-xs font-semibold text-[#45594F]">
                    {q.number}. {q.label}
                  </dt>
                  <dd className="mt-1 text-[#182820]">
                    {record.openAnswers[q.key] || "-"}
                  </dd>
                </div>
              ))}
            </dl>
          </section>
        </>
      ) : (
        /* Rincian Seluruh 84 Jawaban */
        <div className="space-y-5">
          <section className="rounded-2xl border border-[#D9E1D9] bg-white p-6">
            <h3 className="text-base font-bold text-[#182820]">A. Rincian Jawaban Minat (40 Soal)</h3>
            <div className="mt-3 divide-y divide-[#D9E1D9] text-sm">
              {MINAT_QUESTIONS.map((q) => (
                <div key={q.id} className="flex items-center justify-between gap-4 py-2">
                  <span>
                    <strong className="tabular text-[#0B5146]">{q.id}.</strong> {q.text}{" "}
                    <span className="text-xs text-[#45594F]">({q.categoryLabel})</span>
                  </span>
                  <span className="tabular shrink-0 rounded-md bg-[#F7F6F1] px-2.5 py-0.5 text-xs font-bold text-[#182820]">
                    Skor {record.rawAnswers.minat[q.id] ?? "-"}
                  </span>
                </div>
              ))}
            </div>
          </section>

          <section className="rounded-2xl border border-[#D9E1D9] bg-white p-6">
            <h3 className="text-base font-bold text-[#182820]">B. Rincian Jawaban Bakat (8 Soal)</h3>
            <div className="mt-3 divide-y divide-[#D9E1D9] text-sm">
              {BAKAT_QUESTIONS.map((q) => (
                <div key={q.id} className="flex items-center justify-between gap-4 py-2">
                  <span>
                    <strong className="tabular text-[#0B5146]">{q.id}.</strong> {q.aspect} — {q.text}
                  </span>
                  <span className="tabular shrink-0 rounded-md bg-[#F7F6F1] px-2.5 py-0.5 text-xs font-bold text-[#182820]">
                    Skor {record.rawAnswers.bakat[q.id] ?? "-"}
                  </span>
                </div>
              ))}
            </div>
          </section>

          <section className="rounded-2xl border border-[#D9E1D9] bg-white p-6">
            <h3 className="text-base font-bold text-[#182820]">C. Rincian Jawaban RIASEC (36 Soal)</h3>
            <div className="mt-3 divide-y divide-[#D9E1D9] text-sm">
              {RIASEC_QUESTIONS.map((q) => (
                <div key={q.id} className="flex items-center justify-between gap-4 py-2">
                  <span>
                    <strong className="tabular text-[#0B5146]">{q.id}.</strong> [{q.code}] {q.text}
                  </span>
                  <span className="tabular shrink-0 rounded-md bg-[#F7F6F1] px-2.5 py-0.5 text-xs font-bold text-[#182820]">
                    Skor {record.rawAnswers.riasec[q.id] ?? "-"}
                  </span>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
