'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import Folder, { type FolderItem } from '@/components/bits/folder';

export interface ArchiveDocSummary {
  id: string;
  title: string;
  description: string;
  category: 'surat' | 'laporan' | 'dokumentasi';
  status: string;
  date: string;
  href?: string;
}

const STORAGE_KEY = 'sentra.arsip.dokumentasi.v1';

const DEFAULT_CUSTOM_DOCS: ArchiveDocSummary[] = [
  {
    id: 'doc-sk-tarif',
    title: 'SK Tarif Pembiayaan 2026',
    description: 'Ketentuan resmi Pangkal, SPP, dan Kegiatan per angkatan',
    category: 'dokumentasi',
    status: 'Tersimpan',
    date: '2026-07-01',
    href: '/pengaturan',
  },
  {
    id: 'doc-sop-loket',
    title: 'SOP Loket & Kwitansi TU',
    description: 'Panduan verifikasi pembayaran dan penomoran bukti',
    category: 'dokumentasi',
    status: 'Aktif',
    date: '2026-07-10',
    href: '/keuangan',
  },
  {
    id: 'doc-audit-triwulan',
    title: 'Berita Acara Rekonsiliasi',
    description: 'Dokumentasi pemeriksaan kas bulanan bersama Kepala TU',
    category: 'dokumentasi',
    status: 'Tersimpan',
    date: '2026-10-05',
    href: '/laporan',
  },
];

