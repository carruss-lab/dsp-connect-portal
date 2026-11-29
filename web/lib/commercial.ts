import { execFile } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { generateText, Output } from "ai";
import { z } from "zod";
import type { Creative, Spot } from "./creative";
import { DESIGN_MODEL } from "./designer";
import { claude } from "./planner";
import { renderBanners } from "./render";
import { watermarkSvg } from "./watermark";
import sharp from "sharp";

// The sample commercials (15 and 30 seconds): real stock footage matched to each shot, the brand's own logo,
// colours and fonts in on-screen text designed by Claude, an end card, and the "Sample" watermark. Silent:
// music and the voiceover come with the final commercials once the account is funded.

const run = promisify(execFile);
const W = 1280, H = 720, FPS = 30;

type Clip = { url: string; w: number; h: number; dur: number; id: number };

/** Stock footage for one shot from Pixabay (free for commercial use), widest suitable clip first. */
async function findClip(query: string, used: Set<number>, minDur: number): Promise<Clip | null> {
  const key = process.env.PIXABAY_API_KEY;
  if (!key) return null;
  const tries = [query, query.split(" ").slice(0, 2).join(" ")].filter((q, i, a) => q && a.indexOf(q) === i);
  for (const q of tries) {
    try {
      const r = await fetch(`https://pixabay.com/api/videos/?key=${encodeURIComponent(key)}&q=${encodeURIComponent(q)}&video_type=film&safesearch=true&per_page=20&order=popular`, { signal: AbortSignal.timeout(10_000) });
      if (!r.ok) continue;
      const j = (await r.json()) as { hits?: { id: number; duration: number; videos: Record<string, { url: string; width: number; height: number }> }[] };
      for (const h of j.hits || []) {
        if (used.has(h.id) || h.duration < minDur) continue;
        const v = [h.videos.medium, h.videos.large, h.videos.small].find((x) => x?.url && x.width >= 1280 && x.width >= x.height * 1.5);
        if (v) { used.add(h.id); return { url: v.url, w: v.width, h: v.height, dur: h.duration, id: h.id }; }
      }
    } catch {}
  }
  return null;
}

const overlaySchema = z.object({
  scenes: z.array(z.object({ html: z.string().describe("Transparent 1280x720 overlay for this shot: the on-screen text, styled in the brand.") })),
  endcard: z.string().describe("The 1280x720 end card: solid brand background, the logo, the call to action and the website."),
});

const MOTION_SYSTEM = `You are a motion graphics designer at a top agency, designing the on-screen text for a streaming TV commercial for one specific brand. Each shot plays real stock footage underneath; your overlays sit on top. Make them look custom-designed for this brand, at broadcast quality, never template-like.

Rules:
- Each overlay is one HTML fragment: a single root <div class="ov"> exactly 1280x720 (position:relative; overflow:hidden; background:transparent), with one <style> scoped under .ov. Use px units.
- Use the brand's colours (exact hex) and the fonts given (they are loaded for you), with a generic fallback.
- The on-screen text for each shot is given; use it exactly. Keep it readable over any footage: a brand-colour panel, a band, a soft gradient scrim at one edge, or strong text shadow. Keep text inside the title-safe area (64px from every edge). Vary placement and treatment across shots so it feels designed, but keep one consistent visual system.
- The end card has a solid or richly designed brand background (no footage), the logo ({{LOGO}}, if provided) large and centred or composed, the call to action and the website address.
- Images: only {{LOGO}} as src. No other URLs. No JavaScript.`;

async function designOverlays(spot: Spot, brief: string, fonts: [string, string], hasLogo: boolean) {
  const model = claude(DESIGN_MODEL);
  if (!model) return null;
  const { output } = await generateText({
    model, system: MOTION_SYSTEM,
    prompt: `${brief}\nFonts: headlines "${fonts[0]}", body "${fonts[1]}".\nLogo: ${hasLogo ? "{{LOGO}} available" : "none; use the business name as a wordmark on the end card"}.\n\nThe ${spot.seconds}-second commercial's shots and their on-screen text:\n${spot.scenes.map((s, i) => `${i + 1}. "${s.onscreen}"`).join("\n")}\n\nDesign one overlay per shot (${spot.scenes.length} in total), in order, and the end card.`,
    output: Output.object({ schema: overlaySchema }), maxOutputTokens: 9000, maxRetries: 1, abortSignal: AbortSignal.timeout(120_000),
  });
  return output as z.infer<typeof overlaySchema>;
}

/** Splits the spot's length across its shots in proportion to their narration, after the end card. */
function timings(spot: Spot) {
  const end = spot.seconds === 15 ? 3 : 4;
  const words = spot.scenes.map((s) => Math.max(6, s.say.split(/\s+/).filter(Boolean).length));
  const total = words.reduce((a, b) => a + b, 0);
  const d = words.map((x) => Math.max(2.5, ((spot.seconds - end) * x) / total));
  const scale = (spot.seconds - end) / d.reduce((a, b) => a + b, 0);
  return { shots: d.map((x) => Math.round(x * scale * 100) / 100), end };
}

export type CommercialInput = { spot: Spot; creative: Creative; business: string; host: string; lang: "en" | "es"; logo: string | null; colors: string[]; fonts: [string, string]; brief: string };

