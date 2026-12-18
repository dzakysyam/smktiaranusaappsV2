"use client";

import { useState } from "react";
import { api, Dialog, useToast } from "./ui";

export type JenisImporUi = "siswa" | "petugas" | "kelas" | "sql-lama";

type HasilImpor = {
  mode: "pratinjau" | "terapkan";
  ringkasan: Record<string, number>;
  sampel?: Record<string, string>[];
  peringatan: string[];
};

const LABEL_MAP: Record<JenisImporUi, { judul: string; sub: string; template?: "siswa" | "petugas" | "kelas"; placeholder: string }> = {
  siswa: {
    judul: "Import Data Siswa (CSV / Excel)",
    sub: "Unduh template CSV, isi di Excel (kolom NIS;Nama Lengkap;L/P;Kelas;Status), lalu unggah berkasnya di sini. Kelas yang belum ada otomatis dibuatkan.",
    template: "siswa",
    placeholder: "NIS;Nama Lengkap;Jenis Kelamin (L/P);Kelas;Status (AKTIF/LULUS/KELUAR)",
  },
  petugas: {
    judul: "Import Data Guru & Petugas (CSV)",
    sub: "Gunakan username Humanis Insight untuk setiap petugas (admin, piket, atau sekretaris kelas).",
    template: "petugas",
    placeholder: "Username Humanis;Nama Lengkap;Peran (ADMIN/PIKET/SEKRETARIS/GURU);Sekretaris Kelas;Aktif (YA/TIDAK)",
  },
  kelas: {
    judul: "Import Data Kelas & Wali Kelas (CSV)",
    sub: "Unggah daftar kelas dan username Humanis wali kelas untuk memetakan rombel secara massal.",
    template: "kelas",
    placeholder: "Nama Kelas;Username Wali Kelas;Aktif (YA/TIDAK)",
  },
  "sql-lama": {
    judul: "Import Dump MySQL PRESTA Lama (.sql)",
    sub: "Unggah berkas backup .sql dari https://presta.smktiaranusa.sch.id untuk mengimpor tahun pelajaran, kelas, siswa, petugas, hari libur, dan riwayat presensi secara idempoten.",
    placeholder: "Tempel cuplikan SQL INSERT INTO atau unggah berkas .sql di atas...",
  },
};

