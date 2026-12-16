export default function Loading() {
  return (
    <div
      aria-busy="true"
      aria-label="Memuat halaman"
      style={{
        maxWidth: 1120,
        margin: "24px auto",
        padding: "0 20px",
        display: "grid",
        gap: 16,
      }}
    >
      <div style={{ height: 28, width: 220, borderRadius: 10, background: "rgba(18, 53, 104, 0.1)" }} />
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 14 }}>
        <div style={{ height: 92, borderRadius: 14, background: "rgba(18, 53, 104, 0.06)" }} />
        <div style={{ height: 92, borderRadius: 14, background: "rgba(18, 53, 104, 0.06)" }} />
        <div style={{ height: 92, borderRadius: 14, background: "rgba(18, 53, 104, 0.06)" }} />
      </div>
      <div style={{ height: 260, borderRadius: 16, background: "rgba(18, 53, 104, 0.05)" }} />
    </div>
  );
}
