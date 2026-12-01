import { lookup } from "node:dns/promises";
import { isIP } from "node:net";

// Reads a prospect's public website so the ad planner can base its plan on what the business actually sells.
// Only public http(s) pages on the normal ports are fetched; private, internal and cloud-metadata addresses are
// refused at every hop (including redirects), each page is capped in size and time, and nothing is executed.

const MAX_BYTES = 700_000;
const TIMEOUT_MS = 8000;
const UA = "Mozilla/5.0 (compatible; DSPConnectPlanner/1.0; +https://getdspconnect.com/planner)";

export type Signals = {
  url: string; host: string; reachable: boolean; title: string; description: string; headings: string[]; text: string;
  pages: { url: string; title: string }[]; platform: string | null; ecommerce: boolean; prices: string[];
  phone: boolean; forms: boolean; booking: boolean; video: boolean; app: boolean;
  tags: { googleTag: boolean; tagManager: boolean; metaPixel: boolean; tiktokPixel: boolean; linkedin: boolean };
  locations: string[]; schemaTypes: string[]; socials: string[];
  /** What the sample ads are built from: the business's own logo, colours and photos (absolute URLs). */
  brand?: Brand;
};
export type Brand = { logo: string | null; icon: string | null; colors: string[]; images: string[]; serif: boolean; fonts?: string[] };

/** Normalises what a visitor typed ("acme.com", "www.acme.com/shop") into a URL, or null. */
export function normaliseUrl(input: string): URL | null {
  let s = input.trim();
  if (!s || s.length > 300) return null;
  if (!/^https?:\/\//i.test(s)) s = `https://${s}`;
  try {
    const u = new URL(s);
    if (!/^https?:$/.test(u.protocol) || u.username || u.password) return null;
    if (u.port && u.port !== "80" && u.port !== "443") return null;
    if (!u.hostname.includes(".") || /\.(local|internal|localhost|lan|home|corp|arpa)$/i.test(u.hostname)) return null;
    u.hash = "";
    return u;
  } catch {
    return null;
  }
}

function privateIp(ip: string): boolean {
  if (isIP(ip) === 6) {
    const v = ip.toLowerCase();
    if (v === "::1" || v === "::" || v.startsWith("fc") || v.startsWith("fd") || v.startsWith("fe80")) return true;
    const m = v.match(/::ffff:(\d+\.\d+\.\d+\.\d+)$/);
    return m ? privateIp(m[1]) : false;
  }
  const [a, b] = ip.split(".").map(Number);
  return a === 10 || a === 127 || a === 0 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168)
    || (a === 100 && b >= 64 && b <= 127) || a >= 224 || (a === 198 && (b === 18 || b === 19));
}

async function safeHost(host: string): Promise<boolean> {
  if (isIP(host)) return !privateIp(host);
  try {
    const all = await lookup(host, { all: true });
    return all.length > 0 && all.every((r) => !privateIp(r.address));
  } catch {
    return false;
  }
}

/** One page, following up to 4 redirects and checking every address it lands on. */
async function get(url: URL, kind: "html" | "css" = "html", maxBytes = MAX_BYTES): Promise<{ url: URL; html: string } | null> {
  let cur = url;
  for (let hop = 0; hop < 5; hop++) {
    if (!(await safeHost(cur.hostname))) return null;
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
    try {
      const res = await fetch(cur, { redirect: "manual", signal: ctrl.signal, headers: { "User-Agent": UA, Accept: kind === "css" ? "text/css,*/*" : "text/html,application/xhtml+xml" }, cache: "no-store" });
      if (res.status >= 300 && res.status < 400) {
        const loc = res.headers.get("location");
        const next = loc ? normaliseUrl(new URL(loc, cur).toString()) : null;
        if (!next) return null;
        cur = next;
        continue;
      }
      if (!res.ok || !(res.headers.get("content-type") || "").includes(kind) || !res.body) return null;
      const reader = res.body.getReader();
      const chunks: Uint8Array[] = [];
      let size = 0;
      while (size < maxBytes) {
        const { done, value } = await reader.read();
        if (done) break;
        chunks.push(value);
        size += value.length;
      }
      reader.cancel().catch(() => {});
      return { url: cur, html: new TextDecoder().decode(Buffer.concat(chunks)) };
    } catch {
      return null;
    } finally {
      clearTimeout(t);
    }
  }
  return null;
}

