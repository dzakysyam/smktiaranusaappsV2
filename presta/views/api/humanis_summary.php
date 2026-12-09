<?php
declare(strict_types=1);

/**
 * Endpoint ringkasan agregat baca-saja untuk Dashboard Presta di Humanis Insight.
 * Route: index.php?route=api/humanis_summary
 *
 * Keamanan:
 * - Hanya menerima metode GET.
 * - Wajib header X-Humanis-Key yang cocok dengan env HUMANIS_SUMMARY_API_KEY.
 * - Mengembalikan angka agregat murni (tanpa data pribadi / PII siswa).
 */
header('Content-Type: application/json; charset=utf-8');

if (($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'GET') {
    http_response_code(405);
    echo json_encode(['error' => 'Method Not Allowed']);
    exit;
}

$expectedKey = trim((string) getenv('HUMANIS_SUMMARY_API_KEY'));
$providedKey = trim((string) ($_SERVER['HTTP_X_HUMANIS_KEY'] ?? ''));

if ($expectedKey === '' || $providedKey === '' || !hash_equals($expectedKey, $providedKey)) {
    http_response_code(401);
    echo json_encode(['error' => 'Unauthorized']);
    exit;
}

require_once __DIR__ . '/../../config/database.php';

$tanggal = trim((string) ($_GET['tanggal'] ?? date('Y-m-d')));
if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $tanggal)) {
    http_response_code(400);
    echo json_encode(['error' => 'Format tanggal harus YYYY-MM-DD']);
    exit;
}

$stmt = $conn->prepare("
    SELECT
        SUM(LOWER(TRIM(a.status)) LIKE '%hadir%') AS hadir,
        SUM(LOWER(TRIM(a.status)) LIKE '%izin%') AS izin,
        SUM(LOWER(TRIM(a.status)) LIKE '%sakit%') AS sakit,
        SUM(LOWER(TRIM(a.status)) LIKE '%alfa%') AS alfa,
        SUM(LOWER(TRIM(a.status)) LIKE '%terlambat%') AS terlambat,
        COUNT(a.id) AS total_record
    FROM absensi a
    WHERE a.tanggal = ?
");

if (!$stmt) {
    http_response_code(500);
    echo json_encode(['error' => 'Gagal menyiapkan query agregat presensi']);
    exit;
}

$stmt->bind_param('s', $tanggal);
$stmt->execute();
$row = $stmt->get_result()->fetch_assoc() ?: [];
$stmt->close();

$hadir = (int) ($row['hadir'] ?? 0);
$izin = (int) ($row['izin'] ?? 0);
$sakit = (int) ($row['sakit'] ?? 0);
$alfa = (int) ($row['alfa'] ?? 0);
$terlambat = (int) ($row['terlambat'] ?? 0);
$total = (int) ($row['total_record'] ?? 0);

$persenHadir = $total > 0 ? round(($hadir / $total) * 100, 2) : null;

echo json_encode([
    'source' => 'presta',
    'tanggal' => $tanggal,
    'hadir' => $hadir,
    'izin' => $izin,
    'sakit' => $sakit,
    'alfa' => $alfa,
    'terlambat' => $terlambat,
    'totalRecord' => $total,
    'persenHadir' => $persenHadir,
    'generatedAt' => gmdate('c'),
]);
exit;
