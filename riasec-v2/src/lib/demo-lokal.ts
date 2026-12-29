/**
 * Dataset sintetis RIASEC KHUSUS LOKAL & STAGING (`RIASEC_LOCAL_DEMO=1`).
 * Ditolak pada `NODE_ENV === "production"`.
 */
import {
  BAKAT_QUESTIONS,
  computeRiasecResult,
  DEFAULT_PERIOD_LABEL,
  INSTRUMENT_VERSION,
  MINAT_QUESTIONS,
  RIASEC_QUESTIONS,
  type OpenAnswers,
  type RiasecCode,
} from "./riasec-instrument";

export type DemoMasterStudent = {
  readonly id: string;
  readonly nis: string;
  readonly nama: string;
  readonly kelas: string;
  readonly jenisKelamin: "L" | "P";
  readonly periode: string;
  readonly status: "AKTIF" | "NONAKTIF";
  readonly createdAt: string;
};

export type DemoAssessmentSeed = {
  readonly id: string;
  readonly periodLabel: string;
  readonly nis: string;
  readonly nama: string;
  readonly kelas: string;
  readonly jenisKelamin: "L" | "P";
  readonly hollandCode: string;
  readonly dominant: RiasecCode;
  readonly minatScores: ReturnType<typeof computeRiasecResult>["minatScores"];
  readonly bakatScores: ReturnType<typeof computeRiasecResult>["bakatScores"];
  readonly riasecScores: ReturnType<typeof computeRiasecResult>["riasecScores"];
  readonly topTalents: readonly string[];
  readonly openAnswers: OpenAnswers;
  readonly rawAnswers: {
    readonly minat: Record<number, number>;
    readonly bakat: Record<number, number>;
    readonly riasec: Record<number, number>;
  };
  readonly instrumentVersion: string;
  readonly submittedBySub: string;
  readonly createdAt: string;
};

function buildAnswersForDominant(dominant: RiasecCode, secondary: RiasecCode) {
  const minat: Record<number, number> = {};
  for (const q of MINAT_QUESTIONS) {
    minat[q.id] = q.id % 3 === 0 ? 4 : q.id % 2 === 0 ? 3 : 2;
  }
  const bakat: Record<number, number> = {};
  for (const q of BAKAT_QUESTIONS) {
    bakat[q.id] = q.id <= 3 ? 4 : 3;
  }
  const riasec: Record<number, number> = {};
  for (const q of RIASEC_QUESTIONS) {
    if (q.code === dominant) riasec[q.id] = 4;
    else if (q.code === secondary) riasec[q.id] = 3;
    else riasec[q.id] = 2;
  }
  return { minat, bakat, riasec };
}

export function buatDataUjiRiasec(): {
  students: DemoMasterStudent[];
  assessments: DemoAssessmentSeed[];
} {
  const roster: Array<{
    id: string;
    nis: string;
    nama: string;
    kelas: string;
    jk: "L" | "P";
    dom?: RiasecCode;
    sec?: RiasecCode;
  }> = [
    { id: "uji-ria-s01", nis: "demo-student-001", nama: "Demo Siswa Satu (Uji)", kelas: "XI TJKT 1", jk: "L", dom: "R", sec: "I" },
    { id: "uji-ria-s02", nis: "UJI202601", nama: "Siswa Uji 01", kelas: "X TJKT 1", jk: "L", dom: "I", sec: "R" },
    { id: "uji-ria-s03", nis: "UJI202602", nama: "Siswa Uji 02", kelas: "X TJKT 1", jk: "P", dom: "R", sec: "C" },
    { id: "uji-ria-s04", nis: "UJI202603", nama: "Siswa Uji 03", kelas: "X TJKT 1", jk: "L", dom: "A", sec: "I" },
    { id: "uji-ria-s05", nis: "UJI202604", nama: "Siswa Uji 04", kelas: "X MPLB 1", jk: "P", dom: "C", sec: "E" },
    { id: "uji-ria-s06", nis: "UJI202605", nama: "Siswa Uji 05", kelas: "X MPLB 1", jk: "P", dom: "S", sec: "C" },
    { id: "uji-ria-s07", nis: "UJI202606", nama: "Siswa Uji 06", kelas: "X MPLB 1", jk: "L", dom: "E", sec: "S" },
    { id: "uji-ria-s08", nis: "UJI202607", nama: "Siswa Uji 07", kelas: "XI TJKT 1", jk: "P", dom: "I", sec: "C" },
    { id: "uji-ria-s09", nis: "UJI202608", nama: "Siswa Uji 08", kelas: "XI MPLB 1", jk: "L", dom: "E", sec: "C" },
    { id: "uji-ria-s10", nis: "UJI202609", nama: "Siswa Uji 09", kelas: "XI MPLB 1", jk: "P" },
    { id: "uji-ria-s11", nis: "UJI202610", nama: "Siswa Uji 10", kelas: "X TJKT 1", jk: "L" },
    { id: "uji-ria-s12", nis: "UJI202611", nama: "Siswa Uji 11", kelas: "XI TJKT 1", jk: "P" },
  ];

  const students: DemoMasterStudent[] = roster.map((r, idx) => ({
    id: r.id,
    nis: r.nis,
    nama: r.nama,
    kelas: r.kelas,
    jenisKelamin: r.jk,
    periode: DEFAULT_PERIOD_LABEL,
    status: "AKTIF",
    createdAt: new Date(Date.UTC(2026, 10, 1 + idx, 8, 0, 0)).toISOString(),
  }));

  const assessments: DemoAssessmentSeed[] = roster
    .filter((r) => Boolean(r.dom && r.sec))
    .map((r, idx) => {
      const rawAnswers = buildAnswersForDominant(r.dom!, r.sec!);
      const computed = computeRiasecResult(rawAnswers.minat, rawAnswers.bakat, rawAnswers.riasec);
      return {
        id: `uji-ria-a${String(idx + 1).padStart(2, "0")}`,
        periodLabel: DEFAULT_PERIOD_LABEL,
        nis: r.nis,
        nama: r.nama,
        kelas: r.kelas,
        jenisKelamin: r.jk,
        hollandCode: computed.hollandCode,
        dominant: computed.dominant,
        minatScores: computed.minatScores,
        bakatScores: computed.bakatScores,
        riasecScores: computed.riasecScores,
        topTalents: computed.topTalents,
        openAnswers: {
          citaCita: "Teknisi / Administrasi Profesional (Data Uji)",
          kegiatanFavorit: "Praktik laboratorium & proyek kelompok (Data Uji)",
          prestasi: "Peserta lomba kompetensi siswa tingkat sekolah (Data Uji)",
          keterampilan: "Komunikasi kerja & sertifikasi kompetensi (Data Uji)",
          dukungan: "Arahan penempatan PKL yang sesuai bakat (Data Uji)",
        },
        rawAnswers,
        instrumentVersion: INSTRUMENT_VERSION,
        submittedBySub: r.nis === "demo-student-001" ? "demo-user-siswa-1" : "demo-user-bk",
        createdAt: new Date(Date.UTC(2026, 10, 10 + idx, 9, 0, 0)).toISOString(),
      };
    });

  return { students, assessments };
}
