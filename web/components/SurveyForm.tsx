"use client";
import { useEffect, useState } from "react";
import { useLang } from "@/lib/useLang";
import { localePath, tr } from "@/lib/i18n";
import { readProfile, saveProfile } from "@/lib/profile";
import { BENCH_SOURCES, benchmarks, insights, MIN_CREDIT, QUESTIONS, score, tier, type Answers } from "@/lib/survey";
import { CREDIT_PCT, PLAN_BUDGET } from "@/lib/site";
import { requestPlan } from "@/lib/planClient";
import PlanLiveProgress from "./PlanLiveProgress";

/**
 * The Small Business Ad Confidence Index, built the way ScoreApp builds scorecards:
 * a short promise, one question per screen with a progress bar, details asked once the questions are done
 * ("your score is ready"), then an instant personal result: score, what it means, advice for each answer.
 * The ad credit and the free ad plan come only after the result, as the next step.
 */
type Step = "intro" | number | "details" | "result";

export default function SurveyForm() {
  const lang = useLang(); const t = tr(lang); const es = lang === "es";
  const [step, setStep] = useState<Step>("intro");
  const [answers, setAnswers] = useState<Partial<Answers>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [pre, setPre] = useState<Record<string, string>>({});
  const [website, setWebsite] = useState("");
  const [market, setMarket] = useState("");
  const [compare, setCompare] = useState<{ n: number; avg: number | null; below_pct: number | null } | null>(null);
  // Their ad plan is written as soon as they finish, from the website they gave, and emailed to them.
  const [plan, setPlan] = useState<{ state: "writing" } | { state: "ready"; id: string } | { state: "failed" } | null>(null);
  useEffect(() => {
    const q = new URLSearchParams(location.search);
    const code = q.get("p");
    if (code && /^[A-Za-z0-9]{4,20}$/.test(code)) { try { sessionStorage.setItem("partner_code", code.toUpperCase()); } catch {} }
    const p = readProfile();
    Promise.resolve().then(() => setPre({ email: p.email || "", business: p.business || "", website: q.get("website") || p.website || "" }));
  }, []);
  // Each new screen starts just below the site's sticky header (tall on phones), so the progress bar and question show.
  useEffect(() => {
    if (step === "intro") return;
    const el = document.getElementById("scorecard"); if (!el) return;
    const head = Array.from(document.querySelectorAll("header")).reduce((h, x) => { const pos = getComputedStyle(x).position; return pos === "sticky" || pos === "fixed" ? Math.max(h, x.offsetHeight) : h; }, 0);
    window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - head - 16, behavior: "smooth" });
  }, [step]);

  const total = QUESTIONS.length;
  const answered = QUESTIONS.filter((q) => answers[q.id]).length;
  const pct = step === "intro" ? 0 : step === "details" || step === "result" ? 100 : Math.round(((step as number) / total) * 100);

  // A ranked question (Q1): tapping adds the next rank, tapping a picked one removes it. "Next" moves on.
  function toggleRank(v: string, max: number) {
    setAnswers((a) => {
      const cur = a.acquire_ranked || [];
      const next = cur.includes(v) ? cur.filter((x) => x !== v) : cur.length < max ? [...cur, v] : cur;
      return { ...a, acquire_ranked: next, acquire: next[0] || "" };
    });
  }

  function choose(id: string, v: string, n: number) {
    setAnswers((a) => ({ ...a, [id]: v }));
    setTimeout(() => setStep(n + 1 < total ? n + 1 : "details"), 180);
  }

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(""); setBusy(true);
    const d = Object.fromEntries(new FormData(e.currentTarget).entries()) as Record<string, string>;
    let partner_code = "";
    try { partner_code = sessionStorage.getItem("partner_code") || ""; } catch {}
    try {
      const res = await fetch("/api/survey", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...answers, email: d.email, business: d.business, website: d.website, consent: d.consent === "on", partner_code, lang }),
      });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(j.error || t("Something went wrong. Please try again.", "Algo salió mal. Inténtelo de nuevo."));
      saveProfile({ email: d.email, business: d.business, website: d.website });
      setWebsite(d.website || "");
      setCompare(j.compare || null);
      setStep("result");
      setPlan({ state: "writing" });
      const area = await fetch("/api/geo").then((r) => r.json()).then((g) => g?.market || "").catch(() => "");
      setMarket(area);
      requestPlan({ email: d.email, business: d.business, website: d.website, industry: "Other", market: area || (es ? "Todo el país" : "Nationwide"), budget: PLAN_BUDGET })
        .then((p) => setPlan({ state: "ready", id: p.id }))
        .catch(() => setPlan({ state: "failed" }));
    } catch (err) {
      setError(err instanceof Error ? err.message : t("Something went wrong. Please try again.", "Algo salió mal. Inténtelo de nuevo."));
    } finally { setBusy(false); }
  }

  const bar = (
    <div aria-hidden="true" style={{ height: 6, background: "var(--line, #E3E8F2)", borderRadius: 99, overflow: "hidden" }}>
      <div style={{ width: `${pct}%`, height: "100%", background: "#1A14D4", transition: "width .3s" }} />
    </div>
  );

  // 1. The promise
  if (step === "intro") {
    return (
      <div id="scorecard" className="stack g16">
        <div className="stack g8">
          <div className="small mono">{t("You get", "Usted recibe")}</div>
          <ul className="list" style={{ fontSize: 15, margin: 0 }}>
            <li>{t("Your Ad Confidence Score out of 100, instantly", "Su puntuación de confianza publicitaria sobre 100, al instante")}</li>
            <li>{t("Advice written for each of your answers", "Consejos escritos para cada una de sus respuestas")}</li>
          </ul>
        </div>
        <div className="stack g8">
          <div className="small mono">{t("For taking part", "Por participar")}</div>
          <ul className="list" style={{ fontSize: 15, margin: 0 }}>
            <li><b>{t("A free ad plan for your business", "Un plan de anuncios gratis para su negocio")}</b>{t(", written from your website and emailed to you", ", escrito a partir de su sitio web y enviado a su correo")}</li>
            <li><b>{t("Sample ads in your brand", "Anuncios de muestra con su marca")}</b>{t(", banners in 6 sizes and a 15-second streaming TV commercial", ", banners en 6 tamaños y un comercial de 15 segundos para TV por streaming")}</li>
            <li><b>{t(`${CREDIT_PCT}% in advertising credits`, `${CREDIT_PCT}% en créditos de publicidad`)}</b>{t(` when you open an account, $${MIN_CREDIT} on the minimum`, ` al abrir una cuenta, $${MIN_CREDIT} sobre el mínimo`)}</li>
          </ul>
        </div>
        <button className="btn btn-blue" type="button" onClick={() => setStep(0)} style={{ alignSelf: "flex-start" }}>{t("Start the scorecard", "Empezar")}</button>
        <p className="small">{t("Free. No sales call.", "Gratis. Sin llamadas de ventas.")}</p>
      </div>
    );
  }

  // 2. One question per screen
  if (typeof step === "number") {
    const q = QUESTIONS[step];
    return (
      <div id="scorecard" className="stack g16" style={{ scrollMarginTop: 90 }}>
        {bar}
        <div className="small mono">{t(`Question ${step + 1} of ${total}`, `Pregunta ${step + 1} de ${total}`)}</div>
        <fieldset className="stack g8" style={{ border: 0, padding: 0, margin: 0 }}>
          <legend className="h3" style={{ marginBottom: q.hint ? 4 : 12 }}>{es ? q.es : q.en}</legend>
          {q.hint && <p className="small" style={{ margin: "0 0 8px" }}>{q.hint[es ? 1 : 0]}</p>}
          {q.rank && q.options.map(([en, sp]) => {
            const pos = (answers.acquire_ranked || []).indexOf(en);
            const on = pos >= 0;
            const full = !on && (answers.acquire_ranked || []).length >= q.rank!;
            return (
              <button key={en} type="button" onClick={() => toggleRank(en, q.rank!)} aria-pressed={on} disabled={full}
                style={{ display: "flex", alignItems: "center", gap: 12, textAlign: "left", padding: "14px 16px", borderRadius: 10, border: `2px solid ${on ? "#1A14D4" : "var(--line, #DDE3EE)"}`, background: on ? "#EEF0FF" : "#fff", color: "#0B1530", fontSize: 16, cursor: full ? "default" : "pointer", opacity: full ? 0.5 : 1 }}>
                <span aria-hidden="true" style={{ flex: "0 0 28px", height: 28, borderRadius: "50%", display: "grid", placeItems: "center", fontWeight: 700, fontSize: 14, background: on ? "#1A14D4" : "transparent", color: on ? "#fff" : "#8A94A6", border: on ? "none" : "2px solid #CBD3E1" }}>{on ? pos + 1 : ""}</span>
                <span>{es ? sp : en}</span>
                {on && <span className="sr-only">{t(`, ranked ${pos + 1}`, `, posición ${pos + 1}`)}</span>}
              </button>
            );
          })}
          {!q.rank && q.options.map(([en, sp]) => {
            const on = answers[q.id] === en;
            return (
              <button key={en} type="button" onClick={() => choose(q.id, en, step)} aria-pressed={on}
                style={{ textAlign: "left", padding: "14px 16px", borderRadius: 10, border: `2px solid ${on ? "#1A14D4" : "var(--line, #DDE3EE)"}`, background: on ? "#EEF0FF" : "#fff", color: "#0B1530", fontSize: 16, cursor: "pointer" }}>
                {es ? sp : en}
              </button>
            );
          })}
        </fieldset>
        {q.rank && <button className="btn btn-blue" type="button" disabled={!(answers.acquire_ranked || []).length} onClick={() => setStep(step + 1 < total ? step + 1 : "details")} style={{ alignSelf: "flex-start" }}>{t("Next", "Siguiente")}</button>}
        {step > 0 && <button type="button" className="small" onClick={() => setStep(step - 1)} style={{ alignSelf: "flex-start", background: "none", border: 0, padding: 0, textDecoration: "underline", cursor: "pointer", color: "inherit" }}>{t("← Back", "← Atrás")}</button>}
      </div>
    );
  }

  // 3. Details, once the questions are done
  if (step === "details") {
    return (
      <form id="scorecard" onSubmit={submit} className="stack g16" key={JSON.stringify(pre)} style={{ scrollMarginTop: 90 }}>
        {bar}
        <h2 className="h2" style={{ margin: 0 }}>{t("Your score is ready.", "Su puntuación está lista.")}</h2>
        <p className="p" style={{ margin: 0 }}>{t("Where should we send your results?", "¿A dónde le enviamos sus resultados?")}</p>
        <div className="field">
          <label htmlFor="sv-email">{t("Work email", "Correo de trabajo")}</label>
          <input className="input" id="sv-email" name="email" type="email" required autoComplete="email" placeholder={t("you@yourbusiness.com", "usted@sunegocio.com")} defaultValue={pre.email || ""} />
        </div>
        <div className="grid cols-2" style={{ gap: 16 }}>
          <div className="field">
            <label htmlFor="sv-business">{t("Business name", "Nombre del negocio")}</label>
            <input className="input" id="sv-business" name="business" required autoComplete="organization" defaultValue={pre.business || ""} />
          </div>
          <div className="field">
            <label htmlFor="sv-website">{t("Your website", "Su sitio web")}</label>
            <input className="input" id="sv-website" name="website" required inputMode="url" autoComplete="url" placeholder={t("yourbusiness.com", "sunegocio.com")} defaultValue={pre.website || ""} />
          </div>
        </div>
        <label className="small" style={{ display: "flex", gap: 8, alignItems: "flex-start" }}>
          <input type="checkbox" name="consent" defaultChecked style={{ marginTop: 3 }} />
          <span>{t("Include my answers in DSP Connect's quarterly Small Business Ad Confidence Index. Only totals are ever published, never your name, email or business.", "Incluir mis respuestas en el Índice trimestral de confianza publicitaria de las pequeñas empresas de DSP Connect. Solo se publican totales, nunca su nombre, correo o negocio.")}</span>
        </label>
        {error && <p className="note note-err" role="alert">{error}</p>}
        <button className="btn btn-blue" type="submit" disabled={busy || answered < total} style={{ alignSelf: "flex-start" }}>{busy ? t("Scoring…", "Calculando…") : t("See my score", "Ver mi puntuación")}</button>
        <button type="button" className="small" onClick={() => setStep(total - 1)} style={{ alignSelf: "flex-start", background: "none", border: 0, padding: 0, textDecoration: "underline", cursor: "pointer", color: "inherit" }}>{t("← Back", "← Atrás")}</button>
      </form>
    );
  }

  // 4. The result
  const a = answers as Answers;
  const s = score(a); const tr_ = tier(s);
  const color = tr_.key === "strong" ? "#0E8A5F" : tr_.key === "middle" ? "#C27A00" : "#C2412D";
  const q = new URLSearchParams({ survey: "1", ...(website ? { website } : {}) });
  return (
    <div id="scorecard" className="stack g24" style={{ scrollMarginTop: 90 }}>
      <div className="stack g8" style={{ alignItems: "center", textAlign: "center" }}>
        <div className="small mono">{t("Your Ad Confidence Score", "Su puntuación de confianza publicitaria")}</div>
        <div role="img" aria-label={`${s} / 100`} style={{ width: 168, height: 168, borderRadius: "50%", display: "grid", placeItems: "center", background: `conic-gradient(${color} ${s * 3.6}deg, #E3E8F2 0)` }}>
          <div style={{ width: 132, height: 132, borderRadius: "50%", background: "#fff", display: "grid", placeItems: "center" }}>
            <div><div style={{ fontSize: 44, fontWeight: 800, color: "#0B1530", lineHeight: 1 }}>{s}</div><div className="small">/ 100</div></div>
          </div>
        </div>
        <h2 className="h2" style={{ margin: "8px 0 0", color }}>{es ? tr_.es : tr_.en}</h2>
        <p className="p" style={{ maxWidth: 560, margin: 0 }}>{tr_.summary[es ? 1 : 0]}</p>
      </div>
      <div className="stack g8" style={{ border: "1px solid var(--line, #DDE3EE)", borderRadius: 12, padding: 18 }}>
        <h3 className="h3" style={{ margin: 0 }}>{t("How you compare", "Cómo se compara")}</h3>
        {compare && compare.below_pct !== null && <p className="p" style={{ margin: 0, fontSize: 15, fontWeight: 600 }}>{t(
          `You scored higher than ${compare.below_pct}% of the ${compare.n.toLocaleString()} small businesses in the Ad Confidence Index over the last 90 days. The average score is ${compare.avg}.`,
          `Obtuvo una puntuación más alta que el ${compare.below_pct}% de las ${compare.n.toLocaleString()} pequeñas empresas del Índice de confianza publicitaria en los últimos 90 días. El promedio es ${compare.avg}.`)}</p>}
        <ul className="list" style={{ margin: 0, fontSize: 15 }}>{benchmarks(a, es ? "es" : "en").map((b) => <li key={b}>{b}</li>)}</ul>
        <p className="small" style={{ margin: 0, opacity: 0.75 }}>{BENCH_SOURCES[es ? 1 : 0]}</p>
      </div>
      <div className="stack g16">
        <h3 className="h3" style={{ margin: 0 }}>{t("What your answers tell us", "Lo que dicen sus respuestas")}</h3>
        {insights(a, es ? "es" : "en").map((i) => (
          <div key={i.q} className="stack g8" style={{ borderLeft: "3px solid #1A14D4", paddingLeft: 14 }}>
            <div className="small" style={{ opacity: 0.75 }}>{i.q}</div>
            <div style={{ fontWeight: 700 }}>{i.lines.map((l) => <div key={l}>{l}</div>)}</div>
            <p className="p" style={{ margin: 0, fontSize: 15 }}>{i.text}</p>
          </div>
        ))}
      </div>
      <div className="stack g8" style={{ background: "#F3F5FB", borderRadius: 12, padding: 20 }} aria-live="polite">
        <div className="eyebrow">{t("Your next step", "Su siguiente paso")}</div>
        <h3 className="h3" style={{ margin: 0 }}>{plan?.state === "ready" ? t("Your free ad plan is ready", "Su plan de anuncios gratis está listo") : plan?.state === "failed" ? t("Get your free ad plan", "Obtenga su plan de anuncios gratis") : t("We're writing your free ad plan", "Estamos escribiendo su plan de anuncios gratis")}</h3>
        <p className="p" style={{ margin: 0, fontSize: 15 }}>{plan?.state === "ready"
          ? t("We read your website and wrote a plan for your business. It covers which channels fit, how to split a starting budget and who to reach. It's in your inbox too, and your sample ads follow in a few minutes.", "Leímos su sitio web y escribimos un plan para su negocio. Incluye qué canales le convienen, cómo repartir un presupuesto inicial y a quién llegar. También está en su correo, y sus anuncios de muestra llegan en unos minutos.")
          : plan?.state === "failed"
            ? t("We couldn't finish your plan just now. Open the planner and we'll write it from your website.", "No pudimos terminar su plan en este momento. Abra el planificador y lo escribimos a partir de su sitio web.")
            : t("We're reading your website and writing a plan for your business. It takes about 30 seconds, and we'll email it to you.", "Estamos leyendo su sitio web y escribiendo un plan para su negocio. Toma unos 30 segundos, y se lo enviamos por correo.")}</p>
        {(!plan || plan.state === "writing" || plan.state === "ready") && <PlanLiveProgress website={website} market={market} done={plan?.state === "ready"} es={es} />}
        <p className="p" style={{ margin: 0, fontSize: 15 }}>{t(
          `Your advertising credits. Open a DSP Connect account with this email within 90 days and we add ${CREDIT_PCT}% of your ad budget in advertising credits ($${MIN_CREDIT} on the minimum).`,
          `Sus créditos de publicidad. Abra una cuenta de DSP Connect con este correo dentro de 90 días y agregamos el ${CREDIT_PCT}% de su presupuesto en créditos de publicidad ($${MIN_CREDIT} sobre el mínimo).`)}</p>
        {plan?.state === "ready" && <a className="btn btn-blue" href={`${localePath("/planner", lang)}?plan=${plan.id}&survey=1`} style={{ alignSelf: "flex-start" }}>{t("Open my ad plan", "Abrir mi plan de anuncios")}</a>}
        {plan?.state === "failed" && <a className="btn btn-blue" href={`${localePath("/planner", lang)}?${q}`} style={{ alignSelf: "flex-start" }}>{t("Get my free ad plan", "Obtener mi plan de anuncios gratis")}</a>}
      </div>
    </div>
  );
}
