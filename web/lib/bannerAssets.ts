import { createHmac } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { fetchImage } from "./scan";

// Turns a business's logo and photos (fetched safely from their public site) into small PNG/JPEG data URLs the
// banner renderer can draw, and loads the banner fonts.

const toData = (type: string, buf: Buffer) => `data:${type};base64,${buf.toString("base64")}`;

/** The logo as a PNG, trimmed of empty edges, at most 400 px wide / 160 px tall. Null when it can't be used. */
export async function logoData(url: string | null | undefined): Promise<string | null> {
  if (!url) return null;
  const img = await fetchImage(url, 3_000_000);
  if (!img) return null;
  try {
    let pipe = sharp(img.bytes, { density: 300 }).trim({ threshold: 10 }).resize({ width: 400, height: 160, fit: "inside", withoutEnlargement: false });
    const meta = await sharp(img.bytes, { density: 300 }).metadata();
    if ((meta.width || 0) < 24 || (meta.height || 0) < 12) return null;
    pipe = pipe.png();
    return toData("image/png", await pipe.toBuffer());
  } catch { return null; }
}

/** The first usable photo (big enough, not a logo-like graphic), cropped to the banner and kept small. */
export async function photoData(urls: string[] | undefined, w: number, h: number): Promise<string | null> {
  for (const u of (urls || []).slice(0, 4)) {
    const img = await fetchImage(u, 6_000_000);
    if (!img) continue;
    try {
      const meta = await sharp(img.bytes).metadata();
      if ((meta.width || 0) < 400 || (meta.height || 0) < 250) continue;
      const stats = await sharp(img.bytes).stats();
      if (stats.entropy < 4.5) continue; // flat graphics and blank hero images
      const buf = await sharp(img.bytes).rotate().resize({ width: Math.round(w * 1.25), height: Math.round(h * 1.25), fit: "cover", position: "attention" }).jpeg({ quality: 72 }).toBuffer();
      return toData("image/jpeg", buf);
    } catch { continue; }
  }
  return null;
}

const FONT_DIR = path.join(process.cwd(), "assets", "fonts");
let fonts: { name: string; data: ArrayBuffer; weight: 400 | 500 | 600 | 700 | 800; style: "normal" }[] | null = null;
export async function bannerFonts() {
  if (fonts) return fonts;
  const f = async (file: string, name: string, weight: 400 | 500 | 600 | 700 | 800) => {
    const b = await readFile(path.join(FONT_DIR, file));
    return { name, data: b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer, weight, style: "normal" as const };
  };
  fonts = await Promise.all([
    f("montserrat-latin-800-normal.woff", "Montserrat", 800), f("montserrat-latin-600-normal.woff", "Montserrat", 600),
    f("inter-latin-400-normal.woff", "Inter", 400), f("inter-latin-600-normal.woff", "Inter", 600), f("inter-latin-800-normal.woff", "Inter", 800),
    f("playfair-display-latin-800-normal.woff", "Playfair", 800), f("playfair-display-latin-700-normal.woff", "Playfair", 700),
  ]);
  return fonts;
}

/** Unlocks the clean (unwatermarked) banners of one plan: for the team and the client's setup, never the public page. */
export const cleanToken = (id: string) => createHmac("sha256", process.env.SERVER_SECRET || "dev").update(`banner:${id}`).digest("hex").slice(0, 24);

export type StudioAsset = { key: string; dataUrl: string; w: number; h: number; note: string };

/** The logo and up to 4 photos for the ad studio: shown to the designer, and swapped in for {{LOGO}} / {{PHOTO_n}}. */
export async function studioAssets(brand: { logo?: string | null; icon?: string | null; images?: string[] } | undefined): Promise<StudioAsset[]> {
  const out: StudioAsset[] = [];
  const logoUrl = brand?.logo || brand?.icon;
  if (logoUrl) {
    const img = await fetchImage(logoUrl, 3_000_000);
    if (img) {
      try {
        const buf = await sharp(img.bytes, { density: 300 }).trim({ threshold: 10 }).resize({ width: 800, height: 320, fit: "inside" }).png().toBuffer();
        const m = await sharp(buf).metadata();
        const stats = await sharp(buf).stats();
        const light = stats.channels.slice(0, 3).every((c) => c.mean > 200) && !stats.isOpaque;
        if ((m.width || 0) >= 24) out.push({ key: "LOGO", dataUrl: toData("image/png", buf), w: m.width || 0, h: m.height || 0, note: `the business's logo${!stats.isOpaque ? " (transparent background" + (light ? ", light-coloured: needs a dark background)" : ")") : " (solid background)"}` });
      } catch {}
    }
  }
  let n = 0;
  for (const u of (brand?.images || []).slice(0, 8)) {
    if (n >= 4) break;
    const img = await fetchImage(u, 8_000_000);
    if (!img) continue;
    try {
      const meta = await sharp(img.bytes).metadata();
      if ((meta.width || 0) < 400 || (meta.height || 0) < 250) continue;
      if ((await sharp(img.bytes).stats()).entropy < 4.5) continue;
      const buf = await sharp(img.bytes).rotate().resize({ width: 1400, height: 1400, fit: "inside", withoutEnlargement: true }).jpeg({ quality: 80 }).toBuffer();
      const m = await sharp(buf).metadata();
      n++;
      out.push({ key: `PHOTO_${n}`, dataUrl: toData("image/jpeg", buf), w: m.width || 0, h: m.height || 0, note: "photo from their website" });
    } catch {}
  }
  return out;
}
