"use client";

import * as React from "react";
import { ArrowRightLeft, Download, FileSpreadsheet, FileUp, Pencil, Plus, Search, UserCheck, UserPlus, Users, UserX, X } from "lucide-react";
import { formatJam, formatTanggalIso } from "@/domain/kalender";
import { LABEL_STATUS_RAPOR, type StatusRapor } from "@/domain/rapor";
import type { daftarRuangKelas, detailRuangKelas } from "@/lib/layanan";
import type { BarisPratinjauSiswa } from "@/app/api/v1/siswa/impor/route";
import { Badge } from "../ui/badge";
import { Button } from "../ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "../ui/card";
import { KepalaHalaman, Kosong, Memuat, PesanGalat, StatusPembaruan } from "../status";
import { GalatApi, panggil, useApi } from "../use-api";

type DataDaftar = Awaited<ReturnType<typeof daftarRuangKelas>>;
type DataDetail = Awaited<ReturnType<typeof detailRuangKelas>>;
type ItemKelas = DataDaftar["kelas"][number];

type HasilPratinjauImpor = {
  mode: "preview";
  ringkasan: { total: number; valid: number; baru: number; perbarui: number; galat: number; kelasBaru: number };
  baris: BarisPratinjauSiswa[];
  totalBarisDitampilkan: number;
  galat: { barisKe: number; nis: string; alasan: string }[];
};

type HasilCommitImpor = {
  mode: "commit";
  hasil: { dipetakan: number; ditambah: number; diperbarui: number; duplikat: number; ditolak: number; kelasBaru: number };
};

