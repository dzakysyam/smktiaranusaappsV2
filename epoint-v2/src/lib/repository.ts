import type { Prisma } from "@prisma/client";
import {
  SKOR_AWAL,
  enrichStudentSummary,
  sortStudentsByScore,
  type StudentComputedSummary,
} from "@/domain/points";
import type { EpointSession } from "./session";
import { prisma } from "./prisma";
import type { CreateAchievementInput, CreateStudentInput, CreateViolationInput, UpdateStudentInput } from "./validation";

export type StudentDetailHistoryItem = {
  readonly id: number;
  readonly jenis: "pelanggaran" | "prestasi";
  readonly kode: string;
  readonly judul: string;
  readonly tingkat: string;
  readonly poin: number;
  readonly tanggal: string;
  readonly keterangan: string;
  readonly petugasNama: string;
  readonly petugasRole: string;
};

export async function listClasses() {
  return prisma.kelas.findMany({
    orderBy: [{ jurusan: "asc" }, { namaKelas: "asc" }],
  });
}

export async function listCategories() {
  const [pelanggaran, prestasi] = await Promise.all([
    prisma.kategoriPelanggaran.findMany({ orderBy: [{ tingkat: "asc" }, { kode: "asc" }] }),
    prisma.kategoriPrestasi.findMany({ orderBy: [{ poin: "asc" }, { kode: "asc" }] }),
  ]);
  return { pelanggaran, prestasi };
}

export async function listStudents(filters?: {
  readonly q?: string;
  readonly jurusan?: "" | "MPLB" | "TJKT";
  readonly kelasId?: number;
  readonly status?: "AKTIF" | "NONAKTIF" | "LULUS" | "PINDAH" | "KELUAR" | "ALL";
  readonly urut?: "terendah" | "tertinggi";
}): Promise<StudentComputedSummary[]> {
  const where: Prisma.SiswaWhereInput =
    filters?.status === "ALL" ? {} : { status: filters?.status ?? "AKTIF" };
  if (filters?.kelasId && filters.kelasId > 0) {
    where.kelasId = filters.kelasId;
  }
  if (filters?.jurusan) {
    where.kelas = { jurusan: filters.jurusan };
  }
  if (filters?.q) {
    const q = filters.q.trim();
    if (q) {
      where.OR = [
        { nama: { contains: q, mode: "insensitive" } },
        { nis: { contains: q, mode: "insensitive" } },
        { nisn: { contains: q, mode: "insensitive" } },
      ];
    }
  }

  const students = await prisma.siswa.findMany({
    where,
    include: {
      kelas: true,
      riwayatPelanggaran: { include: { kategori: true } },
      riwayatPrestasi: { include: { kategori: true } },
    },
    orderBy: [{ kelas: { jurusan: "asc" } }, { kelas: { namaKelas: "asc" } }, { nama: "asc" }],
  });

  const enriched = students.map((s) => {
    const totalPelanggaran = s.riwayatPelanggaran.reduce((acc, r) => acc + r.kategori.poin, 0);
    const totalPrestasi = s.riwayatPrestasi.reduce((acc, r) => acc + r.kategori.poin, 0);
    return enrichStudentSummary({
      id: s.id,
      nis: s.nis,
      nisn: s.nisn,
      nama: s.nama,
      kelasId: s.kelasId,
      namaKelas: s.kelas.namaKelas,
      jurusan: s.kelas.jurusan,
      jenisKelamin: s.jenisKelamin,
      status: s.status,
      tahunLulus: s.tahunLulus,
      totalPelanggaran,
      jumlahPelanggaran: s.riwayatPelanggaran.length,
      totalPrestasi,
      jumlahPrestasi: s.riwayatPrestasi.length,
    });
  });

  if (filters?.urut) {
    return sortStudentsByScore(enriched, filters.urut);
  }
  return enriched;
}