export function ArsipVault({
  letters,
  reports,
}: {
  letters: ArchiveDocSummary[];
  reports: ArchiveDocSummary[];
}) {
  const [customDocs, setCustomDocs] = useState<ArchiveDocSummary[]>(() => {
    if (typeof window === 'undefined') return DEFAULT_CUSTOM_DOCS;
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {}
    return DEFAULT_CUSTOM_DOCS;
  });

  const [selected, setSelected] = useState<ArchiveDocSummary | null>(null);
  const [newTitle, setNewTitle] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [adding, setAdding] = useState(false);

  const suratItems = useMemo<ArchiveDocSummary[]>(() => {
    if (letters.length > 0) return letters.slice(0, 6);
    return [
      {
        id: 'surat-default-1',
        title: 'Arsip Surat Tugas Sekolah',
        description: 'Belum ada surat baru; buat di menu Surat Keluar',
        category: 'surat',
        status: 'Siap Arsip',
        date: '-',
        href: '/surat',
      },
      {
        id: 'surat-default-2',
        title: 'Surat Edaran Orang Tua',
        description: 'Pemberitahuan agenda pembiayaan & kegiatan',
        category: 'surat',
        status: 'Siap Arsip',
        date: '-',
        href: '/surat',
      },
      {
        id: 'surat-default-3',
        title: 'Surat Keterangan Siswa',
        description: 'Template resmi administrasi kesiswaan TU',
        category: 'surat',
        status: 'Siap Arsip',
        date: '-',
        href: '/surat',
      },
    ];
  }, [letters]);

  const laporanItems = useMemo<ArchiveDocSummary[]>(() => {
    if (reports.length > 0) return reports.slice(0, 6);
    return [
      {
        id: 'lap-default-1',
        title: 'Rekap SPP Bulanan',
        description: 'Laporan kolektibilitas dan persentase pembayaran',
        category: 'laporan',
        status: 'Tersedia',
        date: '-',
        href: '/laporan',
      },
      {
        id: 'lap-default-2',
        title: 'Rekap Tunggakan Siswa',
        description: 'Akumulasi tunggakan kelas X hingga XII',
        category: 'laporan',
        status: 'Tersedia',
        date: '-',
        href: '/tunggakan',
      },
      {
        id: 'lap-default-3',
        title: 'Laporan ke Kepala Sekolah',
        description: 'Ringkasan agregat terkirim ke Humanis Insight',
        category: 'laporan',
        status: 'Terhubung',
        date: '-',
        href: '/laporan',
      },
    ];
  }, [reports]);

  const toFolderItems = (list: ArchiveDocSummary[]): FolderItem[] =>
    list.slice(0, 6).map((doc) => ({
      id: doc.id,
      title: doc.title,
      description: `${doc.status}${doc.date && doc.date !== '-' ? ` · ${doc.date}` : ''}`,
    }));

  const handleSaveDoc = (e: React.FormEvent) => {
    e.preventDefault();
    const title = newTitle.trim();
    if (!title) return;
    const item: ArchiveDocSummary = {
      id: `doc-${Date.now()}`,
      title,
      description: newDesc.trim() || 'Dokumentasi arsip Tata Usaha SMK Tiara Nusa One',
      category: 'dokumentasi',
      status: 'Tersimpan',
      date: new Date().toISOString().slice(0, 10),
    };
    const next = [item, ...customDocs].slice(0, 6);
    setCustomDocs(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {}
    setNewTitle('');
    setNewDesc('');
    setAdding(false);
    setSelected(item);
  };

  return (
    <section aria-label="Lemari Arsip dan Dokumentasi SENTRA TU">
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
          marginBottom: 14,
        }}
      >
        <div>
          <h2 style={{ margin: 0, fontSize: 18, fontWeight: 800, color: 'var(--navy, #123568)' }}>
            Lemari Arsip &amp; Penyimpanan Dokumentasi
          </h2>
          <p style={{ margin: '4px 0 0', fontSize: 13.5, color: 'var(--muted, #5c6a7a)' }}>
            Klik folder untuk membuka isi dokumen, seret dokumen keluar untuk meninjau, atau klik dokumen untuk detail.
          </p>
        </div>

        <button
          type="button"
          className="btn-primary"
          onClick={() => setAdding((v) => !v)}
          style={{
            padding: '9px 16px',
            borderRadius: 10,
            border: 0,
            background: '#123568',
            color: '#fffdf8',
            fontWeight: 700,
            fontSize: 13,
            cursor: 'pointer',
          }}
        >
          {adding ? 'Tutup Form' : '+ Simpan Dokumentasi Baru'}
        </button>
      </div>

      {adding && (
        <form
          onSubmit={handleSaveDoc}
          style={{
            background: '#fffdf8',
            border: '1px solid rgba(18, 53, 104, 0.14)',
            borderRadius: 14,
            padding: 18,
            marginBottom: 18,
            display: 'grid',
            gap: 12,
          }}
        >
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12 }}>
            <label style={{ display: 'grid', gap: 6, fontSize: 12.5, fontWeight: 700, color: '#123568' }}>
              Judul Dokumen Arsip
              <input
                type="text"
                required
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="Mis. Berita Acara Rapat Komite 2026"
                style={{
                  padding: '9px 12px',
                  borderRadius: 8,
                  border: '1px solid rgba(18, 53, 104, 0.2)',
                  fontSize: 13.5,
                }}
              />
            </label>
            <label style={{ display: 'grid', gap: 6, fontSize: 12.5, fontWeight: 700, color: '#123568' }}>
              Keterangan Singkat
              <input
                type="text"
                value={newDesc}
                onChange={(e) => setNewDesc(e.target.value)}
                placeholder="Ringkasan isi atau lokasi berkas fisik"
                style={{
                  padding: '9px 12px',
                  borderRadius: 8,
                  border: '1px solid rgba(18, 53, 104, 0.2)',
                  fontSize: 13.5,
                }}
              />
            </label>
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
            <button
              type="button"
              onClick={() => setAdding(false)}
              style={{
                padding: '8px 14px',
                borderRadius: 8,
                border: '1px solid rgba(18, 53, 104, 0.2)',
                background: '#ffffff',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              Batal
            </button>
            <button
              type="submit"
              style={{
                padding: '8px 16px',
                borderRadius: 8,
                border: 0,
                background: '#3d8bff',
                color: '#ffffff',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              Simpan ke Folder Dokumentasi
            </button>
          </div>
        </form>
      )}

      <div className="arsip-vault-grid">
        {/* Folder 1: Surat Keluar */}
        <article className="arsip-cabinet">
          <div className="arsip-stage-wrap">
            <Folder
              label="Surat Keluar"
              items={toFolderItems(suratItems)}
              mode="flap"
              variant="solid"
              layout="spread"
              color="#3d8bff"
              paperColor="#ffffff"
              tabPosition="right"
              openOn="click"
              size={1.15}
              frost={0.25}
              tilt={0.5}
              speed={1}
              bounce={0.4}
              peek
              intro
              draggable
              zoomOnClick
              theme="light"
              onItemClick={(_, idx) => setSelected(suratItems[idx] ?? null)}
            />
          </div>
          <div className="arsip-cabinet-meta">
            <div>
              <h3>Arsip Surat Keluar</h3>
              <p>Surat tugas, edaran, dan korespondensi TU</p>
            </div>
            <span className="arsip-count-pill">{suratItems.length} berkas</span>
          </div>
        </article>

        {/* Folder 2: Laporan Keuangan & TU */}
        <article className="arsip-cabinet">
          <div className="arsip-stage-wrap">
            <Folder
              label="Laporan TU"
              items={toFolderItems(laporanItems)}
              mode="flap"
              variant="solid"
              layout="spread"
              color="#1b5e4a"
              paperColor="#ffffff"
              tabPosition="right"
              openOn="click"
              size={1.15}
              frost={0.25}
              tilt={0.5}
              speed={1}
              bounce={0.4}
              peek
              intro
              draggable
              zoomOnClick
              theme="light"
              onItemClick={(_, idx) => setSelected(laporanItems[idx] ?? null)}
            />
          </div>
          <div className="arsip-cabinet-meta">
            <div>
              <h3>Arsip Laporan Keuangan</h3>
              <p>Rekap bulanan, semester, dan kiriman Kepsek</p>
            </div>
            <span className="arsip-count-pill">{laporanItems.length} berkas</span>
          </div>
        </article>

        {/* Folder 3: Dokumentasi & SK */}
        <article className="arsip-cabinet">
          <div className="arsip-stage-wrap">
            <Folder
              label="Dokumentasi"
              items={toFolderItems(customDocs)}
              mode="flap"
              variant="solid"
              layout="spread"
              color="#c97a16"
              paperColor="#ffffff"
              tabPosition="right"
              openOn="click"
              size={1.15}
              frost={0.25}
              tilt={0.5}
              speed={1}
              bounce={0.4}
              peek
              intro
              draggable
              zoomOnClick
              theme="light"
              onItemClick={(_, idx) => setSelected(customDocs[idx] ?? null)}
            />
          </div>
          <div className="arsip-cabinet-meta">
            <div>
              <h3>SK &amp; Dokumentasi</h3>
              <p>Berita acara, SOP loket, dan arsip kegiatan</p>
            </div>
            <span className="arsip-count-pill">{customDocs.length} berkas</span>
          </div>
        </article>
      </div>

      {/* Selected Document Inspector */}
      {selected && (
        <aside
          aria-label="Detail dokumen arsip terpilih"
          style={{
            marginTop: 22,
            padding: 20,
            borderRadius: 16,
            background: '#fffdf8',
            border: '1px solid rgba(18, 53, 104, 0.16)',
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 16,
          }}
        >
          <div>
            <span
              style={{
                display: 'inline-block',
                fontSize: 11,
                fontWeight: 700,
                padding: '3px 9px',
                borderRadius: 999,
                background: 'rgba(61, 139, 255, 0.12)',
                color: '#123568',
                marginBottom: 6,
              }}
            >
              {selected.status} {selected.date && selected.date !== '-' ? `· ${selected.date}` : ''}
            </span>
            <h3 style={{ margin: 0, fontSize: 17, fontWeight: 800, color: '#123568' }}>{selected.title}</h3>
            <p style={{ margin: '4px 0 0', fontSize: 13.5, color: '#5c6a7a' }}>{selected.description}</p>
          </div>
          <div style={{ display: 'flex', gap: 10 }}>
            {selected.href && (
              <Link
                href={selected.href}
                style={{
                  padding: '9px 16px',
                  borderRadius: 9,
                  background: '#123568',
                  color: '#fffdf8',
                  fontSize: 13,
                  fontWeight: 700,
                  textDecoration: 'none',
                }}
              >
                Buka Halaman Terkait &rarr;
              </Link>
            )}
            <button
              type="button"
              onClick={() => setSelected(null)}
              style={{
                padding: '9px 14px',
                borderRadius: 9,
                border: '1px solid rgba(18, 53, 104, 0.2)',
                background: '#ffffff',
                fontSize: 13,
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              Tutup
            </button>
          </div>
        </aside>
      )}
    </section>
  );
}
