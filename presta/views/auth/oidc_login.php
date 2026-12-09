<?php
declare(strict_types=1);

/**
 * Bridge OIDC Login (PKCE S256) dari Presta PHP ke Humanis Insight (Next.js IdP).
 * Route: index.php?route=auth/oidc_login
 */
if (session_status() === PHP_SESSION_NONE) {
    session_start();
}

$issuer = rtrim((string) (getenv('HUMANIS_OIDC_ISSUER') ?: 'http://localhost:3000'), '/');
$clientId = trim((string) (getenv('HUMANIS_OIDC_CLIENT_ID') ?: 'presta-app'));
$scheme = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') ? 'https' : 'http';
$host = $_SERVER['HTTP_HOST'] ?? 'localhost:8080';
$defaultRedirect = $scheme . '://' . $host . '/index.php?route=auth/oidc_callback';
$redirectUri = trim((string) (getenv('HUMANIS_OIDC_REDIRECT_URI') ?: $defaultRedirect));

$state = rtrim(strtr(base64_encode(random_bytes(24)), '+/', '-_'), '=');
$codeVerifier = rtrim(strtr(base64_encode(random_bytes(32)), '+/', '-_'), '=');
$codeChallenge = rtrim(strtr(base64_encode(hash('sha256', $codeVerifier, true)), '+/', '-_'), '=');

$_SESSION['humanis_oidc_state'] = $state;
$_SESSION['humanis_oidc_verifier'] = $codeVerifier;
$_SESSION['humanis_oidc_redirect'] = $redirectUri;
$_SESSION['humanis_oidc_issued_at'] = time();

$query = http_build_query([
    'response_type' => 'code',
    'client_id' => $clientId,
    'redirect_uri' => $redirectUri,
    'scope' => 'openid profile',
    'state' => $state,
    'code_challenge' => $codeChallenge,
    'code_challenge_method' => 'S256',
]);

header('Location: ' . $issuer . '/api/oidc/authorize?' . $query);
exit;