export function ImporDialog({
  buka,
  jenis,
  onTutup,
  onSelesai,
}: {
  buka: boolean;
  jenis: JenisImporUi;
  onTutup: () => void;
  onSelesai: () => void;
}) {
  const toast = useToast();
  const [teks, setTeks] = useState("");
  const [xlsxBase64, setXlsxBase64] = useState<string | null>(null);
  const [namaBerkas, setNamaBerkas] = useState("");
  const [hasil, setHasil] = useState<HasilImpor | null>(null);
  const [sibuk, setSibuk] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);

  const info = LABEL_MAP[jenis];
  const isSql = jenis === "sql-lama";

  const reset = () => {
    setTeks("");
    setXlsxBase64(null);
    setNamaBerkas("");
    setHasil(null);
    setGalat(null);
  };

  const jalankan = async (terapkan: boolean) => {
    if (!teks.trim() && !xlsxBase64) {
      setGalat("Pilih berkas Excel/CSV atau tempel isi data terlebih dahulu.");
      return;
    }
    setSibuk(true);
    setGalat(null);
    try {
      const payload = isSql
        ? { jenis: "sql-lama", sqlText: teks, terapkan }
        : xlsxBase64 && jenis === "siswa"
          ? { jenis: "siswa", xlsxBase64, terapkan }
          : { jenis, csvText: teks, terapkan };
      const res = await api<HasilImpor>("/api/v1/impor", { method: "POST", json: payload });
      setHasil(res);
      if (terapkan) {
        toast("Impor data berhasil diterapkan.", "ok");
        onSelesai();
      }
    } catch (err) {
      setGalat(err instanceof Error ? err.message : "Gagal memproses impor.");
    } finally {
      setSibuk(false);
    }
  };

  return (
    <Dialog
      buka={buka}
      onTutup={() => {
        reset();
        onTutup();
      }}
      judul={info.judul}
    >
      <div className="dialog-form">
        <p className="hint" style={{ margin: 0 }}>{info.sub}</p>

        {info.template ? (
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
            {info.template === "siswa" ? (
              <a className="btn btn-secondary btn-sm" href="/api/v1/impor?template=siswa-xlsx">
                Download Template Excel (.xlsx)
              </a>
            ) : null}
            <a className="btn btn-secondary btn-sm" href={`/api/v1/impor?template=${info.template}`}>
              Download Template CSV
            </a>
            <span className="hint">{info.template === "siswa" ? "Format Excel: NIS, Nama Siswa, Kelas (seperti PRESTA lama)." : "Simpan dari Excel sebagai CSV UTF-8."}</span>
          </div>
        ) : null}

        <label className="field">
          <span>{isSql ? "Pilih berkas .sql PRESTA lama" : jenis === "siswa" ? "Pilih berkas .xlsx atau .csv" : "Pilih berkas .csv"}</span>
          <input
            type="file"
            accept={isSql ? ".sql,.txt" : jenis === "siswa" ? ".xlsx,.csv,.tsv,.txt" : ".csv,.tsv,.txt"}
            className="input"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              setNamaBerkas(file.name);
              setHasil(null);
              setGalat(null);
              if (jenis === "siswa" && /\.xlsx$/i.test(file.name)) {
                const buf = await file.arrayBuffer();
                let bin = "";
                const bytes = new Uint8Array(buf);
                for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]!);
                setXlsxBase64(btoa(bin));
                setTeks("");
              } else {
                setXlsxBase64(null);
                setTeks(await file.text());
              }
            }}
          />
        </label>

        {namaBerkas ? <span className="chip">Berkas dimuat: {namaBerkas}</span> : null}

        {!xlsxBase64 ? (
          <label className="field">
            <span>Atau tempel teks data di sini</span>
            <textarea
              rows={5}
              className="input"
              style={{ fontFamily: "monospace", fontSize: 12 }}
              value={teks}
              placeholder={info.placeholder}
              onChange={(e) => {
                setTeks(e.target.value);
                setHasil(null);
              }}
            />
          </label>
        ) : null}

        {hasil ? (
          <div className="card" style={{ padding: 12, background: "var(--bg-subtle)" }}>
            <strong style={{ fontSize: 13 }}>
              {hasil.mode === "pratinjau" ? "Hasil Pratinjau (belum disimpan):" : "Hasil Impor Diterapkan:"}
            </strong>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 8 }}>
              {Object.entries(hasil.ringkasan).map(([k, v]) => (
                <span key={k} className="chip">
                  {k}: <b>{v}</b>
                </span>
              ))}
            </div>
            {hasil.sampel && hasil.sampel.length > 0 ? (
              <ul style={{ margin: "8px 0 0", paddingLeft: 18, fontSize: 12, color: "var(--muted)" }}>
                {hasil.sampel.map((s, idx) => (
                  <li key={idx}>{Object.values(s).join(" · ")}</li>
                ))}
              </ul>
            ) : null}
            {hasil.peringatan.length > 0 ? (
              <p className="hint" style={{ marginTop: 8, color: "var(--telat)" }}>
                Peringatan: {hasil.peringatan.join(" | ")}
              </p>
            ) : null}
          </div>
        ) : null}

        {galat ? <div className="alert alert-error" role="alert">{galat}</div> : null}

        <div className="dialog-foot">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => {
              reset();
              onTutup();
            }}
          >
            Tutup
          </button>
          <button type="button" className="btn btn-secondary" disabled={sibuk} onClick={() => void jalankan(false)}>
            {sibuk ? "Memeriksa…" : "Pratinjau"}
          </button>
          <button type="button" className="btn btn-primary" disabled={sibuk} onClick={() => void jalankan(true)}>
            {sibuk ? "Mengimpor…" : "Import Sekarang"}
          </button>
        </div>
      </div>
    </Dialog>
  );
}
