"use client";

import { useMemo, useState } from "react";
import Link from "next/link";

type CategoryId = "persuratan" | "keuangan" | "laporan";

type GuideArticle = {
  id: string;
  title: string;
  categoryId: CategoryId;
  categoryLabel: string;
  excerpt: string;
  meta: string;
  steps: string[];
  actionHref: string;
  actionLabel: string;
  isLatest: boolean;
};

type CategoryCard = {
  id: CategoryId;
  title: string;
  topics: string[];
};

const CATEGORIES: CategoryCard[] = [
  {
    id: "persuratan",
    title: "Persuratan dan Naskah Keluar",
    topics: [
      "Registrasi Naskah Keluar",
      "Verifikasi Surat oleh Pemeriksa",
      "Penomoran dan Arsip Surat",
    ],
  },
  {
    id: "keuangan",
    title: "Keuangan dan Tagihan Siswa",
    topics: [
      "Pencatatan Tagihan SPP dan SPMB",
      "Verifikasi Pembayaran Siswa",
      "Rekap Kewajiban Per Periode",
    ],
  },
  {
    id: "laporan",
    title: "Laporan dan Integrasi Humanis",
    topics: [
      "Login Pengguna SENTRA",
      "Pengiriman Laporan ke Humanis",
      "Akses Pengawasan Kepala Sekolah",
    ],
  },
];

const ARTICLES: GuideArticle[] = [
  {
    id: "login-pengguna",
    title: "Login Pengguna SENTRA",
    categoryId: "laporan",
    categoryLabel: "Laporan dan Integrasi Humanis",
    excerpt:
      "Petugas Tata Usaha dan Kepala Sekolah masuk memakai akun sekolah melalui formulir kredensial langsung atau pengalihan SSO Humanis Insight",
    meta: "Panduan Akses · Terintegrasi Humanis",
    steps: [
      "Buka halaman masuk SENTRA lalu isi Nama Pengguna dan Kata Sandi akun sekolah",
      "Atau pilih tombol Masuk lewat Humanis SSO untuk autentikasi OIDC terpusat",
      "Hak akses petugas pembuat, pemeriksa, dan Kepala Sekolah diverifikasi otomatis di server",
    ],
    actionHref: "/masuk",
    actionLabel: "Buka Halaman Masuk",
    isLatest: false,
  },
  {
    id: "registrasi-naskah-keluar",
    title: "Registrasi Naskah Keluar",
    categoryId: "persuratan",
    categoryLabel: "Persuratan dan Naskah Keluar",
    excerpt:
      "Pembuatan draf surat dinas sekolah dilengkapi pemisahan tugas antara pembuat surat dan pemeriksa sebelum diterbitkan",
    meta: "Modul Surat Keluar · Kontrol Pemisahan Tugas",
    steps: [
      "Masuk sebagai petugas TU lalu buka menu Surat keluar untuk menyusun draf perihal dan tujuan",
      "Kirim draf ke antrean pemeriksaan agar ditinjau oleh pemeriksa TU yang berbeda",
      "Setelah disetujui, nomor registrasi tercatat dan status surat siap digunakan",
    ],
    actionHref: "/masuk?returnTo=%2Fsurat",
    actionLabel: "Buka Surat Keluar",
    isLatest: true,
  },
  {
    id: "verifikasi-pembayaran-siswa",
    title: "Verifikasi Pembayaran dan Tagihan Siswa",
    categoryId: "keuangan",
    categoryLabel: "Keuangan dan Tagihan Siswa",
    excerpt:
      "Pencatatan kewajiban SPP dan SPMB dilakukan secara bertahap dengan pencarian referensi siswa dan validasi nominal berizin",
    meta: "Modul Keuangan · Read Only untuk Kepala Sekolah",
    steps: [
      "Cari referensi siswa di ruang kerja Keuangan untuk melihat rincian kewajiban per periode",
      "Catat pembayaran baru atau ajukan pengecekan bukti transaksi oleh petugas berbeda",
      "Kepala Sekolah dapat memantau ringkasan capaian tanpa mengubah catatan transaksi",
    ],
    actionHref: "/masuk?returnTo=%2Fkeuangan",
    actionLabel: "Buka Keuangan Siswa",
    isLatest: true,
  },
  {
    id: "pengiriman-laporan-humanis",
    title: "Pengiriman Laporan ke Humanis Insight",
    categoryId: "laporan",
    categoryLabel: "Laporan dan Integrasi Humanis",
    excerpt:
      "Ringkasan bulanan persuratan dan keuangan dikemas menjadi versi laporan resmi agar terbaca pada inbox pemantauan Kepala Sekolah",
    meta: "Modul Pelaporan · Sinkronisasi Signed JWT",
    steps: [
      "Susun draf laporan periodik pada menu Laporan TU berdasarkan data surat dan keuangan aktual",
      "Ajukan pengesahan versi laporan sebelum dikirim melalui jalur integrasi bertanda tangan digital",
      "Pantau status pengiriman dan catatan keputusan dari Humanis Insight langsung di SENTRA",
    ],
    actionHref: "/masuk?returnTo=%2Flaporan",
    actionLabel: "Buka Laporan TU",
    isLatest: false,
  },
  {
    id: "pengaturan-verifikasi-berjenjang",
    title: "Pemisahan Tugas Pembuat dan Pemeriksa",
    categoryId: "persuratan",
    categoryLabel: "Persuratan dan Naskah Keluar",
    excerpt:
      "Setiap pengajuan surat maupun pembayaran tidak dapat disahkan oleh akun pembuatnya sendiri untuk menjaga jejak audit sekolah",
    meta: "Kebijakan Audit · Tata Kelola Sekolah",
    steps: [
      "Akun staf pembuat bertugas menginput draf surat keluar dan catatan tagihan atau bayar",
      "Akun pemeriksa TU melakukan validasi silang sebelum status berubah menjadi terverifikasi",
      "Seluruh jejak pengajuan dan persetujuan tersimpan berurutan di pangkalan data SENTRA",
    ],
    actionHref: "/masuk?returnTo=%2Fdashboard",
    actionLabel: "Buka Ringkasan TU",
    isLatest: false,
  },
];

