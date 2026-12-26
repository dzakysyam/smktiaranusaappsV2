export default function Loading() {
  return (
    <div style={{ padding: "1.5rem", display: "grid", gap: "1rem", maxWidth: "1120px" }} role="status" aria-busy="true" aria-label="Memuat halaman RIASEC">
      <div style={{ height: 28, width: 220, borderRadius: 10, background: "rgba(148,163,184,0.18)" }} />
      <div style={{ height: 120, borderRadius: 16, background: "rgba(148,163,184,0.14)" }} />
      <div style={{ height: 240, borderRadius: 16, background: "rgba(148,163,184,0.12)" }} />
    </div>
  );
}
