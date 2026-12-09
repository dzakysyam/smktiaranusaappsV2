export function DashboardSkeleton() {
  // Mengikuti tata letak Beranda agar panel tidak melompat saat data selesai dimuat.
  return (
    <div className="dash" role="status" aria-busy="true" aria-label="Memuat ringkasan beranda">
      <div className="skeleton-head">
        <span className="skeleton-line skeleton-w-sm skeleton-tall" />
        <span className="skeleton-line skeleton-w-md" />
      </div>
      <div className="kpi-row">
        {[0, 1, 2, 3].map(item => (
          <div key={item} className="kpi-card skeleton-kpi">
            <span className="skeleton-line skeleton-w-md" />
            <span className="skeleton-line skeleton-tall skeleton-w-sm" />
            <span className="skeleton-line" />
          </div>
        ))}
      </div>
      <div className="dash-main">
        <div className="dash-surface trend-surface">
          <span className="skeleton-line skeleton-w-sm" />
          <span className="skeleton-chart" />
        </div>
        <div className="followup-panel skeleton-followup">
          {[0, 1, 2, 3].map(row => (
            <span key={row} className="skeleton-row" />
          ))}
        </div>
      </div>
      <div className="skeleton-card">
        <span className="skeleton-line skeleton-w-sm" />
        {[0, 1, 2, 3].map(row => (
          <span key={row} className="skeleton-row" />
        ))}
      </div>
    </div>
  );
}

export function TablePageSkeleton({ label = "Memuat data halaman" }: { label?: string }) {
  return (
    <div className="skeleton-stack" role="status" aria-busy="true" aria-label={label}>
      <div className="skeleton-head">
        <span className="skeleton-line skeleton-w-sm" />
        <span className="skeleton-line skeleton-w-md" />
      </div>
      <div className="skeleton-card skeleton-card-sm">
        <span className="skeleton-line skeleton-w-sm" />
        <div className="skeleton-grid-2">
          <span className="skeleton-input" />
          <span className="skeleton-input" />
        </div>
      </div>
      <div className="skeleton-card">
        <span className="skeleton-line skeleton-w-sm" />
        {[0, 1, 2, 3].map(row => (
          <span key={row} className="skeleton-row" />
        ))}
      </div>
    </div>
  );
}

export function FinanceBalanceSkeleton() {
  return (
    <div
      className="kpi-strip"
      role="status"
      aria-busy="true"
      aria-label="Memuat saldo dan tagihan siswa"
    >
      {[0, 1, 2, 3].map(box => (
        <div key={box} className="kpi-box">
          <span className="skeleton-line skeleton-w-sm" />
          <span className="skeleton-line skeleton-w-md skeleton-tall" />
        </div>
      ))}
    </div>
  );
}
