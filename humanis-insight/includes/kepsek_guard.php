<?php
if (session_status() === PHP_SESSION_NONE) session_start();

// Hubungkan ke database dan ambil konfigurasi sistem
require_once __DIR__ . '/../config/database.php';
require_once __DIR__ . '/app_config.php';

// Proteksi Halaman: Pastikan hanya Kepala Sekolah yang bisa mengakses
if (!isset($_SESSION['role']) || $_SESSION['role'] !== 'Kepala Sekolah') {
    header("Location: ../../auth/login.php");
    exit;
}
