export type RiasecCode = "R" | "I" | "A" | "S" | "E" | "C";

export type MinatCategoryKey =
  | "akademik"
  | "sains_teknologi"
  | "seni"
  | "bahasa"
  | "sosial"
  | "olahraga"
  | "kewirausahaan"
  | "teknologi_digital";

export type BakatKey =
  | "linguistik"
  | "logika_matematika"
  | "visual_spasial"
  | "kinestetik"
  | "musik"
  | "interpersonal"
  | "intrapersonal"
  | "naturalis";

export type MinatQuestion = {
  readonly id: number;
  readonly category: MinatCategoryKey;
  readonly categoryLabel: string;
  readonly text: string;
};

export type BakatQuestion = {
  readonly id: number;
  readonly key: BakatKey;
  readonly aspect: string;
  readonly text: string;
};

export type RiasecQuestion = {
  readonly id: number;
  readonly code: RiasecCode;
  readonly text: string;
};

export type OpenQuestionDef = {
  readonly key: keyof OpenAnswers;
  readonly number: number;
  readonly label: string;
  readonly placeholder: string;
  readonly multiline?: boolean;
};

export type OpenAnswers = {
  readonly citaCita: string;
  readonly kegiatanFavorit: string;
  readonly prestasi: string;
  readonly keterampilan: string;
  readonly dukungan: string;
};

export type MinatScores = Record<MinatCategoryKey, number>;
export type BakatScores = Record<BakatKey, number>;
export type RiasecScores = Record<RiasecCode, number>;

export type MinatLevel = "Sangat Tinggi" | "Tinggi" | "Sedang" | "Rendah";

export type ComputedRiasecResult = {
  readonly instrumentVersion: string;
  readonly minatScores: MinatScores;
  readonly bakatScores: BakatScores;
  readonly riasecScores: RiasecScores;
  readonly hollandCode: string;
  readonly dominant: RiasecCode;
  readonly rankedCodes: readonly RiasecCode[];
  readonly hasTieInTop3: boolean;
  readonly tiedNote: string | null;
  readonly topTalents: readonly string[];
};

export const INSTRUMENT_VERSION = "v1-smktn-4pt";
export const DEFAULT_PERIOD_LABEL = "2026/2027";

export const SCALE_MINAT_BAKAT = [
  { val: 1, label: "Tidak Sesuai", short: "Tidak Sesuai" },
  { val: 2, label: "Kurang Sesuai", short: "Kurang Sesuai" },
  { val: 3, label: "Sesuai", short: "Sesuai" },
  { val: 4, label: "Sangat Sesuai", short: "Sangat Sesuai" },
] as const;

export const SCALE_RIASEC = [
  { val: 1, label: "Tidak Suka", short: "Tidak Suka" },
  { val: 2, label: "Kurang Suka", short: "Kurang Suka" },
  { val: 3, label: "Suka", short: "Suka" },
  { val: 4, label: "Sangat Suka", short: "Sangat Suka" },
] as const;

export const MINAT_CATEGORIES: readonly { key: MinatCategoryKey; label: string }[] = [
  { key: "akademik", label: "Akademik" },
  { key: "sains_teknologi", label: "Sains & Teknologi" },
  { key: "seni", label: "Seni" },
  { key: "bahasa", label: "Bahasa" },
  { key: "sosial", label: "Sosial" },
  { key: "olahraga", label: "Olahraga" },
  { key: "kewirausahaan", label: "Kewirausahaan" },
  { key: "teknologi_digital", label: "Teknologi Digital" },
];

