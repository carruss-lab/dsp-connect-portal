"use client";
import { track } from "@vercel/analytics";
import { identify } from "@/lib/identify";
import { readProfile, saveProfile } from "@/lib/profile";
import { useEffect, useState } from "react";
import { INDUSTRIES, MIN_BUDGET, PLAN_BUDGET, PARTNERSTACK_AGENCY_URL, SETUP_DAYS } from "@/lib/site";
import { trackLead } from "@/lib/analytics";
import { useLang } from "@/lib/useLang";
import { industryName, localePath, tr } from "@/lib/i18n";

type Kind = "market_check" | "account" | "agency";
const DONE: Record<Kind, { en: string; es: string }> = {
  market_check: { en: "Thank you. Opening the demo.", es: "Gracias. Abriendo la demo." },
  account: { en: `Thank you. We have your details and will be in touch to take payment. Your ${SETUP_DAYS}-day setup starts when payment is received.`, es: `Gracias. Tenemos sus datos y le contactaremos para tomar el pago. Su configuración de ${SETUP_DAYS} días empieza cuando recibimos el pago.` },
  agency: { en: "Thank you. We will be in touch about an agency agreement within one business day. Agencies join the program and set up payouts through PartnerStack.", es: "Gracias. Le contactaremos sobre un acuerdo de agencia en un día hábil. Las agencias se unen al programa y configuran sus pagos en PartnerStack." },
};
const SPEND: [string, string][] = [["Under $10,000", "Menos de $10,000"], ["$10,000 to $50,000", "$10,000 a $50,000"], ["$50,000 to $150,000", "$50,000 a $150,000"], ["$150,000 to $500,000", "$150,000 a $500,000"], ["Over $500,000", "Más de $500,000"]];