/** Makes one watermarked sample commercial and returns the MP4. */
export async function makeCommercial(c: CommercialInput): Promise<Buffer> {
  const dir = await mkdtemp(path.join(tmpdir(), "spot-"));
  try {
    const { shots, end } = timings(c.spot);
    const used = new Set<number>();
    const clips: (Clip | null)[] = [];
    for (let i = 0; i < c.spot.scenes.length; i++) clips.push(await findClip(c.spot.scenes[i].footage, used, shots[i] + 1));
    // Download the footage.
    const files = await Promise.all(clips.map(async (clip, i) => {
      if (!clip) return null;
      try {
        const r = await fetch(clip.url, { signal: AbortSignal.timeout(30_000) });
        if (!r.ok) return null;
        const f = path.join(dir, `clip${i}.mp4`);
        await writeFile(f, Buffer.from(await r.arrayBuffer()));
        return f;
      } catch { return null; }
    }));

    // The on-screen text and end card, designed for the brand, rendered as transparent stills.
    const ov = await designOverlays(c.spot, c.brief, c.fonts, !!c.logo).catch((e) => { console.error("overlay design failed", e); return null; });
    const assets: Record<string, string> = c.logo ? { LOGO: c.logo } : {};
    const fallbackScene = (t: string) => `<div class="ov"><style>.ov{width:1280px;height:720px;position:relative}.ov .t{position:absolute;left:64px;bottom:72px;max-width:900px;padding:18px 26px;background:${c.colors[0] || "#1F3A5F"};color:#fff;font:800 52px/1.05 '${c.fonts[0]}',sans-serif}</style><div class="t">${t.replace(/</g, "&lt;")}</div></div>`;
    const fallbackEnd = `<div class="ov"><style>.ov{width:1280px;height:720px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:28px;background:${c.colors[0] || "#1F3A5F"};color:#fff;font-family:'${c.fonts[1]}',sans-serif}.ov img{max-width:520px;max-height:200px}.ov .w{font:700 40px '${c.fonts[0]}',sans-serif}</style>${c.logo ? '<img src="{{LOGO}}">' : `<div class="w">${c.business.replace(/</g, "&lt;")}</div>`}<div class="w">${c.host}</div></div>`;
    const htmls = c.spot.scenes.map((s, i) => ov?.scenes[i]?.html || fallbackScene(s.onscreen));
    const pngs = await renderBanners([...htmls.map((html) => ({ w: W, h: H, html, fonts: c.fonts, assets, transparent: true })), { w: W, h: H, html: ov?.endcard || fallbackEnd, fonts: c.fonts, assets }]);
    await Promise.all(pngs.map((p, i) => writeFile(path.join(dir, `ov${i}.png`), p)));
    await writeFile(path.join(dir, "wm.png"), await sharp(Buffer.from(watermarkSvg(W, H, c.lang, true))).png().toBuffer());

    // Assemble: each shot is its clip (or a slow push on a brand colour field if no clip was found) with its
    // overlay fading in, then the end card, all cut together with short fades, the watermark on top. No audio.
    const args: string[] = ["-y", "-hide_banner", "-loglevel", "error"];
    const filters: string[] = [];
    let n = 0;
    const segs: string[] = [];
    shots.forEach((d, i) => {
      const f = files[i];
      if (f) args.push("-ss", "0.3", "-t", String(d), "-i", f);
      else args.push("-f", "lavfi", "-t", String(d), "-i", `color=c=${(c.colors[0] || "#1F3A5F").replace("#", "0x")}:s=${W}x${H}:r=${FPS}`);
      const vi = n++;
      args.push("-loop", "1", "-t", String(d), "-i", path.join(dir, `ov${i}.png`));
      const oi = n++;
      filters.push(`[${vi}:v]scale=${W}:${H}:force_original_aspect_ratio=increase,crop=${W}:${H},fps=${FPS},setsar=1,format=yuv420p,trim=duration=${d},setpts=PTS-STARTPTS[b${i}]`);
      filters.push(`[${oi}:v]format=rgba,fade=t=in:st=0.3:d=0.45:alpha=1[o${i}]`);
      filters.push(`[b${i}][o${i}]overlay=0:0:shortest=1,fade=t=in:st=0:d=0.2,fade=t=out:st=${Math.max(0, d - 0.2)}:d=0.2[s${i}]`);
      segs.push(`[s${i}]`);
    });
    args.push("-loop", "1", "-t", String(end), "-i", path.join(dir, `ov${shots.length}.png`));
    const ei = n++;
    filters.push(`[${ei}:v]scale=${W}:${H},fps=${FPS},setsar=1,format=yuv420p,fade=t=in:st=0:d=0.35[end]`);
    segs.push("[end]");
    args.push("-loop", "1", "-i", path.join(dir, "wm.png"));
    const wi = n++;
    filters.push(`${segs.join("")}concat=n=${segs.length}:v=1:a=0[cat]`);
    filters.push(`[cat][${wi}:v]overlay=0:0:shortest=1,format=yuv420p[v]`);
    const out = path.join(dir, "spot.mp4");
    args.push("-filter_complex", filters.join(";"), "-map", "[v]", "-t", String(c.spot.seconds), "-an", "-r", String(FPS), "-c:v", "libx264", "-preset", "veryfast", "-crf", "27", "-movflags", "+faststart", out);
    const ffmpeg = (await import("ffmpeg-static")).default as unknown as string;
    await run(ffmpeg, args, { timeout: 150_000, maxBuffer: 1 << 20 });
    return await readFile(out);
  } finally {
    await rm(dir, { recursive: true, force: true }).catch(() => {});
  }
}