export const MINAT_QUESTIONS: readonly MinatQuestion[] = [
  // Akademik (1-5)
  { id: 1, category: "akademik", categoryLabel: "Akademik", text: "Saya senang membaca buku." },
  { id: 2, category: "akademik", categoryLabel: "Akademik", text: "Saya suka mempelajari hal baru." },
  { id: 3, category: "akademik", categoryLabel: "Akademik", text: "Saya senang mengerjakan soal yang menantang." },
  { id: 4, category: "akademik", categoryLabel: "Akademik", text: "Saya tertarik mengikuti lomba akademik." },
  { id: 5, category: "akademik", categoryLabel: "Akademik", text: "Saya ingin melanjutkan pendidikan setinggi mungkin." },
  // Sains & Teknologi (6-10)
  { id: 6, category: "sains_teknologi", categoryLabel: "Sains & Teknologi", text: "Saya suka melakukan eksperimen." },
  { id: 7, category: "sains_teknologi", categoryLabel: "Sains & Teknologi", text: "Saya tertarik pada teknologi." },
  { id: 8, category: "sains_teknologi", categoryLabel: "Sains & Teknologi", text: "Saya senang belajar matematika dan IPA." },
  { id: 9, category: "sains_teknologi", categoryLabel: "Sains & Teknologi", text: "Saya tertarik robotika/coding." },
  { id: 10, category: "sains_teknologi", categoryLabel: "Sains & Teknologi", text: "Saya ingin menciptakan inovasi baru." },
  // Seni (11-15)
  { id: 11, category: "seni", categoryLabel: "Seni", text: "Saya senang menggambar." },
  { id: 12, category: "seni", categoryLabel: "Seni", text: "Saya suka bernyanyi." },
  { id: 13, category: "seni", categoryLabel: "Seni", text: "Saya tertarik pada desain." },
  { id: 14, category: "seni", categoryLabel: "Seni", text: "Saya menikmati fotografi." },
  { id: 15, category: "seni", categoryLabel: "Seni", text: "Saya suka tampil di depan umum." },
  // Bahasa (16-20)
  { id: 16, category: "bahasa", categoryLabel: "Bahasa", text: "Saya senang menulis." },
  { id: 17, category: "bahasa", categoryLabel: "Bahasa", text: "Saya suka membaca cerita." },
  { id: 18, category: "bahasa", categoryLabel: "Bahasa", text: "Saya tertarik belajar bahasa asing." },
  { id: 19, category: "bahasa", categoryLabel: "Bahasa", text: "Saya senang berbicara di depan umum." },
  { id: 20, category: "bahasa", categoryLabel: "Bahasa", text: "Saya suka membuat cerita." },
  // Sosial (21-25)
  { id: 21, category: "sosial", categoryLabel: "Sosial", text: "Saya senang membantu orang lain." },
  { id: 22, category: "sosial", categoryLabel: "Sosial", text: "Saya mudah bergaul." },
  { id: 23, category: "sosial", categoryLabel: "Sosial", text: "Saya suka bekerja dalam tim." },
  { id: 24, category: "sosial", categoryLabel: "Sosial", text: "Saya tertarik menjadi guru/konselor." },
  { id: 25, category: "sosial", categoryLabel: "Sosial", text: "Saya senang mengikuti kegiatan sosial." },
  // Olahraga (26-30)
  { id: 26, category: "olahraga", categoryLabel: "Olahraga", text: "Saya senang berolahraga." },
  { id: 27, category: "olahraga", categoryLabel: "Olahraga", text: "Saya suka aktivitas luar ruangan." },
  { id: 28, category: "olahraga", categoryLabel: "Olahraga", text: "Saya menikmati permainan tim." },
  { id: 29, category: "olahraga", categoryLabel: "Olahraga", text: "Saya menjaga kebugaran tubuh." },
  { id: 30, category: "olahraga", categoryLabel: "Olahraga", text: "Saya ingin berprestasi di bidang olahraga." },
  // Kewirausahaan (31-35)
  { id: 31, category: "kewirausahaan", categoryLabel: "Kewirausahaan", text: "Saya suka berjualan." },
  { id: 32, category: "kewirausahaan", categoryLabel: "Kewirausahaan", text: "Saya ingin memiliki usaha sendiri." },
  { id: 33, category: "kewirausahaan", categoryLabel: "Kewirausahaan", text: "Saya tertarik bisnis online." },
  { id: 34, category: "kewirausahaan", categoryLabel: "Kewirausahaan", text: "Saya suka mencari peluang." },
  { id: 35, category: "kewirausahaan", categoryLabel: "Kewirausahaan", text: "Saya senang membuat produk yang kreatif." },
  // Teknologi Digital (36-40)
  { id: 36, category: "teknologi_digital", categoryLabel: "Teknologi Digital", text: "Saya suka menggunakan komputer." },
  { id: 37, category: "teknologi_digital", categoryLabel: "Teknologi Digital", text: "Saya tertarik media sosial." },
  { id: 38, category: "teknologi_digital", categoryLabel: "Teknologi Digital", text: "Saya suka membuat konten digital." },
  { id: 39, category: "teknologi_digital", categoryLabel: "Teknologi Digital", text: "Saya tertarik desain grafis/editing." },
  { id: 40, category: "teknologi_digital", categoryLabel: "Teknologi Digital", text: "Saya ingin menguasai teknologi masa depan." },
];

