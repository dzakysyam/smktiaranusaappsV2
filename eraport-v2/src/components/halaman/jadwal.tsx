"use client";

import * as React from "react";
import { Download, FileUp, Pencil, Plus, Trash2 } from "lucide-react";
import type { JadwalPelajaran } from "@/lib/store/types";
import { Badge } from "../ui/badge";
import { Button } from "../ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "../ui/card";
import { KepalaHalaman, Kosong, Memuat, PesanGalat, StatusPembaruan } from "../status";
import { GalatApi, panggil, useApi } from "../use-api";

export type DataJadwal = {
  periode: { id: string; label: string } | null;
  isDataUji?: boolean;
  bisaKelola: boolean;
  kelasSaya: string | null;
  kelasTersedia: string[];
  item: JadwalPelajaran[];
};

const HARI_LIST = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"] as const;

export function parseCsvJadwal(teks: string) {
  const hasil: Array<{ kelasNama: string; hari: string; jamMulai: string; jamSelesai: string; mapelNama: string; guruNama: string; ruang: string }> = [];
  let pemisah = "";
  let pertama = true;
  const baris = teks.replace(/^\uFEFF/, "").split(/\r\n?|\n/);
  for (const [i, line] of baris.entries()) {
    if (!line.trim()) continue;
    const cols: string[] = [];
    let nilai = "";
    let dalamKutip = false;
    let ditutup = false;
    const rusak = () => new Error("Tanda petik CSV tidak valid pada baris " + (i + 1) + ".");
    for (let j = 0; j < line.length; j++) {
      const ch = line[j]!;
      if (dalamKutip) {
        if (ch !== '"') nilai += ch;
        else if (line[j + 1] === '"') { nilai += '"'; j++; }
        else { dalamKutip = false; ditutup = true; }
      } else if (ch === pemisah || (!pemisah && (ch === ";" || ch === ","))) {
        pemisah = ch;
        cols.push(nilai.trim());
        nilai = "";
        ditutup = false;
      } else if (ch === '"') {
        if (ditutup || nilai.trim()) throw rusak();
        dalamKutip = true;
      } else {
        if (ditutup && ch.trim()) throw rusak();
        nilai += ch;
      }
    }
    if (dalamKutip) throw rusak();
    cols.push(nilai.trim());
    if (cols.length !== 7) throw new Error("Baris " + (i + 1) + " harus berisi 7 kolom sesuai templat CSV.");
    const [kelasNama, hari, jamMulai, jamSelesai, mapelNama, guruNama, ruang] = cols;
    const judul = pertama && kelasNama!.toLowerCase() === "kelas" && hari!.toLowerCase() === "hari";
    pertama = false;
    if (judul) {
      if (cols.map((x) => x.toLowerCase().replace(/\s+/g, "_")).join(",") !== "kelas,hari,jam_mulai,jam_selesai,mata_pelajaran,guru,ruang") {
        throw new Error("Urutan kolom tidak sesuai templat jadwal.");
      }
      continue;
    }
    hasil.push({ kelasNama: kelasNama!, hari: hari!, jamMulai: jamMulai!, jamSelesai: jamSelesai!, mapelNama: mapelNama!, guruNama: guruNama!, ruang: ruang! });
  }
  return hasil;
}

