import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getReadyTracerStore, persistTracerRecords, TracerStore } from '../src/lib/tracer-store';

test('alumni tersimpan dan terbaca ulang dari PostgreSQL tanpa DDL pada tabel yang sudah ada', async (t) => {
  const globals = globalThis as typeof globalThis & {
    __tracerPgPool?: unknown; __tracerDbReady?: Promise<void>; __tracerStore?: TracerStore;
  };
  const previous = {
    pool: globals.__tracerPgPool, ready: globals.__tracerDbReady, store: globals.__tracerStore,
  };
  t.after(() => {
    globals.__tracerPgPool = previous.pool;
    globals.__tracerDbReady = previous.ready;
    globals.__tracerStore = previous.store;
  });
  const records = new Map<string, unknown>();
  const sqlSeen: string[] = [];
  globals.__tracerDbReady = undefined;
  globals.__tracerStore = undefined;
  globals.__tracerPgPool = {
    async query(sql: string, values?: unknown[]) {
      sqlSeen.push(sql.trim());
      if (sql.includes('to_regnamespace')) {
        return { rows: [{ has_schema: true, has_alumni: true, has_logs: true }] };
      }
      if (sql.includes('INSERT INTO tracer.alumni_records')) {
        records.set(String(values?.[0]), JSON.parse(String(values?.[2])));
        return { rows: [] };
      }
      if (sql.includes('SELECT record_json FROM tracer.alumni_records')) {
        return { rows: [...records.values()].map((record_json) => ({ record_json })) };
      }
      if (sql.includes('SELECT payload FROM tracer.report_push_logs')) return { rows: [] };
      throw new Error(`Kueri tidak diharapkan: ${sql}`);
    },
  };

  const initial = new TracerStore();
  const imported = initial.importGraduates([{
    alumniId: 'QA-001', fullName: 'Alumni Uji', graduationYear: 2026, major: 'TJKT',
  }], 'Petugas Uji');
  await persistTracerRecords(imported.records);
  const reloaded = await getReadyTracerStore();
  assert.equal(reloaded.findById('QA-001')?.fullName, 'Alumni Uji');
  assert.ok(sqlSeen.every((sql) => !sql.startsWith('CREATE')));
});
