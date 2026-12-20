"use client";

import * as React from "react";
import { FileText } from "lucide-react";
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

  return (
    <>
      <KepalaHalaman
        judul="Leger nilai kelas"
        deskripsi={
          data.kelas
            ? `${data.periode.label} · ${data.kelas.nama} (${data.kelas.program}) · Wali: ${data.kelas.wali ?? "belum ditetapkan"}`
            : data.periode.label
        }
        aksi={<Badge nada={NADA[data.statusRapor]}>{LABEL_STATUS_RAPOR[data.statusRapor]}</Badge>}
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
    </>
  );
}
