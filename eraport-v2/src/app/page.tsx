import { IsiLanding } from "@/components/landing-isi";
import { GlazeLanding } from "@/components/ui/glaze-motion-landing";
import "./landing.css";

/** Landing publik. Tanpa data siswa. Satu-satunya tombol masuk mengarah ke SSO Humanis. */
export default function Beranda() {
  return (
    <GlazeLanding hrefMasuk="/api/auth/login">
      <IsiLanding hrefMasuk="/api/auth/login" />
    </GlazeLanding>
  );
}
