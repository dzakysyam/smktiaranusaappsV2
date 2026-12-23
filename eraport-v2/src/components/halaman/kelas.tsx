"use client";

import * as React from "react";
import { ArrowRightLeft, Pencil, Plus, Search, Users, X } from "lucide-react";
import { formatJam, formatTanggalIso } from "@/domain/kalender";
import { LABEL_STATUS_RAPOR, type StatusRapor } from "@/domain/rapor";
import type { daftarRuangKelas, detailRuangKelas } from "@/lib/layanan";
import { Badge } from "../ui/badge";
import { Button } from "../ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "../ui/card";
import { KepalaHalaman, Kosong, Memuat, PesanGalat, StatusPembaruan } from "../status";
import { GalatApi, panggil, useApi } from "../use-api";

type DataDaftar = Awaited<ReturnType<typeof daftarRuangKelas>>;
type DataDetail = Awaited<ReturnType<typeof detailRuangKelas>>;
type ItemKelas = DataDaftar["kelas"][number];

const NADA_RAPOR: Record<StatusRapor, "netral" | "info" | "bahaya" | "sukses"> = {
  DRAF: "netral",
  DIAJUKAN: "info",
  PERLU_REVISI: "bahaya",
  DISETUJUI: "info",
  TERBIT: "sukses",
};

