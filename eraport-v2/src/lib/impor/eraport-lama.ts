/**
 * Rencana impor dari dump MySQL eRapor PHP lama ke PostgreSQL eRapor v2.
 * Murni (tanpa I/O) supaya bisa diuji dengan dump sintetis. Kunci pencocokan:
 *  - siswa: NIS (unik), guru/mapel: id lama (legacy_id), kelas: nama kelas.
 *
 * Batasan yang disengaja:
 *  - `sekolah.kkm_kktp` (satu angka global) TIDAK diimpor sebagai ambang. Ambang per mapel ditetapkan sekolah.
 *  - Nilai lama tidak punya kolom periode; semuanya masuk ke satu periode dari `sekolah.tahun_pelajaran/semester`.
 *  - Nilai 0.00 adalah nilai bawaan kolom lama ("belum diisi", lihat `nilai_akhir > 0` di WaliKelasController),
 *    jadi diimpor sebagai kosong, bukan nol.
 *  - Status nilai impor = DRAF bawaan: guru mengonfirmasi lalu menetapkan final di eRapor v2.
 *  - Tabel `absensi` (presensi) dan `users` (login lama) tidak diimpor: di luar scope / diganti SSO Humanis.
 *  - Status wajib/pilihan mapel ditebak dari `kelompok_mapel` dan ditandai belum terkonfirmasi.
 */
import { bacaDump, type SqlRow } from "./mysql-dump";

export type RencanaImpor = {
  periode: { id: string; tahunAjaran: string; semester: "GANJIL" | "GENAP" } | null;
  kelas: { nama: string; tingkat: string; program: string }[];
  guru: { legacyId: number; nip: string | null; username: string | null; nama: string }[];
  mapel: { legacyId: number; kode: string | null; nama: string; kelompok: string; tingkatJurusan: string; wajib: boolean; urutan: number }[];
  pengampu: { mapelLegacyId: number; kelasNama: string; guruLegacyId: number }[];
  wali: { kelasNama: string; guruLegacyId: number }[];
  siswa: { legacyId: number; nis: string; nisn: string | null; nama: string; kelasNama: string }[];
  nilai: { siswaNis: string; mapelLegacyId: number; nilaiAkhir: number | null }[];
  peringatan: string[];
};

const s = (v: SqlRow[string]) => (v === null || v === undefined ? "" : String(v).trim());
const n = (v: SqlRow[string]) => {
  const x = Number(v);
  return Number.isFinite(x) ? x : null;
};

export function pecahNamaKelas(nama: string): { tingkat: string; program: string } {
  const bagian = nama.trim().split(/\s+/);
  const tingkat = /^(X|XI|XII|XIII)$/i.test(bagian[0] ?? "") ? bagian[0]!.toUpperCase() : "";
  const program = (tingkat ? bagian.slice(1) : bagian).filter((b) => !/^\d+$/.test(b)).join(" ") || "Tanpa program";
  return { tingkat: tingkat || "Tanpa tingkat", program };
}

export function semesterDari(v: string): "GANJIL" | "GENAP" | null {
  const t = v.toLowerCase();
  if (t.includes("ganjil") || t === "1") return "GANJIL";
  if (t.includes("genap") || t === "2") return "GENAP";
  return null;
}

