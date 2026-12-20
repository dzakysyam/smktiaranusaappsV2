"use client";

import * as React from "react";
import { Download, Printer, X } from "lucide-react";
import { LABEL_KETUNTASAN, type StatusKetuntasan } from "@/domain/nilai";
import { formatNilai } from "@/lib/utils";
import { Badge } from "./ui/badge";
import { Button } from "./ui/button";
import { Memuat, PesanGalat } from "./status";
import { useApi } from "./use-api";

type DataCetak = {
  nis: string;
  nama: string;
  kelas: string;
  program: string;
  periodeId: string;
  periodeLabel: string;
  statusRapor: string;
  rataRata: number | null;
  baris: {
    mapel: string;
    kelompok: string;
    nilai: number | null;
    ambang: number | null;
    istilah: string | null;
    ketuntasan: StatusKetuntasan;
  }[];
  dicetakPada: string;
};

const NADA: Record<StatusKetuntasan, "bahaya" | "sukses" | "netral" | "peringatan"> = {
  DI_BAWAH: "bahaya",
  TUNTAS: "sukses",
  BELUM_ADA_NILAI: "netral",
  NILAI_BELUM_FINAL: "peringatan",
  AMBANG_BELUM_DITETAPKAN: "netral",
};

/** Modal pratinjau draf rapor (tanpa kop/cap/tanda tangan palsu). Hanya aktif untuk rapor berstatus TERBIT. */
export function PratinjauRaporModal({
  siswaId,
  periodeId,
  onTutup,
}: {
  siswaId: string;
  periodeId: string;
  onTutup: () => void;
}) {
  const qs = new URLSearchParams({ siswaId, periode: periodeId });
  const { data, galat, memuat, muatUlang } = useApi<DataCetak>(`/api/v1/rapor/cetak?${qs.toString()}`);

  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onTutup();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onTutup]);

  const pdfHref = `/api/v1/rapor/cetak?${new URLSearchParams({ siswaId, periode: periodeId, format: "pdf" }).toString()}`;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/50 p-3 sm:p-6">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Pratinjau draf rapor"
        className="rapor-print-area flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border bg-card shadow-2xl"
      >
        <div className="no-print flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3 sm:px-6">
          <div>
            <p className="text-sm font-semibold">Pratinjau Rapor (DRAF)</p>
            <p className="text-xs text-muted-foreground">Tanpa kop, cap, atau tanda tangan resmi sampai format SMK disahkan.</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {data ? (
              <>
                <Button varian="garis" onClick={() => window.print()}>
                  <Printer className="mr-1.5 size-4" aria-hidden="true" /> Cetak
                </Button>
                <a
                  href={pdfHref}
                  className="inline-flex min-h-11 items-center rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground hover:opacity-90"
                >
                  <Download className="mr-1.5 size-4" aria-hidden="true" /> Unduh PDF
                </a>
              </>
            ) : null}
            <button
              type="button"
              onClick={onTutup}
              aria-label="Tutup pratinjau"
              className="flex size-11 items-center justify-center rounded-lg border hover:bg-zinc-100"
            >
              <X className="size-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="overflow-y-auto p-4 sm:p-6">
          {galat ? (
            <PesanGalat galat={galat} coba={() => void muatUlang()} />
          ) : memuat || !data ? (
            <Memuat label="Menyiapkan pratinjau rapor…" />
          ) : (
            <article className="space-y-4">
              <header className="rounded-xl border bg-zinc-50 p-4">
                <p className="text-xs font-semibold tracking-wide text-amber-800 uppercase">Draf Pratinjau — Belum Resmi</p>
                <h2 className="mt-1 text-lg font-semibold">eRapor SMK Tiara Nusa One</h2>
                <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
                  <div><dt className="text-xs text-muted-foreground">Nama siswa</dt><dd className="font-semibold">{data.nama}</dd></div>
                  <div><dt className="text-xs text-muted-foreground">Periode</dt><dd className="font-semibold">{data.periodeLabel}</dd></div>
                  <div><dt className="text-xs text-muted-foreground">NIS</dt><dd className="tabular-nums">{data.nis}</dd></div>
                  <div><dt className="text-xs text-muted-foreground">Kelas / Program</dt><dd>{data.kelas} · {data.program}</dd></div>
                </dl>
              </header>

              <div className="overflow-x-auto rounded-xl border">
                <table className="w-full min-w-[440px] text-sm">
                  <thead>
                    <tr className="border-b bg-zinc-50 text-left text-xs text-muted-foreground">
                      <th className="px-3 py-2 font-medium">No</th>
                      <th className="px-3 py-2 font-medium">Mata pelajaran</th>
                      <th className="px-3 py-2 text-right font-medium">Nilai</th>
                      <th className="px-3 py-2 text-right font-medium">Ambang</th>
                      <th className="px-3 py-2 font-medium">Keterangan</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.baris.map((b, idx) => (
                      <tr key={`${b.mapel}-${idx}`} className="border-b last:border-0">
                        <td className="px-3 py-2 tabular-nums">{idx + 1}</td>
                        <td className="px-3 py-2">{b.mapel}</td>
                        <td className="px-3 py-2 text-right font-semibold tabular-nums">{formatNilai(b.nilai)}</td>
                        <td className="px-3 py-2 text-right tabular-nums">{b.ambang !== null ? `${b.istilah} ${formatNilai(b.ambang)}` : "–"}</td>
                        <td className="px-3 py-2"><Badge nada={NADA[b.ketuntasan]}>{LABEL_KETUNTASAN[b.ketuntasan]}</Badge></td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="border-t bg-zinc-50 font-semibold">
                      <td colSpan={2} className="px-3 py-2.5">Rata-rata nilai akhir final</td>
                      <td className="px-3 py-2.5 text-right tabular-nums">{formatNilai(data.rataRata)}</td>
                      <td colSpan={2} className="px-3 py-2.5 text-xs font-normal text-muted-foreground">Status: {data.statusRapor}</td>
                    </tr>
                  </tfoot>
                </table>
              </div>

              <p className="rounded-lg border border-dashed bg-zinc-50 p-3 text-xs text-muted-foreground">
                Kolom tanda tangan Kepala Sekolah, wali kelas, dan cap resmi sekolah sengaja dikosongkan sampai format resmi rapor SMK Tiara Nusa One disahkan.
              </p>
            </article>
          )}
        </div>
      </div>
    </div>
  );
}
