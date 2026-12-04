#!/usr/bin/env node
/**
 * Skrip capture ulang screenshot desain resmi SENTRA + verifikasi responsif (360, 390, 768, 1440 px).
 *
 * Output disimpan di `sentra-tu/assets/design/latest/` (di luar `public/` agar tidak disajikan ke pengguna):
 *   - landing-desktop.png   (1440 x 900)
 *   - landing-mobile.png    (390 x 844)
 *   - masuk-desktop.png     (1440 x 900)
 *   - masuk-mobile.png      (390 x 844)
 *   - dashboard-desktop.png (1440 x 900)
 *   - dashboard-mobile.png  (390 x 844)
 *
 * Prasyarat:
 *   - Humanis Insight aktif di HUMANIS_URL (default http://localhost:3000)
 *   - SENTRA aktif di SENTRA_URL (default http://localhost:3100)
 */

import { spawn } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SENTRA_ROOT = path.resolve(__dirname, "..");
const OUTPUT_DIR = path.join(SENTRA_ROOT, "assets", "design", "latest");
const SENTRA_URL = process.env.SENTRA_URL || "http://localhost:3100";
const HUMANIS_URL = process.env.HUMANIS_URL || "http://localhost:3000";
const DEMO_STAFF_NIP = process.env.SENTRA_CAPTURE_NIP || "9000000000000005";

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

function resolveBrowserPath() {
  const candidates = [
    process.env.CHROME_PATH,
    "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
    "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  ].filter(Boolean);
  for (const candidate of candidates) {
    if (existsSync(candidate)) return candidate;
  }
  throw new Error("Browser Chromium/Chrome tidak ditemukan. Set env CHROME_PATH.");
}

function readDemoPassword() {
  if (process.env.HUMANIS_DEMO_PASSWORD) return process.env.HUMANIS_DEMO_PASSWORD;
  const sourcePath =
    process.env.HUMANIS_DEMO_SOURCE ||
    path.resolve(
      SENTRA_ROOT,
      "..",
      "..",
      "Humanis-Insight",
      "backend",
      "src",
      "infrastructure",
      "auth",
      "in-memory-identity-repository.ts",
    );
  const src = readFileSync(sourcePath, "utf8");
  const match = /export const DEMO_SSO_PASSWORD\s*=\s*'([^']+)'/.exec(src);
  if (!match) {
    throw new Error(`DEMO_SSO_PASSWORD tidak ditemukan di ${sourcePath}`);
  }
  return match[1];
}

