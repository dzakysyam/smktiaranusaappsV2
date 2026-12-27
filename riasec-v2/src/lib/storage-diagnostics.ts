export class StorageReadError extends Error {
  constructor(readonly source: 'master_students' | 'assessments', cause: unknown) {
    super(`RIASEC ${source} read failed`, { cause });
  }
}

/** Hanya penanda operasi dan SQLSTATE; jangan kirim pesan SQL atau detail koneksi. */
export function storageFailureDetails(error: unknown) {
  const source = error instanceof StorageReadError ? error.source : 'dashboard';
  const cause = error instanceof StorageReadError ? error.cause : error;
  const code = typeof cause === 'object' && cause !== null && 'code' in cause
    ? cause.code : null;
  return {
    source,
    sqlState: typeof code === 'string' && /^[0-9A-Z]{5}$/.test(code) ? code : null,
    revision: process.env.VERCEL_GIT_COMMIT_SHA || null,
  };
}
