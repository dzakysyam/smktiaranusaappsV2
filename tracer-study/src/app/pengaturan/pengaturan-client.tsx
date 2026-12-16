'use client';

import Link from 'next/link';
import { TRACER_ROLE_LABELS, type TracerActor } from '@/lib/tracer-domain';
import { StackSettingsNav, type StackSettingsScreen } from '@/components/ui/stack-settings';

export function TracerSettingsStack({
  actor,
  humanisPortalUrl,
}: {
  actor: TracerActor;
  humanisPortalUrl: string;
}) {
  const roleLabel = TRACER_ROLE_LABELS[actor.role];

  const screens: StackSettingsScreen[] = [
    {
      id: 'profil-sso',
      group: 'Akun & Sesi SSO',
      title: 'Profil & Kewenangan Tracer Study',
      subtitle: `${actor.displayName} · ${roleLabel}`,
      badge: 'SSO Aktif',
      render: () => (
        <div className="sn-detail-card">
          <h3 className="sn-detail-title">Identitas Sesi Tunggal</h3>
          <p className="sn-detail-sub">
            Login dan hak peran Tracer Study tersinkron otomatis dari portal pusat Humanis Insight.
          </p>
          <div style={{ display: 'grid', gap: 10, fontSize: 13.5, marginBottom: 18 }}>
            <div><strong>Nama:</strong> {actor.displayName}</div>
            <div><strong>Peran:</strong> {roleLabel}</div>
          </div>
          <a href={`${humanisPortalUrl}/akun`} className="btn btn-primary">
            Ubah Profil &amp; Sandi di Humanis Insight &rarr;
          </a>
        </div>
      ),
    },
    {
      id: 'panduan-bk',
      group: 'Operasional Pelacakan',
      title: 'Alur Verifikasi & Kesesuaian BK',
      subtitle: 'Ketentuan validasi respons alumni serta penilaian kesesuaian kompetensi jurusan',
      badge: 'Standar BK',
      render: ({ push }) => (
        <div className="sn-detail-card">
          <h3 className="sn-detail-title">Prosedur Verifikasi Tracer Study</h3>
          <p className="sn-detail-sub">
            Setiap isian alumni yang masuk melalui tautan resmi maupun login SSO diperiksa kelengkapannya oleh Tim BK.
          </p>
          <div className="sn-list" style={{ marginBottom: 16 }}>
            <button type="button" className="sn-row" onClick={() => push('kriteria-kesesuaian')}>
              <span className="sn-row-main">
                <span className="sn-row-title">Kriteria Kesesuaian Jurusan TJKT &amp; MPLB</span>
                <span className="sn-row-sub">Masuk lebih dalam untuk melihat indikator Sesuai / Kurang Sesuai</span>
              </span>
              <span className="sn-chevron" aria-hidden="true">&rsaquo;</span>
            </button>
          </div>
          <Link href="/verifikasi" className="btn btn-secondary">
            Buka Antrean Verifikasi &rarr;
          </Link>
        </div>
      ),
    },
    {
      id: 'kriteria-kesesuaian',
      title: 'Kriteria Kesesuaian Jurusan',
      hiddenFromRoot: true,
      render: () => (
        <div className="sn-detail-card">
          <h3 className="sn-detail-title">Indikator Kesesuaian Kompetensi Keahlian</h3>
          <p className="sn-detail-sub">Digunakan Tim BK saat mengesahkan status kegiatan lulusan.</p>
          <ul style={{ margin: 0, paddingLeft: 18, display: 'grid', gap: 8, fontSize: 13.5 }}>
            <li><strong>Sesuai:</strong> Bidang kerja, studi lanjut, atau usaha selaras dengan keahlian TJKT / MPLB.</li>
            <li><strong>Cukup Sesuai:</strong> Memanfaatkan keterampilan digital, administrasi, atau manajerial penunjang.</li>
            <li><strong>Tidak Sesuai:</strong> Lintas bidang sepenuhnya; tetap dicatat sebagai keterserapan aktif.</li>
          </ul>
        </div>
      ),
    },
    {
      id: 'sinkron-humanis',
      group: 'Integrasi Pimpinan',
      title: 'Sinkronisasi Agregat ke Kepala Sekolah',
      subtitle: 'Pengiriman ringkasan keterserapan lintas angkatan ke Humanis Insight',
      badge: 'RS256 JWT',
      render: () => (
        <div className="sn-detail-card">
          <h3 className="sn-detail-title">Pelaporan Agregat Real-Time</h3>
          <p className="sn-detail-sub">
            Hanya statistik agregat (persentase bekerja, kuliah, wirausaha, dan kesesuaian jurusan) yang dikirim ke
            Humanis Insight dengan tanda tangan RS256 tanpa memaparkan data kontak pribadi alumni.
          </p>
          <a href={`${humanisPortalUrl}/modul/alumni`} className="btn btn-secondary">
            Pantau Ringkasan di Humanis Insight &rarr;
          </a>
        </div>
      ),
    },
  ];

  return (
    <StackSettingsNav
      rootTitle="Pengaturan Tracer Study"
      rootSubtitle="Pilih kategori pengaturan di bawah untuk masuk lebih dalam, lalu klik Kembali untuk balik ke daftar."
      screens={screens}
    />
  );
}
