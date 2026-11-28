import sharp from "sharp";
import { ImageResponse } from "next/og";
import { Banner } from "@/lib/bannerArt";
import { bannerFonts } from "@/lib/bannerAssets";

// Local layout check only (never in production): renders a banner from made-up brand data.
export const runtime = "nodejs";

export async function GET(req: Request) {
  if (process.env.NODE_ENV === "production" && !process.env.BANNER_TEST) return new Response("Not found", { status: 404 });
  const q = new URL(req.url).searchParams;
  const [w, h] = (q.get("s") || "300x250").split("x").map(Number);
  const v = Number(q.get("v") || 0);
  const colors = (q.get("c") || "#0E7C66,#F2B134").split(",").filter(Boolean);
  const name = q.get("name") || "Saguaro Smile Studio";
  const logoSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="360" height="90"><circle cx="45" cy="45" r="36" fill="${colors[0]}"/><text x="95" y="58" font-family="Georgia" font-size="38" font-weight="700" fill="#1b2430">${name.split(" ")[0]}</text></svg>`;
  const logo = q.get("nologo") ? null : `data:image/png;base64,${(await sharp(Buffer.from(logoSvg)).png().toBuffer()).toString("base64")}`;
  const photoSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="800"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e8d5b7"/><stop offset="1" stop-color="#6b8f9e"/></linearGradient></defs><rect width="1200" height="800" fill="url(#g)"/><circle cx="820" cy="360" r="170" fill="#f4e1cf"/><rect x="640" y="520" width="360" height="300" rx="120" fill="#3d6f8a"/><circle cx="300" cy="420" r="120" fill="#c9a27e"/><rect x="190" y="530" width="230" height="280" rx="100" fill="#8a4f3d"/></svg>`;
  const photo = q.get("nophoto") ? null : `data:image/jpeg;base64,${(await sharp(Buffer.from(photoSvg)).resize(Math.round(w * 1.25), Math.round(h * 1.25), { fit: "cover" }).jpeg().toBuffer()).toString("base64")}`;
  const es = q.get("lang") === "es";
  const copy = es
    ? [{ headline: "Sonrisas sanas para toda la familia", line: "Limpiezas, blanqueamiento e implantes en Scottsdale.", cta: "Reserve su cita" }, { headline: "Citas el mismo día", line: "Atención amable, horarios que le funcionan.", cta: "Reserve hoy" }, { headline: "Su dentista en Scottsdale", line: "A minutos de su casa. Seguros aceptados.", cta: "Llame hoy" }]
    : [{ headline: "Healthy smiles for the whole family", line: "Cleanings, whitening and implants in Scottsdale.", cta: "Book a visit" }, { headline: "Same-day appointments", line: "Gentle care, hours that work for you.", cta: "Book today" }, { headline: "Your Scottsdale dentist", line: "Minutes from home. Most insurance accepted.", cta: "Call today" }];
  return new ImageResponse(
    <Banner w={w} h={h} variant={v} copy={copy[v % 3]} short={es ? "Citas el mismo día" : "Same-day dental visits"} name={name} logo={logo} photo={photo} colors={colors} serif={q.get("serif") === "1"} watermark={q.get("wm") !== "0"} lang={es ? "es" : "en"} />,
    { width: w, height: h, fonts: await bannerFonts() },
  );
}
