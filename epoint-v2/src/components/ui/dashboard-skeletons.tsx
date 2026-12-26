import type { CSSProperties, ReactNode } from "react";

function Bone({ style }: { style?: CSSProperties }) {
  return (
    <div
      style={{
        borderRadius: 10,
        background: "rgba(148, 163, 184, 0.22)",
        animation: "pulse 1.5s ease-in-out infinite",
        ...style,
      }}
    />
  );
}

export function EpointShellSkeleton({
  label = "Memuat halaman E-Point",
  children,
}: {
  label?: string;
  children: ReactNode;
}) {
  return (
    <div className="app-shell" role="status" aria-busy="true" aria-label={label}>
      <aside className="app-sidebar" aria-hidden="true">
        <div className="sidebar-head">
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <Bone style={{ width: 40, height: 40, borderRadius: 12 }} />
            <div style={{ display: "grid", gap: 5 }}>
              <Bone style={{ width: 78, height: 14 }} />
              <Bone style={{ width: 104, height: 10, opacity: 0.7 }} />
            </div>
          </div>
        </div>
        <div style={{ padding: "14px 16px", display: "grid", gap: 10 }}>
          <div style={{ display: "grid", justifyItems: "center", gap: 8, paddingBottom: 12 }}>
            <Bone style={{ width: 56, height: 56, borderRadius: 999 }} />
            <Bone style={{ width: 112, height: 12 }} />
            <Bone style={{ width: 70, height: 10, opacity: 0.7 }} />
          </div>
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <Bone key={i} style={{ width: "100%", height: 38, borderRadius: 10 }} />
          ))}
        </div>
      </aside>

      <div className="app-main">
        <header className="app-topbar" aria-hidden="true">
          <div style={{ display: "grid", gap: 6 }}>
            <Bone style={{ width: 210, height: 11, opacity: 0.65 }} />
            <Bone style={{ width: 160, height: 22 }} />
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <Bone style={{ width: 34, height: 34, borderRadius: 999 }} />
            <Bone style={{ width: 34, height: 34, borderRadius: 999 }} />
            <Bone style={{ width: 116, height: 36, borderRadius: 999 }} />
          </div>
        </header>
        <main className="app-content">{children}</main>
      </div>
    </div>
  );
}

