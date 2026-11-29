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
import { measureOverflow, renderBanners, wrapGuard } from "./render";
import { watermarkPng } from "./watermark";
import sharp from "sharp";

// The sample commercials (15 and 30 seconds): real stock footage matched to each shot, the brand's own logo,
// colours and fonts in on-screen text designed by Claude, an end card, and the "Sample" watermark. Silent:
// music and the voiceover come with the final commercials once the account is funded.

const run = promisify(execFile);
const W = 1280, H = 720, FPS = 30;

type Clip = { url: string; thumb: string; dur: number; id: number };

/** Candidate clips for one search: landscape, at least 1280 wide, long enough, each with a thumbnail. */
async function candidates(query: string, minDur: number): Promise<Clip[]> {
  const key = process.env.PIXABAY_API_KEY;
  if (!key || !query.trim()) return [];
  try {
    const r = await fetch(`https://pixabay.com/api/videos/?key=${encodeURIComponent(key)}&q=${encodeURIComponent(query)}&video_type=film&safesearch=true&per_page=12&order=popular`, { signal: AbortSignal.timeout(10_000) });
    if (!r.ok) return [];
    const j = (await r.json()) as { hits?: { id: number; duration: number; videos: Record<string, { url: string; width: number; height: number; thumbnail?: string }> }[] };
    return (j.hits || []).flatMap((h) => {
      if (h.duration < minDur) return [];
      const v = [h.videos.medium, h.videos.large].find((x) => x?.url && x.width >= 1280 && x.width >= x.height * 1.5);
      const thumb = h.videos.medium?.thumbnail || h.videos.small?.thumbnail || h.videos.tiny?.thumbnail || v?.thumbnail;
      return v && thumb ? [{ url: v.url, thumb, dur: h.duration, id: h.id }] : [];
    });
  } catch { return []; }
}

const searchSchema = z.object({ shots: z.array(z.object({ queries: z.array(z.string()).describe("3 stock-footage searches for this shot, concrete and visual, 2-5 words each.") })) });
const pickSchema = z.object({ picks: z.array(z.object({ shot: z.number().int(), choice: z.number().int().describe("The number of the best clip, or 0 if none is good enough."), why: z.string().describe("A few words, at most 15.") })) });

const EDITOR_SYSTEM = `You are the editor of a streaming TV commercial for a local business. You choose stock footage for each shot.
Choose footage that a top agency would use: clearly on-topic for this business and its customers, positive and aspirational, well lit, modern, people and settings that match the area (e.g. a Phoenix home, not a European street). Reject anything off-topic, gloomy, dated, run-down, foreign-looking for a local US business, showing other brands or logos, text, or watermarks. Prefer one consistent look across the shots. It is better to answer 0 (none) than to use a weak clip.`;

