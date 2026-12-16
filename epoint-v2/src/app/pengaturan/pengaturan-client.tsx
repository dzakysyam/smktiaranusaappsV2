'use client';

import Link from 'next/link';
import { formatEpointRoleLabel, hasPermission } from '@/lib/rbac';
import type { EpointSession } from '@/lib/session';
import { StackSettingsNav, type StackSettingsScreen } from '@/components/ui/stack-settings';

export function EpointSettingsStack({
  session,
  humanisUrl,
}: {
  session: EpointSession;
  humanisUrl: string;
}) {
  const roleLabel = formatEpointRoleLabel(session.role);
  const canCreate = hasPermission(session.role, 'epoint.points.create');

  const screens: StackSettingsScreen[] = [
    {
      id: 'profil-sso',
      group: 'Akun & Sesi SSO',
      title: 'Profil & Kewenangan E-Point',
      subtitle: `${session.name} · ${roleLabel}`,
      badge: 'SSO Aktif',
      render: ({ push }) => (
        <div className="sn-detail-card">
          <h3 className="sn-detail-title">Identitas Terverifikasi SSO</h3>
          <p className="sn-detail-sub">
            Sesi login Anda diterbitkan oleh portal pusat Humanis Insight SMK Tiara Nusa One.
          </p>
          <div style={{ display: 'grid', gap: 10, fontSize: 13.5, marginBottom: 18 }}>
            <div><strong>Nama:</strong> {session.name}</div>
            <div><strong>Peran:</strong> {roleLabel}</div>
            <div><strong>Hak Input Poin:</strong> {canCreate ? 'Aktif (Catat Pelanggaran & Prestasi)' : 'Monitoring & Evaluasi'}</div>
          </div>
          <div className="sn-list">
            <button type="button" className="sn-row" onClick={() => push('kewenangan-detail')}>
              <span className="sn-row-main">
                <span className="sn-row-title">Rincian Kewenangan Peran</span>
                <span className="sn-row-sub">Lihat hak akses tiap modul E-Point berdasarkan peran</span>
              </span>
              <span className="sn-chevron" aria-hidden="true">&rsaquo;</span>
            </button>
          </div>
        </div>
      ),
    },
    {
      id: 'kewenangan-detail',
      title: 'Rincian Kewenangan',
      hiddenFromRoot: true,
      render: () => (
        <div className="sn-detail-card">
          <h3 className="sn-detail-title">Matriks Akses E-Point</h3>
          <p className="sn-detail-sub">Kewenangan ditetapkan secara otomatis dari role SSO Humanis Insight.</p>
          <ul style={{ margin: 0, paddingLeft: 18, display: 'grid', gap: 8, fontSize: 13.5 }}>
            <li><strong>Kepala Sekolah:</strong> Memantau statistik seluruh jurusan, riwayat siswa, dan mengunduh laporan rekap.</li>
            <li><strong>BK / Kesiswaan / Admin:</strong> Mencatat pelanggaran multi-kategori, penghargaan prestasi, dan pembaruan skor.</li>
            <li><strong>Wali Kelas / Guru:</strong> Memantau perkembangan poin siswa binaan secara real-time.</li>
          </ul>
        </div>
      ),
    },
    {
      id: 'skala-poin',
      group: 'Aturan Kedisiplinan',
      title: 'Skala Predikat & Ambang Poin',
      subtitle: 'Skor awal baku 100 poin beserta ambang pembinaan otomatis',
      badge: '4 tingkat',
      render: ({ push }) => (
        <div className="sn-detail-card">
          <h3 className="sn-detail-title">Standar Predikat E-Point</h3>
          <p className="sn-detail-sub">
            Setiap siswa memulai dari skor 100. Catatan pelanggaran mengurangi skor, sedangkan prestasi menambah skor.
          </p>
          <div style={{ display: 'grid', gap: 8, fontSize: 13.5, marginBottom: 18 }}>
            <div><strong>100+:</strong> Teladan &amp; Berprestasi</div>
            <div><strong>80 - 99:</strong> Baik &amp; Terkendali</div>
            <div><strong>50 - 79:</strong> Perlu Pembinaan BK</div>
            <div><strong>&lt; 50:</strong> Peringatan Khusus &amp; Panggilan Orang Tua</div>
          </div>
          <div className="sn-list">
            <button type="button" className="sn-row" onClick={() => push('rumus-poin')}>
              <span className="sn-row-main">
                <span className="sn-row-title">Rumus Perhitungan &amp; Integrasi Humanis</span>
                <span className="sn-row-sub">Cara skor dihitung ulang dan dilaporkan ke Kepala Sekolah</span>
              </span>
              <span className="sn-chevron" aria-hidden="true">&rsaquo;</span>
            </button>
          </div>
        </div>
      ),
    },
    {
      id: 'rumus-poin',
      title: 'Rumus Perhitungan',
      hiddenFromRoot: true,
      render: () => (
        <div className="sn-detail-card">
          <h3 className="sn-detail-title">Rumus Baku Skor Siswa</h3>
          <p className="sn-detail-sub">
            Skor Akhir = 100 &minus; Total Poin Pelanggaran + Total Poin Prestasi.
          </p>
          <p style={{ margin: 0, fontSize: 13.5, lineHeight: 1.6 }}>
            Setiap perubahan poin dicatat dalam log audit beserta petugas pencatat dan tanggal kejadian. Rekap agregat
            kepatuhan pelaporan tersinkron langsung ke dasbor Kepala Sekolah di Humanis Insight.
          </p>
        </div>
      ),
    },
    {
      id: 'portal-humanis',
      group: 'Ekosistem Sekolah',
      title: 'Kelola Akun di Portal Humanis',
      subtitle: 'Ubah kata sandi, foto profil, atau pindah aplikasi bidang lain',
      badge: 'SSO',
      render: () => (
        <div className="sn-detail-card">
          <h3 className="sn-detail-title">Portal Terpadu Humanis Insight</h3>
          <p className="sn-detail-sub">
            Perubahan kata sandi dan foto profil yang dilakukan di Humanis Insight otomatis tersinkron ke seluruh website sekolah.
          </p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
            <a href={`${humanisUrl}/akun`} className="btn-primary">
              Buka Pengaturan Akun Humanis &rarr;
            </a>
            <Link href="/laporan" className="btn-secondary">
              Lihat Laporan Rekap
            </Link>
          </div>
        </div>
      ),
    },
  ];

  return (
    <StackSettingsNav
      rootTitle="Pengaturan E-Point"
      rootSubtitle="Pilih kategori pengaturan untuk melihat detail konfigurasi dan masuk lebih dalam."
      screens={screens}
    />
  );
}