export const BAKAT_QUESTIONS: readonly BakatQuestion[] = [
  { id: 1, key: "linguistik", aspect: "Linguistik (Bahasa)", text: "Saya mudah mengungkapkan ide melalui tulisan atau lisan." },
  { id: 2, key: "logika_matematika", aspect: "Logika Matematika", text: "Saya suka berhitung dan memecahkan masalah logika." },
  { id: 3, key: "visual_spasial", aspect: "Visual Spasial", text: "Saya mudah memahami gambar dan desain." },
  { id: 4, key: "kinestetik", aspect: "Kinestetik", text: "Saya aktif bergerak dan belajar melalui praktik." },
  { id: 5, key: "musik", aspect: "Musik", text: "Saya peka terhadap nada dan irama." },
  { id: 6, key: "interpersonal", aspect: "Interpersonal", text: "Saya mudah memahami perasaan orang lain." },
  { id: 7, key: "intrapersonal", aspect: "Intrapersonal", text: "Saya mengenal diri saya dengan baik." },
  { id: 8, key: "naturalis", aspect: "Naturalis", text: "Saya menyukai tumbuhan, hewan, dan alam." },
];

export const RIASEC_QUESTIONS: readonly RiasecQuestion[] = [
  // R - Realistic (1-6)
  { id: 1, code: "R", text: "Saya senang membuat atau memperbaiki sesuatu dengan tangan." },
  { id: 2, code: "R", text: "Saya tertarik menggunakan alat atau mesin." },
  { id: 3, code: "R", text: "Saya senang melakukan kegiatan praktik daripada hanya membaca teori." },
  { id: 4, code: "R", text: "Saya tertarik dengan pekerjaan yang dilakukan di luar ruangan." },
  { id: 5, code: "R", text: "Saya senang membuat benda atau produk yang dapat digunakan." },
  { id: 6, code: "R", text: "Saya tertarik mempelajari cara kerja kendaraan, mesin, atau peralatan." },
  // I - Investigative (7-12)
  { id: 7, code: "I", text: "Saya senang mencari tahu mengapa sesuatu bisa terjadi." },
  { id: 8, code: "I", text: "Saya suka memecahkan soal atau masalah yang menantang." },
  { id: 9, code: "I", text: "Saya tertarik melakukan eksperimen atau penelitian sederhana." },
  { id: 10, code: "I", text: "Saya senang mengamati, membandingkan, dan menemukan pola." },
  { id: 11, code: "I", text: "Saya tertarik mempelajari sains, teknologi, atau ilmu pengetahuan." },
  { id: 12, code: "I", text: "Saya senang mencari informasi sebelum mengambil kesimpulan." },
  // A - Artistic (13-18)
  { id: 13, code: "A", text: "Saya senang menggambar, melukis, atau membuat karya visual." },
  { id: 14, code: "A", text: "Saya tertarik membuat desain atau karya kreatif." },
  { id: 15, code: "A", text: "Saya senang menulis cerita, puisi, atau membuat tulisan kreatif." },
  { id: 16, code: "A", text: "Saya menikmati kegiatan musik, bernyanyi, atau memainkan alat musik." },
  { id: 17, code: "A", text: "Saya senang menemukan cara yang berbeda dan unik dalam mengerjakan sesuatu." },
  { id: 18, code: "A", text: "Saya tertarik pada fotografi, video, animasi, atau desain digital." },
  // S - Social (19-24)
  { id: 19, code: "S", text: "Saya senang membantu teman yang sedang mengalami kesulitan." },
  { id: 20, code: "S", text: "Saya senang berdiskusi dan berbicara dengan orang lain." },
  { id: 21, code: "S", text: "Saya tertarik mengajar atau menjelaskan sesuatu kepada orang lain." },
  { id: 22, code: "S", text: "Saya senang bekerja dalam kelompok." },
  { id: 23, code: "S", text: "Saya mudah memahami perasaan atau keadaan orang lain." },
  { id: 24, code: "S", text: "Saya tertarik melakukan kegiatan yang bermanfaat bagi masyarakat." },
  // E - Enterprising (25-30)
  { id: 25, code: "E", text: "Saya senang menjadi pemimpin dalam kegiatan kelompok." },
  { id: 26, code: "E", text: "Saya berani menyampaikan ide atau pendapat di depan orang lain." },
  { id: 27, code: "E", text: "Saya tertarik membuat atau menjalankan usaha." },
  { id: 28, code: "E", text: "Saya senang meyakinkan orang lain terhadap ide yang saya miliki." },
  { id: 29, code: "E", text: "Saya senang mengambil inisiatif ketika melihat suatu masalah." },
  { id: 30, code: "E", text: "Saya tertarik mempelajari pemasaran, bisnis, atau cara menjual produk." },
  // C - Conventional (31-36)
  { id: 31, code: "C", text: "Saya senang menyusun data atau informasi agar lebih rapi." },
  { id: 32, code: "C", text: "Saya senang membuat daftar dan membuat jadwal kegiatan." },
  { id: 33, code: "C", text: "Saya teliti ketika mengerjakan tugas yang membutuhkan ketepatan." },
  { id: 34, code: "C", text: "Saya senang bekerja menggunakan komputer untuk mengolah data atau dokumen." },
  { id: 35, code: "C", text: "Saya nyaman mengikuti aturan dan langkah kerja yang jelas." },
  { id: 36, code: "C", text: "Saya senang mengarsipkan, mencatat atau mengelompokkan informasi." },
];

