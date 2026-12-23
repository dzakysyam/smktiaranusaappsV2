-- Jalankan pada skema eRapor yang sudah memiliki anggota_rapor.
-- Hanya catatan terbit dengan satu kelas yang dapat ditelusuri ke penerima asli.
INSERT INTO anggota_rapor (periode_id, siswa_id, kelas_id)
SELECT f.periode_id, n.penerima_siswa_id, MIN(f.kelas_id)
FROM feedback_rapor AS f
JOIN notifikasi AS n
  ON n.event_key = 'rapor:' || f.id || ':TERBIT:' || n.penerima_siswa_id
JOIN rapor_kelas AS r
  ON r.periode_id = f.periode_id AND r.kelas_id = f.kelas_id
WHERE f.aksi = 'TERBITKAN' AND f.status_baru = 'TERBIT'
  AND r.status = 'TERBIT' AND n.jenis = 'RAPOR_TERBIT'
  AND n.penerima_siswa_id IS NOT NULL
GROUP BY f.periode_id, n.penerima_siswa_id
HAVING COUNT(DISTINCT f.kelas_id) = 1
ON CONFLICT (periode_id, siswa_id) DO NOTHING;
