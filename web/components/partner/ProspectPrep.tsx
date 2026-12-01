"use client";
import { useState } from "react";
import { useLang } from "@/lib/useLang";
import { tr } from "@/lib/i18n";
import { channelName, type ChannelKey } from "@/lib/plan";

type Prep = {
  business: string; sells: string; customer: string; noticed: string[]; channels: { key: ChannelKey; why: string }[];
  opener: string; questions: string[]; points: string[]; objections: { q: string; a: string }[]; followup: { subject: string; body: string }; siteRead: boolean;
};

/** Sol's prospect prep in the partner portal: enter a prospect's website, get ready for the conversation. */
export default function ProspectPrep({ me, planLink, demoLink }: { me: string; planLink: string; demoLink: string }) {
  const lang = useLang(); const t = tr(lang);
  const [website, setWebsite] = useState("");
  const [state, setState] = useState<"idle" | "busy">("idle");
  const [error, setError] = useState("");
  const [out, setOut] = useState<{ website: string; prep: Prep } | null>(null);
  const [copied, setCopied] = useState(false);

  async function go(e: React.FormEvent) {
    e.preventDefault(); setError(""); setState("busy"); setCopied(false);
    try {
      const res = await fetch("/api/partner/prep", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ website, lang }) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || t("Something went wrong. Please try again.", "Algo salió mal. Inténtelo de nuevo."));
      setOut(data);
    } catch (err) { setError(err instanceof Error ? err.message : t("Something went wrong. Please try again.", "Algo salió mal. Inténtelo de nuevo.")); }
    setState("idle");
  }
  const p = out?.prep;
  const theirPlan = out ? `${planLink}&website=${encodeURIComponent(out.website)}` : planLink;
  const mail = p ? p.followup.body.replace(/\{plan_link\}/g, theirPlan).replace(/\{demo_link\}/g, demoLink).replace(/\{my_name\}/g, me) : "";
  const list = (items: string[]) => <ul className="stack g8" style={{ margin: 0, paddingLeft: 20 }}>{items.map((x) => <li key={x} className="p" style={{ fontSize: 14 }}>{x}</li>)}</ul>;

  return (
    <section className="card stack g16" aria-labelledby="prep-h" id="prep">
      <div className="stack g8">
        <div className="eyebrow">{t("With Sol", "Con Sol")}</div>
        <h2 id="prep-h" className="h3">{t("Prepare for a prospect", "Prepárese para un prospecto")}</h2>
        <p className="p">{t("Enter a business owner’s website before you talk to them. Sol reads it and gives you what the business does, what to ask, what to say, the objections to expect and a follow-up email in your name. It takes about 30 seconds. Nothing is sent to the owner.", "Escriba el sitio web de un dueño de negocio antes de hablar con él. Sol lo lee y le da qué hace el negocio, qué preguntar, qué decir, las objeciones que puede esperar y un correo de seguimiento a su nombre. Toma unos 30 segundos. No se le envía nada al dueño.")}</p>
      </div>
      <form onSubmit={go} style={{ display: "flex", gap: 12, flexWrap: "wrap", alignItems: "flex-end" }}>
        <div className="field" style={{ flex: "1 1 280px" }}>
          <label htmlFor="prep-web">{t("Their website", "Su sitio web")}</label>
          <input id="prep-web" className="input" inputMode="url" autoComplete="off" placeholder={t("theirbusiness.com", "sunegocio.com")} value={website} onChange={(e) => setWebsite(e.target.value)} required />
        </div>
        <button className="btn btn-blue" disabled={state === "busy"}>{state === "busy" ? t("Sol is reading their website…", "Sol está leyendo su sitio web…") : t("Prepare me", "Prepáreme")}</button>
      </form>
      {error && <p className="note note-err" role="alert">{error}</p>}
      {p && out && (
        <div className="stack g24" aria-live="polite">
          <div className="stack g8">
            <h3 className="h3" style={{ fontSize: 17 }}>{p.business}</h3>
            {(p.sells || p.customer) && <p className="p" style={{ fontSize: 14 }}>{[p.sells, p.customer].filter(Boolean).join(". ").replace(/\.\./g, ".")}</p>}
            {!p.siteRead && <p className="note" style={{ background: "#FFF6E5", color: "#7A4B00" }}>{t("Sol could not read this website, so this is general. Check the address, or use it as a starting point.", "Sol no pudo leer este sitio web, así que esto es general. Revise la dirección, o úselo como punto de partida.")}</p>}
          </div>
          {p.noticed.length > 0 && <div className="stack g8"><h4 className="label">{t("What Sol noticed on their website", "Lo que Sol notó en su sitio web")}</h4>{list(p.noticed)}</div>}
          <div className="stack g8"><h4 className="label">{t("How to open", "Cómo empezar")}</h4><p className="p" style={{ fontSize: 14 }}>{p.opener}</p></div>
          <div className="stack g8"><h4 className="label">{t("Ask before you explain", "Pregunte antes de explicar")}</h4>{list(p.questions)}</div>
          <div className="stack g8"><h4 className="label">{t("What fits this business", "Qué le conviene a este negocio")}</h4>
            <ul className="stack g8" style={{ margin: 0, paddingLeft: 20 }}>{p.channels.map((c) => <li key={c.key} className="p" style={{ fontSize: 14 }}><b>{channelName(c.key, lang)}:</b> {c.why}</li>)}</ul>
          </div>
          <div className="stack g8"><h4 className="label">{t("Talking points", "Puntos para la conversación")}</h4>{list(p.points)}</div>
          <div className="stack g8"><h4 className="label">{t("Objections to expect", "Objeciones que puede esperar")}</h4>
            {p.objections.map((o) => <details key={o.q} className="p" style={{ fontSize: 14 }}><summary style={{ cursor: "pointer", fontWeight: 600, minHeight: 28 }}>{o.q}</summary><p className="p" style={{ fontSize: 14, marginTop: 6 }}>{o.a}</p></details>)}
          </div>
          <div className="stack g8"><h4 className="label">{t("Your follow-up email", "Su correo de seguimiento")}</h4>
            <p className="small">{t("Subject", "Asunto")}: {p.followup.subject}</p>
            <pre className="dm-code" style={{ margin: 0, whiteSpace: "pre-wrap", fontFamily: "inherit" }}>{mail}</pre>
            <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
              <button type="button" className="btn btn-line" onClick={async () => { try { await navigator.clipboard.writeText(mail); setCopied(true); } catch { setCopied(false); } }}>{copied ? t("Copied", "Copiado") : t("Copy the email", "Copiar el correo")}</button>
              <a className="btn btn-line" href={`mailto:?subject=${encodeURIComponent(p.followup.subject)}&body=${encodeURIComponent(mail)}`}>{t("Open in my email", "Abrir en mi correo")}</a>
              <a className="btn btn-blue" href={theirPlan} target="_blank" rel="noopener">{t("Make their ad plan", "Crear su plan de anuncios")}</a>
            </div>
            <p className="small">{t("Send it yourself, one person at a time, to someone you have spoken with. Never promise results, and never suggest a bigger budget.", "Envíelo usted mismo, a una persona a la vez, a alguien con quien ya habló. Nunca prometa resultados ni sugiera un presupuesto mayor.")}</p>
          </div>
        </div>
      )}
    </section>
  );
}
