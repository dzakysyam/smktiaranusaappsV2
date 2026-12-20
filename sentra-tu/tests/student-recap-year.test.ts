import test from "node:test";
import assert from "node:assert/strict";
import { buildAllStudentsArrears, type RecapChargeInput } from "../src/lib/student-recap";

const murid = { id: "m1", nis: "UJI-1", nama: "Murid Uji", angkatan: 2025, jurusan: "TJKT", tingkat: 11, rombel: "XI TJKT 1", status: "AKTIF" };
const spp = (id: string, period: string, amount: number, tahunAjaran: string | null): RecapChargeInput => ({ id, jenis: "SPP", period, tahunAjaran, tingkatSaatTerbit: 11, amount, paid: 0, pending: 0 });

test("SEN-01: filter tahun ajaran memakai tahun efektif untuk SPP tanpa tahun", () => {
  const { rows: [tanpaFilter] } = buildAllStudentsArrears([{ student: murid, charges: [spp("a", "2025-07", 100000, null), spp("b", "2026-07", 200000, "2026/2027")] }]);
  assert.equal(tanpaFilter!.sppMonthsDue, 2);
  assert.equal(tanpaFilter!.sppArrears, 300000);
  const { rows: [terfilter] } = buildAllStudentsArrears([{ student: murid, charges: [spp("a", "2025-07", 100000, null), spp("b", "2026-07", 200000, "2026/2027")] }], { tahunAjaran: "2026/2027" });
  assert.equal(terfilter!.sppMonthsDue, 1);
  assert.equal(terfilter!.sppArrears, 200000);
  const { rows: hasil } = buildAllStudentsArrears([{ student: murid, charges: [spp("c", "2026-06", 100000, null)] }], { tahunAjaran: "2026/2027" });
  assert.equal(hasil.reduce((n, r) => n + r.sppArrears, 0), 0);
});