export const OPEN_QUESTIONS: readonly OpenQuestionDef[] = [
  {
    key: "citaCita",
    number: 1,
    label: "Cita-cita saya adalah",
    placeholder: "Contoh: Teknisi jaringan, wirausaha digital, atau staf administrasi profesional",
  },
  {
    key: "kegiatanFavorit",
    number: 2,
    label: "Kegiatan favorit saya",
    placeholder: "Contoh: Merakit komputer, mendesain poster, atau berorganisasi",
  },
  {
    key: "prestasi",
    number: 3,
    label: "Prestasi yang pernah saya raih",
    placeholder: "Tulis prestasi akademik/non-akademik, atau tulis 'Belum ada' bila belum",
  },
  {
    key: "keterampilan",
    number: 4,
    label: "Keterampilan yang ingin saya kembangkan",
    placeholder: "Contoh: Public speaking, pemrograman web, akuntansi, atau bahasa Inggris",
  },
  {
    key: "dukungan",
    number: 5,
    label: "Dukungan yang saya butuhkan dari sekolah atau guru BK",
    placeholder: "Contoh: Bimbingan pemilihan PKL, info sertifikasi kompetensi, atau rencana kuliah",
    multiline: true,
  },
];

export const RIASEC_META: Record<
  RiasecCode,
  {
    readonly name: string;
    readonly short: string;
    readonly subtitle: string;
    readonly color: string;
    readonly description: string;
    readonly explorationSteps: readonly string[];
    readonly careerExamples: readonly string[];
  }
