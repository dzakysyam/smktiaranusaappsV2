"use client";

import * as React from "react";
import { Download, FileSpreadsheet, FileText, X } from "lucide-react";
import { LABEL_STATUS_RAPOR, type StatusRapor } from "@/domain/rapor";
import type { legerKelas } from "@/lib/layanan";
import { formatNilai } from "@/lib/utils";
import { PratinjauRaporModal } from "../pratinjau-rapor-modal";
import { Badge } from "../ui/badge";
import { Button } from "../ui/button";
import { KepalaHalaman, Kosong, Memuat, PesanGalat, StatusPembaruan } from "../status";
import { useApi } from "../use-api";

type Data = Awaited<ReturnType<typeof legerKelas>>;

const NADA: Record<StatusRapor, "netral" | "info" | "bahaya" | "sukses"> = {
  DRAF: "netral",
  DIAJUKAN: "info",
  PERLU_REVISI: "bahaya",
  DISETUJUI: "info",
  TERBIT: "sukses",
};

export function HalamanLeger() {
  const [kelasId, setKelasId] = React.useState("");
  const [periodeId, setPeriodeId] = React.useState("");
  const [mapelPdfId, setMapelPdfId] = React.useState("");
  const [bukaPdfMapel, setBukaPdfMapel] = React.useState(false);
  const [pratinjauSiswaId, setPratinjauSiswaId] = React.useState<string | null>(null);

  const qs = new URLSearchParams({
    ...(kelasId ? { kelas: kelasId } : {}),
    ...(periodeId ? { periode: periodeId } : {}),
  });
  const { data, galat, memuat, diperbarui, gagalSinkron, muatUlang } = useApi<Data>(`/api/v1/leger?${qs.toString()}`, { intervalMs: 15_000 });

  if (galat) return <PesanGalat galat={galat} coba={() => void muatUlang()} />;
  if (memuat && !data) return <Memuat />;
  if (!data || !data.periode) return <Kosong judul="Periode aktif belum ditetapkan" />;

  const terbit = data.statusRapor === "TERBIT";
  const mapelDipilih = data.mapel.find((m) => m.id === mapelPdfId) ?? data.mapel[0] ?? null;
  const exportQs = new URLSearchParams({
    periodeId: periodeId || data.periode.id,
    ...(kelasId || data.kelas?.id ? { kelasId: kelasId || data.kelas?.id || "" } : {}),
  });
  const urlExportXlsx = `/api/v1/leger/export?format=xlsx&${exportQs.toString()}`;
  const urlExportCsv = `/api/v1/leger/export?format=csv&${exportQs.toString()}`;

  return (
    <>
      <KepalaHalaman
        judul="Leger nilai kelas"
        deskripsi={
          data.kelas
            ? `${data.periode.label} · ${data.kelas.nama} (${data.kelas.program}) · Wali: ${data.kelas.wali ?? "belum ditetapkan"}`
            : data.periode.label
        }
        aksi={
          <div className="flex flex-wrap items-center gap-2">
            {data.kelas && data.barisSiswa.length > 0 ? (
              <>
                <a
                  href={urlExportXlsx}
                  className="inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-primary px-3.5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-zinc-800"
                >
                  <FileSpreadsheet className="size-4" aria-hidden="true" /> Unduh Excel (.xlsx)
                </a>
                <a
                  href={urlExportCsv}
                  className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-input bg-card px-3.5 text-sm font-semibold text-foreground transition-colors hover:bg-accent"
                >
                  <Download className="size-4" aria-hidden="true" /> Unduh CSV
                </a>
              </>
            ) : null}
            <Badge nada={NADA[data.statusRapor]}>{LABEL_STATUS_RAPOR[data.statusRapor]}</Badge>
          </div>
        }
      />
      <StatusPembaruan diperbarui={diperbarui} gagalSinkron={gagalSinkron} onMuatUlang={() => void muatUlang(false)} />

      <div className="mb-4 flex flex-wrap items-end gap-3">
        {data.periodeTersedia.length > 0 ? (
          <label className="text-xs text-muted-foreground">
            Periode
            <select
              value={periodeId || data.periode.id}
              onChange={(e) => setPeriodeId(e.target.value)}
              className="mt-1 block min-h-11 rounded-lg border bg-card px-3 text-sm text-foreground"
            >
              {data.periodeTersedia.map((p) => (
                <option key={p.id} value={p.id}>{p.label}</option>
              ))}
            </select>
          </label>
        ) : null}
        {data.kelasTersedia.length > 0 ? (
          <label className="text-xs text-muted-foreground">
            Kelas
            <select
              value={kelasId || data.kelas?.id || ""}
              onChange={(e) => setKelasId(e.target.value)}
              className="mt-1 block min-h-11 rounded-lg border bg-card px-3 text-sm text-foreground"
            >
              {data.kelasTersedia.map((k) => (
                <option key={k.id} value={k.id}>{k.label}</option>
              ))}
            </select>
          </label>
        ) : null}
        {data.mapel.length > 0 && data.barisSiswa.length > 0 ? (
          <div className="flex flex-wrap items-end gap-2">
            <label className="text-xs text-muted-foreground">
              Unduh PDF per mata pelajaran
              <select
                value={mapelDipilih?.id ?? ""}
                onChange={(e) => setMapelPdfId(e.target.value)}
                className="mt-1 block min-h-11 rounded-lg border bg-card px-3 text-sm text-foreground"
              >
                {data.mapel.map((m) => (
                  <option key={m.id} value={m.id}>{m.nama}</option>
                ))}
              </select>
            </label>
            <Button varian="garis" onClick={() => setBukaPdfMapel(true)} className="min-h-11">
              <Download className="mr-1.5 size-4" aria-hidden="true" /> Unduh PDF Mapel
            </Button>
          </div>
        ) : null}
      </div>

      {!terbit ? (
        <p className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
          Tombol pratinjau dan unduh PDF draf hanya aktif setelah status rapor kelas menjadi <strong>TERBIT</strong>.
        </p>
      ) : null}

      {!data.kelas || data.barisSiswa.length === 0 ? (
        <Kosong judul="Belum ada data siswa pada kelas ini" />
      ) : (
        <>
          {/* Tampilan tabel lengkap di desktop */}
          <div className="hidden overflow-x-auto rounded-2xl border bg-card md:block">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b bg-zinc-50 text-left text-xs text-muted-foreground">
                  <th className="sticky left-0 bg-zinc-50 px-3 py-3 font-medium">Siswa</th>
                  {data.mapel.map((m) => (
                    <th key={m.id} className="px-2.5 py-3 text-right font-medium" title={m.nama}>
                      <span className="block max-w-[110px] truncate">{m.nama}</span>
                      <span className="block text-[11px] font-normal">{m.ambang !== null ? `${m.istilah} ${formatNilai(m.ambang)}` : "tanpa ambang"}</span>
                    </th>
                  ))}
                  <th className="px-3 py-3 text-right font-medium">Rata Final</th>
                  <th className="px-3 py-3 text-right font-medium">Rapor</th>
                </tr>
              </thead>
              <tbody>
                {data.barisSiswa.map((s) => (
                  <tr key={s.siswaId} className="border-b last:border-0">
                    <td className="sticky left-0 bg-card px-3 py-2.5">
                      <p className="font-semibold">{s.nama}</p>
                      <p className="text-xs text-muted-foreground tabular-nums">{s.nis}</p>
                    </td>
                    {data.mapel.map((m) => {
                      const sel = s.nilai[m.id];
                      const bawah = sel?.ketuntasan === "DI_BAWAH";
                      return (
                        <td key={m.id} className={`px-2.5 py-2.5 text-right tabular-nums ${bawah ? "font-semibold text-red-700" : ""}`}>
                          {sel?.nilai !== null && sel?.nilai !== undefined ? (
                            <>
                              {formatNilai(sel.nilai)}
                              {sel.status === "DRAF" ? <span className="block text-[10px] text-amber-700">draf</span> : null}
                            </>
                          ) : (
                            <span className="text-muted-foreground">–</span>
                          )}
                        </td>
                      );
                    })}
                    <td className="px-3 py-2.5 text-right font-semibold tabular-nums">{formatNilai(s.rataRataFinal)}</td>
                    <td className="px-3 py-2.5 text-right">
                      <Button
                        varian="garis"
                        disabled={!terbit}
                        onClick={() => setPratinjauSiswaId(s.siswaId)}
                        className="min-h-9 px-2.5 text-xs"
                      >
                        <FileText className="mr-1 size-3.5" aria-hidden="true" /> PDF
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Tampilan kartu di ponsel */}
          <ul className="space-y-3 md:hidden">
            {data.barisSiswa.map((s) => (
              <li key={s.siswaId} className="rounded-2xl border bg-card p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-semibold">{s.nama}</p>
                    <p className="text-xs text-muted-foreground tabular-nums">NIS {s.nis}</p>
                  </div>
                  <p className="text-right">
                    <span className="block text-[11px] text-muted-foreground">Rata final</span>
                    <span className="font-semibold tabular-nums">{formatNilai(s.rataRataFinal)}</span>
                  </p>
                </div>
                <dl className="mt-3 grid grid-cols-2 gap-2 border-t pt-3 text-xs">
                  {data.mapel.map((m) => {
                    const sel = s.nilai[m.id];
                    const bawah = sel?.ketuntasan === "DI_BAWAH";
                    return (
                      <div key={m.id} className="rounded-lg bg-zinc-50 px-2.5 py-1.5">
                        <dt className="truncate text-muted-foreground">{m.nama}</dt>
                        <dd className={`font-semibold tabular-nums ${bawah ? "text-red-700" : ""}`}>
                          {formatNilai(sel?.nilai ?? null)}
                          {sel?.status === "DRAF" ? " (draf)" : ""}
                        </dd>
                      </div>
                    );
                  })}
                </dl>
                <div className="mt-3">
                  <Button varian="garis" disabled={!terbit} onClick={() => setPratinjauSiswaId(s.siswaId)} className="w-full">
                    <FileText className="mr-1.5 size-4" aria-hidden="true" /> Pratinjau & Unduh PDF (Draf)
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}

      {pratinjauSiswaId ? (
        <PratinjauRaporModal
          siswaId={pratinjauSiswaId}
          periodeId={data.periode.id}
          onTutup={() => setPratinjauSiswaId(null)}
        />
      ) : null}

      {bukaPdfMapel && mapelDipilih && data.kelas ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/55 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label={`Log nilai ${mapelDipilih.nama}`}
          onClick={(e) => {
            if (e.target === e.currentTarget) setBukaPdfMapel(false);
          }}
        >
          <div className="rapor-print-area max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl border bg-card p-6 shadow-2xl">
            <div className="no-print mb-4 flex flex-wrap items-center justify-between gap-2 border-b pb-3">
              <div>
                <p className="text-xs text-muted-foreground">Pratinjau PDF Log Nilai per Mata Pelajaran</p>
                <h2 className="text-base font-semibold">{mapelDipilih.nama} · {data.kelas.nama}</h2>
              </div>
              <div className="flex items-center gap-2">
                <Button onClick={() => window.print()}>
                  <Download className="mr-1.5 size-4" aria-hidden="true" /> Cetak / Simpan PDF
                </Button>
                <Button varian="garis" onClick={() => setBukaPdfMapel(false)} aria-label="Tutup pratinjau">
                  <X className="size-4" aria-hidden="true" />
                </Button>
              </div>
            </div>

            <div className="mb-4 border-b pb-3">
              <p className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">SMK TIARA NUSA ONE</p>
              <h3 className="mt-0.5 text-lg font-bold">Log Nilai Mata Pelajaran: {mapelDipilih.nama}</h3>
              <p className="text-xs text-muted-foreground">
                {data.periode.label} · Kelas {data.kelas.nama} ({data.kelas.program}) · Wali: {data.kelas.wali ?? "–"} ·{" "}
                {mapelDipilih.ambang !== null ? `${mapelDipilih.istilah} ${formatNilai(mapelDipilih.ambang)}` : "Tanpa ambang"}
              </p>
            </div>

            <table className="w-full text-sm">
              <thead>
                <tr className="border-b bg-muted/60 text-left text-xs text-muted-foreground">
                  <th className="px-3 py-2 font-medium">No</th>
                  <th className="px-3 py-2 font-medium">NIS</th>
                  <th className="px-3 py-2 font-medium">Nama Siswa</th>
                  <th className="px-3 py-2 text-right font-medium">Nilai</th>
                  <th className="px-3 py-2 font-medium">Status</th>
                </tr>
              </thead>
              <tbody>
                {data.barisSiswa.map((s, idx) => {
                  const sel = s.nilai[mapelDipilih.id];
                  const bawah = sel?.ketuntasan === "DI_BAWAH";
                  return (
                    <tr key={s.siswaId} className="border-b last:border-0">
                      <td className="px-3 py-2 tabular-nums">{idx + 1}</td>
                      <td className="px-3 py-2 tabular-nums">{s.nis}</td>
                      <td className="px-3 py-2 font-medium">{s.nama}</td>
                      <td className={`px-3 py-2 text-right font-semibold tabular-nums ${bawah ? "text-red-700" : ""}`}>
                        {sel?.nilai !== null && sel?.nilai !== undefined ? formatNilai(sel.nilai) : "–"}
                      </td>
                      <td className="px-3 py-2 text-xs">
                        {sel?.status === "FINAL" ? (bawah ? "Di bawah ambang" : "Tuntas (Final)") : sel?.status === "DRAF" ? "Draf" : "Belum ada"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}
    </>
  );
}
