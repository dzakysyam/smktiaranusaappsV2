import { NextResponse } from "next/server";

function escape(s: string) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

/** Halaman akses ditolak dengan tombol kembali ke Humanis (tidak mengarah balik ke login → tanpa loop). */
export function halamanDitolak(judul: string, pesan: string, issuer: string | null, status = 403) {
  const humanis = issuer ? `${issuer}/modul` : "/";
  const html = `<!DOCTYPE html><html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${escape(judul)} | eRapor SMK Tiara Nusa One</title>
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#f4f4f5;color:#18181b;font-family:system-ui,-apple-system,"Segoe UI",sans-serif;padding:24px}
.k{max-width:460px;width:100%;background:#fff;border:1px solid #e4e4e7;border-radius:16px;padding:28px}
.b{display:inline-block;padding:4px 10px;border-radius:999px;background:#fef2f2;color:#b91c1c;border:1px solid #fecaca;font-size:12px;font-weight:600}
h1{margin:14px 0 8px;font-size:22px;line-height:1.25}p{margin:0 0 20px;color:#52525b;font-size:14px;line-height:1.6;text-align:left}
.a{display:flex;gap:10px;flex-wrap:wrap}a{display:inline-flex;align-items:center;min-height:44px;padding:0 16px;border-radius:10px;text-decoration:none;font-size:14px;font-weight:600}
.u{background:#18181b;color:#fff}.s{background:#fff;color:#18181b;border:1px solid #d4d4d8}a:focus-visible{outline:3px solid #2563eb;outline-offset:2px}</style></head>
<body><main class="k"><span class="b">${status} · Akses ditolak</span><h1>${escape(judul)}</h1><p>${escape(pesan)}</p>
<div class="a"><a class="u" href="${escape(humanis)}">Kembali ke Humanis Insight</a><a class="s" href="/">Beranda eRapor</a></div></main></body></html>`;
  return new NextResponse(html, { status, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } });
}
