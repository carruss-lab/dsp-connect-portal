import type { Browser } from "playwright-core";

// Renders designed banners (HTML + CSS written by the ad designer) to PNG in a locked-down headless Chromium:
// JavaScript off, and no network except Google Fonts. Images reach the page only as data URLs we put there.

let browser: Promise<Browser> | null = null;

async function launch(): Promise<Browser> {
  if (process.env.VERCEL) {
    const [{ default: chromium }, { chromium: pw }] = await Promise.all([import("@sparticuz/chromium"), import("playwright-core")]);
    return pw.launch({ args: chromium.args, executablePath: await chromium.executablePath(), headless: true });
  }
  // Local development: the Playwright that's installed on the machine.
  const { createRequire } = await import("node:module");
  const name = "playwright";
  const local = createRequire(`${process.cwd()}/`)(name) as { chromium: { launch: (o?: object) => Promise<Browser> } };
  return local.chromium.launch();
}
async function getBrowser() {
  if (!browser) browser = launch().catch((e) => { browser = null; throw e; });
  const b = await browser;
  if (!b.isConnected()) { browser = null; return getBrowser(); }
  return b;
}

const ALLOWED = /^(data:|about:blank|https:\/\/fonts\.googleapis\.com\/|https:\/\/fonts\.gstatic\.com\/)/;

/** Removes anything that could run or fetch: scripts, event handlers, frames, and links other than Google Fonts. */
export function sanitize(html: string) {
  return html
    .replace(/<\s*(script|iframe|object|embed|frameset|noscript|template|svg:script)\b[\s\S]*?<\/\s*\1\s*>/gi, "")
    .replace(/<\s*\/?\s*(script|iframe|object|embed|frame|frameset|meta|base|noscript|template)\b[^>]*>/gi, "")
    .replace(/<\s*link(?![^>]*fonts\.googleapis\.com)[^>]*>/gi, "")
    .replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "")
    .replace(/javascript:/gi, "")
    .replace(/@import\s+url\((?!["']?https:\/\/fonts\.googleapis\.com)[^)]*\)\s*;?/gi, "");
}

export function googleFontsLink(families: string[]) {
  const fams = [...new Set(families.map((f) => f.trim()).filter((f) => /^[A-Za-z0-9 ]{2,40}$/.test(f)))].slice(0, 4);
  if (!fams.length) return "";
  const q = fams.map((f) => `family=${encodeURIComponent(f).replace(/%20/g, "+")}:ital,wght@0,300;0,400;0,500;0,600;0,700;0,800;0,900;1,400;1,700`).join("&");
  return `<link rel="stylesheet" href="https://fonts.googleapis.com/css2?${q}&display=block">`;
}

export type RenderJob = { w: number; h: number; html: string; fonts: string[]; assets: Record<string, string>; transparent?: boolean };

/** One PNG per job, at the banner's exact size (or 2x for a sharper final file). */
export async function renderBanners(jobs: RenderJob[], scale = 1): Promise<Buffer[]> {
  const b = await getBrowser();
  const ctx = await b.newContext({ javaScriptEnabled: false, deviceScaleFactor: scale, viewport: { width: 1000, height: 700 } });
  await ctx.route("**/*", (route) => (ALLOWED.test(route.request().url()) ? route.continue() : route.abort()));
  try {
    // At most 4 pages at a time (a 30-second commercial has many full-size overlays, and one small server
    // renders them), each shot given 25 s and one more try, so a busy moment doesn't fail the whole job.
    const one = async (j: RenderJob) => {
      const page = await ctx.newPage();
      try {
        await page.setViewportSize({ width: j.w, height: j.h });
        let body = sanitize(j.html);
        for (const [k, v] of Object.entries(j.assets)) body = body.split(`{{${k}}}`).join(v);
        body = body.replace(/\{\{[A-Z0-9_]+\}\}/g, "data:,");
        const doc = `<!doctype html><html><head><meta charset="utf-8">${googleFontsLink(j.fonts)}<style>html,body{margin:0;padding:0;width:${j.w}px;height:${j.h}px;overflow:hidden;background:${j.transparent ? "transparent" : "#fff"}}*{box-sizing:border-box;-webkit-font-smoothing:antialiased}</style></head><body>${body}</body></html>`;
        await page.setContent(doc, { waitUntil: "networkidle", timeout: 15_000 }).catch(() => {});
        await page.evaluate("document.fonts && document.fonts.ready").catch(() => {});
        const shot = () => page.screenshot({ type: "png", clip: { x: 0, y: 0, width: j.w, height: j.h }, omitBackground: !!j.transparent, timeout: 25_000 });
        return await shot().catch(shot);
      } finally { await page.close().catch(() => {}); }
    };
    const out: Buffer[] = new Array(jobs.length);
    let next = 0;
    await Promise.all(Array.from({ length: Math.min(4, jobs.length) }, async () => {
      while (next < jobs.length) { const i = next++; out[i] = await one(jobs[i]); }
    }));
    return out;
  } finally { await ctx.close().catch(() => {}); }
}
