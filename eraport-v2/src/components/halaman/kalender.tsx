"use client";

/**
 * Kalender akademik (id-ID, Asia/Jakarta, Senin di awal minggu).
 * - Pemilih cepat Bulan & Tahun agar navigasi tidak perlu klik panah satu per satu.
 * - Admin IT & Kepala Sekolah (izin `kalender:kelola`) dapat menambah, mengubah, dan menghapus agenda.
 */
import * as React from "react";
import { ChevronLeft, ChevronRight, Pencil, Plus, Trash2, X } from "lucide-react";
import {
  agendaPadaTanggal,
  formatRentang,
  formatTanggal,
  geserBulan,
  kisiBulan,
  KATEGORI_AGENDA,
  LABEL_KATEGORI_AGENDA,
  NAMA_BULAN,
  NAMA_HARI_PENDEK,
  type Agenda,
  type KategoriAgenda,
} from "@/domain/kalender";
import type { kalender } from "@/lib/layanan";
import { cn } from "@/lib/utils";
import { KepalaHalaman, Memuat, PesanGalat } from "../status";
import { useApi } from "../use-api";

type Data = Awaited<ReturnType<typeof kalender>>;

const WARNA: Record<KategoriAgenda, string> = {
  UJIAN: "bg-red-600",
  TENGGAT_NILAI: "bg-amber-500",
  REVIEW_RAPOR: "bg-blue-600",
  PEMBAGIAN_RAPOR: "bg-green-600",
  REMEDIAL_SUSULAN: "bg-violet-600",
  LAINNYA: "bg-zinc-500",
};

function KartuSobek({ tanggal }: { tanggal: string }) {
  const [y, m, d] = tanggal.split("-").map(Number);
  const hari = formatTanggal(tanggal, { weekday: "long" });
  return (
    <div className="overflow-hidden rounded-2xl border bg-card shadow-sm" aria-hidden="true">
      <div className="flex justify-center gap-6 bg-zinc-900 py-2">
        {[0, 1, 2].map((i) => <span key={i} className="size-2.5 rounded-full bg-zinc-600" />)}
      </div>
      <div className="px-4 pt-3 pb-4 text-center">
        <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">{NAMA_BULAN[(m ?? 1) - 1]} {y}</p>
        <p className="text-6xl leading-none font-bold tabular-nums">{d}</p>
        <p className="mt-1 text-sm text-muted-foreground capitalize">{hari}</p>
      </div>
      <div className="h-2 border-t border-dashed" />
    </div>
  );
}

function DaftarAgenda({
  agenda,
  onPilih,
  pilihan,
  bisaKelola,
  onUbah,
  onHapus,
  sibukHapus,
}: {
  agenda: Agenda[];
  onPilih: (a: Agenda) => void;
  pilihan: Agenda | null;
  bisaKelola: boolean;
  onUbah: (a: Agenda) => void;
  onHapus: (a: Agenda) => void;
  sibukHapus: string | null;
}) {
  if (agenda.length === 0) return <p className="text-sm text-muted-foreground">Tidak ada agenda.</p>;
  return (
    <ul className="space-y-2">
      {agenda.map((a) => (
        <li key={a.id}>
          <button
            type="button"
            onClick={() => onPilih(a)}
            aria-expanded={pilihan?.id === a.id}
            className={cn("flex w-full items-start gap-3 rounded-xl border bg-card p-3 text-left hover:border-zinc-400", pilihan?.id === a.id && "border-zinc-900")}
          >
            <span className={cn("mt-1.5 size-2.5 shrink-0 rounded-full", WARNA[a.kategori])} aria-hidden="true" />
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold">{a.judul}</span>
              <span className="block text-xs text-muted-foreground">{LABEL_KATEGORI_AGENDA[a.kategori]} · {formatRentang(a.mulai, a.selesai)}</span>
            </span>
          </button>
          {pilihan?.id === a.id ? (
            <div className="mt-1 rounded-xl border bg-muted/40 p-3 text-sm">
              {a.keterangan ? <p>{a.keterangan}</p> : null}
              <p className="mt-1 text-xs text-muted-foreground">Sumber: {a.sumber}</p>
              {bisaKelola ? (
                <div className="mt-2.5 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => onUbah(a)}
                    className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border bg-card px-3 text-xs font-semibold hover:bg-muted"
                  >
                    <Pencil className="size-3.5" aria-hidden="true" />
                    Ubah
                  </button>
                  <button
                    type="button"
                    disabled={sibukHapus === a.id}
                    onClick={() => onHapus(a)}
                    className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3 text-xs font-semibold text-red-700 hover:bg-red-100 disabled:opacity-50"
                  >
                    <Trash2 className="size-3.5" aria-hidden="true" />
                    {sibukHapus === a.id ? "Menghapus…" : "Hapus"}
                  </button>
                </div>
              ) : null}
            </div>
          ) : null}
        </li>
      ))}
    </ul>
  );
}

