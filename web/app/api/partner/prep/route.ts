import { NextResponse } from "next/server";
import { loadPortal } from "@/lib/partner";
import { writePrep } from "@/lib/prospectPrep";
import { bodyLang } from "@/lib/reqLang";
import { normaliseUrl, scanSite } from "@/lib/scan";

export const maxDuration = 60;

// Best-effort limit per signed-in partner or rep: prep reads a website and calls the model, so it is not free to run.
const PER_HOUR = 12;
const used = new Map<string, number[]>();

// Sol's prospect prep: a signed-in Sales Partner or rep enters a prospect's website and gets ready for the conversation.
// Nothing is saved and nobody is emailed; the prospect's own ad plan is still made from the partner's planner link.
export async function POST(req: Request) {
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const lang = bodyLang(b); const es = lang === "es";
  const bad = (error: string, status = 400) => NextResponse.json({ error }, { status });
  const portal = await loadPortal();
  if (!portal) return bad(es ? "Inicie sesión de nuevo." : "Please sign in again.", 401);
  const me = portal.role === "owner" ? portal.partner.id : portal.member.id;
  const url = normaliseUrl(typeof b.website === "string" ? b.website : "");
  if (!url) return bad(es ? "Escriba la dirección del sitio web, por ejemplo sunegocio.com." : "Enter the website address, for example theirbusiness.com.");
  const now = Date.now();
  const mine = (used.get(me) || []).filter((t) => now - t < 3_600_000);
  if (mine.length >= PER_HOUR) return bad(es ? `Ya preparó ${PER_HOUR} prospectos en la última hora. Inténtelo de nuevo en un rato.` : `You have prepared ${PER_HOUR} prospects in the last hour. Please try again a little later.`, 429);
  used.set(me, [...mine, now]);
  try {
    const signals = await scanSite(url.toString());
    const prep = await writePrep(signals?.url || url.toString(), signals, lang);
    return NextResponse.json({ ok: true, website: signals?.url || url.toString(), prep });
  } catch (err) {
    console.error("prospect prep failed", err);
    return bad(es ? "No pudimos preparar este prospecto ahora. Inténtelo de nuevo en un momento." : "We could not prepare this prospect right now. Please try again shortly.", 500);
  }
}
