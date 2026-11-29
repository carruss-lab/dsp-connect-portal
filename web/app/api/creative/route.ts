import { after, NextResponse } from "next/server";
import { STUDIO_ETA, rewatermark, runStudio } from "@/lib/adStudio";
import { BANNER_SIZES, VARIANTS, videoStale, WATERMARK_VERSION, type Creative } from "@/lib/creative";
import { isUuid, secretRpc } from "@/lib/server";
import { BUSY_AT, enqueue, kick, position } from "@/lib/studioQueue";

// Sample ads for a saved ad plan. POST starts the ad studio once (it keeps working after the reply);
// GET reports progress and, when ready, the banners and commercial scripts. Before an account is funded,
// a business gets one set: a later plan for the same website shows the same ads.

export const maxDuration = 800;

type Row = { creative: Creative | null };

function view(id: string, c: Creative | null, ahead: number | null = null) {
  const copy = c?.copy;
  const ready = c?.status === "ready" && !!copy?.banners?.length;
  const looks = c?.mode === "studio" ? (c.designs || []).map((d) => ({ v: d.v, name: d.name, idea: d.idea })) : Array.from({ length: Math.min(VARIANTS, copy?.banners?.length || 0) }, (_, v) => ({ v, name: "", idea: "" }));
  return {
    ready,
    status: c?.status || "none",
    // Waiting in the studio line: how many jobs are ahead, and whether we've told the owner we'll email them.
    queue: c?.status === "queued" || c?.v15?.status === "queued" ? { ahead: ahead ?? 0, email: (ahead ?? 0) >= BUSY_AT } : null,
    started: c?.started || null, eta: c?.eta || STUDIO_ETA,
    looks: ready ? looks : [],
    // Only the sizes that exist: a studio size whose design failed is left out rather than shown broken.
    banners: ready ? looks.flatMap((l) => BANNER_SIZES.filter((s) => c?.mode !== "studio" || !!c.designs?.find((d) => d.v === l.v)?.html[`${s.w}x${s.h}`])
      .map((s) => ({ w: s.w, h: s.h, v: l.v, name: s.name, src: `/api/creative/banner?id=${id}&s=${s.w}x${s.h}&v=${l.v}&r=${c?.finished || 0}` }))) : [],
    // The narration is shown as text; the voice is chosen once the account is open and funded.
    spots: ready ? (copy?.spots || []).map((s) => ({ seconds: s.seconds, scenes: s.scenes.map((x) => ({ onscreen: x.onscreen, say: x.say })) })) : [],
    videos: [c?.v15, c?.v30].filter(Boolean).map((v) => ({ ...v!, stale: videoStale(v) })),
  };
}

const load = (id: string) => secretRpc<Row | null>("strategy_get", { p_id: id });

export async function GET(req: Request) {
  const id = new URL(req.url).searchParams.get("id") || "";
  if (!isUuid(id)) return NextResponse.json({ error: "not found" }, { status: 404 });
  try {
    const s = await load(id);
    if (!s) return NextResponse.json({ error: "not found" }, { status: 404 });
    // A plan whose business already had ads shows those.
    let c = s.creative?.from ? (await load(s.creative.from))?.creative || s.creative : s.creative;
    // A run that died part-way (the server stopped it) falls back to the brand templates rather than waiting forever.
    if (c?.status === "designing" && c.started && Date.now() - c.started > 7 * 60_000 && c.copy?.banners?.length) {
      const patch: Partial<Creative> = { status: "ready", mode: "template", finished: Date.now() };
      await secretRpc("strategy_creative_set", { p_id: s.creative?.from || id, p_creative: patch }).catch(() => {});
      c = { ...c, ...patch };
    }
    // Studio banners made with an older watermark are re-drawn from their saved designs (same ads), once.
    const owner = s.creative?.from || id;
    if (c?.status === "ready" && c.mode === "studio" && (c.wm || 1) < WATERMARK_VERSION && Date.now() - (c.wmStarted || 0) > 5 * 60_000) {
      await secretRpc("strategy_creative_set", { p_id: owner, p_creative: { wmStarted: Date.now() } }).catch(() => {});
      after(() => rewatermark(owner));
    }
    // Waiting in line: report the place, and make sure the line is moving.
    let ahead: number | null = null;
    const kind = c?.status === "queued" ? "banners" : c?.v15?.status === "queued" ? "video" : null;
    if (kind) {
      ahead = await position(owner, kind);
      if (ahead === null) ahead = 0; // starting this moment
      if (ahead >= BUSY_AT) await enqueue(owner, kind, true).catch(() => {});
      after(kick);
    }
    return NextResponse.json(view(owner, c, ahead), { headers: { "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex" } });
  } catch {
    return NextResponse.json({ error: "not available" }, { status: 503 });
  }
}

export async function POST(req: Request) {
  let id = "";
  try { id = String((await req.json()).id || ""); } catch {}
  if (!isUuid(id)) return NextResponse.json({ error: "not found" }, { status: 404 });
  let s: Row | null;
  try { s = await load(id); } catch { return NextResponse.json({ error: "not available" }, { status: 503 }); }
  if (!s) return NextResponse.json({ error: "not found" }, { status: 404 });
  // Already started, finished, or linked to this business's earlier set: just report.
  if (s.creative?.status || s.creative?.from) return GET(new Request(`${new URL(req.url).origin}/api/creative?id=${id}`));

  const prior = await secretRpc<{ id: string; creative: Creative } | null>("creative_prior", { p_id: id }).catch(() => null);
  if (prior) {
    await secretRpc("strategy_creative_set", { p_id: id, p_creative: { from: prior.id } });
    return NextResponse.json(view(prior.id, prior.creative));
  }
  // Into the studio line; it starts at once when a slot is free. When the line is long, the owner is told we'll
  // email the ads, and we do (see runStudio).
  const queued: Partial<Creative> = { status: "queued", queued: Date.now(), eta: STUDIO_ETA };
  await secretRpc("strategy_creative_set", { p_id: id, p_creative: queued });
  let ahead = await enqueue(id, "banners").catch((e) => { console.error("studio line unavailable", e); return -1; });
  if (ahead < 0) { after(() => runStudio(id)); ahead = 0; } // the line isn't reachable: run it now, as before
  else {
    if (ahead >= BUSY_AT) await enqueue(id, "banners", true).catch(() => {});
    await kick();
  }
  // It may have started already.
  const now = (await load(id))?.creative || (queued as Creative);
  if (now.status !== "queued") ahead = 0;
  return NextResponse.json(view(id, now, ahead));
}