export function LayananKnowledgeBase() {
  const [draftQuery, setDraftQuery] = useState("");
  const [appliedQuery, setAppliedQuery] = useState("");
  const [activeCategory, setActiveCategory] = useState<CategoryId | "all">("all");
  const [activeTab, setActiveTab] = useState<"top" | "latest">("top");
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const visibleArticles = useMemo(() => {
    const q = appliedQuery.trim().toLowerCase();
    const filtered = ARTICLES.filter((article) => {
      if (activeCategory !== "all" && article.categoryId !== activeCategory) return false;
      if (!q) return true;
      return (
        article.title.toLowerCase().includes(q) ||
        article.categoryLabel.toLowerCase().includes(q) ||
        article.excerpt.toLowerCase().includes(q)
      );
    });
    if (activeTab === "latest") {
      return [...filtered].sort((a, b) => Number(b.isLatest) - Number(a.isLatest));
    }
    return filtered;
  }, [appliedQuery, activeCategory, activeTab]);

  const selectedArticle = useMemo(
    () => ARTICLES.find((item) => item.id === selectedId) ?? null,
    [selectedId],
  );

  function handleSearchSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setAppliedQuery(draftQuery);
  }

  function handleTopicClick(categoryId: CategoryId, topicTitle: string) {
    setActiveCategory(categoryId);
    const match = ARTICLES.find(
      (item) =>
        item.categoryId === categoryId &&
        item.title.toLowerCase().includes(topicTitle.split(" ")[0].toLowerCase()),
    );
    if (match) {
      setSelectedId(match.id);
    }
  }

  return (
    <div className="kb-shell">
      <div className="kb-header-row">
        <div className="kb-breadcrumb" aria-label="Lokasi layanan">
          <span>SENTRA Tata Usaha</span>
          <span aria-hidden="true">/</span>
          <strong>Dasar Pengetahuan</strong>
        </div>
        <span className="kb-status-pill">
          <span className="kb-status-dot" aria-hidden="true" />
          Layanan Aktif
        </span>
      </div>

      <form className="kb-search-panel" onSubmit={handleSearchSubmit} role="search">
        <div className="kb-search-bar">
          <span className="kb-search-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="11" cy="11" r="7" />
              <path d="m20 20-3.5-3.5" />
            </svg>
          </span>
          <input
            type="search"
            value={draftQuery}
            onChange={(e) => {
              const next = e.target.value;
              setDraftQuery(next);
              setAppliedQuery(next);
            }}
            placeholder="Cari artikel panduan surat keluar, keuangan siswa, atau laporan TU"
            aria-label="Cari panduan layanan SENTRA"
          />
          <button type="submit" className="kb-search-btn">
            Cari
          </button>
        </div>
        <p className="kb-search-hint">
          Ketik kata kunci layanan untuk menyaring panduan operasional Tata Usaha
        </p>
      </form>

      <div className="kb-intro-card">
        <div className="kb-intro-icon" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.9">
            <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v16H6.5A2.5 2.5 0 0 0 4 21.5z" />
            <path d="M8 7h8" />
            <path d="M8 11h6" />
          </svg>
        </div>
        <div>
          <h2 id="services-title">Dasar Pengetahuan SENTRA</h2>
          <p>
            Jelajahi panduan layanan persuratan, pengelolaan tagihan siswa, dan pelaporan bidang
            Tata Usaha SMK Tiara Nusa One
          </p>
        </div>
      </div>

      <div className="kb-category-block">
        <div className="kb-section-title-row">
          <h3>Kategori Layanan</h3>
          {activeCategory !== "all" || appliedQuery ? (
            <button
              type="button"
              className="kb-reset-link"
              onClick={() => {
                setActiveCategory("all");
                setDraftQuery("");
                setAppliedQuery("");
              }}
            >
              Tampilkan semua
            </button>
          ) : null}
        </div>

        <div className="kb-category-grid">
          {CATEGORIES.map((category) => {
            const isSelected = activeCategory === category.id;
            return (
              <article
                key={category.id}
                className={`kb-category-card${isSelected ? " is-selected" : ""}`}
              >
                <div className="kb-category-top">
                  <span className="kb-folder-icon" aria-hidden="true">
                    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.9">
                      <path d="M3 6a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
                    </svg>
                  </span>
                  <div className="kb-category-body">
                    <h4>{category.title}</h4>
                    <ul>
                      {category.topics.map((topic) => (
                        <li key={topic}>
                          <button
                            type="button"
                            className="kb-topic-btn"
                            onClick={() => handleTopicClick(category.id, topic)}
                          >
                            {topic}
                          </button>
                        </li>
                      ))}
                    </ul>
                    <button
                      type="button"
                      className="kb-more-btn"
                      onClick={() =>
                        setActiveCategory((prev) =>
                          prev === category.id ? "all" : category.id,
                        )
                      }
                    >
                      {isSelected ? "Semua topik" : "Topik lain →"}
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </div>

      <div className="kb-articles-panel">
        <div className="kb-tabs" role="tablist" aria-label="Urutan panduan SENTRA">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "top"}
            className={`kb-tab${activeTab === "top" ? " is-active" : ""}`}
            onClick={() => setActiveTab("top")}
          >
            Artikel teratas
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "latest"}
            className={`kb-tab${activeTab === "latest" ? " is-active" : ""}`}
            onClick={() => setActiveTab("latest")}
          >
            Artikel terbaru
          </button>
        </div>

        <div className="kb-article-list">
          {visibleArticles.length === 0 ? (
            <div className="kb-empty-state">
              <strong>Panduan belum ditemukan</strong>
              <span>Coba kata kunci lain atau pilih Tampilkan semua kategori</span>
            </div>
          ) : (
            visibleArticles.map((article) => {
              const isOpen = selectedArticle?.id === article.id;
              return (
                <article
                  key={article.id}
                  className={`kb-article-card${isOpen ? " is-open" : ""}`}
                >
                  <button
                    type="button"
                    className="kb-article-trigger"
                    aria-expanded={isOpen}
                    onClick={() =>
                      setSelectedId((prev) => (prev === article.id ? null : article.id))
                    }
                  >
                    <span className="kb-doc-badge" aria-hidden="true">
                      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.9">
                        <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
                        <path d="M14 3v5h5" />
                      </svg>
                    </span>
                    <span className="kb-article-main">
                      <strong>{article.title}</strong>
                      <span className="kb-article-cat">Kategori: {article.categoryLabel}</span>
                      <span className="kb-article-excerpt">{article.excerpt}</span>
                      <span className="kb-article-meta">{article.meta}</span>
                    </span>
                    <span className="kb-article-arrow" aria-hidden="true">
                      →
                    </span>
                  </button>

                  {isOpen ? (
                    <div className="kb-article-detail">
                      <ol>
                        {article.steps.map((step) => (
                          <li key={step}>{step}</li>
                        ))}
                      </ol>
                      <div className="kb-detail-actions">
                        <Link className="button button-sm" href={article.actionHref}>
                          {article.actionLabel}
                        </Link>
                      </div>
                    </div>
                  ) : null}
                </article>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
