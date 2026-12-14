/** Ikon garis sederhana buatan sendiri (24x24, stroke currentColor). */
type P = { size?: number; className?: string; title?: string };

function Ikon({ size = 20, className, title, children }: P & { children: React.ReactNode }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.9}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden={title ? undefined : true}
      role={title ? "img" : undefined}
    >
      {title ? <title>{title}</title> : null}
      {children}
    </svg>
  );
}

export const IkonDasbor = (p: P) => (
  <Ikon {...p}><rect x="3.5" y="3.5" width="7" height="9" rx="2" /><rect x="13.5" y="3.5" width="7" height="5" rx="2" /><rect x="13.5" y="11.5" width="7" height="9" rx="2" /><rect x="3.5" y="15.5" width="7" height="5" rx="2" /></Ikon>
);
export const IkonPindai = (p: P) => (
  <Ikon {...p}><path d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2" /><path d="M7 12h10" /></Ikon>
);
export const IkonQr = (p: P) => (
  <Ikon {...p}><rect x="4" y="4" width="6" height="6" rx="1" /><rect x="14" y="4" width="6" height="6" rx="1" /><rect x="4" y="14" width="6" height="6" rx="1" /><path d="M14 14h2v2h-2zM18 14h2M14 18h2M18 18h2v2M16 16h2v2" /></Ikon>
);
export const IkonKelas = (p: P) => (
  <Ikon {...p}><path d="M3 9.5 12 5l9 4.5-9 4.5-9-4.5Z" /><path d="M7 11.5V16c0 1.4 2.2 3 5 3s5-1.6 5-3v-4.5" /><path d="M21 9.5V14" /></Ikon>
);
export const IkonSiswa = (p: P) => (
  <Ikon {...p}><circle cx="9" cy="8.5" r="3.5" /><path d="M2.5 20c.6-3.4 3.2-5.5 6.5-5.5s5.9 2.1 6.5 5.5" /><path d="M16 4.6a3.5 3.5 0 0 1 0 7.8M18.5 14.8c1.7.8 2.7 2.6 3 5.2" /></Ikon>
);
export const IkonPengajuan = (p: P) => (
  <Ikon {...p}><path d="M8 4h8l3 3v12a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1h2Z" /><path d="M9 12h6M9 16h4" /><path d="M9 8h3" /></Ikon>
);
export const IkonLaporan = (p: P) => (
  <Ikon {...p}><path d="M4 20V10M10 20V4M16 20v-7M22 20H2" /></Ikon>
);
export const IkonPengaturan = (p: P) => (
  <Ikon {...p}><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.6 1.7 1.7 0 0 0-1.9.3l-.1.1A2 2 0 1 1 4.1 17l.1-.1a1.7 1.7 0 0 0 .3-1.9 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.6-1.1 1.7 1.7 0 0 0-.3-1.9L4.3 7A2 2 0 1 1 7.1 4.2l.1.1a1.7 1.7 0 0 0 1.9.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.9-.3l.1-.1A2 2 0 1 1 19.8 7l-.1.1a1.7 1.7 0 0 0-.3 1.9V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z" /></Ikon>
);
export const IkonKartu = (p: P) => (
  <Ikon {...p}><rect x="3" y="5" width="18" height="14" rx="2.5" /><circle cx="8.5" cy="11" r="2" /><path d="M5.5 16c.5-1.3 1.6-2 3-2s2.5.7 3 2M14 10h4M14 13.5h3" /></Ikon>
);
export const IkonKembali = (p: P) => (
  <Ikon {...p}><path d="M15 18 9 12l6-6" /></Ikon>
);
export const IkonMenu = (p: P) => (
  <Ikon {...p}><path d="M4 7h16M4 12h16M4 17h10" /></Ikon>
);
export const IkonKamera = (p: P) => (
  <Ikon {...p}><path d="M4 8.5A1.5 1.5 0 0 1 5.5 7h2l1.5-2h6L16.5 7h2A1.5 1.5 0 0 1 20 8.5V17a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 17Z" /><circle cx="12" cy="12.5" r="3.3" /></Ikon>
);
export const IkonGantiKamera = (p: P) => (
  <Ikon {...p}><path d="M4 8.5A1.5 1.5 0 0 1 5.5 7h2l1.5-2h6L16.5 7h2A1.5 1.5 0 0 1 20 8.5V17a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 17Z" /><path d="M9 12a3 3 0 0 1 5.2-2M15 13a3 3 0 0 1-5.2 2M14.5 8.6v1.6h-1.6M9.5 16.4v-1.6h1.6" /></Ikon>
);
export const IkonSenter = (p: P) => (
  <Ikon {...p}><path d="M8 3h8v4l-2 3v10a1 1 0 0 1-1 1h-2a1 1 0 0 1-1-1V10L8 7Z" /><path d="M8 7h8M12 13v2" /></Ikon>
);
export const IkonKetik = (p: P) => (
  <Ikon {...p}><rect x="2.5" y="6" width="19" height="12" rx="2" /><path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M6 14h.01M18 14h.01M9 14h6" /></Ikon>
);
export const IkonCentang = (p: P) => (
  <Ikon {...p}><path d="m5 12.5 4.2 4.2L19 7" /></Ikon>
);
export const IkonSilang = (p: P) => (
  <Ikon {...p}><path d="M6 6l12 12M18 6 6 18" /></Ikon>
);
export const IkonPeringatan = (p: P) => (
  <Ikon {...p}><path d="M12 4 2.8 19.5a.8.8 0 0 0 .7 1.2h17a.8.8 0 0 0 .7-1.2Z" /><path d="M12 10v4.5M12 17.5h.01" /></Ikon>
);
export const IkonJam = (p: P) => (
  <Ikon {...p}><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5V12l3 2" /></Ikon>
);
export const IkonUnduh = (p: P) => (
  <Ikon {...p}><path d="M12 4v11M7 10.5l5 5 5-5M4.5 20h15" /></Ikon>
);
export const IkonCetak = (p: P) => (
  <Ikon {...p}><path d="M7 8V3.5h10V8" /><rect x="3.5" y="8" width="17" height="8" rx="2" /><path d="M7 13.5h10V20H7Z" /></Ikon>
);
export const IkonKunci = (p: P) => (
  <Ikon {...p}><rect x="4.5" y="10.5" width="15" height="10" rx="2" /><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3" /></Ikon>
);
export const IkonPanah = (p: P) => (
  <Ikon {...p}><path d="M5 12h14M13 6l6 6-6 6" /></Ikon>
);
export const IkonCari = (p: P) => (
  <Ikon {...p}><circle cx="11" cy="11" r="6.5" /><path d="m16 16 4.5 4.5" /></Ikon>
);
export const IkonSuara = (p: P) => (
  <Ikon {...p}><path d="M4 9.5h3l4.5-4v13L7 14.5H4Z" /><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11" /></Ikon>
);
export const IkonSenyap = (p: P) => (
  <Ikon {...p}><path d="M4 9.5h3l4.5-4v13L7 14.5H4Z" /><path d="m16 9.5 5 5M21 9.5l-5 5" /></Ikon>
);
export const IkonAnalitik = (p: P) => (
  <Ikon {...p}><path d="M4 20h16" /><path d="M6.5 16.5 10 12l3 2.5 4.5-6" /><circle cx="17.5" cy="8.5" r="1.4" /></Ikon>
);
export const IkonPesan = (p: P) => (
  <Ikon {...p}><path d="M5 5.5h14a1.5 1.5 0 0 1 1.5 1.5v8.5A1.5 1.5 0 0 1 19 17H11l-4.5 3.5V17H5a1.5 1.5 0 0 1-1.5-1.5V7A1.5 1.5 0 0 1 5 5.5Z" /><path d="M8 10h8M8 13h5" /></Ikon>
);
export const IkonTautan = (p: P) => (
  <Ikon {...p}><path d="M10 14a4 4 0 0 0 5.66 0l3-3a4 4 0 0 0-5.66-5.66l-1 1" /><path d="M14 10a4 4 0 0 0-5.66 0l-3 3a4 4 0 0 0 5.66 5.66l1-1" /></Ikon>
);
export const IkonGuru = (p: P) => (
  <Ikon {...p}><rect x="3.5" y="7.5" width="17" height="12" rx="2" /><path d="M9 7.5V6a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v1.5" /><path d="M3.5 12.5h17" /></Ikon>
);
export const IkonPanel = (p: P) => (
  <Ikon {...p}><rect x="3.5" y="4.5" width="17" height="15" rx="2.5" /><path d="M9.5 4.5v15" /></Ikon>
);
export const IkonSaya = (p: P) => (
  <Ikon {...p}><circle cx="12" cy="8.5" r="3.5" /><path d="M5 20c.8-3.6 3.6-5.5 7-5.5s6.2 1.9 7 5.5" /></Ikon>
);
export const IkonPanduan = (p: P) => (
  <Ikon {...p}><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v16H6.5A2.5 2.5 0 0 0 4 21Z" /><path d="M8 7h8M8 11h8M4 19.5V5.5" /></Ikon>
);
