"use client";
import { useEffect, useState } from "react";
import { useLang } from "@/lib/useLang";
import { localePath, tr } from "@/lib/i18n";
import { readProfile, saveProfile } from "@/lib/profile";
import { MIN_CREDIT, QUESTIONS } from "@/lib/survey";
import { CREDIT_PCT } from "@/lib/site";

/**
 * The three-question Small Business Advertising Survey. On finishing, the person's details are remembered in this
 * browser and they go straight on to the ad planner with their website filled in. The planner asks for the same
 * email, which is what carries the credit into their account.
 */
export default function SurveyForm() {
  const lang = useLang(); const t = tr(lang); const es = lang === "es";
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState<{ website: string } | null>(null);
  const [pre, setPre] = useState<Record<string, string>>({});
  useEffect(() => {
    const q = new URLSearchParams(location.search);
    const code = q.get("p");
    if (code && /^[A-Za-z0-9]{4,20}$/.test(code)) { try { sessionStorage.setItem("partner_code", code.toUpperCase()); } catch {} }
    const p = readProfile();
    Promise.resolve().then(() => setPre({ email: p.email || "", business: p.business || "", website: q.get("website") || p.website || "" }));
  }, []);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(""); setBusy(true);
    const d = Object.fromEntries(new FormData(e.currentTarget).entries()) as Record<string, string>;
    let partner_code = "";
    try { partner_code = sessionStorage.getItem("partner_code") || ""; } catch {}
    try {
      const res = await fetch("/api/survey", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...d, consent: d.consent === "on", partner_code, lang }),
      });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(j.error || t("Something went wrong. Please try again.", "Algo salió mal. Inténtelo de nuevo."));
      saveProfile({ email: d.email, business: d.business, website: d.website });
      setDone({ website: d.website });
    } catch (err) {
      setError(err instanceof Error ? err.message : t("Something went wrong. Please try again.", "Algo salió mal. Inténtelo de nuevo."));
    } finally { setBusy(false); }
  }

  if (done) {
    const q = new URLSearchParams({ survey: "1", ...(done.website ? { website: done.website } : {}) });
    return (
      <div className="card stack g16" role="status">
        <div className="eyebrow">{t("Thank you", "Gracias")}</div>
        <h2 className="h2">{t("Your free ad credit is saved to your email.", "Su crédito gratis de publicidad quedó guardado con su correo.")}</h2>
        <p className="p">{t(
          `Open your DSP Connect account with the same email within 90 days and you get ${CREDIT_PCT}% of your ad budget as free advertising: $${MIN_CREDIT} on the minimum, more on larger budgets.`,
          `Abra su cuenta de DSP Connect con el mismo correo dentro de 90 días y recibe el ${CREDIT_PCT}% de su presupuesto de anuncios en publicidad gratis: $${MIN_CREDIT} sobre el mínimo, más con presupuestos mayores.`)}</p>
        <p className="p">{t("Next, get your free ad plan and sample ads for your business. Your website is already filled in.", "Ahora reciba su plan de anuncios y anuncios de muestra gratis para su negocio. Su sitio web ya está escrito.")}</p>
        <a className="btn btn-blue" href={`${localePath("/planner", lang)}?${q}`}>{t("Get my free ad plan", "Obtener mi plan de anuncios gratis")}</a>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="stack g24" key={JSON.stringify(pre)}>
      {QUESTIONS.map((q, n) => (
        <fieldset key={q.id} className="stack g8" style={{ border: 0, padding: 0, margin: 0 }}>
          <legend className="h3" style={{ marginBottom: 8 }}><span className="mono" style={{ opacity: 0.6 }}>{n + 1}/{QUESTIONS.length} </span>{es ? q.es : q.en}</legend>
          {q.options.map(([en, sp]) => (
            <label key={en} className="choice" style={{ display: "flex", gap: 10, alignItems: "center", padding: "10px 12px", border: "1px solid var(--line, #DDE3EE)", borderRadius: 8, cursor: "pointer" }}>
              <input type="radio" name={q.id} value={en} required />
              <span>{es ? sp : en}</span>
            </label>
          ))}
        </fieldset>
      ))}
      <div className="grid cols-2" style={{ gap: 16 }}>
        <div className="field">
          <label htmlFor="sv-business">{t("Business name", "Nombre del negocio")}</label>
          <input className="input" id="sv-business" name="business" required autoComplete="organization" defaultValue={pre.business || ""} />
        </div>
        <div className="field">
          <label htmlFor="sv-website">{t("Your website", "Su sitio web")}</label>
          <input className="input" id="sv-website" name="website" inputMode="url" autoComplete="url" placeholder={t("yourbusiness.com", "sunegocio.com")} defaultValue={pre.website || ""} />
        </div>
      </div>
      <div className="field">
        <label htmlFor="sv-email">{t("Work email", "Correo de trabajo")}</label>
        <input className="input" id="sv-email" name="email" type="email" required autoComplete="email" placeholder={t("you@yourbusiness.com", "usted@sunegocio.com")} defaultValue={pre.email || ""} />
        <span className="small">{t("Your credit is saved to this email. Use the same one for your ad plan and your account.", "Su crédito se guarda con este correo. Use el mismo para su plan de anuncios y su cuenta.")}</span>
      </div>
      <label className="small" style={{ display: "flex", gap: 8, alignItems: "flex-start" }}>
        <input type="checkbox" name="consent" defaultChecked style={{ marginTop: 3 }} />
        <span>{t("Count my answers in DSP Connect's quarterly Small Business Advertising report. Answers are only ever shown as totals, never with your name, email or business.", "Incluir mis respuestas en el informe trimestral de publicidad para pequeñas empresas de DSP Connect. Las respuestas solo se muestran como totales, nunca con su nombre, correo o negocio.")}</span>
      </label>
      {error && <p className="note note-err" role="alert">{error}</p>}
      <button className="btn btn-blue" type="submit" disabled={busy}>{busy ? t("Saving…", "Guardando…") : t(`Submit and get my $${MIN_CREDIT}+ ad credit`, `Enviar y recibir mi crédito de $${MIN_CREDIT}+`)}</button>
    </form>
  );
}
