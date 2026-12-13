import { NextResponse } from "next/server";
import { notifyTeam } from "@/lib/email";
import { syncPerson } from "@/lib/intercom";
import { bodyLang } from "@/lib/reqLang";
import { secretRpc } from "@/lib/server";
import { validAnswer } from "@/lib/survey";

// The Small Business Advertising Survey: saves the three answers against the person's email. The email is what
// ties them to the free ad credit when they open their account, and to their ad plan.
const clean = (v: unknown, max = 200) => (typeof v === "string" ? v.trim().slice(0, max) : "");

export async function POST(req: Request) {
  let body: Record<string, unknown>;
  try { body = await req.json(); } catch { return NextResponse.json({ error: "We could not read that. Please try again." }, { status: 400 }); }
  const lang = bodyLang(body); const es = lang === "es";
  const t = (en: string, sp: string) => (es ? sp : en);

  const email = clean(body.email).toLowerCase();
  const business = clean(body.business, 120);
  const website = clean(body.website, 300);
  const acquire = clean(body.acquire), obstacle = clean(body.obstacle), confidence = clean(body.confidence), ctvBarrier = clean(body.ctv_barrier);
  const consent = body.consent !== false;
  const partnerCode = /^[A-Za-z0-9]{4,20}$/.test(clean(body.partner_code, 20)) ? clean(body.partner_code, 20).toUpperCase() : "";

  if (!validAnswer("acquire", acquire) || !validAnswer("obstacle", obstacle) || !validAnswer("confidence", confidence) || !validAnswer("ctv_barrier", ctvBarrier)) {
    return NextResponse.json({ error: t("Please answer all four questions.", "Responda las cuatro preguntas.") }, { status: 400 });
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return NextResponse.json({ error: t("Please enter a valid email address.", "Escriba un correo electrónico válido.") }, { status: 400 });
  if (!business) return NextResponse.json({ error: t("Please add your business name.", "Escriba el nombre de su negocio.") }, { status: 400 });

  try {
    await secretRpc<string>("survey_save", {
      p_email: email, p_business: business, p_website: website, p_acquire: acquire, p_obstacle: obstacle, p_confidence: confidence, p_ctv_barrier: ctvBarrier,
      p_consent: consent, p_partner: partnerCode, p_lang: lang,
    });
  } catch (err) {
    const tooMany = err instanceof Error && err.message.includes("too many");
    if (!tooMany) console.error("survey save failed", err);
    return NextResponse.json({ error: tooMany ? t("We already have your answers. Thank you.", "Ya tenemos sus respuestas. Gracias.") : t("The survey is not available right now. Please try again shortly.", "La encuesta no está disponible en este momento. Inténtelo de nuevo en un momento.") }, { status: tooMany ? 429 : 503 });
  }

  await Promise.all([
    notifyTeam("survey", { email, business, website, acquire, obstacle, confidence, streaming_tv_barrier: ctvBarrier, research_consent: consent ? "Yes" : "No", partner_code: partnerCode, ...(es ? { language: "Spanish" } : {}) }).catch((err) => console.error("survey team email failed", err)),
    syncPerson({ email, role: "prospect", lang, extra: { survey_acquire: acquire, survey_obstacle: obstacle, survey_confidence: confidence, survey_ctv_barrier: ctvBarrier, ad_credit: "earned_open_account_to_use" } }).catch((err) => console.error("survey intercom failed", err)),
  ]);
  return NextResponse.json({ ok: true });
}