export async function getStudentDetail(id: number) {
  const student = await prisma.siswa.findUnique({
    where: { id },
    include: {
      kelas: true,
      riwayatPelanggaran: {
        include: { kategori: true },
        orderBy: [{ tanggal: "desc" }, { id: "desc" }],
      },
      riwayatPrestasi: {
        include: { kategori: true },
        orderBy: [{ tanggal: "desc" }, { id: "desc" }],
      },
    },
  });
  if (!student) return null;

  const totalPelanggaran = student.riwayatPelanggaran.reduce(
    (sum, item) => sum + item.kategori.poin,
    0,
  );
  const totalPrestasi = student.riwayatPrestasi.reduce(
    (sum, item) => sum + item.kategori.poin,
    0,
  );
  const summary = enrichStudentSummary({
    id: student.id,
    nis: student.nis,
    nisn: student.nisn,
    nama: student.nama,
    kelasId: student.kelasId,
    namaKelas: student.kelas.namaKelas,
    jurusan: student.kelas.jurusan,
    totalPelanggaran,
    jumlahPelanggaran: student.riwayatPelanggaran.length,
    totalPrestasi,
    jumlahPrestasi: student.riwayatPrestasi.length,
  });

  const history: StudentDetailHistoryItem[] = [
    ...student.riwayatPelanggaran.map((r) => ({
      id: r.id,
      jenis: "pelanggaran" as const,
      kode: r.kategori.kode,
      judul: r.kategori.namaPelanggaran,
      tingkat: r.kategori.tingkat,
      poin: r.kategori.poin,
      tanggal: r.tanggal.toISOString().slice(0, 10),
      keterangan: r.keterangan ?? "",
      petugasNama: r.petugasNama,
      petugasRole: r.petugasRole,
    })),
    ...student.riwayatPrestasi.map((r) => ({
      id: r.id,
      jenis: "prestasi" as const,
      kode: r.kategori.kode,
      judul: r.kategori.namaPrestasi,
      tingkat: r.kategori.tingkat,
      poin: r.kategori.poin,
      tanggal: r.tanggal.toISOString().slice(0, 10),
      keterangan: r.keterangan ?? "",
      petugasNama: r.petugasNama,
      petugasRole: r.petugasRole,
    })),
  ].sort((a, b) => (a.tanggal < b.tanggal ? 1 : a.tanggal > b.tanggal ? -1 : b.id - a.id));

  return {
    student: summary,
    status: student.status,
    waliKelas: student.kelas.waliKelas ?? "-",
    history,
  };
}

export async function getDashboardData() {
  const [students, recentViolations, recentAchievements] = await Promise.all([
    listStudents(),
    prisma.riwayatPelanggaran.findMany({
      include: {
        siswa: { include: { kelas: true } },
        kategori: true,
      },
      orderBy: [{ tanggal: "desc" }, { id: "desc" }],
      take: 15,
    }),
    prisma.riwayatPrestasi.findMany({
      include: {
        siswa: { include: { kelas: true } },
        kategori: true,
      },
      orderBy: [{ tanggal: "desc" }, { id: "desc" }],
      take: 15,
    }),
  ]);

  const [violationSeverityRows, allViolationCounts] = await Promise.all([
    prisma.riwayatPelanggaran.findMany({
      include: {
        kategori: { select: { tingkat: true, poin: true } },
        siswa: { include: { kelas: { select: { jurusan: true } } } },
      },
    }),
    prisma.riwayatPrestasi.count(),
  ]);

  let ringan = 0;
  let sedang = 0;
  let berat = 0;
  let mplbKasus = 0;
  let tjktKasus = 0;
  let totalPoinPelanggaran = 0;

  for (const row of violationSeverityRows) {
    totalPoinPelanggaran += row.kategori.poin;
    if (row.kategori.tingkat === "RINGAN") ringan += 1;
    else if (row.kategori.tingkat === "SEDANG") sedang += 1;
    else berat += 1;

    if (row.siswa.kelas.jurusan === "MPLB") mplbKasus += 1;
    else tjktKasus += 1;
  }

  // Sesuai index.php lama: perlu pembinaan hanya siswa yang punya pelanggaran atau skor < SKOR_AWAL
  const perluPembinaan = sortStudentsByScore(
    students.filter((s) => s.jumlahPelanggaran > 0 || s.skor < SKOR_AWAL),
    "terendah",
  ).slice(0, 8);

  // Siswa terbaik hanya siswa yang memiliki prestasi
  const siswaBerprestasi = sortStudentsByScore(
    students.filter((s) => s.jumlahPrestasi > 0),
    "tertinggi",
  ).slice(0, 8);

  const aktivitasTerbaru = [
    ...recentViolations.map((v) => ({
      key: `v-${v.id}`,
      jenis: "pelanggaran" as const,
      siswaId: v.siswaId,
      siswaNama: v.siswa.nama,
      kelas: v.siswa.kelas.namaKelas,
      judul: v.kategori.namaPelanggaran,
      kode: v.kategori.kode,
      poin: v.kategori.poin,
      tanggal: v.tanggal.toISOString().slice(0, 10),
      petugasNama: v.petugasNama,
    })),
    ...recentAchievements.map((a) => ({
      key: `a-${a.id}`,
      jenis: "prestasi" as const,
      siswaId: a.siswaId,
      siswaNama: a.siswa.nama,
      kelas: a.siswa.kelas.namaKelas,
      judul: a.kategori.namaPrestasi,
      kode: a.kategori.kode,
      poin: a.kategori.poin,
      tanggal: a.tanggal.toISOString().slice(0, 10),
      petugasNama: a.petugasNama,
    })),
  ]
    .sort((a, b) => (a.tanggal < b.tanggal ? 1 : a.tanggal > b.tanggal ? -1 : 0))
    .slice(0, 10);

  return {
    isDemo:
      process.env.NODE_ENV !== "production" &&
      students.some((s) => s.nis.startsWith("DEMO-")),
    kpi: {
      totalSiswaAktif: students.length,
      totalPelanggaran: violationSeverityRows.length,
      totalPoinPelanggaran,
      totalPrestasi: allViolationCounts,
      totalPerluPembinaan: students.filter((s) => s.jumlahPelanggaran > 0 || s.skor < SKOR_AWAL)
        .length,
    },
    breakdown: {
      ringan,
      sedang,
      berat,
      mplbKasus,
      tjktKasus,
    },
    perluPembinaan,
    siswaBerprestasi,
    aktivitasTerbaru,
  };
}

