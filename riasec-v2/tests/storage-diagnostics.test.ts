import { test } from 'node:test';
import assert from 'node:assert/strict';
import { StorageReadError, storageFailureDetails } from '../src/lib/storage-diagnostics';

test('diagnostik mempertahankan sumber gagal dan SQLSTATE tanpa membocorkan pesan database', () => {
  const error = Object.assign(new Error('column m.status does not exist; connection=private'), {
    code: '42703', query: 'sensitive SQL', connectionString: 'postgresql://private',
  });
  const diagnostic = storageFailureDetails(new StorageReadError('assessments', error));
  assert.equal(diagnostic.source, 'assessments');
  assert.equal(diagnostic.sqlState, '42703');
  assert.ok(!JSON.stringify(diagnostic).includes('private'));
  assert.ok(!JSON.stringify(diagnostic).includes('sensitive SQL'));
});

test('galat koneksi tidak disamarkan menjadi SQLSTATE database', () => {
  const error = Object.assign(new Error('offline'), { code: 'ECONNREFUSED' });
  const diagnostic = storageFailureDetails(new StorageReadError('master_students', error));
  assert.equal(diagnostic.source, 'master_students');
  assert.equal(diagnostic.sqlState, null);
});
