"use client";

export default function DashboardError() {
  return (
    <div className="app-page">
      <section className="dash-surface" aria-labelledby="dashboard-error-title">
        <h1 id="dashboard-error-title" className="dash-title">
          Beranda belum bisa dimuat
        </h1>
        <div className="dash-error" role="alert" style={{ marginTop: "0.9rem" }}>
          <p>Terjadi gangguan saat membaca data SENTRA</p>
          <button type="button" className="button-secondary button-sm" onClick={() => window.location.reload()}>
            Coba lagi
          </button>
        </div>
      </section>
    </div>
  );
}