export function HalamanJadwal() {
  const [kelasFilter, setKelasFilter] = React.useState("");
  const url = kelasFilter ? `/api/v1/jadwal?kelas=${encodeURIComponent(kelasFilter)}` : "/api/v1/jadwal";
  const { data, galat, memuat, diperbarui, gagalSinkron, muatUlang } = useApi<DataJadwal>(url, { intervalMs: 30_000 });

  const [bukaForm, setBukaForm] = React.useState(false);
  const [editId, setEditId] = React.useState<string | null>(null);
  const [kelasNama, setKelasNama] = React.useState("");
  const [hari, setHari] = React.useState<string>("Senin");
  const [jamMulai, setJamMulai] = React.useState("07:00");
  const [jamSelesai, setJamSelesai] = React.useState("08:30");
  const [mapelNama, setMapelNama] = React.useState("");
  const [guruNama, setGuruNama] = React.useState("");
  const [ruang, setRuang] = React.useState("");
  const [kirim, setKirim] = React.useState(false);
  const [pesan, setPesan] = React.useState<{ ok: boolean; teks: string } | null>(null);
  const csvRef = React.useRef<HTMLInputElement | null>(null);

  if (galat) return <PesanGalat galat={galat} coba={() => void muatUlang()} />;
  if (memuat && !data) return <Memuat />;
  if (!data) return null;

  const kelompokHari = HARI_LIST.map((h) => ({
    hari: h,
    rows: data.item.filter((j) => j.hari === h),
  })).filter((g) => g.rows.length > 0);

  async function tambahSatu(e: React.FormEvent) {
    e.preventDefault();
    setKirim(true);
    setPesan(null);
    try {
      await panggil("/api/v1/jadwal", {
        method: editId ? "PATCH" : "POST",
        body: JSON.stringify({
          ...(editId ? { id: editId } : {}),
          kelasNama,
          hari,
          jamMulai,
          jamSelesai,
          mapelNama,
          guruNama,
          ruang,
        }),
      });
      setEditId(null);
      setMapelNama("");
      setRuang("");
      setPesan({ ok: true, teks: editId ? "Jadwal pelajaran berhasil diperbarui" : "Jadwal pelajaran berhasil ditambahkan" });
      await muatUlang(false);
    } catch (err) {
      setPesan({ ok: false, teks: err instanceof GalatApi ? err.message : "Gagal menyimpan jadwal" });
    } finally {
      setKirim(false);
    }
  }

  function mulaiUbah(r: JadwalPelajaran) {
    setEditId(r.id);
    setKelasNama(r.kelasNama);
    setHari(r.hari);
    setJamMulai(r.jamMulai);
    setJamSelesai(r.jamSelesai);
    setMapelNama(r.mapelNama);
    setGuruNama(r.guruNama);
    setRuang(r.ruang ?? "");
    setPesan(null);
    setBukaForm(true);
  }

  async function unggahSpreadsheet(file: File | undefined) {
    if (!file) return;
    setKirim(true);
    setPesan(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/v1/jadwal/impor", {
        method: "POST",
        credentials: "same-origin",
        body: fd,
      });
      const body = (await res.json().catch(() => ({}))) as {
        tersimpan?: number;
        diperbarui?: number;
        total?: number;
        error?: string;
      };
      if (!res.ok) throw new Error(body.error ?? "Gagal mengimpor file jadwal.");
      const baru = body.tersimpan ?? 0;
      const ubah = body.diperbarui ?? 0;
      setPesan({
        ok: true,
        teks: `Impor jadwal selesai: ${baru} baris ditambahkan${ubah > 0 ? `, ${ubah} baris diperbarui` : ""}.`,
      });
      await muatUlang(false);
    } catch (err) {
      setPesan({ ok: false, teks: err instanceof Error ? err.message : "Gagal mengunggah file jadwal" });
    } finally {
      setKirim(false);
    }
  }

  async function hapusItem(id: string) {
    setKirim(true);
    setPesan(null);
    try {
      await panggil(`/api/v1/jadwal?id=${encodeURIComponent(id)}`, { method: "DELETE" });
      setPesan({ ok: true, teks: "Baris jadwal dihapus" });
      await muatUlang(false);
    } catch (err) {
      setPesan({ ok: false, teks: err instanceof GalatApi ? err.message : "Gagal menghapus jadwal" });
    } finally {
      setKirim(false);
    }
  }

  return (
    <>
      <div className="no-print">
        <KepalaHalaman
          judul="Jadwal pelajaran"
          deskripsi={data.periode ? `${data.periode.label} · SMK Tiara Nusa One` : "SMK Tiara Nusa One"}
          aksi={
            <>
              <Button varian="garis" onClick={() => window.print()} disabled={data.item.length === 0}>
                <Download className="mr-1.5 size-4" aria-hidden="true" /> Unduh PDF
              </Button>
              {data.bisaKelola ? (
                <Button onClick={() => { setEditId(null); setBukaForm((v) => !v); }}>
                  <Plus className="mr-1.5 size-4" aria-hidden="true" /> {bukaForm ? "Tutup form" : "Unggah / tambah jadwal"}
                </Button>
              ) : null}
            </>
          }
        >
          {data.isDataUji ? <Badge nada="peringatan">Data Uji</Badge> : null}
        </KepalaHalaman>
        <StatusPembaruan diperbarui={diperbarui} gagalSinkron={gagalSinkron} onMuatUlang={() => void muatUlang(false)} />

        {pesan ? (
          <p
            role={pesan.ok ? "status" : "alert"}
            className={`mb-4 rounded-xl border px-3.5 py-2.5 text-sm ${pesan.ok ? "border-green-200 bg-green-50 text-green-900" : "border-red-200 bg-red-50 text-red-900"}`}
          >
            {pesan.teks}
          </p>
        ) : null}

        {data.bisaKelola && bukaForm ? (
          <Card className="mb-5">
            <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
              <CardTitle>{editId ? "Ubah jadwal pelajaran" : "Tambah atau unggah jadwal pelajaran"}</CardTitle>
              <div className="flex flex-wrap gap-2">
                <input
                  ref={csvRef}
                  type="file"
                  accept=".xlsx,.csv,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                  className="hidden"
                  onChange={(e) => {
                    void unggahSpreadsheet(e.target.files?.[0]);
                    e.target.value = "";
                  }}
                />
                <a
                  href="/api/v1/jadwal/template?format=xlsx"
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-primary px-3 text-xs font-semibold text-primary-foreground transition-colors hover:bg-zinc-800"
                >
                  <Download className="size-3.5" aria-hidden="true" /> Template Excel (.xlsx)
                </a>
                <a
                  href="/api/v1/jadwal/template?format=csv"
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-input bg-card px-3 text-xs font-semibold text-foreground transition-colors hover:bg-accent"
                >
                  <Download className="size-3.5" aria-hidden="true" /> Template CSV
                </a>
                <Button varian="garis" type="button" disabled={kirim} onClick={() => csvRef.current?.click()} className="min-h-9 px-3 text-xs">
                  <FileUp className="mr-1.5 size-3.5" aria-hidden="true" /> Impor Excel / CSV
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              <form onSubmit={tambahSatu} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <label htmlFor="jdw-kelas" className="text-xs text-muted-foreground">
                  Kelas
                  <input
                    id="jdw-kelas"
                    name="kelasNama"
                    required
                    value={kelasNama}
                    onChange={(e) => setKelasNama(e.target.value)}
                    placeholder="Contoh: X TKJ 1"
                    className="mt-1 block min-h-10 w-full rounded-lg border bg-card px-3 text-sm text-foreground"
                  />
                </label>
                <label htmlFor="jdw-hari" className="text-xs text-muted-foreground">
                  Hari
                  <select
                    id="jdw-hari"
                    name="hari"
                    value={hari}
                    onChange={(e) => setHari(e.target.value)}
                    className="mt-1 block min-h-10 w-full rounded-lg border bg-card px-3 text-sm text-foreground"
                  >
                    {HARI_LIST.map((h) => (
                      <option key={h} value={h}>{h}</option>
                    ))}
                  </select>
                </label>
                <label htmlFor="jdw-mulai" className="text-xs text-muted-foreground">
                  Jam mulai
                  <input
                    id="jdw-mulai"
                    name="jamMulai"
                    required
                    type="time"
                    value={jamMulai}
                    onChange={(e) => setJamMulai(e.target.value)}
                    className="mt-1 block min-h-10 w-full rounded-lg border bg-card px-3 text-sm text-foreground"
                  />
                </label>
                <label htmlFor="jdw-selesai" className="text-xs text-muted-foreground">
                  Jam selesai
                  <input
                    id="jdw-selesai"
                    name="jamSelesai"
                    required
                    type="time"
                    value={jamSelesai}
                    onChange={(e) => setJamSelesai(e.target.value)}
                    className="mt-1 block min-h-10 w-full rounded-lg border bg-card px-3 text-sm text-foreground"
                  />
                </label>
                <label htmlFor="jdw-mapel" className="text-xs text-muted-foreground">
                  Mata pelajaran
                  <input
                    id="jdw-mapel"
                    name="mapelNama"
                    required
                    value={mapelNama}
                    onChange={(e) => setMapelNama(e.target.value)}
                    placeholder="Contoh: Matematika"
                    className="mt-1 block min-h-10 w-full rounded-lg border bg-card px-3 text-sm text-foreground"
                  />
                </label>
                <label htmlFor="jdw-guru" className="text-xs text-muted-foreground">
                  Guru pengampu
                  <input
                    id="jdw-guru"
                    name="guruNama"
                    value={guruNama}
                    onChange={(e) => setGuruNama(e.target.value)}
                    placeholder="Kosongkan untuk nama Anda"
                    className="mt-1 block min-h-10 w-full rounded-lg border bg-card px-3 text-sm text-foreground"
                  />
                </label>
                <label htmlFor="jdw-ruang" className="text-xs text-muted-foreground">
                  Ruangan (opsional)
                  <input
                    id="jdw-ruang"
                    name="ruang"
                    value={ruang}
                    onChange={(e) => setRuang(e.target.value)}
                    placeholder="Contoh: Lab 1 / R.102"
                    className="mt-1 block min-h-10 w-full rounded-lg border bg-card px-3 text-sm text-foreground"
                  />
                </label>
                <div className="flex items-end gap-2">
                  <Button type="submit" disabled={kirim} className="flex-1">
                    {kirim ? "Menyimpan…" : editId ? "Simpan perubahan" : "Simpan jadwal"}
                  </Button>
                  {editId ? (
                    <Button type="button" varian="garis" onClick={() => { setEditId(null); setBukaForm(false); }}>
                      Batal
                    </Button>
                  ) : null}
                </div>
              </form>
            </CardContent>
          </Card>
        ) : null}

        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <label htmlFor="jdw-filter-kelas" className="text-xs text-muted-foreground">
            Filter kelas
            <select
              id="jdw-filter-kelas"
              name="filterKelas"
              value={kelasFilter}
              onChange={(e) => setKelasFilter(e.target.value)}
              className="mt-1 block min-h-10 rounded-lg border bg-card px-3 text-sm text-foreground"
            >
              <option value="">Semua kelas</option>
              {data.kelasTersedia.map((k) => (
                <option key={k} value={k}>{k}</option>
              ))}
            </select>
          </label>
        </div>
      </div>

      {/* Header cetak PDF */}
      <div className="hidden print:mb-4 print:block print:border-b print:pb-3">
        <p className="text-xs font-semibold tracking-wider uppercase">SMK TIARA NUSA ONE</p>
        <h2 className="text-lg font-bold">Jadwal Pelajaran {kelasFilter ? `Kelas ${kelasFilter}` : "Semua Kelas"}</h2>
        {data.periode ? <p className="text-xs">{data.periode.label}</p> : null}
      </div>

      {kelompokHari.length === 0 ? (
        <Kosong judul="Belum ada jadwal pelajaran">
          {data.bisaKelola
            ? "Klik tombol 'Unggah / tambah jadwal' di atas untuk memasukkan jadwal pelajaran secara manual atau lewat file Excel (.xlsx) / CSV."
            : "Jadwal pelajaran belum diunggah oleh guru atau operator sekolah."}
        </Kosong>
      ) : (
        <div className="space-y-4">
          {kelompokHari.map((g) => (
            <div key={g.hari} className="overflow-hidden rounded-2xl border bg-card">
              <div className="border-b bg-muted/60 px-4 py-2.5">
                <h2 className="text-sm font-semibold">{g.hari}</h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[560px] text-sm">
                  <thead>
                    <tr className="border-b text-left text-xs text-muted-foreground">
                      <th className="px-4 py-2.5 font-medium">Waktu</th>
                      <th className="px-3 py-2.5 font-medium">Kelas</th>
                      <th className="px-3 py-2.5 font-medium">Mata pelajaran</th>
                      <th className="px-3 py-2.5 font-medium">Guru pengampu</th>
                      <th className="px-3 py-2.5 font-medium">Ruang</th>
                      {data.bisaKelola ? <th className="no-print px-3 py-2.5 text-right font-medium">Aksi</th> : null}
                    </tr>
                  </thead>
                  <tbody>
                    {g.rows.map((r) => (
                      <tr key={r.id} className="border-b last:border-0">
                        <td className="px-4 py-2.5 font-medium tabular-nums">
                          {r.jamMulai} – {r.jamSelesai}
                        </td>
                        <td className="px-3 py-2.5">{r.kelasNama}</td>
                        <td className="px-3 py-2.5 font-semibold">{r.mapelNama}</td>
                        <td className="px-3 py-2.5 text-muted-foreground">{r.guruNama}</td>
                        <td className="px-3 py-2.5 text-muted-foreground">{r.ruang || "–"}</td>
                        {data.bisaKelola ? (
                          <td className="no-print px-3 py-2.5 text-right">
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                disabled={kirim}
                                onClick={() => mulaiUbah(r)}
                                aria-label={`Ubah jadwal ${r.mapelNama}`}
                                className="inline-flex size-8 items-center justify-center rounded-lg text-zinc-600 transition-colors hover:bg-muted"
                              >
                                <Pencil className="size-4" aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                disabled={kirim}
                                onClick={() => void hapusItem(r.id)}
                                aria-label={`Hapus jadwal ${r.mapelNama}`}
                                className="inline-flex size-8 items-center justify-center rounded-lg text-red-500 transition-colors hover:bg-red-500/10"
                              >
                                <Trash2 className="size-4" aria-hidden="true" />
                              </button>
                            </div>
                          </td>
                        ) : null}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ))}
        </div>
      )}
    </>
  );
}
