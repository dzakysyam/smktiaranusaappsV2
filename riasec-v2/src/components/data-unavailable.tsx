export function DataUnavailable({ href }: { href: "/bk" | "/bk/master" }) {
  return (
    <section role="alert" className="rounded-xl border bg-white p-6 text-slate-900">
      <h2 className="font-semibold">Data RIASEC belum dapat dimuat</h2>
      <p className="my-3">Jumlah siswa belum dapat dipastikan. Coba lagi atau hubungi admin sekolah.</p>
      <a className="font-semibold underline" href={href}>Muat ulang</a>
    </section>
  );
}
