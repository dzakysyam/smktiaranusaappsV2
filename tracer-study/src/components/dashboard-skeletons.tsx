import type { CSSProperties, ReactNode } from 'react';

function Bone({ style }: { style?: CSSProperties }) {
  return (
    <div
      style={{
        borderRadius: 10,
        background: 'rgba(148, 163, 184, 0.22)',
        animation: 'pulse 1.5s ease-in-out infinite',
        ...style,
      }}
    />
  );
}

export function TracerShellSkeleton({
  label = 'Memuat halaman Tracer Study',
  children,
}: {
  label?: string;
  children: ReactNode;
}) {
  return (
    <div className="app-shell" role="status" aria-busy="true" aria-label={label}>
      <aside className="sidebar" aria-hidden="true">
        <div className="sidebar-head">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Bone style={{ width: 40, height: 40, borderRadius: 12 }} />
            <div style={{ display: 'grid', gap: 5 }}>
              <Bone style={{ width: 104, height: 14 }} />
              <Bone style={{ width: 88, height: 10, opacity: 0.7 }} />
            </div>
          </div>
        </div>
        <div style={{ padding: '14px 16px', display: 'grid', gap: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, paddingBottom: 8 }}>
            <Bone style={{ width: 42, height: 42, borderRadius: 999 }} />
            <div style={{ display: 'grid', gap: 6, flex: 1 }}>
              <Bone style={{ width: '78%', height: 12 }} />
              <Bone style={{ width: '54%', height: 10, opacity: 0.7 }} />
            </div>
          </div>
          {[0, 1, 2, 3, 4].map((i) => (
            <Bone key={i} style={{ width: '100%', height: 38, borderRadius: 10 }} />
          ))}
        </div>
      </aside>
      <div className="main-wrap">
        <header className="top-header" aria-hidden="true">
          <Bone style={{ width: 180, height: 20 }} />
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Bone style={{ width: 34, height: 34, borderRadius: 999 }} />
            <Bone style={{ width: 34, height: 34, borderRadius: 999 }} />
            <Bone style={{ width: 112, height: 34, borderRadius: 999 }} />
          </div>
        </header>
        <main className="main-content">{children}</main>
      </div>
    </div>
  );
}

export function VerificationPageSkeleton() {
  return (
    <TracerShellSkeleton label="Memuat verifikasi alumni">
      <div className="stack">
        <div style={{ display: 'grid', gap: 8 }}>
          <Bone style={{ width: 260, height: 28 }} />
          <Bone style={{ width: 420, maxWidth: '100%', height: 14, opacity: 0.7 }} />
        </div>
        <section className="card" style={{ display: 'grid', gap: 12 }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
            <Bone style={{ flex: '1 1 220px', height: 40 }} />
            <Bone style={{ width: 180, height: 40 }} />
          </div>
        </section>
        <section className="card" style={{ display: 'grid', gap: 10 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <Bone style={{ width: 190, height: 18 }} />
            <Bone style={{ width: 90, height: 18, opacity: 0.7 }} />
          </div>
          {[0, 1, 2, 3, 4, 5].map((r) => (
            <Bone key={r} style={{ width: '100%', height: 50, borderRadius: 12, opacity: 0.65 }} />
          ))}
        </section>
      </div>
    </TracerShellSkeleton>
  );
}

export function ImportPageSkeleton() {
  return (
    <TracerShellSkeleton label="Memuat impor lulusan">
      <div className="stack">
        <div style={{ display: 'grid', gap: 8 }}>
          <Bone style={{ width: 230, height: 28 }} />
          <Bone style={{ width: 440, maxWidth: '100%', height: 14, opacity: 0.7 }} />
        </div>
        <section className="card" style={{ display: 'grid', gap: 14 }}>
          <Bone style={{ width: 320, maxWidth: '100%', height: 14 }} />
          <Bone style={{ width: '100%', height: 150, borderRadius: 12, opacity: 0.65 }} />
          <Bone style={{ width: 148, height: 40, borderRadius: 10 }} />
        </section>
      </div>
    </TracerShellSkeleton>
  );
}

export function SettingsPageSkeleton() {
  return (
    <TracerShellSkeleton label="Memuat pengaturan Tracer Study">
      <div className="stack">
        <div style={{ display: 'grid', gap: 8 }}>
          <Bone style={{ width: 190, height: 28 }} />
          <Bone style={{ width: 340, maxWidth: '100%', height: 14, opacity: 0.7 }} />
        </div>
        <div style={{ display: 'grid', gap: 14, gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))' }}>
          {[0, 1].map((i) => (
            <section key={i} className="card" style={{ display: 'grid', gap: 10 }}>
              <Bone style={{ width: 40, height: 40, borderRadius: 12 }} />
              <Bone style={{ width: 160, height: 18 }} />
              <Bone style={{ width: '90%', height: 14, opacity: 0.7 }} />
            </section>
          ))}
        </div>
      </div>
    </TracerShellSkeleton>
  );
}

export function TokenUpdateSkeleton() {
  return (
    <div style={{ maxWidth: 680, margin: '2rem auto', padding: '0 1rem' }} role="status" aria-busy="true" aria-label="Memuat formulir pembaruan alumni">
      <section className="card" style={{ display: 'grid', gap: 14 }}>
        <Bone style={{ width: 220, height: 26 }} />
        <Bone style={{ width: '85%', height: 14, opacity: 0.7 }} />
        {[0, 1, 2, 3].map((i) => (
          <div key={i} style={{ display: 'grid', gap: 6 }}>
            <Bone style={{ width: 130, height: 12, opacity: 0.7 }} />
            <Bone style={{ width: '100%', height: 42, borderRadius: 10 }} />
          </div>
        ))}
        <Bone style={{ width: 160, height: 42, borderRadius: 10 }} />
      </section>
    </div>
  );
}
