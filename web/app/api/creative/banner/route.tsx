import { ImageResponse } from "next/og";
import { Banner } from "@/lib/bannerArt";
import { bannerFonts, cleanToken, logoData, photoData } from "@/lib/bannerAssets";
import { BANNER_SIZES, VARIANTS, type Creative } from "@/lib/creative";
import type { Signals } from "@/lib/scan";
import { isUuid, secretRpc } from "@/lib/server";

// One sample banner for a saved ad plan: /api/creative/banner?id=<plan>&s=300x250&v=0
// Watermarked unless a valid `clean` token is given (only the team and the setup flow have those).

export const runtime = "nodejs";
export const maxDuration = 30;

export async function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  const id = q.get("id") || "";
  const [w, h] = (q.get("s") || "300x250").split("x").map(Number);
  const v = Math.max(0, Math.min(VARIANTS - 1, Number(q.get("v")) || 0));
  if (!isUuid(id) || !BANNER_SIZES.some((b) => b.w === w && b.h === h)) return new Response("Not found", { status: 404 });
  const clean = q.get("clean") === cleanToken(id);

  let s: { business: string; lang?: string; signals: Signals | null; creative: Creative | null } | null;
  try { s = await secretRpc("strategy_get", { p_id: id }); } catch { return new Response("Unavailable", { status: 503 }); }
  const copy = s?.creative?.copy;
  if (!s || !copy?.banners?.length) return new Response("Not ready", { status: 404, headers: { "Cache-Control": "no-store" } });

  // Designed by the ad studio: the finished, watermarked image is stored; serve it as is.
  if (s.creative?.mode === "studio" && !clean) {
    const b64 = await secretRpc<string | null>("creative_image_get", { p_id: id, p_key: `${v}-${w}x${h}` }).catch(() => null);
    if (!b64) return new Response("Not found", { status: 404, headers: { "Cache-Control": "no-store" } });
    return new Response(new Uint8Array(Buffer.from(b64, "base64")), { headers: { "Content-Type": "image/png", "Cache-Control": "public, max-age=86400, s-maxage=31536000, immutable", "X-Robots-Tag": "noindex", "Content-Disposition": "inline" } });
  }

  const brand = s.creative?.brand || s.signals?.brand;
  const [logo, photo, fonts] = await Promise.all([logoData(brand?.logo || brand?.icon), photoData(brand?.images, w, h), bannerFonts()]);
  const lang = s.lang === "es" ? "es" : "en";
  return new ImageResponse(
    <Banner w={w} h={h} variant={v} copy={copy.banners[v % copy.banners.length]} short={copy.short} name={s.business}
      logo={logo} photo={photo} colors={brand?.colors || []} serif={!!brand?.serif} watermark={!clean} lang={lang} />,
    {
      width: w, height: h, fonts,
      headers: {
        // A plan's banners never change once written, so each is drawn once and then served from the cache.
        "Cache-Control": clean ? "private, no-store" : "public, max-age=86400, s-maxage=31536000, immutable",
        "X-Robots-Tag": "noindex",
        "Content-Disposition": "inline",
      },
    },
  );
}
