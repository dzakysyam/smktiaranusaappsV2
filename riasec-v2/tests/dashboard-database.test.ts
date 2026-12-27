import { test } from "node:test";
import assert from "node:assert/strict";
import { getBkDashboardData } from "../src/lib/repository";

test("dasbor membaca skema siap pakai tanpa DDL dan bisa pulih setelah kesalahan sementara", async (t) => {
  const previous = Object.getOwnPropertyDescriptor(globalThis, "riasecPgPool");
  t.after(() => {
    if (previous) Object.defineProperty(globalThis, "riasecPgPool", previous);
    else Reflect.deleteProperty(globalThis, "riasecPgPool");
  });

  let offline = true;
  const queries: string[] = [];
  const pool = {
    async query(sql: string) {
      queries.push(sql.trim());
      if (offline) throw new Error("offline");
      if (sql.includes("to_regclass")) {
        return { rows: [{ has_schema: true, has_table: true, has_status: true }] };
      }
      if (sql.includes("FROM riasec.assessments")) return { rows: [] };
      if (sql.includes("FROM riasec.master_students")) {
        return { rows: [{
          id: "1", nama: "Uji", nis: "001", periode: "2026/2027",
          jenis_kelamin: "L", kelas: "X-A", created_at: new Date(),
        }] };
      }
      throw new Error("Kueri tidak didukung oleh pembaca");
    },
  };
  Object.defineProperty(globalThis, "riasecPgPool", { value: pool, configurable: true });
  await assert.rejects(getBkDashboardData(), (error: unknown) =>
    error instanceof Error && error.cause instanceof Error && error.cause.message === 'offline');
  offline = false;
  const dashboards = await Promise.all([getBkDashboardData(), getBkDashboardData()]);
  assert.deepEqual(dashboards.map((d) => [d.totalSiswa, d.belumAsesmen]), [[1, 1], [1, 1]]);
  assert.ok(queries.every((sql) => sql.startsWith("SELECT")));
});