export function HalamanKalender() {
  const [bulanTahun, setBulanTahun] = React.useState<{ tahun: number; bulan: number } | null>(null);
  const [kategori, setKategori] = React.useState<KategoriAgenda | "">("");
  const [mode, setMode] = React.useState<"bulan" | "daftar">("bulan");
  const [tanggal, setTanggal] = React.useState<string | null>(null);
  const [pilihan, setPilihan] = React.useState<Agenda | null>(null);

  const [formTerbuka, setFormTerbuka] = React.useState(false);
  const [editId, setEditId] = React.useState<string | null>(null);
  const [judul, setJudul] = React.useState("");
  const [katForm, setKatForm] = React.useState<KategoriAgenda>("UJIAN");
  const [mulai, setMulai] = React.useState("");
  const [selesai, setSelesai] = React.useState("");
  const [keterangan, setKeterangan] = React.useState("");
  const [menyimpan, setMenyimpan] = React.useState(false);
  const [sibukHapus, setSibukHapus] = React.useState<string | null>(null);
  const [pesanForm, setPesanForm] = React.useState<{ jenis: "ok" | "galat"; teks: string } | null>(null);

  const q = new URLSearchParams({ ...(bulanTahun ? { tahun: String(bulanTahun.tahun), bulan: String(bulanTahun.bulan) } : {}), ...(kategori ? { kategori } : {}) });
  const { data, galat, memuat, muatUlang } = useApi<Data>(`/api/v1/kalender?${q}`);

  if (galat) return <PesanGalat galat={galat} coba={() => void muatUlang()} />;
  if (!data) return <Memuat />;

  const { tahun, bulan, hariIni, bisaKelola } = data;
  const kisi = kisiBulan(tahun, bulan);
  const terpilih = tanggal ?? (hariIni.startsWith(`${tahun}-${String(bulan).padStart(2, "0")}`) ? hariIni : `${tahun}-${String(bulan).padStart(2, "0")}-01`);
  const agendaHari = agendaPadaTanggal(data.agenda, terpilih);
  const daftarTahun = Array.from({ length: 7 }, (_, i) => tahun - 3 + i);

  const pilihBulanTahun = (t: number, b: number) => {
    setBulanTahun({ tahun: t, bulan: b });
    setTanggal(null);
    setPilihan(null);
  };
  const geser = (delta: number) => {
    const baru = geserBulan(tahun, bulan, delta);
    pilihBulanTahun(baru.tahun, baru.bulan);
  };

  const bukaTambah = () => {
    setEditId(null);
    setJudul("");
    setKatForm("UJIAN");
    setMulai(terpilih);
    setSelesai(terpilih);
    setKeterangan("");
    setPesanForm(null);
    setFormTerbuka(true);
  };

  const bukaUbah = (a: Agenda) => {
    setEditId(a.id);
    setJudul(a.judul);
    setKatForm(a.kategori);
    setMulai(a.mulai);
    setSelesai(a.selesai);
    setKeterangan(a.keterangan ?? "");
    setPesanForm(null);
    setFormTerbuka(true);
  };

  const simpanAgenda = async (e: React.FormEvent) => {
    e.preventDefault();
    setMenyimpan(true);
    setPesanForm(null);
    try {
      const res = await fetch("/api/v1/kalender", {
        method: editId ? "PATCH" : "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          ...(editId ? { id: editId } : {}),
          judul,
          kategori: katForm,
          mulai,
          selesai: selesai || mulai,
          keterangan: keterangan.trim() || null,
        }),
      });
      const body = (await res.json().catch(() => null)) as { error?: string } | null;
      if (!res.ok) {
        setPesanForm({ jenis: "galat", teks: body?.error ?? "Gagal menyimpan agenda." });
        return;
      }
      const [yMulai, mMulai] = mulai.split("-").map(Number);
      if (yMulai && mMulai && (yMulai !== tahun || mMulai !== bulan)) {
        setBulanTahun({ tahun: yMulai, bulan: mMulai });
      }
      setTanggal(mulai);
      setFormTerbuka(false);
      setPilihan(null);
      setPesanForm({ jenis: "ok", teks: editId ? "Agenda berhasil diperbarui." : "Agenda berhasil ditambahkan." });
      await muatUlang(false);
    } finally {
      setMenyimpan(false);
    }
  };

  const hapusAgenda = async (a: Agenda) => {
    if (!window.confirm(`Hapus agenda "${a.judul}"?`)) return;
    setSibukHapus(a.id);
    setPesanForm(null);
    try {
      const res = await fetch(`/api/v1/kalender?id=${encodeURIComponent(a.id)}`, { method: "DELETE" });
      const body = (await res.json().catch(() => null)) as { error?: string } | null;
      if (!res.ok) {
        setPesanForm({ jenis: "galat", teks: body?.error ?? "Gagal menghapus agenda." });
        return;
      }
      setPilihan(null);
      setPesanForm({ jenis: "ok", teks: "Agenda berhasil dihapus." });
      await muatUlang(false);
    } finally {
      setSibukHapus(null);
    }
  };

  return (
    <>
      <KepalaHalaman
        judul="Kalender akademik"
        deskripsi="Agenda dari kalender akademik sekolah: ujian, tenggat nilai, review dan pembagian rapor, remedial/susulan."
        aksi={
          bisaKelola ? (
            <button
              type="button"
              onClick={bukaTambah}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-zinc-900 px-4 text-sm font-semibold text-white hover:bg-zinc-800"
            >
              <Plus className="size-4" aria-hidden="true" />
              Tambah agenda
            </button>
          ) : null
        }
      />

      {pesanForm ? (
        <div
          role="status"
          className={cn(
            "mb-4 rounded-xl border px-4 py-2.5 text-sm",
            pesanForm.jenis === "galat"
              ? "border-red-200 bg-red-50 text-red-800"
              : "border-emerald-200 bg-emerald-50 text-emerald-900",
          )}
        >
          {pesanForm.teks}
        </div>
      ) : null}

      {bisaKelola && formTerbuka ? (
        <section className="mb-5 rounded-2xl border bg-card p-4 shadow-sm sm:p-5" aria-label={editId ? "Ubah agenda" : "Tambah agenda baru"}>
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="text-base font-semibold">{editId ? "Ubah agenda akademik" : "Tambah agenda akademik"}</h2>
            <button
              type="button"
              onClick={() => setFormTerbuka(false)}
              aria-label="Tutup formulir"
              className="flex size-9 items-center justify-center rounded-lg border bg-background hover:bg-muted"
            >
              <X className="size-4" />
            </button>
          </div>
          <form onSubmit={simpanAgenda} className="grid gap-3 sm:grid-cols-2">
            <label className="text-xs font-medium text-muted-foreground sm:col-span-2">
              Judul agenda
              <input
                type="text"
                required
                minLength={2}
                maxLength={140}
                value={judul}
                onChange={(e) => setJudul(e.target.value)}
                placeholder="Contoh: Penilaian Akhir Semester Ganjil"
                className="mt-1 block min-h-10 w-full rounded-lg border bg-background px-3 text-sm text-foreground"
              />
            </label>
            <label className="text-xs font-medium text-muted-foreground">
              Kategori
              <select
                value={katForm}
                onChange={(e) => setKatForm(e.target.value as KategoriAgenda)}
                className="mt-1 block min-h-10 w-full rounded-lg border bg-background px-3 text-sm text-foreground"
              >
                {KATEGORI_AGENDA.map((k) => (
                  <option key={k} value={k}>
                    {LABEL_KATEGORI_AGENDA[k]}
                  </option>
                ))}
              </select>
            </label>
            <div className="grid grid-cols-2 gap-2">
              <label className="text-xs font-medium text-muted-foreground">
                Mulai
                <input
                  type="date"
                  required
                  value={mulai}
                  onChange={(e) => {
                    setMulai(e.target.value);
                    if (!selesai || selesai < e.target.value) setSelesai(e.target.value);
                  }}
                  className="mt-1 block min-h-10 w-full rounded-lg border bg-background px-2.5 text-sm text-foreground"
                />
              </label>
              <label className="text-xs font-medium text-muted-foreground">
                Selesai
                <input
                  type="date"
                  required
                  min={mulai}
                  value={selesai}
                  onChange={(e) => setSelesai(e.target.value)}
                  className="mt-1 block min-h-10 w-full rounded-lg border bg-background px-2.5 text-sm text-foreground"
                />
              </label>
            </div>
            <label className="text-xs font-medium text-muted-foreground sm:col-span-2">
              Keterangan (opsional)
              <textarea
                rows={2}
                value={keterangan}
                onChange={(e) => setKeterangan(e.target.value)}
                placeholder="Catatan pelaksanaan, kelas terkait, atau tenggat pengumpulan..."
                className="mt-1 block w-full rounded-lg border bg-background px-3 py-2 text-sm text-foreground"
              />
            </label>
            <div className="flex flex-wrap justify-end gap-2 sm:col-span-2">
              <button
                type="button"
                onClick={() => setFormTerbuka(false)}
                className="min-h-10 rounded-lg border bg-card px-4 text-sm font-semibold hover:bg-muted"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={menyimpan}
                className="min-h-10 rounded-lg bg-zinc-900 px-4 text-sm font-semibold text-white hover:bg-zinc-800 disabled:opacity-50"
              >
                {menyimpan ? "Menyimpan…" : editId ? "Simpan perubahan" : "Simpan agenda"}
              </button>
            </div>
          </form>
        </section>
      ) : null}

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => geser(-1)} aria-label="Bulan sebelumnya" className="flex size-11 items-center justify-center rounded-lg border bg-card hover:bg-muted">
            <ChevronLeft className="size-5" />
          </button>
          <select
            aria-label="Pilih bulan cepat"
            value={bulan}
            onChange={(e) => pilihBulanTahun(tahun, Number(e.target.value))}
            className="min-h-11 rounded-lg border bg-card px-3 text-sm font-semibold text-foreground"
          >
            {NAMA_BULAN.map((nama, idx) => (
              <option key={nama} value={idx + 1}>
                {nama}
              </option>
            ))}
          </select>
          <select
            aria-label="Pilih tahun cepat"
            value={tahun}
            onChange={(e) => pilihBulanTahun(Number(e.target.value), bulan)}
            className="min-h-11 rounded-lg border bg-card px-3 text-sm font-semibold tabular-nums text-foreground"
          >
            {daftarTahun.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
          <button type="button" onClick={() => geser(1)} aria-label="Bulan berikutnya" className="flex size-11 items-center justify-center rounded-lg border bg-card hover:bg-muted">
            <ChevronRight className="size-5" />
          </button>
          <button type="button" onClick={() => { setBulanTahun(null); setTanggal(null); }} className="min-h-11 rounded-lg border bg-card px-3 text-sm font-semibold hover:bg-muted">
            Hari ini
          </button>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <label className="sr-only" htmlFor="kat">Jenis agenda</label>
          <select id="kat" value={kategori} onChange={(e) => setKategori(e.target.value as KategoriAgenda | "")} className="min-h-11 rounded-lg border bg-card px-3 text-sm">
            <option value="">Semua jenis agenda</option>
            {KATEGORI_AGENDA.map((k) => <option key={k} value={k}>{LABEL_KATEGORI_AGENDA[k]}</option>)}
          </select>
          <div className="flex rounded-lg border bg-card p-0.5" role="group" aria-label="Tampilan">
            {(["bulan", "daftar"] as const).map((m) => (
              <button key={m} type="button" onClick={() => setMode(m)} aria-pressed={mode === m} className={cn("min-h-10 rounded-md px-3 text-sm font-semibold", mode === m ? "bg-zinc-900 text-white" : "text-zinc-600")}>
                {m === "bulan" ? "Bulan" : "Daftar"}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="grid gap-5 grid-cols-1 lg:grid-cols-[minmax(0,1fr)_300px]">
        {mode === "bulan" ? (
          <div className={cn("rounded-2xl border bg-card p-2 sm:p-3", memuat && "opacity-60")}>
            <table className="w-full table-fixed border-separate border-spacing-1">
              <caption className="sr-only">Kalender {NAMA_BULAN[bulan - 1]} {tahun}</caption>
              <thead>
                <tr>{NAMA_HARI_PENDEK.map((h) => <th key={h} scope="col" className="pb-1 text-xs font-medium text-muted-foreground">{h}</th>)}</tr>
              </thead>
              <tbody>
                {kisi.map((minggu, i) => (
                  <tr key={i}>
                    {minggu.map((sel) => {
                      const ag = agendaPadaTanggal(data.agenda, sel.tanggal);
                      const aktif = sel.tanggal === terpilih;
                      return (
                        <td key={sel.tanggal} className="p-0 align-top">
                          <button
                            type="button"
                            onClick={() => { setTanggal(sel.tanggal); setPilihan(null); }}
                            aria-pressed={aktif}
                            aria-label={`${formatTanggal(sel.tanggal, { weekday: "long", day: "numeric", month: "long" })}${ag.length ? `, ${ag.length} agenda` : ""}`}
                            className={cn(
                              "flex h-14 w-full flex-col items-center justify-start gap-1 rounded-lg border border-transparent pt-1.5 text-sm sm:h-20 sm:items-start sm:px-2",
                              !sel.diBulanIni && "text-zinc-400",
                              sel.tanggal === hariIni && "font-bold text-blue-700",
                              aktif ? "border-zinc-900 bg-zinc-50" : "hover:bg-zinc-50",
                            )}
                          >
                            <span className="tabular-nums">{sel.hari}</span>
                            <span className="flex flex-wrap justify-center gap-0.5 sm:hidden" aria-hidden="true">
                              {ag.slice(0, 3).map((a) => <span key={a.id} className={cn("size-1.5 rounded-full", WARNA[a.kategori])} />)}
                            </span>
                            <span className="hidden w-full space-y-0.5 sm:block" aria-hidden="true">
                              {ag.slice(0, 2).map((a) => (
                                <span key={a.id} className="flex items-center gap-1 truncate text-[11px] font-normal text-zinc-700">
                                  <span className={cn("size-1.5 shrink-0 rounded-full", WARNA[a.kategori])} />
                                  <span className="truncate">{a.judul}</span>
                                </span>
                              ))}
                              {ag.length > 2 ? <span className="block text-[11px] font-normal text-muted-foreground">+{ag.length - 2} lagi</span> : null}
                            </span>
                          </button>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
            <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 px-1 pb-1 text-xs text-muted-foreground" aria-label="Keterangan warna">
              {KATEGORI_AGENDA.map((k) => (
                <li key={k} className="flex items-center gap-1.5"><span className={cn("size-2 rounded-full", WARNA[k])} aria-hidden="true" />{LABEL_KATEGORI_AGENDA[k]}</li>
              ))}
            </ul>
          </div>
        ) : (
          <section className="rounded-2xl border bg-card p-4" aria-label={`Agenda ${NAMA_BULAN[bulan - 1]} ${tahun}`}>
            <DaftarAgenda
              agenda={data.agenda}
              onPilih={(a) => setPilihan(pilihan?.id === a.id ? null : a)}
              pilihan={pilihan}
              bisaKelola={bisaKelola}
              onUbah={bukaUbah}
              onHapus={(a) => void hapusAgenda(a)}
              sibukHapus={sibukHapus}
            />
          </section>
        )}

        <aside className="space-y-4">
          <KartuSobek tanggal={terpilih} />
          <section aria-labelledby="ag-hari">
            <h2 id="ag-hari" className="mb-2 text-sm font-semibold">Agenda {formatTanggal(terpilih, { day: "numeric", month: "long" })}</h2>
            <DaftarAgenda
              agenda={agendaHari}
              onPilih={(a) => setPilihan(pilihan?.id === a.id ? null : a)}
              pilihan={pilihan}
              bisaKelola={bisaKelola}
              onUbah={bukaUbah}
              onHapus={(a) => void hapusAgenda(a)}
              sibukHapus={sibukHapus}
            />
          </section>
          <section aria-labelledby="ag-datang">
            <h2 id="ag-datang" className="mb-2 text-sm font-semibold">Akan datang</h2>
            <ul className="space-y-1.5 text-sm">
              {data.mendatang.length === 0 ? <li className="text-muted-foreground">Tidak ada agenda mendatang.</li> : data.mendatang.map((a) => (
                <li key={a.id} className="flex items-start gap-2"><span className={cn("mt-1.5 size-2 shrink-0 rounded-full", WARNA[a.kategori])} aria-hidden="true" /><span><span className="font-medium">{a.judul}</span><span className="block text-xs text-muted-foreground">{formatRentang(a.mulai, a.selesai)}</span></span></li>
              ))}
            </ul>
          </section>
        </aside>
      </div>
    </>
  );
}