export async function listRecentViolations(limit = 15) {
  const rows = await prisma.riwayatPelanggaran.findMany({
    include: {
      siswa: { include: { kelas: true } },
      kategori: true,
    },
    orderBy: [{ tanggal: "desc" }, { id: "desc" }],
    take: limit,
  });
  return rows.map((r) => ({
    id: r.id,
    siswaId: r.siswaId,
    siswaNama: r.siswa.nama,
    nis: r.siswa.nis,
    kelas: r.siswa.kelas.namaKelas,
    kode: r.kategori.kode,
    namaPelanggaran: r.kategori.namaPelanggaran,
    tingkat: r.kategori.tingkat,
    poin: r.kategori.poin,
    tanggal: r.tanggal.toISOString().slice(0, 10),
    keterangan: r.keterangan ?? "",
    petugasNama: r.petugasNama,
    petugasRole: r.petugasRole,
  }));
}

export async function listRecentAchievements(limit = 15) {
  const rows = await prisma.riwayatPrestasi.findMany({
    include: {
      siswa: { include: { kelas: true } },
      kategori: true,
    },
    orderBy: [{ tanggal: "desc" }, { id: "desc" }],
    take: limit,
  });
  return rows.map((r) => ({
    id: r.id,
    siswaId: r.siswaId,
    siswaNama: r.siswa.nama,
    nis: r.siswa.nis,
    kelas: r.siswa.kelas.namaKelas,
    kode: r.kategori.kode,
    namaPrestasi: r.kategori.namaPrestasi,
    tingkat: r.kategori.tingkat,
    poin: r.kategori.poin,
    tanggal: r.tanggal.toISOString().slice(0, 10),
    keterangan: r.keterangan ?? "",
    petugasNama: r.petugasNama,
    petugasRole: r.petugasRole,
  }));
}

