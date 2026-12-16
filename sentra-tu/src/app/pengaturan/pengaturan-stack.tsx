'use client';

import Link from 'next/link';
import type { ClientActor } from '@/lib/public-dto';
import { ROLE_LABEL } from '@/lib/roles';
import { PengaturanPanel, type SerializedTariff } from '@/app/pengaturan/pengaturan-panel';
import { StackSettingsNav, type StackSettingsScreen } from '@/components/ui/stack-settings';

export function SentraSettingsStack({
  actor,
  canManageTariffs,
  initialTariffs,
}: {
  actor: ClientActor;
  canManageTariffs: boolean;
  initialTariffs: SerializedTariff[];
}) {
  const roleLabel = ROLE_LABEL[actor.role] ?? actor.role;

  const screens: StackSettingsScreen[] = [
    ...(canManageTariffs
      ? [
          {
            id: 'tarif',
            group: 'Keuangan & Pembiayaan',
            title: 'Tarif & Pembentukan Tagihan',
            subtitle: 'Atur nominal Pangkal, SPP bulanan, dan Kegiatan per angkatan serta buat tagihan massal',
            badge: `${initialTariffs.length} aturan`,
            render: () => <PengaturanPanel actor={actor} initialTariffs={initialTariffs} />,
          } satisfies StackSettingsScreen,
        ]
      : []),
    {
      id: 'arsip-info',
      group: 'Dokumentasi TU',
      title: 'Lemari Arsip & Dokumentasi',
      subtitle: 'Kelola folder surat keluar, laporan keuangan, dan dokumentasi SK Tata Usaha',
      badge: 'Folder 3D',
      render: () => (
        <div className="sn-detail-card">
          <h3 className="sn-detail-title">Penyimpanan Arsip Digital SENTRA</h3>
          <p className="sn-detail-sub">
            Seluruh arsip surat keluar, rekap laporan bulanan, dan dokumentasi SOP dikelompokkan dalam folder interaktif.
          </p>
          <Link
            href="/arsip"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 8,
              padding: '10px 18px',
              borderRadius: 10,
              background: '#123568',
              color: '#fffdf8',
              fontSize: 13.5,
              fontWeight: 700,
              textDecoration: 'none',
            }}
          >
            Buka Lemari Arsip &rarr;
          </Link>
        </div>
      ),
    },
    {
      id: 'akun-sso',
      group: 'Akun & Keamanan',
      title: 'Identitas & Koneksi SSO Humanis',
      subtitle: `Masuk sebagai ${actor.displayName || 'Petugas TU'} (${roleLabel})`,
      badge: 'SSO Aktif',
      render: ({ push }) => (
        <div className="sn-detail-card">
          <h3 className="sn-detail-title">Sesi Tunggal SMK Tiara Nusa One</h3>
          <p className="sn-detail-sub">
            Otentikasi dan kata sandi dikelola terpusat melalui portal Humanis Insight (OIDC PKCE).
          </p>
          <div style={{ display: 'grid', gap: 10, marginBottom: 18, fontSize: 13.5 }}>
            <div><strong>Nama Tampilan:</strong> {actor.displayName || 'Petugas TU'}</div>
            <div><strong>Peran Aktif:</strong> {roleLabel}</div>
            <div><strong>Hak Kelola Tarif:</strong> {canManageTariffs ? 'Diizinkan' : 'Hanya Baca / Operasional Loket'}</div>
          </div>
          <div className="sn-list">
            <button type="button" className="sn-row" onClick={() => push('keamanan-detail')}>
              <span className="sn-row-main">
                <span className="sn-row-title">Detail Proteksi &amp; Pemisahan Tugas (SoD)</span>
                <span className="sn-row-sub">Pelajari aturan pembatalan kwitansi dan pelaporan Kepala Sekolah</span>
              </span>
              <span className="sn-chevron" aria-hidden="true">&rsaquo;</span>
            </button>
          </div>
        </div>
      ),
    },
    {
      id: 'keamanan-detail',
      title: 'Proteksi & Pemisahan Tugas',
      hiddenFromRoot: true,
      render: () => (
        <div className="sn-detail-card">
          <h3 className="sn-detail-title">Aturan Keamanan &amp; Audit SENTRA TU</h3>
          <p className="sn-detail-sub">
            Setiap pencatatan pembayaran, pembatalan (void), dan pengajuan laporan bulanan tercatat pada log audit tidak terhapus.
          </p>
          <ul style={{ margin: 0, paddingLeft: 18, display: 'grid', gap: 8, fontSize: 13.5, color: '#334155' }}>
            <li>Pembatalan kwitansi hanya dapat dilakukan oleh Kepala TU dengan alasan tertulis.</li>
            <li>Laporan bulanan ke Kepala Sekolah dikirim menggunakan tanda tangan RS256 tanpa memaparkan data sensitif siswa.</li>
            <li>Penggantian kata sandi dilakukan langsung di halaman Akun Humanis Insight.</li>
          </ul>
        </div>
      ),
    },
  ];

  return (
    <StackSettingsNav
      rootTitle="Pengaturan SENTRA"
      rootSubtitle="Pilih menu di bawah untuk masuk lebih dalam ke pengaturan tarif, arsip, atau keamanan akun SSO Anda."
      screens={screens}
    />
  );
}
