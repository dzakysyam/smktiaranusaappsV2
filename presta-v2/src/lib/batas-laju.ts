/**
 * Pembatas laju sederhana di memori proses (cukup untuk satu server sekolah).
 * Dipakai rute publik tanpa login supaya kode tautan tidak bisa ditebak beruntun.
 */
const ember = new Map<string, { n: number; sampai: number }>();

export function bolehLewat(kunci: string, maks: number, jendelaMs: number, sekarang = Date.now()): boolean {
  const e = ember.get(kunci);
  if (!e || e.sampai <= sekarang) {
    ember.set(kunci, { n: 1, sampai: sekarang + jendelaMs });
    if (ember.size > 5000) for (const [k, v] of ember) if (v.sampai <= sekarang) ember.delete(k);
    return true;
  }
  e.n += 1;
  return e.n <= maks;
}

export function alamatKlien(request: Request): string {
  const xff = request.headers.get("x-forwarded-for");
  return (xff ? xff.split(",")[0]!.trim() : request.headers.get("x-real-ip")) || "tanpa-alamat";
}

export function _resetBatasLaju() {
  ember.clear();
}
