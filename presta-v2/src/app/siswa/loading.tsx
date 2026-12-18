export default function Loading() {
  return (
    <div className="content" role="status" aria-busy="true" aria-label="Memuat halaman">
      <div className="skeleton" style={{ height: 34, width: 240 }} />
      <div className="bento">
        <div className="skeleton span-4" style={{ height: 96 }} />
        <div className="skeleton span-4" style={{ height: 96 }} />
        <div className="skeleton span-4" style={{ height: 96 }} />
      </div>
      <div className="skeleton" style={{ height: 220 }} />
    </div>
  );
}
