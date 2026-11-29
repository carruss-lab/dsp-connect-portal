import { studioAssets } from "./bannerAssets";
import { adHost, VIDEO_VERSION, WATERMARK_VERSION, writeCreative, type Creative } from "./creative";
import { artDirect, designConcept, designSize, reviewConcept, SIZE_KEYS, type BrandBrief, type DesignedConcept } from "./designer";
import type { Plan } from "./plan";
import { measureOverflow, renderBanners } from "./render";
import type { Signals } from "./scan";
import { secretRpc } from "./server";
import { done, emailReady, enqueue, kick } from "./studioQueue";
import { watermark } from "./watermark";

// Runs the ad studio for one saved plan: ad copy, art direction, design, render, review, watermark, store.
// Without our own Claude key it falls back to the brand templates so nobody is left without sample ads.

export const STUDIO_ETA = 150; // seconds, for the countdown
type Row = { email?: string; business: string; website: string; industry: string; market: string; lang?: string; plan: Plan; signals: Signals | null; creative: Creative | null };

const save = (id: string, c: Partial<Creative>) => secretRpc("strategy_creative_set", { p_id: id, p_creative: c });
const dims = (k: string) => k.split("x").map(Number) as [number, number];

/** One studio job from the line: marks it started (the page's countdown starts now), runs it, then takes it out of
 *  line and starts the next. For an owner who was told we'd email them, the commercial is queued next and the
 *  email goes out when it's done (or now, if there's no commercial to make). */
export async function runStudio(id: string, notify = false) {
  const s = await secretRpc<Row | null>("strategy_get", { p_id: id }).catch(() => null);
  try {
    if (!s?.plan) return;
    await save(id, { status: "designing", started: Date.now(), eta: STUDIO_ETA });
    await studio(id, s);
  } finally {
    const mail = (await done(id, "banners")) || notify;
    if (mail && s) {
      const after = await secretRpc<Row | null>("strategy_get", { p_id: id }).catch(() => null);
      const hasSpot = !!after?.creative?.copy?.spots.some((x) => x.seconds === 15 && x.scenes.length);
      if (hasSpot && !after?.creative?.v15) {
        await secretRpc("strategy_creative_set", { p_id: id, p_creative: { v15: { seconds: 15, status: "queued", ver: VIDEO_VERSION } } }).catch(() => {});
        await enqueue(id, "video", true).catch((e) => console.error("video enqueue failed", id, e));
      } else {
        await emailReady(id, s, after?.creative?.designs?.length || 1, after?.creative?.v15?.status === "ready").catch((e) => console.error("ready email failed", id, e));
      }
    }
    await kick();
  }
}