export default function LeadForm({ kind, cta }: { kind: Kind; cta: string }) {
  const lang = useLang();
  const t = tr(lang);
  const [state, setState] = useState<"idle" | "busy" | "done">("idle");
  const [error, setError] = useState("");
  const [pre, setPre] = useState<Record<string, string>>({});
  useEffect(() => {
    const q = new URLSearchParams(location.search);
    // What the visitor told us before fills the form in; what the link carries (from the demo) wins.
    const prof = readProfile() as Record<string, string | number | undefined>;
    const o: Record<string, string> = {};
    for (const k of ["name", "email", "phone", "business", "website", "goals", "budget", "formats", "market", "industry"]) { const v = prof[k]; if (typeof v === "string" && v) o[k] = v; }
    for (const k of ["budget", "formats", "goals", "market", "industry"]) { const v = q.get(k); if (v) o[k] = v.slice(0, 200); }
    // An ad plan from the planner travels with the sign-up: from the link, or the last one made in this browser.
    const planId = q.get("plan") || (() => { try { return JSON.parse(localStorage.getItem("dsp_ad_plan") || "null")?.id || ""; } catch { return ""; } })();
    if (kind === "account" && /^[0-9a-f-]{36}$/i.test(planId)) o.plan = planId;
    if (Object.keys(o).length) setPre(o);
    if (!o.market) {
      fetch("/api/geo").then((r) => r.json()).then((g) => { if (g?.market) setPre((cur) => (cur.market ? cur : { ...cur, market: g.market })); }).catch(() => {});
    }
    // A partner's link (?p=CODE) is remembered for this visit so their client is credited to them.
    // Remember how this visitor first arrived (campaign tags, referring site, first page) for the whole visit.
    try {
      if (!sessionStorage.getItem("first_touch")) {
        const ref = document.referrer && !document.referrer.includes(location.host) ? new URL(document.referrer).hostname : "";
        const tags = ["utm_source", "utm_medium", "utm_campaign"].map((k) => q.get(k)).filter(Boolean).join("/");
        sessionStorage.setItem("first_touch", [tags || ref || "direct", location.pathname].join(" | ").slice(0, 180));
      }
    } catch {}
    const code = q.get("p");
    if (code && /^[A-Za-z0-9]{4,20}$/.test(code)) { try { sessionStorage.setItem("partner_code", code.toUpperCase()); } catch {} }
  }, []);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    setState("busy");
    const data = Object.fromEntries(new FormData(e.currentTarget).entries());
    const formats = new FormData(e.currentTarget).getAll("formats").join(", ");
    let partner_code = "", first = "";
    try { partner_code = sessionStorage.getItem("partner_code") || ""; first = sessionStorage.getItem("first_touch") || ""; } catch {}
    // Came through an agency's PartnerStack link? Then this account belongs to that agency.
    let agency_key = "";
    try {
      const g = (window as unknown as { growsumo?: { data?: Record<string, string> } }).growsumo;
      const c = document.cookie.match(/(?:^|; )growSumoPartnerKey=([^;]*)/);
      agency_key = (g?.data?.ps_partner_key || (c ? decodeURIComponent(c[1]) : "") || "").slice(0, 80);
    } catch {}
    try {
      const res = await fetch("/api/lead", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...data, formats, terms: data.terms === "on", kind, lang, agency_key, source: [first, location.pathname].filter(Boolean).join(" > ").slice(0, 240), partner_code }),
      });
      const out = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(out.error || t("Something went wrong. Please try again.", "Algo salió mal. Inténtelo de nuevo."));
      identify(String(data.email || ""), data.name ? String(data.name) : null);
      // PartnerStack: a sign-up from a partner's link is credited to that partner. The customer key is the
      // email, the same key the Stripe customer carries, so later payments are matched to this sign-up.
      if (kind === "account") {
        try {
          const gs = (window as unknown as { growsumo?: { data: Record<string, string>; createSignup: (cb?: () => void) => void } }).growsumo;
          const em = String(data.email || "").trim().toLowerCase();
          if (gs && em) {
            gs.data.name = String(data.name || "");
            gs.data.email = em;
            gs.data.customer_key = em;
            await new Promise<void>((done) => { const t = setTimeout(done, 1500); gs.createSignup(() => { clearTimeout(t); done(); }); });
          }
        } catch {}
      }
      saveProfile({
        name: String(data.name || ""), email: String(data.email || ""), phone: String(data.phone || ""), business: String(data.business || ""),
        website: String(data.website || ""), industry: String(data.industry || ""), market: String(data.market || ""), goals: String(data.goals || ""),
        budget: data.budget ? String(data.budget) : "", formats,
        stage: kind === "market_check" ? "demo" : kind === "account" ? "signup" : "agency",
      });
      const event = kind === "market_check" ? "demo_opened" : kind === "account" ? "signup_started" : "agency_enquiry";
      track(event);
      trackLead(kind === "market_check" ? "demo" : kind === "account" ? "account" : "agency");
      if (out.pay) { location.assign(out.pay); return; }
      if (kind === "market_check") {
        try { sessionStorage.setItem("demo_ok", "1"); } catch {}
        // A website given here gets an ad plan written while the demo opens.
        const site = String(data.website || "").trim();
        if (site) {
          const host = site.replace(/^https?:\/\//i, "").replace(/^www\./i, "").split(/[/?#]/)[0];
          try { sessionStorage.setItem("plan_req", JSON.stringify({ email: String(data.email || ""), business: String(data.business || "").trim() || host, website: site, industry: String(data.industry || ""), market: String(data.market || ""), budget: Math.max(MIN_BUDGET, Number(data.budget) || PLAN_BUDGET) })); } catch {}
        }
        const q = new URLSearchParams({ industry: String(data.industry || ""), market: String(data.market || "") });
        if (location.pathname === localePath("/demo", lang)) {
          const cur = new URLSearchParams(location.search);
          if (cur.get("view")) q.set("view", cur.get("view")!);
        }
        location.assign(`${localePath("/demo", lang)}?${q}`);
        return;
      }
      setState("done");
    } catch (err) {
      setError(err instanceof Error ? err.message : t("Something went wrong. Please try again.", "Algo salió mal. Inténtelo de nuevo."));
      setState("idle");
    }
  }

  if (state === "done" && kind === "agency" && PARTNERSTACK_AGENCY_URL) {
    return (
      <div className="note note-ok stack g8" role="status">
        <span><b>{t("Thank you. One more step:", "Gracias. Falta un paso:")}</b> {t("join the agency program on PartnerStack. That is where you sign up and set up your payouts. We also emailed you this link, and we will be in touch within one business day.", "únase al programa de agencias en PartnerStack. Ahí se registra y configura sus pagos. También le enviamos este enlace por correo, y le contactaremos en un día hábil.")}</span>
        <a className="btn btn-blue" style={{ alignSelf: "flex-start" }} href={PARTNERSTACK_AGENCY_URL} target="_blank" rel="noopener noreferrer">{t("Join the agency program", "Unirse al programa de agencias")}</a>
      </div>
    );
  }
  if (state === "done") return <p className="note note-ok" role="status">{DONE[kind][lang]}</p>;

  const full = kind !== "market_check";
  return (
    <form key={JSON.stringify(pre)} onSubmit={submit} className="stack g16">
      {full && (
        <>
          <div className="field">
            <label htmlFor={`${kind}-name`}>{t("Your name", "Su nombre")}</label>
            <input className="input" id={`${kind}-name`} name="name" required autoComplete="name" defaultValue={pre.name || ""} />
          </div>
          <div className="field">
            <label htmlFor={`${kind}-business`}>{kind === "agency" ? t("Agency name", "Nombre de la agencia") : t("Business name", "Nombre del negocio")}</label>
            <input className="input" id={`${kind}-business`} name="business" required autoComplete="organization" defaultValue={pre.business || ""} />
          </div>
        </>
      )}
      <div className="field">
        <label htmlFor={`${kind}-email`}>{t("Work email", "Correo de trabajo")}</label>
        <input className="input" id={`${kind}-email`} name="email" type="email" required autoComplete="email" placeholder={t("you@yourbusiness.com", "usted@sunegocio.com")} defaultValue={pre.email || ""} />
      </div>
      {full && (
        <div className="field">
          <label htmlFor={`${kind}-phone`}>{t("Phone", "Teléfono")}</label>
          <input className="input" id={`${kind}-phone`} name="phone" type="tel" autoComplete="tel" defaultValue={pre.phone || ""} />
        </div>
      )}
      {kind !== "agency" && (
        <>
          <div className="field">
            <label htmlFor={`${kind}-industry`}>{t("Your industry", "Su industria")}</label>
            <select className="input" id={`${kind}-industry`} name="industry" defaultValue={INDUSTRIES.includes(pre.industry) ? pre.industry : INDUSTRIES[0]}>
              {INDUSTRIES.map((i) => <option key={i} value={i}>{industryName(i, lang)}</option>)}
            </select>
          </div>
          <div className="field">
            <label htmlFor={`${kind}-market`}>{t("Where your customers are", "Dónde están sus clientes")}</label>
            <input className="input" id={`${kind}-market`} name="market" required placeholder={t("City or state", "Ciudad o estado")} defaultValue={pre.market || ""} />
          </div>
        </>
      )}
      {kind === "market_check" && (
        <fieldset className="plan-offer">
          <legend><span className="mi-star" aria-hidden="true">★</span> {t("Get your free ad plan with the demo", "Reciba su plan de anuncios gratis con la demo")}</legend>
          <p>{t("Add your website and we write a plan for streaming TV, local radio, video, display, native and retargeting ads while the demo opens.", "Agregue su sitio web y le escribimos un plan de anuncios para TV por streaming, radio local, video, display, native y retargeting mientras se abre la demo.")}</p>
          <div className="field">
            <label htmlFor="mc-website">{t("Your website", "Su sitio web")} <span className="small">{t("(optional)", "(opcional)")}</span></label>
            <input className="input" id="mc-website" name="website" inputMode="url" autoComplete="url" placeholder={t("yourbusiness.com", "sunegocio.com")} defaultValue={pre.website || ""} />
          </div>
          <div className="field">
            <label htmlFor="mc-business">{t("Business name", "Nombre del negocio")} <span className="small">{t("(optional)", "(opcional)")}</span></label>
            <input className="input" id="mc-business" name="business" autoComplete="organization" defaultValue={pre.business || ""} />
          </div>
          <div className="field">
            <label htmlFor="mc-budget">{t("Starting ad budget, US dollars", "Presupuesto inicial de anuncios, en dólares")} <span className="small">({t("from", "desde")} ${MIN_BUDGET})</span></label>
            <input className="input mono" id="mc-budget" name="budget" type="number" min={MIN_BUDGET} step={50} inputMode="numeric" defaultValue={Math.max(Number(pre.budget) || 0, PLAN_BUDGET)} />
          </div>
        </fieldset>
      )}
      {kind === "account" && pre.plan && (
        <p className="note note-ok" style={{ margin: 0 }}><input type="hidden" name="plan" value={pre.plan} />{t("Your ad plan is attached. We use it for your setup and your campaign brief.", "Su plan de anuncios va adjunto. Lo usamos para su configuración y el resumen de su campaña.")}</p>
      )}
      {kind === "account" && (
        <>
          <div className="field">
            <label htmlFor="account-website">{t("Website", "Sitio web")}</label>
            <input className="input" id="account-website" name="website" placeholder={t("yourbusiness.com", "sunegocio.com")} defaultValue={pre.website || ""} />
          </div>
          <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
            <legend className="label" style={{ marginBottom: 8 }}>{t("Ad formats you want to run", "Formatos de anuncio que quiere usar")}</legend>
            <div className="ticks">
              {["Video", "Banner", "Native"].map((f) => (
                <label key={f} style={{ display: "flex", alignItems: "center", gap: 8, minHeight: 44 }}>
                  <input type="checkbox" name="formats" value={f} defaultChecked={(pre.formats || "").split(", ").includes(f)} style={{ width: 20, height: 20 }} /> {lang === "es" && f === "Video" ? "Video" : f}
                </label>
              ))}
            </div>
          </fieldset>
          <div className="field">
            <label htmlFor="account-budget">{t("Starting ad budget (US dollars)", "Presupuesto inicial de anuncios (en dólares)")}</label>
            <input className="input mono" id="account-budget" name="budget" type="number" min={MIN_BUDGET} step={50} defaultValue={Number(pre.budget) >= MIN_BUDGET ? Number(pre.budget) : MIN_BUDGET} required />
            <span className="small">{t(`Minimum $${MIN_BUDGET}. Paid by card or bank transfer.`, `Mínimo $${MIN_BUDGET}. Se paga con tarjeta o transferencia bancaria.`)}</span>
          </div>
          <div className="field">
            <label htmlFor="account-goals">{t("What do you want the ads to do?", "¿Qué quiere que logren los anuncios?")}</label>
            <textarea className="input" id="account-goals" name="goals" defaultValue={pre.goals || ""} placeholder={t("More calls, bookings, store visits, online sales", "Más llamadas, citas, visitas a la tienda, ventas en línea")} />
          </div>
          <label style={{ display: "flex", gap: 10, alignItems: "flex-start", fontSize: 14, color: "var(--body)", lineHeight: 1.5 }}>
            <input type="checkbox" name="terms" required style={{ width: 20, height: 20, marginTop: 2, flexShrink: 0 }} />
            <span>{t("I agree to the DSP Connect", "Acepto los")} <a href={localePath("/terms", lang)} target="_blank">{t("client terms", "términos para clientes")}</a> {t("and", "y la")} <a href={localePath("/refunds", lang)} target="_blank">{t("refund policy", "política de reembolsos")}</a>{t(".", " de DSP Connect.")}</span>
          </label>
        </>
      )}
      {kind === "agency" && (
        <div className="field">
          <label htmlFor="agency-spend">{t("Ad spend you manage each month", "Gasto publicitario que administra al mes")}</label>
          <select className="input" id="agency-spend" name="monthly_spend" defaultValue="Under $10,000">
            {SPEND.map(([v, es]) => <option key={v} value={v}>{lang === "es" ? es : v}</option>)}
          </select>
        </div>
      )}
      {error && <p className="note note-err" role="alert">{error}</p>}
      <button className="btn btn-ink" type="submit" disabled={state === "busy"}>
        {state === "busy" ? t("Sending…", "Enviando…") : cta}
      </button>
    </form>
  );
}
