import { NextResponse } from "next/server";
import { BANNER_SIZES, VARIANTS, writeCreative, type Creative } from "@/lib/creative";
import type { Plan } from "@/lib/plan";
import type { Signals } from "@/lib/scan";
import { isUuid, secretRpc } from "@/lib/server";

// Sample ads for a saved ad plan. POST writes them once (copy for the banners and the two commercials) and
// stores them with the plan; GET returns what exists. Banners are drawn on request by /api/creative/banner.

export const maxDuration = 60;

type Row = { business: string; website: string; lang?: string; plan: Plan; signals: Signals | null; creative: Creative | null };

function view(id: string, c: Creative | null) {
  const copy = c?.copy;
  return {
    ready: !!copy?.banners?.length,
    banners: copy?.banners?.length
      ? BANNER_SIZES.flatMap((s) => Array.from({ length: Math.min(VARIANTS, copy.banners.length) }, (_, v) => ({ w: s.w, h: s.h, v, name: s.name, src: `/api/creative/banner?id=${id}&s=${s.w}x${s.h}&v=${v}` })))
      : [],
    // The narration is shown as text; the voice is chosen once the account is open and funded.
    spots: (copy?.spots || []).map((s) => ({ seconds: s.seconds, scenes: s.scenes.map((x) => ({ onscreen: x.onscreen, say: x.say })) })),
    videos: c?.videos || [],
  };
}

async function load(id: string) {
  return secretRpc<Row | null>("strategy_get", { p_id: id });
}

export async function GET(req: Request) {
  const id = new URL(req.url).searchParams.get("id") || "";
  if (!isUuid(id)) return NextResponse.json({ error: "not found" }, { status: 404 });
  try {
    const s = await load(id);
    if (!s) return NextResponse.json({ error: "not found" }, { status: 404 });
    return NextResponse.json(view(id, s.creative), { headers: { "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex" } });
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
  if (!s?.plan) return NextResponse.json({ error: "not found" }, { status: 404 });
  if (s.creative?.copy?.banners?.length) return NextResponse.json(view(id, s.creative));

  const lang = s.lang === "es" ? "es" : "en";
  const { copy, model } = await writeCreative(s.plan, s.business, s.website, s.signals, lang);
  const brand = s.signals?.brand ? { ...s.signals.brand, name: s.business } : { logo: null, icon: null, colors: [], images: [], serif: false, name: s.business };
  const creative: Creative = { copy, brand, copy_model: model };
  try { await secretRpc("strategy_creative_set", { p_id: id, p_creative: creative }); }
  catch (err) { console.error("creative save failed", err); return NextResponse.json({ error: "not saved" }, { status: 502 }); }
  return NextResponse.json(view(id, creative));
}