async function studio(id: string, s: Row) {
  const lang = s.lang === "es" ? "es" : "en";
  const host = adHost(s.website);
  const brand = { ...(s.signals?.brand || { logo: null, icon: null, colors: [], images: [], serif: false, fonts: [] }), name: s.business };
  try {
    let copy = s.creative?.copy;
    let copyModel = s.creative?.copy_model;
    if (!copy) ({ copy, model: copyModel } = await writeCreative(s.plan, s.business, s.website, s.signals, lang));
    await save(id, { copy, copy_model: copyModel, brand });

    const assets = await studioAssets(brand);
    const brief: BrandBrief = {
      business: s.business, host, industry: s.industry, area: s.plan.learned.area || s.market, offer: s.plan.learned.offer, customer: s.plan.learned.customer, lang,
      colors: brand.colors, fonts: brand.fonts || [], serif: brand.serif, siteTitle: s.signals?.title || "", siteDescription: s.signals?.description || "", headings: s.signals?.headings || [],
    };
    const concepts = await artDirect(brief, assets, copy).catch((e) => { console.error("art direction failed", e); return null; });
    if (!concepts) { await save(id, { status: "ready", mode: "template", finished: Date.now() }); return; }

    const assetMap = Object.fromEntries(assets.map((a) => [a.key, a.dataUrl]));
    const done: DesignedConcept[] = [];
    await Promise.all(concepts.map(async (c, v) => {
      let d: DesignedConcept;
      try { d = await designConcept(c, brief, assets, copy); } catch (e) { console.error("design failed", c.name, e); return; }
      const keys = SIZE_KEYS.filter((k) => d.html[k]);
      const fonts = [d.headFont, d.bodyFont];
      const draw = (ks: string[]) => renderBanners(ks.map((k) => { const [w, h] = dims(k); return { w, h, html: d.html[k], fonts, assets: assetMap }; }));
      const first = await draw(keys);
      const renders: Record<string, Buffer> = Object.fromEntries(keys.map((k, i) => [k, first[i]]));
      // The creative director's review of the actual images, then the fixes re-drawn.
      const measuredList = await measureOverflow(keys.map((k) => { const [w, h] = dims(k); return { w, h, html: d.html[k], fonts, assets: assetMap }; }), 6).catch(() => [] as string[][]);
      const measured = Object.fromEntries(keys.map((k, i) => [k, measuredList[i] || []]));
      const fixes = await reviewConcept(d, renders, brief, assets, copy, measured).catch((e) => { console.error("review failed", e); return []; });
      if (fixes.length) {
        for (const f of fixes) d.html[f.size] = f.html;
        const again = await draw(fixes.map((f) => f.size));
        fixes.forEach((f, i) => { renders[f.size] = again[i]; });
      }
      await Promise.all(keys.map(async (k) => secretRpc("creative_image_put", { p_id: id, p_key: `${v}-${k}`, p_b64: (await watermark(renders[k], lang)).toString("base64") })));
      done[v] = d;
    }));
    const designs = done.map((d, v) => (d ? { v, name: d.name, idea: d.idea, direction: d.direction, palette: d.palette, headFont: d.headFont, bodyFont: d.bodyFont, angle: d.angle, html: d.html } : null)).filter(Boolean);
    await save(id, designs.length ? { status: "ready", mode: "studio", wm: WATERMARK_VERSION, designs: designs as Creative["designs"], finished: Date.now() } : { status: "ready", mode: "template", finished: Date.now() });
  } catch (e) {
    console.error("ad studio failed", id, e);
    await save(id, { status: "ready", mode: "template", finished: Date.now() }).catch(() => {});
  }
}

const d0Ok = (ds: NonNullable<Creative["designs"]>) => ds.every((d) => !!d.html["300x250"]);

/** Re-draws a finished studio set from its saved designs with the current watermark: the same ads, no new design. */
export async function rewatermark(id: string) {
  const s = await secretRpc<Row | null>("strategy_get", { p_id: id });
  const c = s?.creative;
  if (!s || !c?.designs?.length || !c.brand) return;
  const lang = s.lang === "es" ? "es" : "en";
  try {
    const assets = await studioAssets(c.brand);
    const assetMap = Object.fromEntries(assets.map((a) => [a.key, a.dataUrl]));
    // Sizes whose design failed the first time are designed now, from the concept's 300x250 master.
    const missing = c.designs.some((d) => SIZE_KEYS.some((k) => !d.html[k]));
    if (missing && c.copy && d0Ok(c.designs)) {
      const host = adHost(s.website);
      const brief: BrandBrief = {
        business: s.business, host, industry: s.industry, area: s.plan.learned.area || s.market, offer: s.plan.learned.offer, customer: s.plan.learned.customer, lang,
        colors: c.brand.colors, fonts: c.brand.fonts || [], serif: c.brand.serif, siteTitle: s.signals?.title || "", siteDescription: s.signals?.description || "", headings: s.signals?.headings || [],
      };
      await Promise.all(c.designs.flatMap((d) => SIZE_KEYS.filter((k) => !d.html[k]).map(async (k) => {
        const html = await designSize({ name: d.name, idea: d.idea, direction: d.direction || "", headFont: d.headFont, bodyFont: d.bodyFont, angle: d.angle, palette: d.palette || [] }, brief, assets, c.copy!, k, d.html["300x250"]);
        if (html) d.html[k] = html;
      })));
      await save(id, { designs: c.designs });
    }
    for (const d of c.designs) {
      const keys = SIZE_KEYS.filter((k) => d.html[k]);
      const pngs = await renderBanners(keys.map((k) => { const [w, h] = dims(k); return { w, h, html: d.html[k], fonts: [d.headFont, d.bodyFont], assets: assetMap }; }));
      await Promise.all(keys.map(async (k, i) => secretRpc("creative_image_put", { p_id: id, p_key: `${d.v}-${k}`, p_b64: (await watermark(pngs[i], lang)).toString("base64") })));
    }
    await save(id, { wm: WATERMARK_VERSION, finished: Date.now() });
  } catch (e) { console.error("re-watermark failed", id, e); }
}