export function SiswaListSkeleton() {
  return (
    <EpointShellSkeleton label="Memuat Data Siswa">
      <div style={{ display: "grid", gap: "1rem" }}>
        <div className="card" style={{ padding: "1rem", display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12 }}>
          <Bone style={{ width: 280, maxWidth: "100%", height: 16 }} />
          <div style={{ display: "flex", gap: 8 }}>
            <Bone style={{ width: 96, height: 28, borderRadius: 999 }} />
            <Bone style={{ width: 120, height: 32, borderRadius: 10 }} />
          </div>
        </div>
        <div className="card" style={{ padding: "1rem", display: "grid", gap: 12, gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))" }}>
          <Bone style={{ height: 40 }} />
          <Bone style={{ height: 40 }} />
          <Bone style={{ height: 40 }} />
          <Bone style={{ height: 40 }} />
        </div>
        <div className="card" style={{ padding: "1.25rem", display: "grid", gap: 12 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
            <div style={{ display: "grid", gap: 6 }}>
              <Bone style={{ width: 170, height: 20 }} />
              <Bone style={{ width: 260, maxWidth: "100%", height: 12, opacity: 0.7 }} />
            </div>
            <div style={{ display: "flex", gap: 8 }}>
              <Bone style={{ width: 128, height: 38 }} />
              <Bone style={{ width: 128, height: 38 }} />
            </div>
          </div>
          {[0, 1, 2, 3, 4, 5].map((r) => (
            <Bone key={r} style={{ height: 52, width: "100%", opacity: 0.65 }} />
          ))}
        </div>
      </div>
    </EpointShellSkeleton>
  );
}

export function SiswaDetailSkeleton() {
  return (
    <EpointShellSkeleton label="Memuat Detail Siswa">
      <div style={{ display: "grid", gap: "1rem" }}>
        <div className="card" style={{ padding: "1.25rem", display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12 }}>
          <div style={{ display: "grid", gap: 8 }}>
            <Bone style={{ width: 220, height: 24 }} />
            <Bone style={{ width: 180, height: 14, opacity: 0.7 }} />
          </div>
          <Bone style={{ width: 120, height: 36, borderRadius: 999 }} />
        </div>
        <div style={{ display: "grid", gap: "1rem", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))" }}>
          {[0, 1, 2].map((i) => (
            <div key={i} className="card" style={{ padding: "1.1rem", display: "grid", gap: 10 }}>
              <Bone style={{ width: 110, height: 12, opacity: 0.7 }} />
              <Bone style={{ width: 84, height: 28 }} />
            </div>
          ))}
        </div>
        <div className="card" style={{ padding: "1.25rem", display: "grid", gap: 10 }}>
          <Bone style={{ width: 190, height: 18 }} />
          {[0, 1, 2, 3].map((r) => (
            <Bone key={r} style={{ height: 48, width: "100%", opacity: 0.65 }} />
          ))}
        </div>
      </div>
    </EpointShellSkeleton>
  );
}

export function FormAndTableSkeleton({ label }: { label: string }) {
  return (
    <EpointShellSkeleton label={label}>
      <div style={{ display: "grid", gap: "1rem" }}>
        <div className="card" style={{ padding: "1.25rem", display: "grid", gap: 14 }}>
          <Bone style={{ width: 200, height: 20 }} />
          <div style={{ display: "grid", gap: 12, gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))" }}>
            <Bone style={{ height: 42 }} />
            <Bone style={{ height: 42 }} />
            <Bone style={{ height: 42 }} />
          </div>
          <Bone style={{ height: 76, width: "100%", opacity: 0.7 }} />
          <Bone style={{ width: 150, height: 40 }} />
        </div>
        <div className="card" style={{ padding: "1.25rem", display: "grid", gap: 10 }}>
          <Bone style={{ width: 180, height: 18 }} />
          {[0, 1, 2, 3, 4].map((r) => (
            <Bone key={r} style={{ height: 48, width: "100%", opacity: 0.65 }} />
          ))}
        </div>
      </div>
    </EpointShellSkeleton>
  );
}

export function LaporanEpointSkeleton() {
  return (
    <EpointShellSkeleton label="Memuat Laporan Rekap E-Point">
      <div style={{ display: "grid", gap: "1rem" }}>
        <div className="card" style={{ padding: "1rem", display: "flex", flexWrap: "wrap", gap: 10 }}>
          <Bone style={{ flex: "1 1 180px", height: 40 }} />
          <Bone style={{ flex: "1 1 180px", height: 40 }} />
          <Bone style={{ width: 140, height: 40 }} />
        </div>
        <div style={{ display: "grid", gap: "1rem", gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))" }}>
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="card" style={{ padding: "1.1rem", display: "grid", gap: 10 }}>
              <Bone style={{ width: 110, height: 12, opacity: 0.7 }} />
              <Bone style={{ width: 76, height: 28 }} />
            </div>
          ))}
        </div>
        <div className="card" style={{ padding: "1.25rem", display: "grid", gap: 10 }}>
          <Bone style={{ width: 200, height: 18 }} />
          {[0, 1, 2, 3, 4].map((r) => (
            <Bone key={r} style={{ height: 46, width: "100%", opacity: 0.65 }} />
          ))}
        </div>
      </div>
    </EpointShellSkeleton>
  );
}

export function PengaturanEpointSkeleton() {
  return (
    <EpointShellSkeleton label="Memuat Pengaturan E-Point">
      <div style={{ display: "grid", gap: "1rem", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))" }}>
        {[0, 1].map((i) => (
          <div key={i} className="card" style={{ padding: "1.25rem", display: "grid", gap: 10 }}>
            <Bone style={{ width: 42, height: 42, borderRadius: 12 }} />
            <Bone style={{ width: 170, height: 18 }} />
            <Bone style={{ width: "85%", height: 13, opacity: 0.7 }} />
          </div>
        ))}
      </div>
    </EpointShellSkeleton>
  );
}