export function rencanakanImporEraport(sql: string): RencanaImpor {
  const t = bacaDump(sql, ["sekolah", "guru", "mata_pelajaran", "siswa", "wali_kelas", "nilai"]);
  const peringatan: string[] = [];
  const sekolah = t.get("sekolah")?.[0];

  let periode: RencanaImpor["periode"] = null;
  if (sekolah) {
    const ta = s(sekolah.tahun_pelajaran);
    const sem = semesterDari(s(sekolah.semester));
    if (ta && sem) periode = { id: `p-${ta.replace(/\D+/g, "-")}-${sem.toLowerCase()}`, tahunAjaran: ta, semester: sem };
    else peringatan.push("Tahun pelajaran/semester di tabel sekolah tidak terbaca; tentukan periode dengan --periode.");
    if (sekolah.kkm_kktp !== null && sekolah.kkm_kktp !== undefined) {
      peringatan.push("KKM/KKTP global lama tidak diimpor. Tetapkan ambang per mapel sesuai aturan sekolah.");
    }
  } else {
    peringatan.push("Tabel sekolah kosong; periode harus ditentukan manual.");
  }

  const guru = (t.get("guru") ?? []).map((r) => ({
    legacyId: n(r.id) ?? -1,
    nip: s(r.nip) || null,
    username: s(r.username) || null,
    nama: s(r.nama_guru),
  }));
  const tanpaNip = guru.filter((g) => !g.nip).length;
  if (tanpaNip) peringatan.push(`${tanpaNip} guru tanpa NIP: penautan SSO memakai username Humanis, periksa kecocokannya.`);

  const siswaMentah = t.get("siswa") ?? [];
  const nisTerlihat = new Set<string>();
  const siswa: RencanaImpor["siswa"] = [];
  let nisGanda = 0;
  let nisKosong = 0;
  for (const r of siswaMentah) {
    const nis = s(r.nis);
    if (!nis) {
      nisKosong++;
      continue;
    }
    const k = nis.toLowerCase();
    if (nisTerlihat.has(k)) {
      nisGanda++;
      continue;
    }
    nisTerlihat.add(k);
    siswa.push({ legacyId: n(r.id) ?? -1, nis, nisn: s(r.nisn) || null, nama: s(r.nama_siswa), kelasNama: s(r.kelas) });
  }
  if (nisKosong) peringatan.push(`${nisKosong} baris siswa tanpa NIS dilewati.`);
  if (nisGanda) peringatan.push(`${nisGanda} baris siswa dengan NIS ganda dilewati (baris pertama dipakai).`);

  const waliMentah = t.get("wali_kelas") ?? [];
  const namaKelas = new Set<string>([...siswa.map((x) => x.kelasNama), ...waliMentah.map((r) => s(r.kelas))].filter(Boolean));
  const kelas = [...namaKelas].sort().map((nama) => ({ nama, ...pecahNamaKelas(nama) }));

  const mapel = (t.get("mata_pelajaran") ?? []).map((r) => ({
    legacyId: n(r.id) ?? -1,
    kode: s(r.kode_mapel) || null,
    nama: s(r.nama_mapel),
    kelompok: s(r.kelompok_mapel) || s(r.kelompok) || "Tanpa kelompok",
    tingkatJurusan: s(r.tingkat_jurusan),
    wajib: !/pilihan/i.test(s(r.kelompok_mapel)),
    urutan: n(r.urutan) ?? 99,
    guruLegacyId: n(r.guru_id),
  }));
  peringatan.push("Status wajib/pilihan mapel hasil tebakan dari kelompok mapel; konfirmasi sebelum klasemen dipakai.");

  // Pengampu: sama seperti kueri lama `s.kelas LIKE CONCAT(m.tingkat_jurusan, '%')`.
  const pengampu: RencanaImpor["pengampu"] = [];
  let mapelTanpaGuru = 0;
  for (const m of mapel) {
    if (m.guruLegacyId === null || m.guruLegacyId === undefined || m.guruLegacyId <= 0) {
      mapelTanpaGuru++;
      continue;
    }
    for (const k of kelas) if (m.tingkatJurusan && k.nama.startsWith(m.tingkatJurusan)) pengampu.push({ mapelLegacyId: m.legacyId, kelasNama: k.nama, guruLegacyId: m.guruLegacyId });
  }
  if (mapelTanpaGuru) peringatan.push(`${mapelTanpaGuru} mapel tanpa guru pengampu.`);

  const wali = waliMentah.map((r) => ({ kelasNama: s(r.kelas), guruLegacyId: n(r.guru_id) ?? -1 })).filter((w) => w.kelasNama && w.guruLegacyId > 0);

  const nisPerId = new Map(siswaMentah.map((r) => [n(r.id), s(r.nis)]));
  const idMapel = new Set(mapel.map((m) => m.legacyId));
  const nilai: RencanaImpor["nilai"] = [];
  let nol = 0;
  let yatim = 0;
  for (const r of t.get("nilai") ?? []) {
    const nis = nisPerId.get(n(r.siswa_id));
    const mid = n(r.mapel_id);
    if (!nis || mid === null || !idMapel.has(mid)) {
      yatim++;
      continue;
    }
    const v = n(r.nilai_akhir);
    if (v === null || v === 0) nol++;
    nilai.push({ siswaNis: nis, mapelLegacyId: mid, nilaiAkhir: v === null || v === 0 ? null : Math.round(v * 100) / 100 });
  }
  if (nol) peringatan.push(`${nol} nilai bernilai 0.00 (bawaan lama) diimpor sebagai kosong.`);
  if (yatim) peringatan.push(`${yatim} nilai tanpa siswa/mapel yang cocok dilewati.`);

  return {
    periode,
    kelas,
    guru,
    mapel: mapel.map(({ guruLegacyId: _g, ...m }) => m),
    pengampu,
    wali,
    siswa,
    nilai,
    peringatan,
  };
}

