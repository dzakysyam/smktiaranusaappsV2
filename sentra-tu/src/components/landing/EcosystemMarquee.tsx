"use client";

import Image from "next/image";

type EcosystemModule = {
  readonly key: string;
  readonly name: string;
  readonly role: string;
  readonly icon: string;
};

/**
 * Daftar ekosistem modul SMK Tiara Nusa One yang diselaraskan dengan Humanis Insight.
 */
export const ECOSYSTEM_MODULES: readonly EcosystemModule[] = [
  {
    key: "humanis",
    name: "Humanis Insight",
    role: "SSO & kinerja sekolah",
    icon: "/images/ecosystem/humanis.webp",
  },
  {
    key: "tata-usaha",
    name: "SENTRA Tata Usaha",
    role: "Murid, loket & laporan",
    icon: "/images/ecosystem/tata-usaha.webp",
  },
  {
    key: "eraport",
    name: "E-Raport",
    role: "Penilaian & rapor siswa",
    icon: "/images/ecosystem/eraport.webp",
  },
  {
    key: "riasec",
    name: "RIASEC",
    role: "Asesmen minat & bakat",
    icon: "/images/ecosystem/riasec.webp",
  },
  {
    key: "epoint",
    name: "E-Point",
    role: "Pelanggaran & prestasi",
    icon: "/images/ecosystem/epoint.webp",
  },
  {
    key: "alumni",
    name: "Tracer Study",
    role: "Data alumni sekolah",
    icon: "/images/ecosystem/alumni.webp",
  },
  {
    key: "presta",
    name: "Presta",
    role: "Presensi & kehadiran",
    icon: "/images/ecosystem/presta.webp",
  },
];

function MarqueeItem({ item }: { item: EcosystemModule }) {
  return (
    <li className={`eco-marquee-chip${item.key === "tata-usaha" ? " is-current" : ""}`}>
      <span className="eco-marquee-thumb">
        <Image
          src={item.icon}
          alt=""
          width={32}
          height={32}
          className="eco-marquee-img"
        />
      </span>
      <span className="eco-marquee-meta">
        <strong>{item.name}</strong>
        <span>{item.role}</span>
      </span>
    </li>
  );
}

/**
 * Marquee ekosistem modul SMK Tiara Nusa One yang diselaraskan dengan Humanis Insight.
 *
 * - Jalur duplikat disembunyikan dari pembaca layar (`aria-hidden="true"`).
 * - Berhenti otomatis saat hover/fokus dan berubah menjadi daftar statis terbungkus
 *   saat `prefers-reduced-motion: reduce` aktif.
 */
export function EcosystemMarquee() {
  return (
    <section
      className="eco-marquee-band"
      aria-label="Ekosistem modul terhubung SMK Tiara Nusa One"
    >
      <div className="home-container">
        <div className="eco-marquee-head">
          <p className="eco-marquee-label">Terhubung dengan ekosistem SMK Tiara Nusa One</p>
        </div>
      </div>

      <div className="eco-marquee-viewport">
        <div className="eco-marquee-track">
          <ul className="eco-marquee-group">
            {ECOSYSTEM_MODULES.map(item => (
              <MarqueeItem key={item.key} item={item} />
            ))}
          </ul>
          <ul className="eco-marquee-group eco-marquee-clone" aria-hidden="true">
            {ECOSYSTEM_MODULES.map(item => (
              <MarqueeItem key={`clone-${item.key}`} item={item} />
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