> = {
  R: {
    name: "Realistic (Praktis)",
    short: "Realistic",
    subtitle: "Praktik, alat, perangkat & lapangan",
    color: "#0B5146",
    description:
      "Cenderung menyukai kegiatan praktik langsung, penggunaan alat, perangkat jaringan, mesin, dan menghasilkan produk nyata.",
    explorationSteps: [
      "Ikuti proyek praktik lab jaringan/perangkat atau ekstrakurikuler teknis untuk membangun portofolio kerja nyata.",
      "Diskusikan peluang sertifikasi keahlian (BNSP/Cisco/MikroTik) dan penempatan PKL lapangan bersama Guru BK.",
    ],
    careerExamples: ["Teknisi Jaringan (TJKT)", "Hardware & IT Support", "Teknisi Otomasi", "Engineer Lapangan"],
  },
  I: {
    name: "Investigative (Analitis)",
    short: "Investigative",
    subtitle: "Analisis, riset & pemecahan masalah",
    color: "#1B5E7A",
    description:
      "Gemar mencari tahu sebab-akibat, menganalisis data, memecahkan persoalan logis, dan mendalami sains atau teknologi.",
    explorationSteps: [
      "Coba proyek pemecahan masalah berbasis data, pemrograman dasar, atau riset kecil bersama guru produktif.",
      "Konsultasikan jalur studi lanjut vokasi/perguruan tinggi di bidang informatika, sains data, atau teknik bersama Guru BK.",
    ],
    careerExamples: ["Software Developer", "Analis Sistem & Keamanan Siber", "Analis Data", "Peneliti Terapan"],
  },
  A: {
    name: "Artistic (Kreatif)",
    short: "Artistic",
    subtitle: "Desain, visual, tulisan & ekspresi",
    color: "#9A4A2E",
    description:
      "Ekspresif, imajinatif, dan senang menghasilkan karya visual, desain digital, tulisan kreatif, foto, atau konten media.",
    explorationSteps: [
      "Kumpulkan 3 sampai 5 karya terbaik (desain, tulisan, atau konten sekolah) ke dalam satu folder portofolio.",
      "Bahas proyek kreatif sekolah atau pilihan PKL di bidang desain dan komunikasi visual bersama Guru BK.",
    ],
    careerExamples: ["Desainer Grafis / UI-UX", "Content Creator & Video Editor", "Fotografer", "Penulis Kreatif"],
  },
  S: {
    name: "Social (Sosial)",
    short: "Social",
    subtitle: "Membantu, mengajar & kolaborasi tim",
    color: "#2C6E49",
    description:
      "Senang membantu orang lain, berkomunikasi, bekerja dalam kelompok, dan terlibat dalam kegiatan pelayanan masyarakat.",
    explorationSteps: [
      "Ambil peran aktif di kegiatan OSIS, mentor sebaya, atau panitia layanan siswa untuk melatih komunikasi.",
      "Diskusikan minat bidang pelayanan publik, pendidikan, atau manajemen SDM bersama Guru BK.",
    ],
    careerExamples: ["Pendidik / Instruktur", "Layanan Pelanggan & Humas", "Staf HRD", "Fasilitator Sosial"],
  },
  E: {
    name: "Enterprising (Wirausaha)",
    short: "Enterprising",
    subtitle: "Kepemimpinan, bisnis & inisiatif",
    color: "#8A5A00",
    description:
      "Berani mengambil inisiatif, percaya diri menyampaikan gagasan, memimpin tim, dan tertarik pemasaran maupun kewirausahaan.",
    explorationSteps: [
      "Uji ide usaha kecil atau proyek pemasaran produk sekolah di kelas PKK (Produk Kreatif & Kewirausahaan).",
      "Susun rencana pengembangan kepemimpinan atau PKL di unit bisnis/pemasaran bersama Guru BK.",
    ],
    careerExamples: ["Wirausaha / Pemilik Usaha", "Digital Marketing", "Koordinator Proyek", "Pengembangan Bisnis"],
  },
  C: {
    name: "Conventional (Terstruktur)",
    short: "Conventional",
    subtitle: "Data, arsip, ketelitian & prosedur",
    color: "#334E68",
    description:
      "Teliti, rapi, nyaman bekerja dengan jadwal dan prosedur jelas, serta menyukai pengolahan dokumen, angka, dan arsip digital.",
    explorationSteps: [
      "Latih keterampilan pengolahan spreadsheet, kearsipan digital, dan administrasi perkantoran secara terstruktur.",
      "Diskusikan pilihan PKL perkantoran (MPLB), keuangan, atau operator administrasi bersama Guru BK.",
    ],
    careerExamples: ["Administrasi Perkantoran (MPLB)", "Staf Keuangan & Pembukuan", "Operator Data & Arsip", "Quality Control"],
  },
};

