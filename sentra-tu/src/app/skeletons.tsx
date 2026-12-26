import type { ReactNode } from "react";

export function SentraShellSkeleton({
  title = "Memuat...",
  children,
}: {
  title?: string;
  children: ReactNode;
}) {
  return (
    <div className="app-shell" role="status" aria-busy="true" aria-label={`Memuat ${title}`}>
      <aside className="app-sidebar" aria-hidden="true">
        <div className="app-sidebar-head">
          <div style={{ display: "inline-flex", alignItems: "center", gap: 10 }}>
            <span className="skeleton-line" style={{ width: 38, height: 38, borderRadius: 10 }} />
            <div style={{ display: "grid", gap: 4 }}>
              <span className="skeleton-line" style={{ width: 76, height: 14 }} />
              <span className="skeleton-line" style={{ width: 96, height: 10 }} />
            </div>
          </div>
        </div>
        <div style={{ padding: "12px 16px", display: "grid", gap: 10 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10, paddingBottom: 8 }}>
            <span className="skeleton-line" style={{ width: 40, height: 40, borderRadius: 999 }} />
            <div style={{ display: "grid", gap: 6, flex: 1 }}>
              <span className="skeleton-line" style={{ width: "80%", height: 12 }} />
              <span className="skeleton-line" style={{ width: "55%", height: 10 }} />
            </div>
          </div>
          {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
            <span key={i} className="skeleton-line" style={{ width: "100%", height: 36, borderRadius: 10 }} />
          ))}
        </div>
      </aside>
      <div className="app-main">
        <header className="app-topbar" aria-hidden="true">
          <span className="skeleton-line" style={{ width: 160, height: 22 }} />
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <span className="skeleton-line" style={{ width: 34, height: 34, borderRadius: 999 }} />
            <span className="skeleton-line" style={{ width: 34, height: 34, borderRadius: 999 }} />
            <span className="skeleton-line" style={{ width: 110, height: 34, borderRadius: 999 }} />
          </div>
        </header>
        <div className="app-page">{children}</div>
      </div>
    </div>
  );
}

export function DashboardSkeleton() {
  return (
    <div className="dash" role="status" aria-busy="true" aria-label="Memuat ringkasan beranda">
      <div className="skeleton-head">
        <span className="skeleton-line skeleton-w-sm skeleton-tall" />
        <span className="skeleton-line skeleton-w-md" />
      </div>
      <div className="kpi-row">
        {[0, 1, 2, 3].map((item) => (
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
          {[0, 1, 2, 3].map((row) => (
            <span key={row} className="skeleton-row" />
          ))}
        </div>
      </div>
      <div className="skeleton-card">
        <span className="skeleton-line skeleton-w-sm" />
        {[0, 1, 2, 3].map((row) => (
          <span key={row} className="skeleton-row" />
        ))}
      </div>
    </div>
  );
}

export function KeuanganPageSkeleton() {
  return (
    <div className="skeleton-stack" role="status" aria-busy="true" aria-label="Memuat loket pembayaran">
      <div className="skeleton-head">
        <span className="skeleton-line skeleton-w-sm skeleton-tall" />
        <span className="skeleton-line skeleton-w-md" />
      </div>
      <FinanceBalanceSkeleton />
      <div className="skeleton-card">
        <span className="skeleton-line skeleton-w-sm" />
        <div className="skeleton-grid-2">
          <span className="skeleton-input" />
          <span className="skeleton-input" />
        </div>
        {[0, 1, 2, 3, 4].map((row) => (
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
        <span className="skeleton-line skeleton-w-sm skeleton-tall" />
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
        {[0, 1, 2, 3, 4].map((row) => (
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
      {[0, 1, 2, 3].map((box) => (
        <div key={box} className="kpi-box">
          <span className="skeleton-line skeleton-w-sm" />
          <span className="skeleton-line skeleton-w-md skeleton-tall" />
        </div>
      ))}
    </div>
  );
}