export function HalamanKelas() {
  const [periodeId, setPeriodeId] = React.useState("");
  const [q, setQ] = React.useState("");
  const [tingkat, setTingkat] = React.useState("");
  const [program, setProgram] = React.useState("");

  const params = new URLSearchParams();
  if (periodeId) params.set("periode", periodeId);
  if (q.trim()) params.set("q", q.trim());
  if (tingkat) params.set("tingkat", tingkat);
  if (program) params.set("program", program);
  const qs = params.toString();

  const { data, galat, memuat, diperbarui, gagalSinkron, muatUlang } = useApi<DataDaftar>(`/api/v1/kelas${qs ? `?${qs}` : ""}`);

  const [formKelas, setFormKelas] = React.useState<{ id?: string; nama: string; tingkat: string; program: string } | null>(null);
  const [detailId, setDetailId] = React.useState<string | null>(null);
  const [detail, setDetail] = React.useState<DataDetail | null>(null);
  const [memuatDetail, setMemuatDetail] = React.useState(false);
  const [pesan, setPesan] = React.useState<{ ok: boolean; teks: string } | null>(null);
  const [sibuk, setSibuk] = React.useState(false);

  const [waliBaru, setWaliBaru] = React.useState("");
  const [catatanWali, setCatatanWali] = React.useState("");
  const [pindah, setPindah] = React.useState<{ siswaId: string; nama: string; keKelasId: string; alasan: string } | null>(null);

  async function bukaDetail(id: string) {
    setDetailId(id);
    setMemuatDetail(true);
    setDetail(null);
    setPindah(null);
    setPesan(null);
    try {
      const d = await panggil<DataDetail>(`/api/v1/kelas/${encodeURIComponent(id)}${periodeId ? `?periode=${encodeURIComponent(periodeId)}` : ""}`);
      setDetail(d);
      setWaliBaru(d.kelas.wali?.guruId ?? "");
      setCatatanWali("");
    } catch (e) {
      setPesan({ ok: false, teks: e instanceof GalatApi ? e.message : "Gagal memuat detail kelas." });
    } finally {
      setMemuatDetail(false);
    }
  }

  async function simpanKelas(e: React.FormEvent) {
    e.preventDefault();
    if (!formKelas) return;
    setSibuk(true);
    setPesan(null);
    try {
      if (formKelas.id) {
        await panggil(`/api/v1/kelas/${encodeURIComponent(formKelas.id)}`, {
          method: "PATCH",
          body: JSON.stringify({ aksi: "ubah_kelas", ...formKelas }),
        });
        setPesan({ ok: true, teks: `Kelas "${formKelas.nama}" diperbarui.` });
      } else {
        await panggil("/api/v1/kelas", { method: "POST", body: JSON.stringify(formKelas) });
        setPesan({ ok: true, teks: `Kelas "${formKelas.nama}" ditambahkan.` });
      }
      setFormKelas(null);
      await muatUlang(false);
      if (detailId) await bukaDetail(detailId);
    } catch (err) {
      setPesan({ ok: false, teks: err instanceof GalatApi ? err.message : "Gagal menyimpan kelas." });
    } finally {
      setSibuk(false);
    }
  }

  async function simpanWali(e: React.FormEvent) {
    e.preventDefault();
    if (!detail) return;
    setSibuk(true);
    setPesan(null);
    try {
      await panggil(`/api/v1/kelas/${encodeURIComponent(detail.kelas.id)}`, {
        method: "PATCH",
        body: JSON.stringify({
          aksi: "tetapkan_wali",
          periodeId: detail.periode?.id,
          guruId: waliBaru || null,
          catatan: catatanWali,
        }),
      });
      setPesan({ ok: true, teks: "Wali kelas periode ini diperbarui. Histori periode sebelumnya tetap terjaga." });
      await muatUlang(false);
      await bukaDetail(detail.kelas.id);
    } catch (err) {
      setPesan({ ok: false, teks: err instanceof GalatApi ? err.message : "Gagal menetapkan wali kelas." });
    } finally {
      setSibuk(false);
    }
  }

  async function kirimPindah(e: React.FormEvent) {
    e.preventDefault();
    if (!detail || !pindah) return;
    setSibuk(true);
    setPesan(null);
    try {
      await panggil(`/api/v1/kelas/${encodeURIComponent(detail.kelas.id)}`, {
        method: "PATCH",
        body: JSON.stringify({
          aksi: "pindah_siswa",
          periodeId: detail.periode?.id,
          siswaId: pindah.siswaId,
          keKelasId: pindah.keKelasId,
          alasan: pindah.alasan,
        }),
      });
      setPesan({ ok: true, teks: `${pindah.nama} dipindahkan. Riwayat perpindahan tersimpan.` });
      setPindah(null);
      await muatUlang(false);
      await bukaDetail(detail.kelas.id);
    } catch (err) {
      setPesan({ ok: false, teks: err instanceof GalatApi ? err.message : "Gagal memindahkan siswa." });
    } finally {
      setSibuk(false);
    }
  }

  if (galat) return <PesanGalat galat={galat} coba={() => void muatUlang()} />;
  if (memuat && !data) return <Memuat />;
  if (!data) return <Kosong judul="Data ruang kelas belum tersedia" />;

  return (
    <>
      <KepalaHalaman
        judul="Ruang Kelas"
        deskripsi={
          data.periode
            ? `Kelola kelas, anggota siswa, perpindahan kelas, dan penugasan wali kelas untuk periode ${data.periode.label}.`
            : "Periode akademik aktif belum ditetapkan."
        }
        aksi={
          data.bisaKelola ? (
            <Button onClick={() => { setPesan(null); setFormKelas({ nama: "", tingkat: "X", program: data.opsiProgram[0] ?? "" }); }}>
              <Plus className="mr-1.5 size-4" aria-hidden="true" /> Tambah kelas
            </Button>
          ) : undefined
        }
      />
      <StatusPembaruan diperbarui={diperbarui} gagalSinkron={gagalSinkron} onMuatUlang={() => void muatUlang(false)} />

      {pesan ? (
        <p role={pesan.ok ? "status" : "alert"} className={`mb-4 rounded-xl border px-4 py-2.5 text-sm ${pesan.ok ? "border-emerald-200 bg-emerald-50 text-emerald-900" : "border-red-200 bg-red-50 text-red-900"}`}>
          {pesan.teks}
        </p>
      ) : null}

      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Card><CardContent className="p-4"><p className="text-xs text-muted-foreground">Total kelas</p><p className="mt-1 text-2xl font-semibold tabular-nums">{data.ringkasan.totalKelas}</p></CardContent></Card>
        <Card><CardContent className="p-4"><p className="text-xs text-muted-foreground">Siswa aktif</p><p className="mt-1 text-2xl font-semibold tabular-nums">{data.ringkasan.totalSiswaAktif}</p></CardContent></Card>
        <Card><CardContent className="p-4"><p className="text-xs text-muted-foreground">Sudah ada wali</p><p className="mt-1 text-2xl font-semibold tabular-nums text-emerald-700">{data.ringkasan.sudahAdaWali}</p></CardContent></Card>
        <Card><CardContent className="p-4"><p className="text-xs text-muted-foreground">Belum ada wali</p><p className="mt-1 text-2xl font-semibold tabular-nums text-amber-700">{data.ringkasan.belumAdaWali}</p></CardContent></Card>
      </div>

      <div className="mb-4 flex flex-wrap items-end gap-3">
        <label className="relative min-w-[200px] flex-1 text-xs text-muted-foreground">
          Cari kelas / jurusan / wali
          <span className="relative mt-1 block">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <input
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Mis. X MPLB 1 atau TJKT"
              className="min-h-10 w-full rounded-lg border bg-card pr-3 pl-9 text-sm text-foreground"
            />
          </span>
        </label>
        {data.opsiPeriode.length > 0 ? (
          <label className="text-xs text-muted-foreground">
            Periode
            <select value={periodeId || data.periode?.id || ""} onChange={(e) => setPeriodeId(e.target.value)} className="mt-1 block min-h-10 rounded-lg border bg-card px-3 text-sm text-foreground">
              {data.opsiPeriode.map((p) => (
                <option key={p.id} value={p.id}>{p.label}{p.aktif ? " (Aktif)" : ""}</option>
              ))}
            </select>
          </label>
        ) : null}
        <label className="text-xs text-muted-foreground">
          Tingkat
          <select value={tingkat} onChange={(e) => setTingkat(e.target.value)} className="mt-1 block min-h-10 rounded-lg border bg-card px-3 text-sm text-foreground">
            <option value="">Semua</option>
            {data.opsiTingkat.map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
        </label>
        <label className="text-xs text-muted-foreground">
          Jurusan
          <select value={program} onChange={(e) => setProgram(e.target.value)} className="mt-1 block min-h-10 rounded-lg border bg-card px-3 text-sm text-foreground">
            <option value="">Semua</option>
            {data.opsiProgram.map((p) => <option key={p} value={p}>{p}</option>)}
          </select>
        </label>
      </div>

      {data.alasanKosong === "PERIODE_BELUM_AKTIF" ? (
        <Kosong judul="Periode aktif belum ditetapkan">
          Tetapkan satu periode akademik aktif agar penugasan wali kelas dan daftar ruang kelas dapat ditampilkan.
        </Kosong>
      ) : data.kelas.length === 0 ? (
        <Kosong judul="Belum ada kelas yang cocok">
          {data.alasanKosong === "DATA_KOSONG"
            ? "Tambahkan kelas baru atau jalankan sinkronisasi data master siswa."
            : "Ubah filter pencarian untuk menampilkan kelas lain."}
        </Kosong>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {data.kelas.map((kl: ItemKelas) => (
            <Card key={kl.id} className="flex flex-col">
              <CardHeader className="pb-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <CardTitle className="truncate text-base">{kl.nama}</CardTitle>
                    <p className="text-xs text-muted-foreground">Tingkat {kl.tingkat} · {kl.program}</p>
                  </div>
                  <Badge nada={NADA_RAPOR[kl.statusRapor]}>{LABEL_STATUS_RAPOR[kl.statusRapor]}</Badge>
                </div>
              </CardHeader>
              <CardContent className="flex flex-1 flex-col gap-3 pt-1 text-sm">
                <dl className="grid grid-cols-[1fr_auto] gap-y-1 text-xs">
                  <dt className="text-muted-foreground">Periode</dt>
                  <dd className="text-right font-medium">{kl.periodeLabel}</dd>
                  <dt className="text-muted-foreground">Siswa aktif</dt>
                  <dd className="text-right font-semibold tabular-nums">{kl.jumlahSiswaAktif} siswa</dd>
                  <dt className="text-muted-foreground">Wali kelas</dt>
                  <dd className="text-right font-medium">{kl.wali ? kl.wali.nama : <span className="text-amber-700">Belum ditetapkan</span>}</dd>
                </dl>
                <div className="mt-auto flex flex-wrap gap-2 pt-2">
                  <Button varian="garis" className="flex-1" onClick={() => void bukaDetail(kl.id)}>
                    <Users className="mr-1.5 size-4" aria-hidden="true" /> Detail &amp; siswa
                  </Button>
                  {data.bisaKelola ? (
                    <Button
                      varian="garis"
                      aria-label={`Ubah kelas ${kl.nama}`}
                      onClick={() => { setPesan(null); setFormKelas({ id: kl.id, nama: kl.nama, tingkat: kl.tingkat, program: kl.program }); }}
                    >
                      <Pencil className="size-4" aria-hidden="true" />
                    </Button>
                  ) : null}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {formKelas ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/50 p-4" role="dialog" aria-modal="true" aria-label={formKelas.id ? "Ubah kelas" : "Tambah kelas"}>
          <form onSubmit={simpanKelas} className="w-full max-w-md space-y-4 rounded-2xl border bg-card p-5 shadow-xl">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold">{formKelas.id ? "Ubah kelas" : "Tambah kelas baru"}</h2>
              <button type="button" onClick={() => setFormKelas(null)} aria-label="Tutup dialog" className="rounded-lg p-1.5 hover:bg-accent"><X className="size-4" /></button>
            </div>
            <label className="block text-sm font-medium">
              Nama kelas
              <input required value={formKelas.nama} onChange={(e) => setFormKelas({ ...formKelas, nama: e.target.value })} placeholder="Contoh: X MPLB 1" className="mt-1 block min-h-10 w-full rounded-lg border bg-background px-3 text-sm font-normal" />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="block text-sm font-medium">
                Tingkat
                <input required value={formKelas.tingkat} onChange={(e) => setFormKelas({ ...formKelas, tingkat: e.target.value })} placeholder="X / XI / XII" className="mt-1 block min-h-10 w-full rounded-lg border bg-background px-3 text-sm font-normal" />
              </label>
              <label className="block text-sm font-medium">
                Jurusan
                <input required value={formKelas.program} onChange={(e) => setFormKelas({ ...formKelas, program: e.target.value })} placeholder="MPLB / TJKT" className="mt-1 block min-h-10 w-full rounded-lg border bg-background px-3 text-sm font-normal" />
              </label>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" varian="garis" onClick={() => setFormKelas(null)}>Batal</Button>
              <Button type="submit" disabled={sibuk}>{sibuk ? "Menyimpan..." : "Simpan"}</Button>
            </div>
          </form>
        </div>
      ) : null}

      {detailId ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/50 p-4" role="dialog" aria-modal="true" aria-label="Detail ruang kelas">
          <div className="max-h-[90dvh] w-full max-w-3xl overflow-y-auto rounded-2xl border bg-card p-5 shadow-xl">
            <div className="mb-4 flex items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold">{detail ? detail.kelas.nama : "Memuat kelas..."}</h2>
                {detail ? (
                  <p className="text-xs text-muted-foreground">
                    Tingkat {detail.kelas.tingkat} · Jurusan {detail.kelas.program}
                    {detail.periode ? ` · ${detail.periode.label}` : ""}
                  </p>
                ) : null}
              </div>
              <button type="button" onClick={() => { setDetailId(null); setDetail(null); setPindah(null); }} aria-label="Tutup detail kelas" className="rounded-lg p-1.5 hover:bg-accent"><X className="size-4" /></button>
            </div>

            {memuatDetail || !detail ? (
              <Memuat label="Memuat anggota kelas..." />
            ) : (
              <div className="space-y-5">
                {detail.bisaKelola && detail.periode ? (
                  <form onSubmit={simpanWali} className="space-y-2 rounded-xl border bg-muted/40 p-4">
                    <p className="text-sm font-semibold">Wali kelas ({detail.periode.label})</p>
                    <p className="text-xs text-muted-foreground">Perubahan hanya berlaku untuk periode ini; histori periode sebelumnya tidak tertimpa.</p>
                    <div className="grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
                      <select value={waliBaru} onChange={(e) => setWaliBaru(e.target.value)} className="min-h-10 rounded-lg border bg-card px-3 text-sm">
                        <option value="">— Belum ditetapkan —</option>
                        {detail.daftarGuru.map((g) => (
                          <option key={g.id} value={g.id}>{g.nama}{g.username ? ` (${g.username})` : ""}</option>
                        ))}
                      </select>
                      <input value={catatanWali} onChange={(e) => setCatatanWali(e.target.value)} placeholder="Catatan penetapan (opsional)" className="min-h-10 rounded-lg border bg-card px-3 text-sm" />
                      <Button type="submit" disabled={sibuk}>Simpan wali</Button>
                    </div>
                  </form>
                ) : (
                  <div className="rounded-xl border bg-muted/40 p-3 text-sm">
                    Wali kelas: <strong>{detail.kelas.wali?.nama ?? "Belum ditetapkan"}</strong>
                  </div>
                )}

                {pindah ? (
                  <form onSubmit={kirimPindah} className="space-y-3 rounded-xl border border-blue-200 bg-blue-50/60 p-4">
                    <p className="text-sm font-semibold">Pindahkan siswa: {pindah.nama}</p>
                    <div className="grid gap-2 sm:grid-cols-2">
                      <select required value={pindah.keKelasId} onChange={(e) => setPindah({ ...pindah, keKelasId: e.target.value })} className="min-h-10 rounded-lg border bg-card px-3 text-sm">
                        <option value="">Pilih kelas tujuan</option>
                        {detail.kelasLain.map((kl) => (
                          <option key={kl.id} value={kl.id}>{kl.nama} ({kl.program})</option>
                        ))}
                      </select>
                      <input required value={pindah.alasan} onChange={(e) => setPindah({ ...pindah, alasan: e.target.value })} placeholder="Alasan perpindahan wajib diisi" className="min-h-10 rounded-lg border bg-card px-3 text-sm" />
                    </div>
                    <div className="flex justify-end gap-2">
                      <Button type="button" varian="garis" onClick={() => setPindah(null)}>Batal</Button>
                      <Button type="submit" disabled={sibuk}>Konfirmasi pindah</Button>
                    </div>
                  </form>
                ) : null}

                <div>
                  <h3 className="mb-2 text-sm font-semibold">Daftar siswa ({detail.siswa.length})</h3>
                  {detail.siswa.length === 0 ? (
                    <p className="text-sm text-muted-foreground">Belum ada siswa terdaftar pada kelas ini.</p>
                  ) : (
                    <div className="max-h-72 overflow-auto rounded-xl border">
                      <table className="w-full text-sm">
                        <thead className="sticky top-0 bg-muted text-left text-xs text-muted-foreground">
                          <tr>
                            <th className="px-3 py-2 font-medium">NIS</th>
                            <th className="px-3 py-2 font-medium">Nama</th>
                            <th className="px-3 py-2 font-medium">Status</th>
                            {detail.bisaKelola ? <th className="px-3 py-2 text-right font-medium">Aksi</th> : null}
                          </tr>
                        </thead>
                        <tbody>
                          {detail.siswa.map((s) => (
                            <tr key={s.id} className="border-t">
                              <td className="px-3 py-2 font-mono text-xs">{s.nis}</td>
                              <td className="px-3 py-2 font-medium">{s.nama}</td>
                              <td className="px-3 py-2"><Badge nada={s.status === "AKTIF" ? "sukses" : "netral"}>{s.status}</Badge></td>
                              {detail.bisaKelola ? (
                                <td className="px-3 py-2 text-right">
                                  <button
                                    type="button"
                                    onClick={() => setPindah({ siswaId: s.id, nama: s.nama, keKelasId: "", alasan: "" })}
                                    className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold hover:bg-accent"
                                  >
                                    <ArrowRightLeft className="size-3.5" aria-hidden="true" /> Pindah
                                  </button>
                                </td>
                              ) : null}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>

                {detail.riwayatPerpindahan.length > 0 ? (
                  <div>
                    <h3 className="mb-2 text-sm font-semibold">Riwayat perpindahan siswa</h3>
                    <ul className="space-y-2 text-xs">
                      {detail.riwayatPerpindahan.map((r) => (
                        <li key={r.id} className="rounded-lg border bg-muted/30 px-3 py-2">
                          <span className="font-semibold">{r.siswaNama}</span> ({r.siswaNis}): {r.dariKelasNama} → <strong>{r.keKelasNama}</strong>
                          <span className="block text-muted-foreground">Alasan: {r.alasan} · oleh {r.olehNama} · {formatTanggalIso(r.pada)} {formatJam(r.pada)}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}

                {detail.riwayatPenugasan.length > 0 ? (
                  <div>
                    <h3 className="mb-2 text-sm font-semibold">Riwayat penugasan kelas</h3>
                    <ul className="space-y-2 text-xs">
                      {detail.riwayatPenugasan.map((r) => (
                        <li key={r.id} className="rounded-lg border bg-muted/30 px-3 py-2">
                          <span className="font-semibold">{r.jenis === "WALI_KELAS" ? "Wali kelas" : `Pengampu ${r.mapelNama ?? ""}`}</span> ({r.aksi}): {r.guruLamaNama ?? "–"} → <strong>{r.guruBaruNama ?? "–"}</strong>
                          <span className="block text-muted-foreground">Oleh {r.olehNama} · {formatTanggalIso(r.pada)} {formatJam(r.pada)}{r.catatan ? ` · ${r.catatan}` : ""}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}
              </div>
            )}
          </div>
        </div>
      ) : null}
    </>
  );
}
