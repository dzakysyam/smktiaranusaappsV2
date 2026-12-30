<?php
require 'config.php';
require 'includes/auth.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    redirect('index.php', 'Metode permintaan tidak diizinkan.', 'danger');
}

$siswa_id = (int)($_POST['siswa_id'] ?? 0);
$fallback = $siswa_id > 0 ? "riwayat_siswa.php?id=$siswa_id" : 'index.php';
$target_redirect = safe_redirect_target($_POST['redirect'] ?? '', $fallback);

if (!verify_csrf()) {
    redirect($target_redirect, 'Token keamanan (CSRF) tidak valid. Silakan muat ulang halaman.', 'danger');
}

// Hanya Admin dan Guru BK yang boleh menghapus riwayat pelanggaran/prestasi
if (!isGuruBK()) {
    redirect($target_redirect, 'Akses ditolak: Hanya Admin atau Guru BK yang dapat menghapus catatan.', 'danger');
}

$jenis = $_POST['jenis'] ?? '';
$id = (int)($_POST['id'] ?? 0);

if ($id > 0) {
    if ($jenis === 'pelanggaran') {
        $stmt = mysqli_prepare($koneksi, "DELETE FROM riwayat_pelanggaran WHERE id = ?");
        mysqli_stmt_bind_param($stmt, "i", $id);
        mysqli_stmt_execute($stmt);
    } elseif ($jenis === 'prestasi') {
        $stmt = mysqli_prepare($koneksi, "DELETE FROM riwayat_prestasi WHERE id = ?");
        mysqli_stmt_bind_param($stmt, "i", $id);
        mysqli_stmt_execute($stmt);
    }
}

redirect($target_redirect, 'Catatan berhasil dihapus.');
