import type { Metadata } from "next";
import QRCode from "qrcode";
import { TombolCetak } from "@/components/tombol-cetak";
import { siapkanHalaman } from "@/lib/halaman";
import { kartuUntukCetak } from "@/lib/layanan";
import "./kartu.css";

export const metadata: Metadata = { title: "Cetak Kartu QR" };
export const dynamic = "force-dynamic";

/**
 * Lembar cetak kartu QR (ukuran kartu ATM 85,6 x 54 mm, 10 kartu per A4).
 * QR dibuat di server (node-qrcode, MIT) dan hanya berisi token acak.
 */
export default async function HalamanKartu({ searchParams }: { searchParams: Promise<{ kelas?: string; siswa?: string; ids?: string }> }) {
  const sp = await searchParams;
  const siswaIds = sp.ids ? sp.ids.split(",").map((x) => x.trim()).filter(Boolean) : null;
  const ret = sp.kelas ? `?kelas=${sp.kelas}` : sp.siswa ? `?siswa=${sp.siswa}` : sp.ids ? `?ids=${encodeURIComponent(sp.ids)}` : "";
  const { aktor, store } = await siapkanHalaman(`/kartu${ret}`, "kartu.cetak");
  const daftar = await kartuUntukCetak(store, aktor, { kelasId: sp.kelas ?? null, siswaId: sp.siswa ?? null, siswaIds });
  const siap = daftar.filter((k) => k.isi);
  const svg = await Promise.all(siap.map((k) => QRCode.toString(k.isi!, { type: "svg", errorCorrectionLevel: "M", margin: 1, color: { dark: "#0f2547", light: "#ffffff" } })));
  const tanpa = daftar.length - siap.length;
  return (
    <main className="cetak">
      <div className="cetak-bar">
        <a href="/siswa" className="btn btn-secondary">Kembali</a>
        <div>
          <b>{siap.length} kartu siap cetak</b>
          {tanpa ? <span> · {tanpa} siswa belum punya kartu (terbitkan dulu di menu Siswa)</span> : null}
        </div>
        <TombolCetak />
      </div>
      <div className="lembar">
        {siap.map((k, i) => (
          <article className="kartu" key={k.siswaId}>
            <header>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/logo-tiara-nusa.jpg" alt="" width={34} height={34} />
              <span>
                <b>SMK TIARA NUSA ONE</b>
                <small>Kartu Presensi PRESTA</small>
              </span>
            </header>
            <div className="kartu-isi">
              <div className="kartu-qr" dangerouslySetInnerHTML={{ __html: svg[i]! }} />
              <div className="kartu-data">
                <strong>{k.nama}</strong>
                <span>{k.kelas ?? "-"}</span>
                <span>NIS {k.nis}</span>
                <small>Tunjukkan QR ini ke guru piket saat datang dan pulang.</small>
              </div>
            </div>
          </article>
        ))}
      </div>
      {!siap.length ? <p className="empty"><b>Belum ada kartu</b>Terbitkan kartu QR siswa terlebih dahulu.</p> : null}
    </main>
  );
}
