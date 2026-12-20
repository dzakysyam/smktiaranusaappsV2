"use client";

import * as React from "react";
import { KATEGORI_TINDAK_LANJUT, LABEL_KATEGORI_TL, type KategoriTindakLanjut, type SumberTindakLanjut } from "@/domain/tindak-lanjut";
import { Button } from "../ui/button";
import { panggil, GalatApi } from "../use-api";

export type SasaranTindakLanjut = {
  sumber: SumberTindakLanjut;
  siswaId: string;
  mapelId: string;
  ujianId?: string;
  ringkas: string;
  kategoriAwal: KategoriTindakLanjut;
};

/** Dialog native <dialog>: fokus terkunci di dalam, Esc menutup, bisa dipakai keyboard dan sentuhan. */
export function DialogTindakLanjut({ sasaran, onTutup, onSelesai }: { sasaran: SasaranTindakLanjut | null; onTutup: () => void; onSelesai: () => void }) {
  const ref = React.useRef<HTMLDialogElement>(null);
  const [kirim, setKirim] = React.useState(false);
  const [pesan, setPesan] = React.useState<string | null>(null);

  React.useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (sasaran && !d.open) {
      setPesan(null);
      d.showModal();
    }
    if (!sasaran && d.open) d.close();
  }, [sasaran]);

  async function simpan(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!sasaran) return;
    const f = new FormData(e.currentTarget);
    setKirim(true);
    setPesan(null);
    try {
      await panggil("/api/v1/tindak-lanjut", {
        method: "POST",
        body: JSON.stringify({
          sumber: sasaran.sumber,
          siswaId: sasaran.siswaId,
          mapelId: sasaran.mapelId,
          ujianId: sasaran.ujianId,
          kategori: f.get("kategori"),
          catatan: f.get("catatan"),
          rencanaTanggal: f.get("rencana") || null,
        }),
      });
      onSelesai();
    } catch (err) {
      setPesan(err instanceof GalatApi ? err.message : "Gagal menyimpan.");
    } finally {
      setKirim(false);
    }
  }

  return (
    <dialog
      ref={ref}
      onClose={onTutup}
      aria-labelledby="judul-tl"
      className="m-auto w-[min(92vw,480px)] rounded-2xl border bg-card p-0 text-foreground backdrop:bg-zinc-950/40"
    >
      {sasaran ? (
        <form onSubmit={simpan} className="space-y-4 p-5">
          <div>
            <h2 id="judul-tl" className="text-lg font-semibold">Catat tindak lanjut</h2>
            <p className="mt-1 text-sm text-muted-foreground">{sasaran.ringkas}</p>
          </div>
          <label className="block text-sm font-medium">
            Kategori
            <select name="kategori" defaultValue={sasaran.kategoriAwal} className="mt-1 block min-h-11 w-full rounded-lg border bg-card px-3">
              {KATEGORI_TINDAK_LANJUT.map((k) => (
                <option key={k} value={k}>{LABEL_KATEGORI_TL[k]}</option>
              ))}
            </select>
          </label>
          <label className="block text-sm font-medium">
            Catatan singkat
            <textarea name="catatan" required maxLength={500} rows={3} className="mt-1 block w-full rounded-lg border bg-card px-3 py-2" />
          </label>
          <label className="block text-sm font-medium">
            Tanggal rencana <span className="font-normal text-muted-foreground">(opsional)</span>
            <input type="date" name="rencana" className="mt-1 block min-h-11 w-full rounded-lg border bg-card px-3" />
          </label>
          <p className="text-xs text-muted-foreground">Penanggung jawab otomatis guru pengampu mapel. Tidak ada pesan yang dikirim ke siswa atau orang tua.</p>
          {pesan ? <p role="alert" className="text-sm text-red-700">{pesan}</p> : null}
          <div className="flex flex-wrap justify-end gap-2">
            <Button varian="garis" onClick={() => ref.current?.close()}>Batal</Button>
            <Button type="submit" disabled={kirim}>{kirim ? "Menyimpan…" : "Simpan"}</Button>
          </div>
        </form>
      ) : null}
    </dialog>
  );
}