export function getMinatCategory(score: number): MinatLevel {
  if (score >= 17) return "Sangat Tinggi";
  if (score >= 13) return "Tinggi";
  if (score >= 9) return "Sedang";
  return "Rendah";
}

const CODE_ORDER: readonly RiasecCode[] = ["R", "I", "A", "S", "E", "C"];

export function computeRiasecResult(
  minatAnswers: Record<number, number>,
  bakatAnswers: Record<number, number>,
  riasecAnswers: Record<number, number>,
): ComputedRiasecResult {
  const minatScores: Record<MinatCategoryKey, number> = {
    akademik: 0,
    sains_teknologi: 0,
    seni: 0,
    bahasa: 0,
    sosial: 0,
    olahraga: 0,
    kewirausahaan: 0,
    teknologi_digital: 0,
  };
  for (const q of MINAT_QUESTIONS) {
    const val = Number(minatAnswers[q.id] ?? 0);
    if (val >= 1 && val <= 4) {
      minatScores[q.category] += val;
    }
  }

  const bakatScores: Record<BakatKey, number> = {
    linguistik: 0,
    logika_matematika: 0,
    visual_spasial: 0,
    kinestetik: 0,
    musik: 0,
    interpersonal: 0,
    intrapersonal: 0,
    naturalis: 0,
  };
  for (const q of BAKAT_QUESTIONS) {
    const val = Number(bakatAnswers[q.id] ?? 0);
    if (val >= 1 && val <= 4) {
      bakatScores[q.key] = val;
    }
  }

  const riasecScores: Record<RiasecCode, number> = { R: 0, I: 0, A: 0, S: 0, E: 0, C: 0 };
  for (const q of RIASEC_QUESTIONS) {
    const val = Number(riasecAnswers[q.id] ?? 0);
    if (val >= 1 && val <= 4) {
      riasecScores[q.code] += val;
    }
  }

  // Deterministic ranking: descending score, tie-broken by standard Holland R-I-A-S-E-C order.
  const rankedCodes = [...CODE_ORDER].sort((a, b) => {
    const diff = riasecScores[b] - riasecScores[a];
    if (diff !== 0) return diff;
    return CODE_ORDER.indexOf(a) - CODE_ORDER.indexOf(b);
  });

  const top3 = rankedCodes.slice(0, 3);
  const thirdScore = riasecScores[top3[2]!];
  const tiedAtBoundary = rankedCodes.slice(3).filter((c) => riasecScores[c] === thirdScore);
  const tiedWithinTop3 =
    riasecScores[top3[0]!] === riasecScores[top3[1]!] ||
    riasecScores[top3[1]!] === riasecScores[top3[2]!];
  const hasTieInTop3 = tiedWithinTop3 || tiedAtBoundary.length > 0;

  let tiedNote: string | null = null;
  if (tiedAtBoundary.length > 0) {
    const tiedCodes = [...top3.filter((c) => riasecScores[c] === thirdScore), ...tiedAtBoundary];
    tiedNote = `Terdapat skor seri pada batas 3 besar: ${tiedCodes.join(" dan ")} sama-sama memperoleh ${thirdScore} poin pada peringkat ketiga. Diskusikan bersama Guru BK.`;
  } else if (tiedWithinTop3) {
    tiedNote = "Beberapa tipe minat memiliki skor yang sama kuat. Gunakan uraian semua skor teratas saat berdiskusi dengan Guru BK.";
  }

  const topTalents = [...BAKAT_QUESTIONS]
    .sort((a, b) => {
      const diff = (bakatScores[b.key] ?? 0) - (bakatScores[a.key] ?? 0);
      if (diff !== 0) return diff;
      return a.id - b.id;
    })
    .slice(0, 3)
    .map((q) => q.aspect);

  return {
    instrumentVersion: INSTRUMENT_VERSION,
    minatScores,
    bakatScores,
    riasecScores,
    hollandCode: top3.join(""),
    dominant: top3[0]!,
    rankedCodes,
    hasTieInTop3,
    tiedNote,
    topTalents,
  };
}

/**
 * Neutralize spreadsheet formula injection (=, +, -, @, tab, CR) when exporting CSV.
 */
export function escapeCsvCell(value: unknown): string {
  const raw = String(value ?? "");
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}