/** An image from a public website (logo or photo), checked like a page: public addresses only, size and time capped. */
export async function fetchImage(raw: string, maxBytes = 4_000_000): Promise<{ type: string; bytes: Buffer } | null> {
  let cur = normaliseUrl(raw);
  for (let hop = 0; cur && hop < 5; hop++) {
    if (!(await safeHost(cur.hostname))) return null;
    try {
      const res = await fetch(cur, { redirect: "manual", signal: AbortSignal.timeout(TIMEOUT_MS), headers: { "User-Agent": UA, Accept: "image/*" }, cache: "no-store" });
      if (res.status >= 300 && res.status < 400) { const loc = res.headers.get("location"); cur = loc ? normaliseUrl(new URL(loc, cur).toString()) : null; continue; }
      const type = (res.headers.get("content-type") || "").split(";")[0].trim();
      if (!res.ok || !type.startsWith("image/") || !res.body) return null;
      const reader = res.body.getReader(); const chunks: Uint8Array[] = []; let size = 0;
      while (true) { const { done, value } = await reader.read(); if (done) break; chunks.push(value); size += value.length; if (size > maxBytes) { reader.cancel().catch(() => {}); return null; } }
      return { type, bytes: Buffer.concat(chunks) };
    } catch { return null; }
  }
  return null;
}

