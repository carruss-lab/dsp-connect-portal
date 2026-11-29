import { after, NextResponse } from "next/server";
import { VIDEO_VERSION, videoStale, type Creative, type Video } from "@/lib/creative";
import { runVideo, VIDEO_ETA as ETA } from "@/lib/videoJob";
import { BUSY_AT, enqueue, kick } from "@/lib/studioQueue";
import type { Plan } from "@/lib/plan";
import { isUuid, secretRpc } from "@/lib/server";

// Starts the 15-second sample commercial for a plan whose banners are ready. It keeps working after
// the reply; the page polls /api/creative and shows a countdown until the video is ready. One of each per business.

export const maxDuration = 800;

type Row = { business: string; website: string; lang?: string; plan: Plan; creative: Creative | null };

export async function POST(req: Request) {
  let body: { id?: string; seconds?: number } = {};
  try { body = await req.json(); } catch {}
  // Before funding, sample commercials are 15 seconds only; the 30-second commercial is made once the account is funded.
  if (body.seconds === 30) return NextResponse.json({ error: "The 30-second commercial is made once the account is funded." }, { status: 403 });
  const seconds = 15 as 15 | 30;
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

  // Into the studio line (at most a few studio jobs run at once); it starts at once when a slot is free.
  const queued: Video = { seconds, status: "queued", eta: ETA[seconds], ver: VIDEO_VERSION, ...(!stale && (retry || have?.retried) ? { retried: true } : {}) };
  await secretRpc("strategy_creative_set", { p_id: id, p_creative: { [field]: queued } });
  const ahead = await enqueue(id, "video").catch((e) => { console.error("studio line unavailable", e); return -1; });
  if (ahead < 0) after(() => runVideo(id)); // the line isn't reachable: run it now, as before
  else {
    if (ahead >= BUSY_AT) await enqueue(id, "video", true).catch(() => {});
    await kick();
  }
  const now = (await secretRpc<Row | null>("strategy_get", { p_id: id }).catch(() => null))?.creative?.[field] || queued;
  return NextResponse.json({ ok: true, video: now });
}