export async function createViolations(input: CreateViolationInput, actor: EpointSession) {
  const dateObj = new Date(`${input.tanggal}T00:00:00.000Z`);

  return prisma.$transaction(async (tx) => {
    const siswa = await tx.siswa.findUnique({
      where: { id: input.siswaId },
      include: { kelas: true },
    });
    if (!siswa || siswa.status !== "AKTIF") {
      throw new Error("SISWA_TIDAK_VALID");
    }

    const categories = await tx.kategoriPelanggaran.findMany({
      where: { id: { in: input.kategoriIds } },
    });
    if (categories.length !== input.kategoriIds.length) {
      throw new Error("KATEGORI_TIDAK_VALID");
    }

    const createdIds: number[] = [];
    let totalPoin = 0;

    for (const category of categories) {
      const created = await tx.riwayatPelanggaran.create({
        data: {
          siswaId: siswa.id,
          kategoriId: category.id,
          tanggal: dateObj,
          keterangan: input.keterangan || null,
          petugasSub: actor.sub,
          petugasNama: actor.name,
          petugasRole: actor.role,
        },
      });
      createdIds.push(created.id);
      totalPoin += category.poin;
    }

    await tx.auditLog.create({
      data: {
        actorSub: actor.sub,
        actorNama: actor.name,
        actorRole: actor.role,
        action: "epoint.violation_created",
        targetType: "siswa",
        targetId: String(siswa.id),
        detail: {
          nis: siswa.nis,
          kategoriIds: input.kategoriIds,
          createdIds,
          totalPoin,
        },
      },
    });

    return {
      insertedCount: createdIds.length,
      createdIds,
      totalPoin,
      siswaNama: siswa.nama,
      namaKelas: siswa.kelas.namaKelas,
    };
  });
}

export async function createAchievement(input: CreateAchievementInput, actor: EpointSession) {
  const dateObj = new Date(`${input.tanggal}T00:00:00.000Z`);

  return prisma.$transaction(async (tx) => {
    const siswa = await tx.siswa.findUnique({
      where: { id: input.siswaId },
      include: { kelas: true },
    });
    if (!siswa || siswa.status !== "AKTIF") {
      throw new Error("SISWA_TIDAK_VALID");
    }

    const category = await tx.kategoriPrestasi.findUnique({
      where: { id: input.kategoriId },
    });
    if (!category) {
      throw new Error("KATEGORI_TIDAK_VALID");
    }

    const created = await tx.riwayatPrestasi.create({
      data: {
        siswaId: siswa.id,
        kategoriId: category.id,
        tanggal: dateObj,
        keterangan: input.keterangan || null,
        petugasSub: actor.sub,
        petugasNama: actor.name,
        petugasRole: actor.role,
      },
    });

    await tx.auditLog.create({
      data: {
        actorSub: actor.sub,
        actorNama: actor.name,
        actorRole: actor.role,
        action: "epoint.achievement_created",
        targetType: "siswa",
        targetId: String(siswa.id),
        detail: {
          nis: siswa.nis,
          kategoriId: category.id,
          createdId: created.id,
          poin: category.poin,
        },
      },
    });

    return {
      createdId: created.id,
      poin: category.poin,
      siswaNama: siswa.nama,
      namaKelas: siswa.kelas.namaKelas,
    };
  });
}

export async function deleteHistoryRecord(
  jenis: "pelanggaran" | "prestasi",
  id: number,
  actor: EpointSession,
) {
  return prisma.$transaction(async (tx) => {
    if (jenis === "pelanggaran") {
      const existing = await tx.riwayatPelanggaran.findUnique({ where: { id } });
      if (!existing) return null;
      await tx.riwayatPelanggaran.delete({ where: { id } });
      await tx.auditLog.create({
        data: {
          actorSub: actor.sub,
          actorNama: actor.name,
          actorRole: actor.role,
          action: "epoint.violation_deleted",
          targetType: "riwayat_pelanggaran",
          targetId: String(id),
          detail: { siswaId: existing.siswaId, kategoriId: existing.kategoriId },
        },
      });
      return existing.siswaId;
    }

    const existing = await tx.riwayatPrestasi.findUnique({ where: { id } });
    if (!existing) return null;
    await tx.riwayatPrestasi.delete({ where: { id } });
    await tx.auditLog.create({
      data: {
        actorSub: actor.sub,
        actorNama: actor.name,
        actorRole: actor.role,
        action: "epoint.achievement_deleted",
        targetType: "riwayat_prestasi",
        targetId: String(id),
        detail: { siswaId: existing.siswaId, kategoriId: existing.kategoriId },
      },
    });
    return existing.siswaId;
  });
}
