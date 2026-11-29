import { put } from "@vercel/blob";
import { after, NextResponse } from "next/server";
import { studioAssets } from "@/lib/bannerAssets";
import { makeCommercial } from "@/lib/commercial";
import { adHost, hostNote, VIDEO_VERSION, videoStale, type Creative, type Video } from "@/lib/creative";
import type { Plan } from "@/lib/plan";
import { isUuid, secretRpc } from "@/lib/server";

// Starts the 15-second sample commercial for a plan whose banners are ready. It keeps working after
// the reply; the page polls /api/creative and shows a countdown until the video is ready. One of each per business.

export const maxDuration = 800;
const ETA: Record<15 | 30, number> = { 15: 170, 30: 230 };

type Row = { business: string; website: string; lang?: string; plan: Plan; creative: Creative | null };

export async function POST(req: Request) {
  let body: { id?: string; seconds?: number } = {};
  try { body = await req.json(); } catch {}
  const seconds = body.seconds === 30 ? 30 : 15;
  // Before funding, sample commercials are 15 seconds only; the 30-second commercial is made once the account is funded.
  if (seconds === 30) return NextResponse.json({ error: "The 30-second commercial is made once the account is funded." }, { status: 403 });
  let id = String(body.id || "");
  if (!isUuid(id)) return NextResponse.json({ error: "not found" }, { status: 404 });
  let s = await secretRpc<Row | null>("strategy_get", { p_id: id }).catch(() => null);
  if (s?.creative?.from) { id = s.creative.from; s = await secretRpc<Row | null>("strategy_get", { p_id: id }).catch(() => null); }
  const c = s?.creative;
  if (!s || !c?.copy || c.status !== "ready") return NextResponse.json({ error: "not ready" }, { status: 409 });
  const spot = c.copy.spots.find((x) => x.seconds === seconds);
  if (!spot?.scenes.length) return NextResponse.json({ error: "no script" }, { status: 404 });
  const field = seconds === 30 ? "v30" : "v15";
  const have = c[field];
  // Made once per business; a failed preview gets one automatic retry, and a stuck one is restarted.
  const stuck = have?.status === "rendering" && Date.now() - (have.started || 0) > 14 * 60_000;
  const retry = have?.status === "failed" && !have.retried;
  const stale = videoStale(have);
  if (have && !stuck && !retry && !stale) return NextResponse.json({ ok: true, video: have });

  const started: Video = { seconds, status: "rendering", started: Date.now(), eta: ETA[seconds], ver: VIDEO_VERSION, ...(!stale && (retry || have?.retried) ? { retried: true } : {}) };
  await secretRpc("strategy_creative_set", { p_id: id, p_creative: { [field]: started } });

  const sid = id, row = s;
  after(async () => {
    let v: Video;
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
      const blob = await put(`sample-ads/${sid}/spot-${seconds}-${Date.now().toString(36)}.mp4`, mp4, { access: "public", contentType: "video/mp4", addRandomSuffix: true });
      v = { seconds, status: "ready", url: blob.url, started: started.started, retried: started.retried, ver: VIDEO_VERSION };
    } catch (e) {
      console.error("commercial failed", sid, seconds, e);
      v = { seconds, status: "failed", started: started.started, retried: started.retried, ver: VIDEO_VERSION };
    }
    await secretRpc("strategy_creative_set", { p_id: sid, p_creative: { [field]: v } }).catch(() => {});
  });
  return NextResponse.json({ ok: true, video: started });
}