const LABEL_STATUS_SISWA: Record<"AKTIF" | "NONAKTIF" | "PINDAH", string> = {
  AKTIF: "Aktif",
  NONAKTIF: "Nonaktif",
  PINDAH: "Pindah",
};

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

  // State Impor Massal Siswa (XLSX / CSV) & Tambah Cepat
  const [fileImpor, setFileImpor] = React.useState<File | null>(null);
  const [defaultKelasImpor, setDefaultKelasImpor] = React.useState("");
  const [pratinjauImpor, setPratinjauImpor] = React.useState<HasilPratinjauImpor | null>(null);
  const [sibukImpor, setSibukImpor] = React.useState(false);
  const fileInputRef = React.useRef<HTMLInputElement | null>(null);

  const [bukaTambahCepat, setBukaTambahCepat] = React.useState(false);
  const [cepatNis, setCepatNis] = React.useState("");
  const [cepatNama, setCepatNama] = React.useState("");
  const [cepatKelas, setCepatKelas] = React.useState("");
  const [cepatStatus, setCepatStatus] = React.useState<"AKTIF" | "NONAKTIF">("AKTIF");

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

  async function ubahStatusAktifSiswa(siswaId: string, nama: string, statusSaatIni: "AKTIF" | "NONAKTIF" | "PINDAH") {
    if (!detail) return;
    const statusBaru = statusSaatIni === "AKTIF" ? "NONAKTIF" : "AKTIF";
    setSibuk(true);
    setPesan(null);
    try {
      await panggil(`/api/v1/kelas/${encodeURIComponent(detail.kelas.id)}`, {
        method: "PATCH",
        body: JSON.stringify({
          aksi: "ubah_status_siswa",
          siswaId,
          status: statusBaru,
        }),
      });
      setPesan({
        ok: true,
        teks: `Status ${nama} berhasil diubah menjadi ${LABEL_STATUS_SISWA[statusBaru]}.`,
      });
      await muatUlang(false);
      await bukaDetail(detail.kelas.id);
    } catch (err) {
      setPesan({ ok: false, teks: err instanceof GalatApi ? err.message : "Gagal mengubah status siswa." });
    } finally {
      setSibuk(false);
    }
  }

  async function jalankanImporSiswa(mode: "preview" | "commit") {
    if (!fileImpor) {
      setPesan({ ok: false, teks: "Pilih file Excel (.xlsx) atau CSV terlebih dahulu." });
      return;
    }
    setSibukImpor(true);
    setPesan(null);
    try {
      const fd = new FormData();
      fd.append("file", fileImpor);
      fd.append("mode", mode);
      if (defaultKelasImpor) fd.append("kelasId", defaultKelasImpor);
      const res = await fetch("/api/v1/siswa/impor", {
        method: "POST",
        credentials: "same-origin",
        body: fd,
      });
      const body = (await res.json().catch(() => ({}))) as (HasilPratinjauImpor | HasilCommitImpor) & { error?: string };
      if (!res.ok) throw new GalatApi(res.status, body.error ?? "Gagal memproses file impor siswa.");

      if (mode === "preview") {
        setPratinjauImpor(body as HasilPratinjauImpor);
      } else {
        const c = body as HasilCommitImpor;
        setPratinjauImpor(null);
        setFileImpor(null);
        if (fileInputRef.current) fileInputRef.current.value = "";
        setPesan({
          ok: true,
          teks: `Impor massal selesai: ${c.hasil.ditambah} siswa ditambah, ${c.hasil.diperbarui} diperbarui${c.hasil.kelasBaru > 0 ? `, ${c.hasil.kelasBaru} kelas baru dibuat` : ""}.`,
        });
        await muatUlang(false);
        if (detailId) await bukaDetail(detailId);
      }
    } catch (err) {
      setPesan({ ok: false, teks: err instanceof Error ? err.message : "Gagal mengimpor siswa." });
    } finally {
      setSibukImpor(false);
    }
  }

  async function kirimTambahCepat(e: React.FormEvent) {
    e.preventDefault();
    setSibukImpor(true);
    setPesan(null);
    try {
      const res = await panggil<HasilCommitImpor>("/api/v1/siswa/impor", {
        method: "POST",
        body: JSON.stringify({
          mode: "commit",
          items: [
            {
              nis: cepatNis.trim(),
              nama: cepatNama.trim(),
              kelas: cepatKelas.trim(),
              status: cepatStatus,
            },
          ],
        }),
      });
      setCepatNis("");
      setCepatNama("");
      setPesan({
        ok: true,
        teks:
          res.hasil.ditambah > 0
            ? "Siswa baru berhasil ditambahkan ke kelas."
            : "Data siswa berhasil diperbarui.",
      });
      await muatUlang(false);
      if (detailId) await bukaDetail(detailId);
    } catch (err) {
      setPesan({ ok: false, teks: err instanceof GalatApi ? err.message : "Gagal menambahkan siswa." });
    } finally {
      setSibukImpor(false);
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

      {data.bisaKelola ? (
        <Card className="mb-5">
          <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3 pb-3">
            <div>
              <CardTitle className="flex items-center gap-2 text-base">
                <FileSpreadsheet className="size-4 text-emerald-600" aria-hidden="true" />
                <span>Impor Massal Siswa (Excel .xlsx / CSV — Direkomendasikan)</span>
              </CardTitle>
              <p className="mt-1 text-xs text-muted-foreground">
                Unggah data siswa per kelas atau seluruh sekolah sekaligus. Format Excel (.xlsx) menjaga angka nol di awal NIS tetap utuh.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <a
                href="/api/v1/siswa/template?format=xlsx"
                className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-primary px-3 text-xs font-semibold text-primary-foreground transition-colors hover:bg-zinc-800"
              >
                <Download className="size-3.5" aria-hidden="true" /> Unduh Template Excel (.xlsx)
              </a>
              <a
                href="/api/v1/siswa/template?format=csv"
                className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-input bg-card px-3 text-xs font-semibold text-foreground transition-colors hover:bg-accent"
              >
                <Download className="size-3.5" aria-hidden="true" /> Unduh Template CSV
              </a>
              <Button
                varian="garis"
                ukuran="sm"
                onClick={() => setBukaTambahCepat((v) => !v)}
              >
                <UserPlus className="size-3.5" aria-hidden="true" />
                <span>{bukaTambahCepat ? "Tutup Tambah 1 Siswa" : "Tambah 1 Siswa"}</span>
              </Button>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-3 md:grid-cols-[1fr_220px_auto] md:items-end">
              <label className="block text-xs text-muted-foreground">
                Pilih file siswa (.xlsx atau .csv)
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".xlsx,.csv,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                  onChange={(e) => {
                    setFileImpor(e.target.files?.[0] ?? null);
                    setPratinjauImpor(null);
                  }}
                  className="mt-1 block min-h-10 w-full rounded-lg border bg-background px-3 py-1.5 text-sm text-foreground file:mr-3 file:rounded-md file:border-0 file:bg-muted file:px-2.5 file:py-1 file:text-xs file:font-semibold"
                />
              </label>
              <label className="block text-xs text-muted-foreground">
                Kelas bawaan (bila kolom Kelas kosong)
                <select
                  value={defaultKelasImpor}
                  onChange={(e) => {
                    setDefaultKelasImpor(e.target.value);
                    setPratinjauImpor(null);
                  }}
                  className="mt-1 block min-h-10 w-full rounded-lg border bg-background px-3 text-sm text-foreground"
                >
                  <option value="">Ikuti kolom Kelas di file</option>
                  {data.kelas.map((kl) => (
                    <option key={kl.id} value={kl.id}>{kl.nama} ({kl.program})</option>
                  ))}
                </select>
              </label>
              <div className="flex flex-wrap gap-2">
                <Button
                  varian="garis"
                  disabled={!fileImpor || sibukImpor}
                  onClick={() => void jalankanImporSiswa("preview")}
                  className="min-h-10"
                >
                  <FileUp className="size-4" aria-hidden="true" />
                  <span>{sibukImpor ? "Memeriksa…" : "Pratinjau & Validasi"}</span>
                </Button>
                {pratinjauImpor && pratinjauImpor.ringkasan.valid > 0 ? (
                  <Button
                    disabled={sibukImpor}
                    onClick={() => void jalankanImporSiswa("commit")}
                    className="min-h-10"
                  >
                    {sibukImpor ? "Menyimpan…" : `Simpan Impor Massal (${pratinjauImpor.ringkasan.valid})`}
                  </Button>
                ) : null}
              </div>
            </div>

            {pratinjauImpor ? (
              <div className="space-y-3 rounded-xl border bg-muted/30 p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <Badge nada="info">Total: {pratinjauImpor.ringkasan.total}</Badge>
                    <Badge nada="sukses">Baru: {pratinjauImpor.ringkasan.baru}</Badge>
                    <Badge nada="netral">Perbarui: {pratinjauImpor.ringkasan.perbarui}</Badge>
                    {pratinjauImpor.ringkasan.kelasBaru > 0 ? (
                      <Badge nada="peringatan">Kelas baru otomatis: {pratinjauImpor.ringkasan.kelasBaru}</Badge>
                    ) : null}
                    {pratinjauImpor.ringkasan.galat > 0 ? (
                      <Badge nada="bahaya">Galat: {pratinjauImpor.ringkasan.galat}</Badge>
                    ) : null}
                  </div>
                  <button
                    type="button"
                    onClick={() => setPratinjauImpor(null)}
                    className="text-xs font-medium text-muted-foreground hover:text-foreground"
                  >
                    Tutup pratinjau
                  </button>
                </div>

                <div className="max-h-60 overflow-auto rounded-lg border bg-card">
                  <table className="w-full text-xs">
                    <thead className="sticky top-0 bg-muted text-left text-muted-foreground">
                      <tr>
                        <th className="px-2.5 py-2 font-medium">Baris</th>
                        <th className="px-2.5 py-2 font-medium">NIS</th>
                        <th className="px-2.5 py-2 font-medium">Nama Lengkap</th>
                        <th className="px-2.5 py-2 font-medium">Kelas</th>
                        <th className="px-2.5 py-2 font-medium">Status</th>
                        <th className="px-2.5 py-2 font-medium">Validasi</th>
                      </tr>
                    </thead>
                    <tbody>
                      {pratinjauImpor.baris.slice(0, 50).map((b) => (
                        <tr key={`${b.barisKe}-${b.nis}`} className="border-t">
                          <td className="px-2.5 py-1.5 tabular-nums text-muted-foreground">{b.barisKe}</td>
                          <td className="px-2.5 py-1.5 font-mono">{b.nis || "–"}</td>
                          <td className="px-2.5 py-1.5 font-medium">{b.nama || "–"}</td>
                          <td className="px-2.5 py-1.5">
                            {b.kelas || "–"}
                            {b.kelasBaru ? <span className="ml-1 text-[10px] text-amber-700">(kelas baru)</span> : null}
                          </td>
                          <td className="px-2.5 py-1.5">{LABEL_STATUS_SISWA[b.status]}</td>
                          <td className="px-2.5 py-1.5">
                            {b.aksi === "GALAT" ? (
                              <span className="font-medium text-red-700">{b.galat}</span>
                            ) : (
                              <Badge nada={b.aksi === "BARU" ? "sukses" : "info"}>
                                {b.aksi === "BARU" ? "Baru" : "Perbarui"}
                              </Badge>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {pratinjauImpor.baris.length > 50 ? (
                  <p className="text-[11px] text-muted-foreground">
                    Menampilkan 50 baris pertama dari {pratinjauImpor.ringkasan.total} baris yang terdeteksi.
                  </p>
                ) : null}
              </div>
            ) : null}

            {bukaTambahCepat ? (
              <form onSubmit={kirimTambahCepat} className="grid gap-3 rounded-xl border bg-muted/30 p-3.5 sm:grid-cols-2 lg:grid-cols-[150px_1fr_180px_130px_auto] lg:items-end">
                <label className="block text-xs text-muted-foreground">
                  NIS
                  <input
                    required
                    value={cepatNis}
                    onChange={(e) => setCepatNis(e.target.value)}
                    placeholder="Contoh: 24001"
                    className="mt-1 block min-h-10 w-full rounded-lg border bg-card px-3 text-sm text-foreground"
                  />
                </label>
                <label className="block text-xs text-muted-foreground">
                  Nama Lengkap
                  <input
                    required
                    value={cepatNama}
                    onChange={(e) => setCepatNama(e.target.value)}
                    placeholder="Nama lengkap siswa"
                    className="mt-1 block min-h-10 w-full rounded-lg border bg-card px-3 text-sm text-foreground"
                  />
                </label>
                <label className="block text-xs text-muted-foreground">
                  Kelas
                  <input
                    required
                    list="daftar-kelas-cepat"
                    value={cepatKelas}
                    onChange={(e) => setCepatKelas(e.target.value)}
                    placeholder="Pilih atau ketik kelas"
                    className="mt-1 block min-h-10 w-full rounded-lg border bg-card px-3 text-sm text-foreground"
                  />
                  <datalist id="daftar-kelas-cepat">
                    {data.kelas.map((kl) => (
                      <option key={kl.id} value={kl.nama} />
                    ))}
                  </datalist>
                </label>
                <label className="block text-xs text-muted-foreground">
                  Status
                  <select
                    value={cepatStatus}
                    onChange={(e) => setCepatStatus(e.target.value === "NONAKTIF" ? "NONAKTIF" : "AKTIF")}
                    className="mt-1 block min-h-10 w-full rounded-lg border bg-card px-3 text-sm text-foreground"
                  >
                    <option value="AKTIF">Aktif</option>
                    <option value="NONAKTIF">Nonaktif</option>
                  </select>
                </label>
                <Button type="submit" disabled={sibukImpor} className="min-h-10">
                  {sibukImpor ? "Menyimpan…" : "Simpan Siswa"}
                </Button>
              </form>
            ) : null}
          </CardContent>
        </Card>
      ) : null}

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
                  <dd className="text-right font-semibold tabular-nums">
                    {kl.jumlahSiswaAktif} siswa
                    {kl.jumlahSiswaTotal > kl.jumlahSiswaAktif ? (
                      <span className="ml-1 font-normal text-muted-foreground">({kl.jumlahSiswaTotal - kl.jumlahSiswaAktif} nonaktif)</span>
                    ) : null}
                  </dd>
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
                              <td className="px-3 py-2">
                                <Badge nada={s.status === "AKTIF" ? "sukses" : s.status === "PINDAH" ? "peringatan" : "netral"}>
                                  {LABEL_STATUS_SISWA[s.status]}
                                </Badge>
                              </td>
                              {detail.bisaKelola ? (
                                <td className="px-3 py-2 text-right">
                                  <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                                    <button
                                      type="button"
                                      disabled={sibuk}
                                      onClick={() => void ubahStatusAktifSiswa(s.id, s.nama, s.status)}
                                      className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors disabled:opacity-50 ${
                                        s.status === "AKTIF"
                                          ? "border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100"
                                          : "border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
                                      }`}
                                    >
                                      {s.status === "AKTIF" ? (
                                        <>
                                          <UserX className="size-3.5" aria-hidden="true" /> Nonaktifkan
                                        </>
                                      ) : (
                                        <>
                                          <UserCheck className="size-3.5" aria-hidden="true" /> Aktifkan
                                        </>
                                      )}
                                    </button>
                                    <button
                                      type="button"
                                      disabled={sibuk}
                                      onClick={() => setPindah({ siswaId: s.id, nama: s.nama, keKelasId: "", alasan: "" })}
                                      className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold hover:bg-accent disabled:opacity-50"
                                    >
                                      <ArrowRightLeft className="size-3.5" aria-hidden="true" /> Pindah
                                    </button>
                                  </div>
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
