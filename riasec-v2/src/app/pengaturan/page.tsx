import { redirect } from "next/navigation";
import { RiasecShell } from "@/components/riasec-shell";
import { hasPermission, isBkStaff, roleLabel } from "@/lib/rbac";
import { getSession } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function PengaturanPage() {
  const session = await getSession();
  if (!session) {
    redirect("/api/auth/login?returnTo=/pengaturan");
  }
  if (!isBkStaff(session.role)) {
    redirect("/asesmen");
  }

  const access = [
    hasPermission(session.role, "bk:dashboard") && "ringkasan",
    hasPermission(session.role, "bk:detail") && "detail siswa",
    hasPermission(session.role, "bk:master") && "pengelolaan master siswa",
    hasPermission(session.role, "bk:export") && "ekspor CSV",
    hasPermission(session.role, "assessment:submit") && "pengiriman asesmen",
  ].filter(Boolean);

  const humanisPortalUrl =
    process.env.HUMANIS_PUBLIC_URL?.trim() ||
    process.env.NEXT_PUBLIC_HUMANIS_URL?.trim() ||
    "https://humanis-insight-smktn.vercel.app";

  return (
    <RiasecShell
      session={session}
      humanisPortalUrl={humanisPortalUrl}
      title="Pengaturan RIASEC"
      subtitle="Identitas sesi, koneksi SSO Humanis Insight, dan versi instrumen"
    >
      <div className="max-w-3xl space-y-5">
        <section className="rounded-2xl border border-[#D9E1D9] bg-white p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-[#182820]">Koneksi SSO Humanis Insight</h2>
              <p className="mt-1 text-sm text-[#45594F]">
                Autentikasi siswa, Guru BK, dan Kepala Sekolah terkelola terpusat lewat OIDC PKCE.
              </p>
            </div>
            <span className="inline-flex items-center gap-2 rounded-full border border-[#bbf7d0] bg-[#f0fdf4] px-3.5 py-1.5 text-xs font-semibold text-[#15803d]">
              <span className="sso-pulse-dot" aria-hidden="true" />
              <span>SSO Aktif</span>
            </span>
          </div>

          <dl className="mt-5 grid grid-cols-1 gap-3 border-t border-[#D9E1D9] pt-4 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-xs text-[#45594F]">Nama Akun</dt>
              <dd className="mt-0.5 font-semibold text-[#182820]">{session.name}</dd>
            </div>
            <div>
              <dt className="text-xs text-[#45594F]">Peran Aktif</dt>
              <dd className="mt-0.5 font-semibold text-[#182820]">{roleLabel(session.role)}</dd>
            </div>
            <div>
              <dt className="text-xs text-[#45594F]">Instrumen Aktif</dt>
              <dd className="mt-0.5 font-semibold text-[#182820]">
                v1-smktn-4pt (40 Minat, 8 Bakat, 36 RIASEC, 5 Refleksi · Skala 1–4)
              </dd>
              <p className="mt-1 inline-flex items-center gap-1.5 rounded-md bg-[#FEF3C7] px-2 py-0.5 text-[11px] font-semibold text-[#92400E]">
                Keputusan tertunda · Menunggu konfirmasi resmi Guru BK (termasuk aturan 1x isi per periode)
              </p>
            </div>
            <div>
              <dt className="text-xs text-[#45594F]">Privasi &amp; Akses Peran</dt>
              <dd className="mt-0.5 font-semibold text-[#182820]">
                Akses {roleLabel(session.role)} meliputi {access.join(", ")}.
              </dd>
              <p className="mt-1 text-xs text-[#45594F]">
                Draf pengisian tersimpan terpisah khusus siswa terkait dan Guru BK berwenang, tidak dihitung sebagai hasil final.
              </p>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-xs text-[#45594F]">Alamat Sekolah</dt>
              <dd className="mt-0.5 font-semibold text-[#182820]">
                Jl. Situ Jatijajar No. 04, Tapos, Depok 16451
              </dd>
            </div>
          </dl>

          <div className="mt-5">
            <a
              href={`${humanisPortalUrl}/akun`}
              className="inline-flex min-h-[44px] items-center rounded-full border border-[#0B5146] px-5 text-sm font-semibold text-[#0B5146] hover:bg-[#E7F2EF]"
            >
              Kelola Kata Sandi &amp; Profil di Humanis Insight
            </a>
          </div>
        </section>
      </div>
    </RiasecShell>
  );
}
