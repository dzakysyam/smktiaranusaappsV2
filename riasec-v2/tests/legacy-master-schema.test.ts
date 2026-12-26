import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getBkDashboardData } from '../src/lib/repository';

test('dasbor tetap membaca asesmen saat master siswa lama belum punya status dan ALTER ditolak', async (t) => {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'riasecPgPool');
  t.after(() => {
    if (previous) Object.defineProperty(globalThis, 'riasecPgPool', previous);
    else Reflect.deleteProperty(globalThis, 'riasecPgPool');
  });

  const pool = {
    async query(sql: string, values?: unknown[]) {
      if (sql.includes('to_regclass')) {
        return { rows: [{ has_schema: true, has_table: true, has_status: values?.[0] !== 'riasec.master_students' }] };
      }
      if (sql.startsWith('ALTER TABLE')) throw Object.assign(new Error('permission denied'), { code: '42501' });
      if (sql.includes('FROM riasec.master_students') && !sql.includes('FROM riasec.assessments')) {
        return { rows: [{ id: '1', nis: '001', nama: 'Siswa', kelas: 'X-A', jenis_kelamin: 'L', periode: '2026/2027', created_at: new Date() }] };
      }
      if (sql.includes('FROM riasec.assessments')) {
        if (sql.includes('m.status')) throw Object.assign(new Error('column m.status does not exist'), { code: '42703' });
        return { rows: [] };
      }
      throw new Error(`Kueri tidak didukung: ${sql}`);
    },
  };
  Object.defineProperty(globalThis, 'riasecPgPool', { value: pool, configurable: true });
  const data = await getBkDashboardData();
  assert.equal(data.totalSiswa, 1);
  assert.equal(data.belumAsesmen, 1);
});