const decode = (s: string) => s.replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"')
  .replace(/&#39;|&rsquo;|&lsquo;/g, "'").replace(/&#(\d+);/g, (_, n) => String.fromCharCode(+n)).replace(/&[a-z]+;/g, " ");
const strip = (s: string) => decode(s.replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();
const meta = (html: string, name: string) =>
  decode((html.match(new RegExp(`<meta[^>]+(?:name|property)=["']${name}["'][^>]*content=["']([^"']*)`, "i")) ||
    html.match(new RegExp(`<meta[^>]+content=["']([^"']*)["'][^>]*(?:name|property)=["']${name}["']`, "i")) || [])[1] || "").trim();

function bodyText(html: string) {
  return strip(html.replace(/<(script|style|noscript|svg|template|iframe)[\s\S]*?<\/\1>/gi, " ").replace(/<(nav|footer)[\s\S]*?<\/\1>/gi, " "));
}

const KEY_PAGE = /\/(about|about-us|services?|products?|shop|store|collections|pricing|plans|menu|locations?|contact|book|appointments?|what-we-do|solutions|treatments|practice-areas)(\/|$)/i;


// ---- Brand: logo, colours and photos for the sample ads ----

const abs = (src: string, base: URL) => { try { const u = new URL(decode(src.trim()), base); return /^https?:$/.test(u.protocol) ? u.toString() : null; } catch { return null; } };
const attr = (tag: string, name: string) => (tag.match(new RegExp(`\\s${name}=["']([^"']+)["']`, "i")) || [])[1] || "";

function hexToRgb(h: string): [number, number, number] | null {
  let x = h.replace("#", "").toLowerCase();
  if (x.length === 3 || x.length === 4) x = x.slice(0, 3).split("").map((c) => c + c).join("");
  if (x.length === 8) x = x.slice(0, 6);
  if (!/^[0-9a-f]{6}$/.test(x)) return null;
  return [parseInt(x.slice(0, 2), 16), parseInt(x.slice(2, 4), 16), parseInt(x.slice(4, 6), 16)];
}
const toHex = ([r, g, b]: [number, number, number]) => "#" + [r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("");
/** Colourful enough to be a brand colour (not white, black or grey). */
function vivid([r, g, b]: [number, number, number]) {
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2 / 255;
  const sat = max === min ? 0 : (max - min) / 255 / (1 - Math.abs(2 * l - 1));
  return sat > 0.28 && l > 0.12 && l < 0.82;
}
const near = (a: [number, number, number], b: [number, number, number]) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]) < 60;

/** Platform default colours that say nothing about the brand (WordPress blocks, Bootstrap, Shopify admin, link blue). */
const STOCK = ["#0073aa", "#007bff", "#0d6efd", "#2271b1", "#0000ee", "#1e73be", "#3858e9", "#cf2e2e", "#ff6900", "#fcb900", "#7bdcb5", "#00d084", "#8ed1fc", "#0693e3", "#abb8c3", "#f78da7", "#9b51e0", "#008060", "#dc3545", "#28a745", "#ffc107", "#17a2b8"]
  .map((h) => hexToRgb(h)!);

async function brandOf(home: { url: URL; html: string }): Promise<Brand> {
  const html = home.html, base = home.url;
  const head = html.slice(0, Math.max(30000, Math.floor(html.length * 0.3)));

  // Logo: what the site says its logo is (structured data), then an image marked as the logo near the top of the page.
  let logo: string | null = null;
  for (const m of html.matchAll(/"logo"\s*:\s*(?:"([^"]+)"|\{[^}]*?"url"\s*:\s*"([^"]+)")/g)) { logo = abs((m[1] || m[2]).replace(/\\\//g, "/"), base); if (logo) break; }
  if (!logo) {
    for (const m of head.matchAll(/<img\b[^>]*>/gi)) {
      const tag = m[0];
      if (!/logo/i.test(tag)) continue;
      const src = attr(tag, "src") || attr(tag, "data-src") || (attr(tag, "srcset").split(",")[0] || "").trim().split(/\s+/)[0];
      if (src && !src.startsWith("data:")) { logo = abs(src, base); if (logo) break; }
    }
  }
  const iconTag = (html.match(/<link[^>]+rel=["'][^"']*apple-touch-icon[^"']*["'][^>]*>/i) || [])[0];
  const icon = iconTag ? abs(attr(iconTag, "href"), base) : null;

  // Photos: the share image first, then large pictures on the page (not logos, icons or tracking pixels).
  const images: string[] = [];
  const add = (u: string | null) => { if (u && !images.includes(u) && u !== logo && !/\.(svg|gif)(\?|$)|logo|icon|sprite|pixel|badge|avatar|favicon|placeholder|blank\./i.test(u)) images.push(u); };
  add(abs(meta(html, "og:image") || meta(html, "og:image:url") || "", base));
  add(abs(meta(html, "twitter:image") || "", base));
  for (const m of html.matchAll(/<img\b[^>]*>/gi)) {
    if (images.length >= 8) break;
    const tag = m[0];
    const w = Number(attr(tag, "width")) || 0;
    const set = attr(tag, "srcset") || attr(tag, "data-srcset");
    const best = set ? set.split(",").map((x) => x.trim().split(/\s+/)).map(([u, d]) => ({ u, w: parseInt(d) || 0 })).sort((a, b) => b.w - a.w)[0] : null;
    const src = best && best.w >= 600 ? best.u : attr(tag, "src") || attr(tag, "data-src");
    if (!src || src.startsWith("data:")) continue;
    if ((w && w < 400) && !(best && best.w >= 600)) continue;
    add(abs(src, base));
  }
  for (const m of html.matchAll(/background(?:-image)?\s*:\s*url\(\s*["']?([^"')]+)["']?\s*\)/gi)) { if (images.length >= 8) break; add(abs(m[1], base)); }

  // Colours: the site's theme colour and named brand variables count most, then the colours its styles use most.
  let css = [...html.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/gi)].map((m) => m[1]).join("\n") + "\n" + [...html.matchAll(/style=["']([^"']+)["']/gi)].map((m) => m[1]).join(";");
  const sheet = [...html.matchAll(/<link[^>]+rel=["']stylesheet["'][^>]*>/gi)].map((m) => abs(attr(m[0], "href"), base)).filter((u): u is string => !!u && !/fonts\.googleapis|font-awesome|fontawesome|bootstrap(\.min)?\.css|jquery/i.test(u));
  const extra = await Promise.all(sheet.slice(0, 2).map((u) => { const n = normaliseUrl(u); return n ? get(n, "css", 500_000) : null; }));
  css += "\n" + extra.filter(Boolean).map((x) => x!.html).join("\n");

  const score = new Map<string, number>();
  const bump = (hex: string, n: number) => { const rgb = hexToRgb(hex); if (!rgb || !vivid(rgb) || STOCK.some((x) => near(x, rgb))) return; const k = toHex(rgb); score.set(k, (score.get(k) || 0) + n); };
  const theme = meta(html, "theme-color") || meta(html, "msapplication-TileColor");
  if (theme.startsWith("#")) bump(theme, 40);
  for (const m of css.matchAll(/--[\w-]*(?:primary|brand|accent|main|theme|secondary|highlight|button)[\w-]*\s*:\s*(#[0-9a-fA-F]{3,8})\b/g)) bump(m[1], 12);
  for (const m of css.matchAll(/(?:background(?:-color)?|color|border-color|fill)\s*:\s*(#[0-9a-fA-F]{3,8})\b/g)) bump(m[1], 1);
  for (const m of css.matchAll(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/g)) bump(toHex([+m[1], +m[2], +m[3]].map((v) => Math.min(255, v)) as [number, number, number]), 1);
  const ranked = [...score.entries()].sort((a, b) => b[1] - a[1]).map(([k]) => k);
  const colors: string[] = [];
  for (const c of ranked) { if (colors.length >= 3) break; if (!colors.some((x) => near(hexToRgb(x)!, hexToRgb(c)!))) colors.push(c); }

  // A serif heading font means a more traditional brand (law firms, restaurants); the ads follow suit.
  const fam = (css.match(/h1[^{]*\{[^}]*font-family\s*:\s*([^;}]+)/i) || css.match(/font-family\s*:\s*([^;}]+)/i) || [])[1] || "";
  const serif = /serif/i.test(fam) && !/sans-serif/i.test(fam.split(",")[0] + fam) || /playfair|garamond|georgia|times|merriweather|lora|baskerville|cormorant|libre caslon|dm serif/i.test(fam);

  // The fonts the site uses (Google Fonts it loads, then the families its styles name), so the ads can match.
  const GENERIC = /^(inherit|initial|unset|sans-serif|serif|monospace|system-ui|-apple-system|blinkmacsystemfont|segoe ui|roboto|helvetica( neue)?|arial|ui-sans-serif|ui-serif|apple color emoji|segoe ui emoji|noto color emoji|var\(.*|font awesome.*|fontawesome.*|dashicons|icomoon|eicons|swiper-icons|star|wcicons|woocommerce)$/i;
  const fonts: string[] = [];
  const addFont = (f: string) => { const n = decodeURIComponent(f).replace(/\+/g, " ").replace(/["']/g, "").split(":")[0].trim(); if (n && !GENERIC.test(n) && !fonts.includes(n) && fonts.length < 4) fonts.push(n); };
  for (const m of (html + css).matchAll(/fonts\.googleapis\.com\/css2?\?[^"')\s]*?family=([^"')\s]+)/g)) for (const fam of m[1].split(/&family=|\|/)) addFont(fam.split("&")[0]);
  for (const m of css.matchAll(/(?:h1|h2|body|html)[^{]{0,40}\{[^}]*?font-family\s*:\s*([^;}]+)/gi)) addFont(m[1].split(",")[0]);
  for (const m of css.matchAll(/--[\w-]*font[\w-]*\s*:\s*([^;}]+)/gi)) addFont(m[1].split(",")[0]);

  return { logo, icon, colors, images: images.slice(0, 6), serif, fonts };
}

export async function scanSite(input: string): Promise<Signals | null> {
  const start = normaliseUrl(input);
  if (!start) return null;
  const home = await get(start);
  const base: Signals = {
    url: start.toString(), host: start.hostname.replace(/^www\./, ""), reachable: false, title: "", description: "", headings: [], text: "", pages: [],
    platform: null, ecommerce: false, prices: [], phone: false, forms: false, booking: false, video: false, app: false,
    tags: { googleTag: false, tagManager: false, metaPixel: false, tiktokPixel: false, linkedin: false }, locations: [], schemaTypes: [], socials: [],
  };
  if (!home) return base;

  // A few key pages (about, services, products, pricing, contact) say much more than a homepage alone.
  const links = [...home.html.matchAll(/<a[^>]+href=["']([^"'#]+)["']/gi)].map((m) => { try { return new URL(m[1], home.url); } catch { return null; } })
    .filter((u): u is URL => !!u && u.hostname === home.url.hostname && KEY_PAGE.test(u.pathname));
  const seen = new Set<string>([home.url.pathname]);
  const picks: URL[] = [];
  for (const u of links) {
    const key = u.pathname.replace(/\/$/, "");
    if (seen.has(key)) continue;
    seen.add(key);
    picks.push(u);
    if (picks.length >= 4) break;
  }
  const extra = (await Promise.all(picks.map((u) => get(u)))).filter((p): p is { url: URL; html: string } => !!p);
  const all = [home, ...extra];
  const raw = all.map((p) => p.html).join("\n");

  const s = base;
  s.url = home.url.toString();
  s.reachable = true;
  s.title = strip((home.html.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1] || "").slice(0, 160);
  s.description = (meta(home.html, "description") || meta(home.html, "og:description")).slice(0, 300);
  s.headings = [...new Set(all.flatMap((p) => [...p.html.matchAll(/<h[1-3][^>]*>([\s\S]*?)<\/h[1-3]>/gi)].map((m) => strip(m[1]))))]
    .filter((h) => h.length > 2 && h.length < 140).slice(0, 30);
  s.text = all.map((p) => bodyText(p.html).slice(0, p === home ? 4000 : 2000)).join("\n---\n").slice(0, 9000);
  s.pages = extra.map((p) => ({ url: p.url.pathname, title: strip((p.html.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1] || "").slice(0, 100) }));

  const has = (re: RegExp) => re.test(raw);
  s.platform = platformOf(raw);
  s.ecommerce = s.platform === "Shopify" || s.platform === "BigCommerce" || has(/add[ -]to[ -](cart|bag)|woocommerce|\/cart\b|checkout/i);
  s.prices = [...new Set((s.text.match(/\$\s?\d[\d,]*(?:\.\d{2})?/g) || []))].slice(0, 8);
  s.phone = has(/href=["']tel:/i);
  s.forms = has(/<form[\s>]/i);
  s.booking = has(/calendly|acuityscheduling|squareup\.com\/appointments|booksy|vagaro|mindbody|opentable|resy\.com|zocdoc|setmore|schedul(e|ing) (an|a|your) (appointment|consult)|book (now|online|an appointment)/i);
  s.video = has(/youtube\.com\/embed|player\.vimeo|<video[\s>]|wistia/i);
  s.app = has(/apps\.apple\.com|play\.google\.com\/store/i);
  s.tags = {
    googleTag: has(/googletagmanager\.com\/gtag|gtag\(/), tagManager: has(/googletagmanager\.com\/gtm\.js|GTM-[A-Z0-9]+/),
    metaPixel: has(/connect\.facebook\.net\/[^"']*fbevents|fbq\(/), tiktokPixel: has(/analytics\.tiktok\.com|ttq\.load/), linkedin: has(/snap\.licdn\.com|_linkedin_partner_id/),
  };
  s.socials = [...new Set([...raw.matchAll(/https?:\/\/(?:www\.)?(facebook|instagram|tiktok|youtube|linkedin|x|twitter)\.com\//gi)].map((m) => m[1].toLowerCase()))];

  // Structured data the site publishes about itself: business type and where it is.
  for (const m of raw.matchAll(/<script[^>]+application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)) {
    try {
      const walk = (n: unknown): void => {
        if (Array.isArray(n)) { n.forEach(walk); return; }
        if (!n || typeof n !== "object") return;
        const o = n as Record<string, unknown>;
        const t = o["@type"];
        for (const x of Array.isArray(t) ? t : t ? [t] : []) if (typeof x === "string" && s.schemaTypes.length < 10 && !s.schemaTypes.includes(x)) s.schemaTypes.push(x);
        const a = o.address as Record<string, string> | undefined;
        if (a && typeof a === "object" && (a.addressLocality || a.addressRegion)) {
          const loc = [a.addressLocality, a.addressRegion].filter(Boolean).join(", ");
          if (loc && !s.locations.includes(loc) && s.locations.length < 6) s.locations.push(loc);
        }
        if (o["@graph"]) walk(o["@graph"]);
      };
      walk(JSON.parse(m[1]));
    } catch {}
  }
  s.brand = await brandOf(home).catch(() => ({ logo: null, icon: null, colors: [], images: [], serif: false, fonts: [] }));
  return s;
}


// ---- Tag check: is a tracking tag on a client's public pages? ----

/** The website builder a page was made with, from what its public HTML loads. */
export function platformOf(raw: string): string | null {
  const has = (re: RegExp) => re.test(raw);
  return has(/cdn\.shopify\.com|Shopify\.theme/) ? "Shopify" : has(/wp-content|wp-includes/) ? "WordPress" : has(/static\.wixstatic\.com|wix\.com/) ? "Wix"
    : has(/squarespace\.com|static1\.squarespace/) ? "Squarespace" : has(/webflow\.(com|io)|data-wf-site/) ? "Webflow" : has(/bigcommerce/i) ? "BigCommerce"
    : has(/godaddy|img1\.wsimg\.com/) ? "GoDaddy" : null;
}

/** What identifies a tag once it is on a page: the addresses its snippet loads, or failing that its longest id-like token. */
export function tagNeedles(snippet: string): string[] {
  const urls = [...snippet.matchAll(/(?:src|href)\s*=\s*["']([^"']+)["']|["'`]((?:https?:)?\/\/[^"'`\s]+)["'`]/gi)]
    .map((m) => (m[1] || m[2] || "").replace(/^https?:/i, "").replace(/^\/\//, "").replace(/&amp;/g, "&").trim()).filter((u) => u.length >= 8 && u.includes("."));
  if (urls.length) return [...new Set(urls)];
  const tokens = (snippet.match(/[A-Za-z0-9_-]{10,}/g) || []).filter((t) => /\d/.test(t)).sort((a, b) => b.length - a.length);
  return tokens.slice(0, 1);
}

export type TagCheck = { reachable: boolean; platform: string | null; tagManager: boolean; found: boolean; where: "page" | "tag_manager" | null };

/**
 * Reads the client's public page (the same safe fetch as the planner: public addresses only, nothing run, no login)
 * and looks for the tag. A tag added through Google Tag Manager is not in the page itself, so the site's public
 * Tag Manager container is read too.
 */
export async function checkTag(input: string, snippet: string | null): Promise<TagCheck> {
  const out: TagCheck = { reachable: false, platform: null, tagManager: false, found: false, where: null };
  const url = normaliseUrl(input);
  if (!url) return out;
  const page = (await get(url)) || (url.pathname !== "/" ? await get(new URL("/", url)) : null);
  if (!page) return out;
  out.reachable = true;
  const raw = page.html;
  out.platform = platformOf(raw);
  const ids = [...new Set(raw.match(/GTM-[A-Z0-9]{4,}/g) || [])].slice(0, 2);
  out.tagManager = ids.length > 0;
  const needles = snippet ? tagNeedles(snippet) : [];
  if (!needles.length) return out;
  const hit = (hay: string) => { const h = hay.replace(/\\\//g, "/").replace(/\\u002F/gi, "/"); return needles.some((n) => h.includes(n)); };
  if (hit(raw)) { out.found = true; out.where = "page"; return out; }
  for (const id of ids) {
    try {
      const res = await fetch(`https://www.googletagmanager.com/gtm.js?id=${id}`, { signal: AbortSignal.timeout(TIMEOUT_MS), headers: { "User-Agent": UA }, cache: "no-store" });
      if (!res.ok) continue;
      const js = (await res.text()).slice(0, 2_000_000);
      if (hit(js)) { out.found = true; out.where = "tag_manager"; return out; }
    } catch { /* the container could not be read: treat as not found */ }
  }
  return out;
}