function rgbToHex(rgb) {
  const m = /rgba?\((\d+),\s*(\d+),\s*(\d+)/.exec(String(rgb || ""));
  if (!m) return null;
  return (
    "#" +
    [Number(m[1]), Number(m[2]), Number(m[3])]
      .map(v => v.toString(16).padStart(2, "0"))
      .join("")
      .toUpperCase()
  );
}

async function main() {
  mkdirSync(OUTPUT_DIR, { recursive: true });
  const browserPath = resolveBrowserPath();
  const demoPassword = readDemoPassword();
  const userDataDir = mkdtempSync(path.join(tmpdir(), "sentra-design-capture-"));
  const port = 9450 + Math.floor(Math.random() * 400);

  const browser = spawn(
    browserPath,
    [
      "--headless=new",
      `--remote-debugging-port=${port}`,
      `--user-data-dir=${userDataDir}`,
      "--no-first-run",
      "--no-default-browser-check",
      "--disable-background-networking",
      "--window-size=1440,900",
      "about:blank",
    ],
    { stdio: "ignore" },
  );

  let ws;
  try {
    let wsUrl = null;
    for (let i = 0; i < 40; i++) {
      try {
        const res = await fetch(`http://127.0.0.1:${port}/json/list`);
        const targets = await res.json();
        const page = targets.find(t => t.type === "page" && t.webSocketDebuggerUrl);
        if (page) {
          wsUrl = page.webSocketDebuggerUrl;
          break;
        }
      } catch {
        // tunggu CDP aktif
      }
      await sleep(250);
    }
    if (!wsUrl) throw new Error("CDP browser gagal dimulai");

    ws = new WebSocket(wsUrl);
    await new Promise((resolve, reject) => {
      ws.addEventListener("open", resolve, { once: true });
      ws.addEventListener("error", reject, { once: true });
    });

    let nextId = 1;
    const pending = new Map();
    const consoleErrors = [];
    const runtimeExceptions = [];

    ws.addEventListener("message", event => {
      const msg = JSON.parse(String(event.data));
      if (msg.id && pending.has(msg.id)) {
        const { resolve, reject } = pending.get(msg.id);
        pending.delete(msg.id);
        if (msg.error) reject(new Error(msg.error.message));
        else resolve(msg.result);
      } else if (msg.method === "Runtime.consoleAPICalled" && msg.params?.type === "error") {
        const text = (msg.params.args || []).map(a => a.value ?? a.description ?? "").join(" ");
        consoleErrors.push(text);
      } else if (msg.method === "Runtime.exceptionThrown") {
        runtimeExceptions.push(msg.params?.exceptionDetails?.text || "Runtime exception");
      }
    });

    const send = (method, params = {}) =>
      new Promise((resolve, reject) => {
        const id = nextId++;
        pending.set(id, { resolve, reject });
        ws.send(JSON.stringify({ id, method, params }));
      });

    const evalJs = async expression => {
      const res = await send("Runtime.evaluate", {
        expression,
        returnByValue: true,
        awaitPromise: true,
      });
      if (res.exceptionDetails) {
        throw new Error(
          `JS error: ${res.exceptionDetails.text || JSON.stringify(res.exceptionDetails)}`,
        );
      }
      return res.result?.value;
    };

    const navigate = async (url, settleMs = 600) => {
      const loaded = new Promise(resolve => {
        const handler = event => {
          const msg = JSON.parse(String(event.data));
          if (msg.method === "Page.loadEventFired") {
            ws.removeEventListener("message", handler);
            resolve();
          }
        };
        ws.addEventListener("message", handler);
      });
      await send("Page.navigate", { url });
      await loaded;
      await sleep(settleMs);
    };

    const setViewport = async (width, height, mobile = false) => {
      await send("Emulation.setDeviceMetricsOverride", {
        width,
        height,
        deviceScaleFactor: mobile ? 2 : 1,
        mobile,
      });
      await sleep(250);
    };

    const capture = async filename => {
      const { data } = await send("Page.captureScreenshot", { format: "png" });
      const outPath = path.join(OUTPUT_DIR, filename);
      writeFileSync(outPath, Buffer.from(data, "base64"));
      return outPath;
    };

    await send("Page.enable");
    await send("Runtime.enable");
    await send("Network.enable");

    // ------------------------------------------------------------------
    // 1. LANDING (/): cek animasi typewriter, kestabilan CTA, warna Figma,
    //    word stagger, reduced motion, dan viewport 1440 / 768 / 390 / 360
    // ------------------------------------------------------------------
    await setViewport(1440, 900, false);
    await navigate(`${SENTRA_URL}/`, 120);

    const ctaTopEarly = await evalJs(
      `document.querySelector('.sentra-cta-primary')?.getBoundingClientRect().top ?? null`,
    );
    // Tunggu efek typewriter selesai sepenuhnya (caret hilang dan teks penuh tampil)
    for (let i = 0; i < 40; i++) {
      const done = await evalJs(`(() => {
        const live = document.querySelector('.typewriter-live');
        const sr = document.querySelector('.sentra-hero-lead .sr-only');
        const caret = document.querySelector('.typewriter-caret');
        return Boolean(live && sr && !caret && live.getAttribute('data-typing') === 'false' && live.textContent.trim() === sr.textContent.trim());
      })()`);
      if (done && i >= 6) break;
      await sleep(150);
    }
    await sleep(300);
    const landingDesktop = await evalJs(`(() => {
      const hero = document.querySelector('.sentra-hero');
      const h1 = document.getElementById('hero-title');
      const cta = document.querySelector('.sentra-cta-primary');
      const secondary = document.querySelector('.sentra-cta-secondary');
      const live = document.querySelector('.typewriter-live');
      const caret = document.querySelector('.typewriter-caret');
      const srLead = document.querySelector('.sentra-hero-lead .sr-only');
      const header = document.querySelector('.site-header');
      const marquee = document.querySelector('.eco-marquee-band');
      const bodyText = document.body.innerText;
      const ctaRect = cta.getBoundingClientRect();
      return {
        h1Text: h1?.textContent?.trim(),
        leadSrText: srLead?.textContent?.trim(),
        leadLiveText: live?.textContent?.trim(),
        caretRemainingAfterTypewriter: Boolean(caret),
        ctaText: cta?.textContent?.trim(),
        secondaryText: secondary?.textContent?.trim(),
        ctaTop: Math.round(ctaRect.top),
        ctaVisibleAboveFold: ctaRect.bottom <= window.innerHeight && ctaRect.top >= 0,
        hasLabel00: bodyText.includes('00 /'),
        hasEmDash: /[—–]/.test(bodyText),
        marqueePresent: Boolean(marquee),
        overflowX: document.documentElement.scrollWidth - window.innerWidth,
        colors: {
          heroBg: getComputedStyle(hero).backgroundColor,
          headerBg: getComputedStyle(header).backgroundColor,
          headerBorder: getComputedStyle(header).borderBottomColor,
          h1Color: getComputedStyle(h1).color,
          ctaBg: getComputedStyle(cta).backgroundColor,
          ctaColor: getComputedStyle(cta).color,
          bodyColor: getComputedStyle(document.body).color,
        },
      };
    })()`);

    const typewriterShiftPx =
      ctaTopEarly === null ? null : Math.abs(Math.round(ctaTopEarly) - landingDesktop.ctaTop);
    const landingDesktopShot = await capture("landing-desktop.png");

    // Uji word stagger pada heading "Alur kerja Tata Usaha" saat digulir masuk viewport
    await evalJs(`document.getElementById('journey-heading')?.scrollIntoView({ behavior: 'instant', block: 'center' })`);
    await sleep(650);
    const staggerCheck = await evalJs(`(() => {
      const h2 = document.getElementById('journey-heading');
      const sr = h2?.querySelector('.sr-only')?.textContent?.trim();
      const tokens = Array.from(h2?.querySelectorAll('.word-stagger-token') || []);
      const allVisible = tokens.length > 0 && tokens.every(t => Number(getComputedStyle(t).opacity) >= 0.95);
      return { sr, tokenCount: tokens.length, phase: h2?.getAttribute('data-stagger-phase'), allVisible };
    })()`);

    // Kembalikan ke atas untuk uji viewport 768, 390, 360
    await evalJs(`window.scrollTo(0, 0)`);
    await sleep(200);

    await setViewport(768, 1024, false);
    const landing768Overflow = await evalJs(`document.documentElement.scrollWidth - window.innerWidth`);

    await setViewport(390, 844, true);
    await evalJs(`window.scrollTo(0, 0)`);
    await sleep(300);
    const landingMobile390 = await evalJs(`(() => {
      const cta = document.querySelector('.sentra-cta-primary');
      const r = cta.getBoundingClientRect();
      return {
        overflowX: document.documentElement.scrollWidth - window.innerWidth,
        ctaVisibleAboveFold: r.bottom <= window.innerHeight && r.top >= 0,
        ctaHeight: Math.round(r.height),
      };
    })()`);
    const landingMobileShot = await capture("landing-mobile.png");

    await setViewport(360, 800, true);
    const landing360Overflow = await evalJs(`document.documentElement.scrollWidth - window.innerWidth`);

    // Uji prefers-reduced-motion: teks penuh langsung tampil, caret hilang, marquee statis
    await setViewport(1440, 900, false);
    await send("Emulation.setEmulatedMedia", {
      features: [{ name: "prefers-reduced-motion", value: "reduce" }],
    });
    await navigate(`${SENTRA_URL}/`, 350);
    const reducedMotionCheck = await evalJs(`(() => {
      const live = document.querySelector('.typewriter-live')?.textContent?.trim();
      const caret = Boolean(document.querySelector('.typewriter-caret'));
      const h2Tokens = Array.from(document.querySelectorAll('#journey-heading .word-stagger-token'));
      const h2Visible = h2Tokens.every(t => Number(getComputedStyle(t).opacity) === 1);
      const cloneDisplay = getComputedStyle(document.querySelector('.eco-marquee-clone')).display;
      const trackAnim = getComputedStyle(document.querySelector('.eco-marquee-track')).animationName;
      return { live, caret, h2Visible, cloneDisplay, trackAnim };
    })()`);

    await send("Emulation.setEmulatedMedia", { features: [] });

    // ------------------------------------------------------------------
    // 2. HALAMAN MASUK (/masuk): desktop 1440x900, mobile 390x844, cek 360 & 768
    // ------------------------------------------------------------------
    await setViewport(1440, 900, false);
    await navigate(`${SENTRA_URL}/masuk`, 650);
    const masukDesktop = await evalJs(`(() => {
      const shell = document.querySelector('.login-shell');
      const panel = document.querySelector('.srikandi-panel');
      const submit = document.querySelector('.srikandi-submit-btn');
      return {
        overflowX: document.documentElement.scrollWidth - window.innerWidth,
        colors: {
          shellBg: getComputedStyle(shell).backgroundColor,
          panelBg: getComputedStyle(panel).backgroundColor,
          panelBorder: getComputedStyle(panel).borderColor,
          submitBg: getComputedStyle(submit).backgroundColor,
        },
      };
    })()`);
    const masukDesktopShot = await capture("masuk-desktop.png");

    await setViewport(768, 1024, false);
    const masuk768Overflow = await evalJs(`document.documentElement.scrollWidth - window.innerWidth`);

    await setViewport(390, 844, true);
    await sleep(250);
    const masuk390Overflow = await evalJs(`document.documentElement.scrollWidth - window.innerWidth`);
    const masukMobileShot = await capture("masuk-mobile.png");

    await setViewport(360, 800, true);
    const masuk360Overflow = await evalJs(`document.documentElement.scrollWidth - window.innerWidth`);

    // ------------------------------------------------------------------
    // 3. DASHBOARD (/dashboard): login via Humanis SSO sintetis (Staff TU)
    // ------------------------------------------------------------------
    await setViewport(1440, 900, false);
    await navigate(`${HUMANIS_URL}/masuk`, 450);
    const loginRes = await evalJs(`(async () => {
      const res = await fetch('/api/v1/auth/login', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ identifier: ${JSON.stringify(DEMO_STAFF_NIP)}, password: ${JSON.stringify(demoPassword)} })
      });
      return { ok: res.ok, status: res.status };
    })()`);
    if (!loginRes?.ok) {
      throw new Error(`Login akun sintetis Humanis gagal: ${JSON.stringify(loginRes)}`);
    }

    await navigate(`${SENTRA_URL}/api/auth/login?returnTo=%2Fdashboard`, 1200);
    const dashDesktop = await evalJs(`(() => {
      const shell = document.querySelector('.app-shell');
      const sidebar = document.querySelector('.app-sidebar');
      const topbar = document.querySelector('.app-topbar');
      return {
        path: location.pathname,
        overflowX: document.documentElement.scrollWidth - window.innerWidth,
        colors: {
          shellBg: shell ? getComputedStyle(shell).backgroundColor : null,
          sidebarBg: sidebar ? getComputedStyle(sidebar).backgroundColor : null,
          sidebarBorder: sidebar ? getComputedStyle(sidebar).borderRightColor : null,
          topbarBg: topbar ? getComputedStyle(topbar).backgroundColor : null,
          topbarBorder: topbar ? getComputedStyle(topbar).borderBottomColor : null,
        },
      };
    })()`);
    if (dashDesktop.path !== "/dashboard") {
      throw new Error(`SSO tidak mendarat di /dashboard, melainkan ${dashDesktop.path}`);
    }
    const dashboardDesktopShot = await capture("dashboard-desktop.png");

    await setViewport(768, 1024, false);
    const dash768Overflow = await evalJs(`document.documentElement.scrollWidth - window.innerWidth`);

    await setViewport(390, 844, true);
    await sleep(300);
    const dash390Overflow = await evalJs(`document.documentElement.scrollWidth - window.innerWidth`);
    const dashboardMobileShot = await capture("dashboard-mobile.png");

    await setViewport(360, 800, true);
    const dash360Overflow = await evalJs(`document.documentElement.scrollWidth - window.innerWidth`);

    const renderedHexes = {
      landingHeroBg: rgbToHex(landingDesktop.colors.heroBg),
      landingHeaderBorder: rgbToHex(landingDesktop.colors.headerBorder),
      landingH1: rgbToHex(landingDesktop.colors.h1Color),
      landingCtaBg: rgbToHex(landingDesktop.colors.ctaBg),
      landingBodyText: rgbToHex(landingDesktop.colors.bodyColor),
      masukShellBg: rgbToHex(masukDesktop.colors.shellBg),
      masukPanelBg: rgbToHex(masukDesktop.colors.panelBg),
      masukPanelBorder: rgbToHex(masukDesktop.colors.panelBorder),
      masukSubmitBg: rgbToHex(masukDesktop.colors.submitBg),
      dashboardShellBg: rgbToHex(dashDesktop.colors.shellBg),
      dashboardSidebarBg: rgbToHex(dashDesktop.colors.sidebarBg),
      dashboardTopbarBg: rgbToHex(dashDesktop.colors.topbarBg),
      dashboardTopbarBorder: rgbToHex(dashDesktop.colors.topbarBorder),
    };

    const summary = {
      renderedHexes,
      landingDesktop,
      typewriterShiftPx,
      staggerCheck,
      reducedMotionCheck,
      overflowByViewport: {
        landing: { 360: landing360Overflow, 390: landingMobile390.overflowX, 768: landing768Overflow, 1440: landingDesktop.overflowX },
        masuk: { 360: masuk360Overflow, 390: masuk390Overflow, 768: masuk768Overflow, 1440: masukDesktop.overflowX },
        dashboard: { 360: dash360Overflow, 390: dash390Overflow, 768: dash768Overflow, 1440: dashDesktop.overflowX },
      },
      landingMobile390,
      screenshots: {
        landingDesktopShot,
        landingMobileShot,
        masukDesktopShot,
        masukMobileShot,
        dashboardDesktopShot,
        dashboardMobileShot,
      },
      consoleErrors,
      runtimeExceptions,
    };

    console.log(JSON.stringify(summary, null, 2));

    const failures = [];
    if (landingDesktop.hasLabel00) failures.push("Masih ditemukan label '00 /'");
    if (landingDesktop.hasEmDash) failures.push("Masih ditemukan em/en dash pada teks UI");
    if (landingDesktop.caretRemainingAfterTypewriter) failures.push("Caret typewriter tidak hilang setelah selesai");
    if (typewriterShiftPx !== 0) failures.push(`Typewriter menggeser posisi CTA sebesar ${typewriterShiftPx}px`);
    if (!landingDesktop.ctaVisibleAboveFold) failures.push("CTA desktop tidak terlihat di layar pertama");
    if (!landingMobile390.ctaVisibleAboveFold) failures.push("CTA mobile 390 tidak terlihat di layar pertama");
    if (!staggerCheck.allVisible) failures.push("Heading word stagger tidak tampil penuh saat masuk viewport");
    if (!reducedMotionCheck.h2Visible || reducedMotionCheck.caret || reducedMotionCheck.cloneDisplay !== "none") {
      failures.push(`Fallback reduced-motion gagal: ${JSON.stringify(reducedMotionCheck)}`);
    }
    if (renderedHexes.landingHeroBg !== "#F8F3E8") failures.push(`Hero bg bukan #F8F3E8: ${renderedHexes.landingHeroBg}`);
    if (renderedHexes.landingCtaBg !== "#123568") failures.push(`CTA bg bukan #123568: ${renderedHexes.landingCtaBg}`);
    if (renderedHexes.masukShellBg !== "#F8F3E8") failures.push(`Masuk shell bg bukan #F8F3E8: ${renderedHexes.masukShellBg}`);
    if (renderedHexes.dashboardShellBg !== "#F8F3E8") failures.push(`Dashboard shell bg bukan #F8F3E8: ${renderedHexes.dashboardShellBg}`);

    for (const [page, widths] of Object.entries(summary.overflowByViewport)) {
      for (const [w, ov] of Object.entries(widths)) {
        if (ov > 0) failures.push(`Overflow horizontal pada ${page} lebar ${w}px: +${ov}px`);
      }
    }
    if (consoleErrors.length > 0 || runtimeExceptions.length > 0) {
      failures.push("Ditemukan error konsol atau runtime exception");
    }

    if (failures.length > 0) {
      console.error("CAPTURE QA FAILURES:", failures);
      process.exitCode = 1;
    }
  } finally {
    try {
      ws?.close();
    } catch {
      // ignore
    }
    try {
      browser.kill("SIGTERM");
    } catch {
      // ignore
    }
    await sleep(300);
    try {
      rmSync(userDataDir, { recursive: true, force: true });
    } catch {
      // ignore
    }
  }
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
