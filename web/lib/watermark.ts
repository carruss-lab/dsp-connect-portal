import sharp from "sharp";
import { renderBanners } from "./render";

// The "Sample" watermark, laid over a finished banner or video frame: a light diagonal pattern across the whole
// image plus a small corner label. Baked into the pixels, so the clean design never reaches the browser.

export function watermarkSvg(w: number, h: number, lang: "en" | "es", video = false) {
  const label = lang === "es" ? "MUESTRA" : "SAMPLE";
  // Video is watched, not studied: a lighter, sparser mark that still covers the whole frame.
  const step = video ? Math.round(Math.min(w, h) * 0.75) : Math.max(90, Math.round(Math.min(w, h) * 0.55));
  const fs = video ? Math.round(Math.min(w, h) * 0.075) : Math.max(11, Math.round(Math.min(w, h) * 0.11));
  const marks: string[] = [];
  for (let y = -step, row = 0; y < h + step; y += Math.round(step * 0.75), row++) {
    for (let x = -step + (row % 2 ? step / 2 : 0); x < w + step; x += step) {
      marks.push(`<text x="${x}" y="${y}" transform="rotate(-24 ${x} ${y})">${label}</text>`);
    }
  }
  const cfs = video ? 16 : Math.max(8, Math.min(11, Math.round(h * 0.05)));
  const corner = lang === "es" ? "Muestra · DSP Connect" : "Sample · DSP Connect";
  const cw = Math.round(corner.length * cfs * 0.56 + 12), ch = cfs + 6;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">
  <g font-family="Inter, Arial, sans-serif" font-weight="800" font-size="${fs}" letter-spacing="2" fill="#ffffff" fill-opacity="${video ? 0.2 : 0.26}" stroke="#000000" stroke-opacity="0.12" stroke-width="0.6">${marks.join("")}</g>
  <rect x="${w - cw}" y="${h - ch}" width="${cw}" height="${ch}" fill="#111418" fill-opacity="0.78"/>
  <text x="${w - cw + 6}" y="${h - 4}" font-family="Inter, Arial, sans-serif" font-size="${cfs}" font-weight="700" fill="#ffffff">${corner}</text>
</svg>`;
}

/** The watermark as a transparent PNG, drawn in the same headless browser as the ads. (The image library on
 *  the server has no fonts, so text it draws comes out as empty boxes.) */
export async function watermarkPng(w: number, h: number, lang: "en" | "es", video = false) {
  const [png] = await renderBanners([{ w, h, html: `<div style="width:${w}px;height:${h}px">${watermarkSvg(w, h, lang, video)}</div>`, fonts: ["Inter"], assets: {}, transparent: true }]);
  return png;
}

export async function watermark(png: Buffer, lang: "en" | "es") {
  const m = await sharp(png).metadata();
  const w = m.width || 300, h = m.height || 250;
  return sharp(png).composite([{ input: await watermarkPng(w, h, lang), top: 0, left: 0 }]).png({ compressionLevel: 9 }).toBuffer();
}