/** Picks footage for every shot like an editor: better searches, then a look at the candidates' thumbnails. */
/** One numbered contact sheet of a shot's candidate clips, for the editor to look at. */
async function contactSheet(pool: Clip[]) {
  if (!pool.length) return null;
  const tiles = await Promise.all(pool.map(async (c, n) => {
    try {
      const r = await fetch(c.thumb, { signal: AbortSignal.timeout(8_000) });
      const img = await sharp(Buffer.from(await r.arrayBuffer())).resize(320, 180, { fit: "cover" }).jpeg().toBuffer();
      const label = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="320" height="180"><rect x="0" y="0" width="44" height="34" fill="#000" fill-opacity=".75"/><text x="22" y="25" text-anchor="middle" font-family="Arial" font-size="22" font-weight="700" fill="#fff">${n + 1}</text></svg>`);
      return { input: await sharp(img).composite([{ input: label }]).toBuffer(), left: (n % 4) * 324, top: Math.floor(n / 4) * 184 };
    } catch { return null; }
  }));
  const t = tiles.filter((x) => !!x) as { input: Buffer; left: number; top: number }[];
  if (!t.length) return null;
  return (await sharp({ create: { width: 4 * 324, height: Math.ceil(pool.length / 4) * 184, channels: 3, background: "#222" } }).composite(t).jpeg({ quality: 80 }).toBuffer()).toString("base64");
}

/** Up to 12 distinct candidates for one shot from its searches, leaving out clips already looked at. */
async function poolFor(queries: string[], minDur: number, skip: Set<number>) {
  const lists = await Promise.all(queries.slice(0, 4).map((q) => candidates(q, minDur)));
  const seen = new Set<number>(skip); const out: Clip[] = [];
  for (let k = 0; out.length < 12 && k < 12; k++) for (const l of lists) { const c = l[k]; if (c && !seen.has(c.id)) { seen.add(c.id); out.push(c); } }
  return out.slice(0, 12);
}

async function chooseFootage(spot: Spot, brief: string, minDur: number[]): Promise<(Clip | null)[]> {
  const model = claude(DESIGN_MODEL);
  let queries: string[][] = spot.scenes.map((s) => [s.footage]);
  const shotList = (only?: number[]) => spot.scenes.map((s, i) => (!only || only.includes(i)) ? `${i + 1}. on screen "${s.onscreen}"; narration "${s.say}"; first idea for footage: "${s.footage}"` : "").filter(Boolean).join("\n");
  if (model) {
    try {
      const { output } = await generateText({
        model, system: EDITOR_SYSTEM, output: Output.object({ schema: searchSchema }), maxOutputTokens: 3000, maxRetries: 1, abortSignal: AbortSignal.timeout(40_000),
        prompt: `${brief}\n\nShots:\n${shotList()}\n\nWrite 3 stock-footage searches per shot (in English), in order.`,
      });
      queries = (output as z.infer<typeof searchSchema>).shots.map((x, i) => [...x.queries, spot.scenes[i]?.footage || ""].filter(Boolean));
    } catch (e) { console.error("footage searches failed", e); }
  }
  const looked = spot.scenes.map(() => new Set<number>());
  const pools = await Promise.all(spot.scenes.map((_, i) => poolFor(queries[i] || [], minDur[i], looked[i])));
  if (!model) return pools.map((p) => p[0] || null);
  const used = new Set<number>();
  const result: (Clip | null)[] = spot.scenes.map(() => null);

  // The editor looks at each shot's contact sheet and picks a clip, or none if nothing is good enough.
  const pick = async (shots: number[], ps: Clip[][], note: string) => {
    const sheets = await Promise.all(shots.map((i) => contactSheet(ps[i])));
    const content = shots.flatMap((i, k) => sheets[k] ? [{ type: "text" as const, text: `Shot ${i + 1}: on screen "${spot.scenes[i].onscreen}"; narration "${spot.scenes[i].say}". Candidates:` }, { type: "file" as const, data: sheets[k]!, mediaType: "image/jpeg" }] : [{ type: "text" as const, text: `Shot ${i + 1}: no candidates.` }]);
    const { output } = await generateText({
      model, system: EDITOR_SYSTEM, output: Output.object({ schema: pickSchema }), maxOutputTokens: 4000, maxRetries: 1, abortSignal: AbortSignal.timeout(60_000),
      messages: [{ role: "user", content: [{ type: "text", text: `${brief}\n\n${note}Pick the clip for each shot (number, or 0 for none).` }, ...content] }],
    });
    for (const i of shots) {
      ps[i].forEach((c) => looked[i].add(c.id));
      const n = (output as z.infer<typeof pickSchema>).picks.find((p) => p.shot === i + 1)?.choice || 0;
      const c = n > 0 ? ps[i][n - 1] : undefined;
      if (c && !used.has(c.id)) { used.add(c.id); result[i] = c; }
    }
  };
  try { await pick(spot.scenes.map((_, i) => i), pools, ""); } catch (e) { console.error("footage pick failed", e); return result; }

  // Shots where nothing was good enough get one more round: broader, more common searches that still fit.
  const missing = spot.scenes.map((_, i) => i).filter((i) => !result[i]);
  if (missing.length) try {
    const { output } = await generateText({
      model, system: EDITOR_SYSTEM, output: Output.object({ schema: searchSchema }), maxOutputTokens: 3000, maxRetries: 1, abortSignal: AbortSignal.timeout(30_000),
      prompt: `${brief}\n\nThe first searches found nothing good enough for these shots:\n${shotList(missing)}\n\nAlready tried: ${missing.map((i) => (queries[i] || []).join(", ")).join(" | ")}\n\nWrite 3 different, broader searches per shot (in English, in this order) for footage that is common in stock libraries and still clearly fits this business and message: the everyday scene, the customer, the result or the place, rather than a very specific moment.`,
    });
    const more = (output as z.infer<typeof searchSchema>).shots;
    const pools2: Clip[][] = spot.scenes.map(() => []);
    await Promise.all(missing.map(async (i, k) => { pools2[i] = await poolFor(more[k]?.queries || [], minDur[i], looked[i]); }));
    await pick(missing.filter((i) => pools2[i].length), pools2, "Second round, broader searches. ");
  } catch (e) { console.error("second footage round failed", e); }
  return result;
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
- The end card has a solid or richly designed brand background (no footage), the logo ({{LOGO}}, if provided) large and centred or composed, the call to action and the website address (only if the brief gives one; otherwise the business name).
- Images: only {{LOGO}} as src. No other URLs. No JavaScript.
- Plain text only: no arrows, emoji, icons or special symbols (fonts don't have them). Draw any arrow or icon with CSS shapes.
- Keep every line of text at least 64px inside the frame. Size long lines (like a list of services) so they fit, or break them over two lines.`;

async function designOverlays(spot: Spot, brief: string, fonts: [string, string], hasLogo: boolean) {
  const model = claude(DESIGN_MODEL);
  if (!model) return null;
  const { output } = await generateText({
    model, system: MOTION_SYSTEM,
    prompt: `${brief}\nFonts: headlines "${fonts[0]}", body "${fonts[1]}".\nLogo: ${hasLogo ? "{{LOGO}} available" : "none; use the business name as a wordmark on the end card"}.\n\nThe ${spot.seconds}-second commercial's shots and their on-screen text:\n${spot.scenes.map((s, i) => `${i + 1}. "${s.onscreen}"`).join("\n")}\n\nDesign one overlay per shot (${spot.scenes.length} in total), in order, and the end card.`,
    output: Output.object({ schema: overlaySchema }), maxOutputTokens: 20000, maxRetries: 1, abortSignal: AbortSignal.timeout(150_000),
  });
  return output as z.infer<typeof overlaySchema>;
}

const ovFixSchema = z.object({ fixes: z.array(z.object({ shot: z.number().int().describe("Shot number, or 0 for the end card."), problem: z.string(), html: z.string() })) });

/** Looks at each overlay composited over its footage (and the end card) and returns fixed HTML where needed. */
async function reviewOverlays(spot: Spot, brief: string, htmls: string[], endHtml: string, frames: string[], endFrame: string, measured: string[][] = []) {
  const model = claude(DESIGN_MODEL);
  if (!model) return [];
  const content = [
    ...frames.flatMap((f, i) => [{ type: "text" as const, text: `Shot ${i + 1} as it will appear ("${spot.scenes[i].onscreen}"):` }, { type: "file" as const, data: f, mediaType: "image/jpeg" }]),
    { type: "text" as const, text: "End card:" }, { type: "file" as const, data: endFrame, mediaType: "image/jpeg" },
    { type: "text" as const, text: `${brief}\n\nThe overlay HTML:\n${htmls.map((h, i) => `--- shot ${i + 1} ---\n${h}`).join("\n")}\n--- end card ---\n${endHtml}\n\nReview these frames as the creative director. Fix any shot where text is cut off, runs outside the 64px title-safe area, overlaps another element badly, or is hard to read over the footage, and the end card if needed. Return only the fixes, with complete corrected HTML (same rules: root <div class="ov"> 1280x720, scoped <style>, {{LOGO}} only). Return an empty list if all are broadcast-ready.${measured.some((m) => m.length) ? `\n\nMeasured from the browser's layout (exact, trust these over your eye; each of these must be fixed):\n${measured.map((m, i) => m.length ? `${i < htmls.length ? `Shot ${i + 1}` : "End card"}: ${m.join("; ")}` : "").filter(Boolean).join("\n")}` : ""}` },
  ];
  const { output } = await generateText({
    model, system: MOTION_SYSTEM, output: Output.object({ schema: ovFixSchema }), maxOutputTokens: 14000, maxRetries: 1, abortSignal: AbortSignal.timeout(90_000),
    messages: [{ role: "user", content }],
  });
  return (output as z.infer<typeof ovFixSchema>).fixes.filter((f) => f.html.includes('class="ov'));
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

export type CommercialInput = { spot: Spot; creative: Creative; business: string; host: string; lang: "en" | "es"; logo: string | null; photos: string[]; colors: string[]; fonts: [string, string]; brief: string };

/** Makes one watermarked sample commercial and returns the MP4. */
export async function makeCommercial(c: CommercialInput): Promise<Buffer> {
  const dir = await mkdtemp(path.join(tmpdir(), "spot-"));
  try {
    const { shots, end } = timings(c.spot);
    const clips = await chooseFootage(c.spot, c.brief, shots.map((d) => d + 1));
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
    // Shots without good footage use the business's own photos (slow push-in), else a brand colour field.
    let p = 0;
    const stills = await Promise.all(files.map(async (f, i) => {
      if (f || !c.photos.length) return null;
      const src = c.photos[p++ % c.photos.length];
      const out = path.join(dir, `still${i}.jpg`);
      await writeFile(out, await sharp(Buffer.from(src.split(",")[1], "base64")).resize(2560, 1440, { fit: "cover", position: "attention" }).jpeg({ quality: 88 }).toBuffer());
      return out;
    }));

    // The on-screen text and end card, designed for the brand, rendered as transparent stills.
    const ov = await designOverlays(c.spot, c.brief, c.fonts, !!c.logo).catch((e) => { console.error("overlay design failed", e); return null; });
    const assets: Record<string, string> = c.logo ? { LOGO: c.logo } : {};
    const fallbackScene = (t: string) => `<div class="ov"><style>.ov{width:1280px;height:720px;position:relative}.ov .t{position:absolute;left:64px;bottom:72px;max-width:900px;padding:18px 26px;background:${c.colors[0] || "#1F3A5F"};color:#fff;font:800 52px/1.05 '${c.fonts[0]}',sans-serif}</style><div class="t">${t.replace(/</g, "&lt;")}</div></div>`;
    const fallbackEnd = `<div class="ov"><style>.ov{width:1280px;height:720px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:28px;background:${c.colors[0] || "#1F3A5F"};color:#fff;font-family:'${c.fonts[1]}',sans-serif}.ov img{max-width:520px;max-height:200px}.ov .w{font:700 40px '${c.fonts[0]}',sans-serif}</style>${c.logo ? '<img src="{{LOGO}}">' : `<div class="w">${c.business.replace(/</g, "&lt;")}</div>`}${c.host ? `<div class="w">${c.host}</div>` : ""}</div>`;
    const htmls: string[] = c.spot.scenes.map((s, i) => ov?.scenes[i]?.html || fallbackScene(s.onscreen));
    let endHtml = ov?.endcard || fallbackEnd;
    const draw = () => renderBanners([...htmls.map((html) => ({ w: W, h: H, html, fonts: c.fonts, assets, transparent: true })), { w: W, h: H, html: endHtml, fonts: c.fonts, assets }]);
    let pngs = await draw();
    // Creative director's check: each overlay over its real footage, fixed if anything is cut off or hard to read.
    if (ov) try {
      const bgs = await Promise.all(c.spot.scenes.map(async (_, i) => {
        try {
          if (clips[i]) { const r = await fetch(clips[i]!.thumb, { signal: AbortSignal.timeout(8_000) }); return await sharp(Buffer.from(await r.arrayBuffer())).resize(W, H, { fit: "cover" }).toBuffer(); }
          if (stills[i]) return await sharp(stills[i]!).resize(W, H, { fit: "cover" }).toBuffer();
        } catch {}
        return await sharp({ create: { width: W, height: H, channels: 3, background: c.colors[0] || "#1F3A5F" } }).png().toBuffer();
      }));
      // (sharp resizes before it composites, so layer first, then shrink in a second step.)
      const frames = await Promise.all(htmls.map(async (_, i) => {
        const full = await sharp(bgs[i]).resize(W, H, { fit: "cover" }).composite([{ input: pngs[i] }]).png().toBuffer();
        return (await sharp(full).resize(960, 540).jpeg({ quality: 82 }).toBuffer()).toString("base64");
      }));
      const endFrame = (await sharp(pngs[htmls.length]).resize(960, 540).jpeg({ quality: 82 }).toBuffer()).toString("base64");
      const jobs = () => [...htmls, endHtml].map((html) => ({ w: W, h: H, html, fonts: c.fonts, assets }));
      const measured = await measureOverflow(jobs(), 48).catch(() => [] as string[][]);
      const fixes = await reviewOverlays(c.spot, c.brief, htmls, endHtml, frames, endFrame, measured).catch((e) => { console.error("overlay review failed", e); return []; });
      if (fixes.length) for (const f of fixes) { if (f.shot === 0) endHtml = f.html; else if (htmls[f.shot - 1]) htmls[f.shot - 1] = f.html; }
      // Anything still running off the frame after the fixes gets its lines wrapped rather than cut.
      const again = await measureOverflow(jobs(), 0).catch(() => [] as string[][]);
      let guarded = false;
      again.forEach((m, i) => { if (m.some((x) => /past the/.test(x))) { guarded = true; if (i < htmls.length) htmls[i] = wrapGuard(htmls[i]); else endHtml = wrapGuard(endHtml); } });
      if (fixes.length || guarded) pngs = await draw();
    } catch (e) { console.error("overlay review step failed", e); }
    await Promise.all(pngs.map((p, i) => writeFile(path.join(dir, `ov${i}.png`), p)));
    await writeFile(path.join(dir, "wm.png"), await watermarkPng(W, H, c.lang, true));

    // Assemble: each shot is its clip (or a slow push on a brand colour field if no clip was found) with its
    // overlay fading in, then the end card, all cut together with short fades, the watermark on top. No audio.
    const args: string[] = ["-y", "-hide_banner", "-loglevel", "error"];
    const filters: string[] = [];
    let n = 0;
    const segs: string[] = [];
    shots.forEach((d, i) => {
      const f = files[i];
      const still = stills[i];
      if (f) args.push("-ss", "0.3", "-t", String(d), "-i", f);
      else if (still) args.push("-loop", "1", "-t", String(d), "-i", still);
      else args.push("-f", "lavfi", "-t", String(d), "-i", `color=c=${(c.colors[0] || "#1F3A5F").replace("#", "0x")}:s=${W}x${H}:r=${FPS}`);
      const vi = n++;
      args.push("-loop", "1", "-t", String(d), "-i", path.join(dir, `ov${i}.png`));
      const oi = n++;
      const frames = Math.round(d * FPS);
      filters.push(stills[i] && !f
        ? `[${vi}:v]zoompan=z='min(zoom+0.0007,1.15)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=${frames}:s=${W}x${H}:fps=${FPS},setsar=1,format=yuv420p,trim=duration=${d},setpts=PTS-STARTPTS[b${i}]`
        : `[${vi}:v]scale=${W}:${H}:force_original_aspect_ratio=increase,crop=${W}:${H},fps=${FPS},setsar=1,format=yuv420p,trim=duration=${d},setpts=PTS-STARTPTS[b${i}]`);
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
    args.push("-filter_complex", filters.join(";"), "-map", "[v]", "-t", String(c.spot.seconds), "-an", "-r", String(FPS), "-threads", "2", "-c:v", "libx264", "-preset", "veryfast", "-crf", "27", "-movflags", "+faststart", out);
    const ffmpeg = (await import("ffmpeg-static")).default as unknown as string;
    await run(ffmpeg, args, { timeout: 150_000, maxBuffer: 1 << 20 });
    return await readFile(out);
  } finally {
    await rm(dir, { recursive: true, force: true }).catch(() => {});
  }
}
