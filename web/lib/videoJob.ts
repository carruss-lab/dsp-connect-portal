import { put } from "@vercel/blob";
import { studioAssets } from "./bannerAssets";
import { makeCommercial } from "./commercial";
import { adHost, hostNote, VIDEO_VERSION, type Creative, type Video } from "./creative";
import type { Plan } from "./plan";
import { secretRpc } from "./server";
import { done, emailReady, kick } from "./studioQueue";

// Makes a plan's 15-second sample commercial (a job from the studio line): footage, overlays, render, store.

export const VIDEO_ETA: Record<15 | 30, number> = { 15: 170, 30: 230 };
type Row = { email?: string; business: string; website: string; lang?: string; plan: Plan; creative: Creative | null };

export async function runVideo(id: string, notify = false) {
  const seconds = 15 as const, field = "v15";
  const row = await secretRpc<Row | null>("strategy_get", { p_id: id }).catch(() => null);
  const c = row?.creative;
  const spot = c?.copy?.spots.find((x) => x.seconds === seconds);
  const prev = c?.[field];
  let v: Video | null = null;
  try {
    if (!row || !c || !spot?.scenes.length) return;
    const started: Video = { seconds, status: "rendering", started: Date.now(), eta: VIDEO_ETA[seconds], ver: VIDEO_VERSION, ...(prev?.retried ? { retried: true } : {}) };
    await secretRpc("strategy_creative_set", { p_id: id, p_creative: { [field]: started } });
    try {
      const d = c.designs?.[0];
      const colors = d?.palette?.length ? d.palette : c.brand?.colors || [];
      const assets = await studioAssets({ logo: c.brand?.logo, icon: c.brand?.icon, images: c.brand?.images || [] });
      const logo = assets.find((a) => a.key === "LOGO")?.dataUrl || null;
      const photos = assets.filter((a) => a.key.startsWith("PHOTO")).map((a) => a.dataUrl);
      const host = adHost(row.website);
      const brief = [
        `Business: ${hostNote(row.business, host)}. Offer: ${row.plan.learned.offer}. Area: ${row.plan.learned.area}.`,
        `Brand colors: ${colors.join(", ") || "derive from the logo"}.`,
        d ? `The campaign's look (match it): "${d.name}". ${d.idea} ${d.direction || ""}` : "",
        row.lang === "es" ? "The on-screen text is in Spanish (final, use as given)." : "",
      ].filter(Boolean).join("\n");
      const mp4 = await makeCommercial({ spot, creative: c, business: row.business, host, lang: row.lang === "es" ? "es" : "en", logo, photos, colors,
        fonts: [d?.headFont || "Montserrat", d?.bodyFont || "Inter"], brief });
      const blob = await put(`sample-ads/${id}/spot-${seconds}-${Date.now().toString(36)}.mp4`, mp4, { access: "public", contentType: "video/mp4", addRandomSuffix: true });
      v = { seconds, status: "ready", url: blob.url, started: started.started, retried: started.retried, ver: VIDEO_VERSION };
    } catch (e) {
      console.error("commercial failed", id, seconds, e);
      v = { seconds, status: "failed", started: started.started, retried: started.retried, ver: VIDEO_VERSION };
    }
    await secretRpc("strategy_creative_set", { p_id: id, p_creative: { [field]: v } }).catch(() => {});
  } finally {
    const mail = (await done(id, "video")) || notify;
    await kick();
    if (mail && row) await emailReady(id, row, c?.designs?.length || 1, v?.status === "ready").catch((e) => console.error("ready email failed", id, e));
  }
}