export type KonteksMigrasi = {
  readonly ssoGuruUsernames: readonly string[];
  readonly existingGuru: readonly { readonly legacyId?: number | null; readonly nip: string | null; readonly username: string | null }[];
  readonly existingKelasNama: readonly string[];
  readonly existingPeriodeIds: readonly string[];
  readonly existingWaliKeys: readonly string[]; // `${periodeId}::${kelasNama.toLowerCase()}`
};

export type LaporanDryRunMigrasi = {
  readonly periode: RencanaImpor["periode"];
  readonly guru: { readonly baru: number; readonly cocokSso: number; readonly diperbarui: number; readonly duplikat: number; readonly ditolak: number };
  readonly kelas: { readonly total: number; readonly baru: number; readonly sudahAda: number };
  readonly wali: { readonly terpetakan: number; readonly ditolak: number; readonly konflik: number };
  readonly siswa: { readonly valid: number; readonly peringatan: readonly string[] };
  readonly nilai: { readonly valid: number };
  readonly konflik: { readonly identitas: readonly string[]; readonly kelas: readonly string[]; readonly periode: readonly string[] };
  readonly aturanResolusi: readonly string[];
};

export function rencanakanDryRunMigrasi(sql: string, konteks: KonteksMigrasi): LaporanDryRunMigrasi {
  const r = rencanakanImporEraport(sql);
  const ssoSet = new Set(konteks.ssoGuruUsernames.map((u) => u.trim().toLowerCase()).filter(Boolean));
  const existingKelasSet = new Set(konteks.existingKelasNama.map((k) => k.trim().toLowerCase()));
  const existingPeriodeSet = new Set(konteks.existingPeriodeIds);
  const existingWaliSet = new Set(konteks.existingWaliKeys.map((k) => k.toLowerCase()));

  const guruByLegacy = new Set(konteks.existingGuru.map((g) => g.legacyId).filter((x): x is number => typeof x === "number"));
  const guruByNip = new Set(konteks.existingGuru.map((g) => g.nip?.trim().toLowerCase()).filter((x): x is string => Boolean(x)));
  const guruByUser = new Set(konteks.existingGuru.map((g) => g.username?.trim().toLowerCase()).filter((x): x is string => Boolean(x)));

  const seenLegacy = new Set<number>();
  const seenUser = new Set<string>();
  const konflikIdentitas: string[] = [];
  let guruBaru = 0;
  let guruCocokSso = 0;
  let guruDiperbarui = 0;
  let guruDuplikat = 0;
  let guruDitolak = 0;
  const guruValidLegacy = new Set<number>();

  for (const g of r.guru) {
    if (g.legacyId <= 0 || !g.nama.trim()) {
      guruDitolak++;
      continue;
    }
    const u = g.username?.trim().toLowerCase() ?? "";
    const nip = g.nip?.trim().toLowerCase() ?? "";
    if (seenLegacy.has(g.legacyId) || (u && seenUser.has(u))) {
      guruDuplikat++;
      konflikIdentitas.push(`Duplikat identitas guru legacy_id=${g.legacyId} (${u || "tanpa-username"}).`);
      continue;
    }
    seenLegacy.add(g.legacyId);
    if (u) seenUser.add(u);
    guruValidLegacy.add(g.legacyId);

    const cocokSso = Boolean(u && ssoSet.has(u));
    if (cocokSso) guruCocokSso++;
    const sudahAda = guruByLegacy.has(g.legacyId) || Boolean(nip && guruByNip.has(nip)) || Boolean(u && guruByUser.has(u));
    if (sudahAda) guruDiperbarui++;
    else guruBaru++;
    if (u && !cocokSso) {
      konflikIdentitas.push(`Guru legacy_id=${g.legacyId} belum cocok ke akun SSO Humanis.`);
    }
  }

  let kelasBaru = 0;
  let kelasSudahAda = 0;
  const konflikKelas: string[] = [];
  for (const k of r.kelas) {
    if (existingKelasSet.has(k.nama.toLowerCase())) {
      kelasSudahAda++;
      konflikKelas.push(`Kelas "${k.nama}" sudah ada di eRapor (akan dipertahankan/di-merge tanpa duplikat).`);
    } else {
      kelasBaru++;
    }
  }

  const konflikPeriode: string[] = [];
  if (!r.periode) {
    konflikPeriode.push("Periode tidak terbaca dari tabel sekolah pada dump lama.");
  } else if (existingPeriodeSet.has(r.periode.id)) {
    konflikPeriode.push(`Periode ${r.periode.id} sudah ada; penugasan wali kelas periode lama tidak akan ditimpa.`);
  }

  let waliTerpetakan = 0;
  let waliDitolak = 0;
  let waliKonflik = 0;
  const kelasSet = new Set(r.kelas.map((k) => k.nama.toLowerCase()));
  for (const w of r.wali) {
    if (!guruValidLegacy.has(w.guruLegacyId) || !kelasSet.has(w.kelasNama.toLowerCase())) {
      waliDitolak++;
      continue;
    }
    const key = `${r.periode?.id ?? ""}::${w.kelasNama.toLowerCase()}`;
    if (existingWaliSet.has(key)) {
      waliKonflik++;
      continue;
    }
    waliTerpetakan++;
  }

  return {
    periode: r.periode,
    guru: { baru: guruBaru, cocokSso: guruCocokSso, diperbarui: guruDiperbarui, duplikat: guruDuplikat, ditolak: guruDitolak },
    kelas: { total: r.kelas.length, baru: kelasBaru, sudahAda: kelasSudahAda },
    wali: { terpetakan: waliTerpetakan, ditolak: waliDitolak, konflik: waliKonflik },
    siswa: { valid: r.siswa.length, peringatan: r.peringatan },
    nilai: { valid: r.nilai.length },
    konflik: { identitas: konflikIdentitas, kelas: konflikKelas, periode: konflikPeriode },
    aturanResolusi: [
      "Pencocokan guru: legacy_id -> NIP -> username SSO Humanis. Password lama TIDAK pernah disalin.",
      "Pencocokan siswa: NIS (unik). Baris tanpa NIS atau NIS ganda dilewati.",
      "Nilai berstatus FINAL di eRapor tidak ditimpa saat impor ulang; nilai 0.00 bawaan lama disimpan sebagai kosong.",
      "Penugasan wali kelas pada periode yang sudah tercatat tidak ditimpa otomatis (dilaporkan sebagai konflik).",
    ],
  };
}
