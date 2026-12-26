import type { ReactNode } from "react";

export function PrestaShellSkeleton({
  label = "Memuat halaman PRESTA",
  children,
}: {
  label?: string;
  children: ReactNode;
}) {
  return (
    <div className="shell" role="status" aria-busy="true" aria-label={label}>
      <aside className="sidebar" aria-hidden="true">
        <div className="brand-head">
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <div className="skeleton" style={{ width: 40, height: 40, borderRadius: 12 }} />
            <div style={{ display: "grid", gap: 5 }}>
              <div className="skeleton" style={{ width: 78, height: 14 }} />
              <div className="skeleton" style={{ width: 112, height: 10 }} />
            </div>
          </div>
        </div>
        <div style={{ padding: "12px 14px", display: "grid", gap: 10 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10, paddingBottom: 8 }}>
            <div className="skeleton" style={{ width: 40, height: 40, borderRadius: 999 }} />
            <div style={{ display: "grid", gap: 5, flex: 1 }}>
              <div className="skeleton" style={{ width: "80%", height: 12 }} />
              <div className="skeleton" style={{ width: "55%", height: 10 }} />
            </div>
          </div>
          {[0, 1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="skeleton" style={{ width: "100%", height: 36, borderRadius: 10 }} />
          ))}
        </div>
      </aside>
      <div className="main">
        <header className="topbar" aria-hidden="true">
          <div style={{ display: "grid", gap: 6 }}>
            <div className="skeleton" style={{ width: 180, height: 22 }} />
            <div className="skeleton" style={{ width: 140, height: 12 }} />
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <div className="skeleton" style={{ width: 34, height: 34, borderRadius: 999 }} />
            <div className="skeleton" style={{ width: 34, height: 34, borderRadius: 999 }} />
            <div className="skeleton" style={{ width: 110, height: 34, borderRadius: 999 }} />
          </div>
        </header>
        <main className="content">{children}</main>
      </div>
    </div>
  );
}

export function PrestaDasborSkeleton() {
  return (
    <PrestaShellSkeleton label="Memuat Dasbor Presensi">
      <div className="bento">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="card span-3" style={{ padding: "1rem", display: "grid", gap: 10 }}>
            <div className="skeleton" style={{ width: 96, height: 12 }} />
            <div className="skeleton" style={{ width: 72, height: 28 }} />
            <div className="skeleton" style={{ width: 120, height: 10 }} />
          </div>
        ))}
        <div className="card span-8" style={{ padding: "1.1rem", display: "grid", gap: 12 }}>
          <div className="skeleton" style={{ width: 180, height: 18 }} />
          <div className="skeleton" style={{ width: "100%", height: 180, borderRadius: 12 }} />
        </div>
        <div className="card span-4" style={{ padding: "1.1rem", display: "grid", gap: 10 }}>
          <div className="skeleton" style={{ width: 140, height: 18 }} />
          {[0, 1, 2, 3].map((r) => (
            <div key={r} className="skeleton" style={{ width: "100%", height: 40, borderRadius: 10 }} />
          ))}
        </div>
        <div className="card span-12" style={{ padding: "1.1rem", display: "grid", gap: 10 }}>
          <div className="skeleton" style={{ width: 200, height: 18 }} />
          {[0, 1, 2, 3].map((r) => (
            <div key={r} className="skeleton" style={{ width: "100%", height: 46, borderRadius: 10 }} />
          ))}
        </div>
      </div>
    </PrestaShellSkeleton>
  );
}

export function PrestaPindaiSkeleton() {
  return (
    <PrestaShellSkeleton label="Memuat Pemindai QR">
      <div className="bento">
        <div className="card span-7" style={{ padding: "1.2rem", display: "grid", gap: 12 }}>
          <div className="skeleton" style={{ width: 180, height: 20 }} />
          <div className="skeleton" style={{ width: "100%", height: 280, borderRadius: 16 }} />
          <div style={{ display: "flex", gap: 10 }}>
            <div className="skeleton" style={{ flex: 1, height: 42, borderRadius: 10 }} />
            <div className="skeleton" style={{ width: 120, height: 42, borderRadius: 10 }} />
          </div>
        </div>
        <div className="card span-5" style={{ padding: "1.2rem", display: "grid", gap: 10 }}>
          <div className="skeleton" style={{ width: 160, height: 20 }} />
          {[0, 1, 2, 3, 4].map((r) => (
            <div key={r} className="skeleton" style={{ width: "100%", height: 48, borderRadius: 10 }} />
          ))}
        </div>
      </div>
    </PrestaShellSkeleton>
  );
}

export function PrestaTableSkeleton({ label }: { label: string }) {
  return (
    <PrestaShellSkeleton label={label}>
      <div className="bento">
        <div className="card span-12" style={{ padding: "1rem", display: "flex", flexWrap: "wrap", gap: 10 }}>
          <div className="skeleton" style={{ flex: "1 1 200px", height: 40, borderRadius: 10 }} />
          <div className="skeleton" style={{ width: 150, height: 40, borderRadius: 10 }} />
          <div className="skeleton" style={{ width: 120, height: 40, borderRadius: 10 }} />
        </div>
        <div className="card span-12" style={{ padding: "1.1rem", display: "grid", gap: 10 }}>
          <div className="skeleton" style={{ width: 190, height: 18 }} />
          {[0, 1, 2, 3, 4, 5].map((r) => (
            <div key={r} className="skeleton" style={{ width: "100%", height: 48, borderRadius: 10 }} />
          ))}
        </div>
      </div>
    </PrestaShellSkeleton>
  );
}

export function PrestaCardsSkeleton({ label }: { label: string }) {
  return (
    <PrestaShellSkeleton label={label}>
      <div className="bento">
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <div key={i} className="card span-4" style={{ padding: "1.1rem", display: "grid", gap: 10 }}>
            <div className="skeleton" style={{ width: 120, height: 18 }} />
            <div className="skeleton" style={{ width: "80%", height: 13 }} />
            <div className="skeleton" style={{ width: "100%", height: 34, borderRadius: 10 }} />
          </div>
        ))}
      </div>
    </PrestaShellSkeleton>
  );
}
