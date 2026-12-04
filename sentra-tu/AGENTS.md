<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Aturan Perubahan Visual dan Dokumentasi Desain SENTRA

Setiap perubahan visual pada aplikasi SENTRA (landing, halaman Masuk, dashboard, maupun halaman kerja internal) baru dianggap selesai setelah kedua langkah berikut dijalankan:

1. Perbarui `desain.md` di folder `sentra-tu/` apabila token warna, tipografi, layout desktop/mobile, gaya copy, atau aturan animasi berubah.
2. Ganti screenshot terbaru pada `assets/design/latest/` (di luar folder `public/`) untuk seluruh halaman dan viewport yang terdampak (`1440 × 900` desktop dan `390 × 844` mobile), serta pastikan tidak ada overflow horizontal pada `360`, `390`, `768`, dan `1440 px`.

### Perintah capture ulang screenshot desain

Jalankan saat Humanis Insight (`http://localhost:3000`) dan SENTRA (`http://localhost:3100`) aktif:

```powershell
npm run capture:design
```

Perintah tersebut menjalankan `node scripts/capture-design-screenshots.mjs` dan memperbarui berkas stabil di `assets/design/latest/` (`landing-desktop.png`, `landing-mobile.png`, `masuk-desktop.png`, `masuk-mobile.png`, `dashboard-desktop.png`, `dashboard-mobile.png`).
