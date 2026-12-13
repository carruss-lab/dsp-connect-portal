import { NextResponse } from "next/server";
import { esc, notifyTeam, send, wrap } from "@/lib/email";
import { syncPerson } from "@/lib/intercom";
import { bodyLang } from "@/lib/reqLang";
import { secretRpc } from "@/lib/server";
import { normaliseUrl } from "@/lib/scan";
import { BENCH_SOURCES, benchmarks, insights, MIN_CREDIT, score, tier, validAnswer, type Answers } from "@/lib/survey";
import { CREDIT_PCT } from "@/lib/site";

// The Small Business Ad Confidence Index: scores the four answers, saves them against the person's email. The email is what
// ties them to the free ad credit when they open their account, and to their ad plan.
const BENCHMARK_MIN = 30;
const clean = (v: unknown, max = 200) => (typeof v === "string" ? v.trim().slice(0, max) : "");

export async function POST(req: Request) {
  let body: Record<string, unknown>;
  try { body = await req.json(); } catch { return NextResponse.json({ error: "We could not read that. Please try again." }, { status: 400 }); }
  const lang = bodyLang(body); const es = lang === "es";
  const t = (en: string, sp: string) => (es ? sp : en);

  const email = clean(body.email).toLowerCase();
  const business = clean(body.business, 120);
  const website = clean(body.website, 300);
  const ranked = Array.isArray(body.acquire_ranked) ? [...new Set(body.acquire_ranked.map((v) => clean(v)))].slice(0, 3) : [clean(body.acquire)];
  const acquire = ranked[0] || "", obstacle = clean(body.obstacle), confidence = clean(body.confidence), ctvBarrier = clean(body.ctv_barrier);
  const consent = body.consent !== false;
  const partnerCode = /^[A-Za-z0-9]{4,20}$/.test(clean(body.partner_code, 20)) ? clean(body.partner_code, 20).toUpperCase() : "";

  if (!ranked.length || !ranked.every((v) => validAnswer("acquire", v)) || !validAnswer("obstacle", obstacle) || !validAnswer("confidence", confidence) || !validAnswer("ctv_barrier", ctvBarrier)) {
    return NextResponse.json({ error: t("Please answer all four questions.", "Responda las cuatro preguntas.") }, { status: 400 });
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return NextResponse.json({ error: t("Please enter a valid email address.", "Escriba un correo electrónico válido.") }, { status: 400 });
  if (!business) return NextResponse.json({ error: t("Please add your business name.", "Escriba el nombre de su negocio.") }, { status: 400 });
  if (!normaliseUrl(website)) return NextResponse.json({ error: t("Please enter your website address, for example yourbusiness.com.", "Escriba la dirección de su sitio web, por ejemplo sunegocio.com.") }, { status: 400 });

  const ans: Answers = { acquire, acquire_ranked: ranked, obstacle, confidence, ctv_barrier: ctvBarrier };
  const points = score(ans); const level = tier(points);
  try {
    await secretRpc<string>("survey_save", {
      p_email: email, p_business: business, p_website: website, p_acquire: acquire, p_obstacle: obstacle, p_confidence: confidence, p_ctv_barrier: ctvBarrier,
      p_consent: consent, p_partner: partnerCode, p_lang: lang, p_score: points, p_acquire_ranked: ranked,
    });
  } catch (err) {
    const tooMany = err instanceof Error && err.message.includes("too many");
    if (!tooMany) console.error("survey save failed", err);
    return NextResponse.json({ error: tooMany ? t("We already have your answers. Thank you.", "Ya tenemos sus respuestas. Gracias.") : t("The survey is not available right now. Please try again shortly.", "La encuesta no está disponible en este momento. Inténtelo de nuevo en un momento.") }, { status: tooMany ? 429 : 503 });
  }

  await Promise.all([
    notifyTeam("survey", { email, business, website, acquire: ranked.map((v, n) => `${n + 1}. ${v}`).join("  "), obstacle, confidence, streaming_tv_barrier: ctvBarrier, score: `${points}/100 (${level.en})`, research_consent: consent ? "Yes" : "No", partner_code: partnerCode, ...(es ? { language: "Spanish" } : {}) }).catch((err) => console.error("survey team email failed", err)),
    syncPerson({ email, role: "prospect", lang, extra: { survey_score: points, survey_acquire: ranked.join(" > "), survey_obstacle: obstacle, survey_confidence: confidence, survey_ctv_barrier: ctvBarrier, ad_credit: "earned_open_account_to_use" } }).catch((err) => console.error("survey intercom failed", err)),
    resultsEmail(email, ans, points, lang).catch((err) => console.error("scorecard email failed", err)),
  ]);
  // How they compare, once enough businesses have scored for it to be fair (BENCHMARK_MIN).
  const bench = await secretRpc<{ n: number; avg: number | null; below_pct: number | null }>("survey_benchmark", { p_score: points }).catch(() => null);
  const compare = bench && bench.n >= BENCHMARK_MIN ? { n: bench.n, avg: bench.avg, below_pct: bench.below_pct } : null;
  return NextResponse.json({ ok: true, score: points, compare });
}

/** Their score and advice, by email, so they keep it (ScoreApp sends the report too). */
async function resultsEmail(to: string, a: Answers, points: number, lang: "en" | "es") {
  const es = lang === "es"; const level = tier(points);
  const bench = `<p style="margin:20px 0 4px"><b>${es ? "Cómo se compara" : "How you compare"}</b></p><ul style="margin:0;padding-left:20px">${benchmarks(a, lang).map((b) => `<li>${esc(b)}</li>`).join("")}</ul><p style="color:#5B6577;font-size:12px;margin:4px 0 0">${esc(BENCH_SOURCES[es ? 1 : 0])}</p>`;
  const rows = insights(a, lang).map((i) => `<p style="margin:16px 0 4px;color:#5B6577;font-size:13px">${esc(i.q)}</p><p style="margin:0 0 4px"><b>${i.lines.map(esc).join("<br>")}</b></p><p style="margin:0">${esc(i.text)}</p>`).join("");
  const html = es
    ? `<p>Su puntuación de confianza publicitaria es <b>${points}/100</b>. ${esc(level.es)}.</p><p>${esc(level.summary[1])}</p>${bench}${rows}` +
      `<p style="margin-top:24px"><b>Su plan de anuncios gratis</b> está en camino en otro correo, escrito a partir de su sitio web.</p><p><b>Sus créditos de publicidad.</b> Si abre una cuenta de DSP Connect con este correo dentro de 90 días, agregamos el ${CREDIT_PCT}% de su presupuesto en publicidad gratis ($${MIN_CREDIT} sobre el mínimo).</p>`
    : `<p>Your Ad Confidence Score is <b>${points}/100</b>. ${esc(level.en)}.</p><p>${esc(level.summary[0])}</p>${bench}${rows}` +
      `<p style="margin-top:24px"><b>Your free ad plan</b> is on its way in a separate email, written from your website.</p><p><b>Your advertising credits.</b> Open a DSP Connect account with this email within 90 days and we add ${CREDIT_PCT}% of your ad budget as free advertising ($${MIN_CREDIT} on the minimum).</p>`;
  await send(to, es ? `Su puntuación de confianza publicitaria es ${points}/100` : `Your Ad Confidence Score is ${points}/100`, wrap(html, lang));
}
