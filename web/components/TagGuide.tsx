"use client";
import { useCallback, useEffect, useState } from "react";
import { useLang } from "@/lib/useLang";
import { tr } from "@/lib/i18n";
import { GUIDES, guideText, type GuideKey } from "@/lib/tagGuide";

type Out = { website: string | null; snippet: string | null; hasTag: boolean; placed: boolean; seen: boolean; reachable: boolean; platform: string | null; guide: GuideKey; found: boolean; where: "page" | "tag_manager" | null };

/**
 * Sol's tag install guide on a paying client's setup page. Written for someone who has never touched their website's
 * code: it says up front that nothing here can break the site, shows one small step at a time for their own website
 * builder, and checks their site for them at the end. It only ever reads their public pages.
 */
export default function TagGuide({ lead, business, placedOn }: { lead: string; business: string; placedOn?: string | null }) {
  const lang = useLang(); const t = tr(lang);
  const [out, setOut] = useState<Out | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "checking" | "error">("loading");
  const [step, setStep] = useState(0);
  const [mode, setMode] = useState<"choose" | "me" | "them">("choose");
  const [copied, setCopied] = useState("");
  const [checked, setChecked] = useState(false);

  const ask = useCallback(async (fresh: boolean): Promise<Out | null> => {
    try {
      const res = await fetch("/api/client/tag", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ lead, lang, fresh }) });
      return res.ok ? ((await res.json()) as Out) : null;
    } catch { return null; }
  }, [lead, lang]);
  const show = (o: Out | null) => { if (o) { setOut(o); setState("ready"); } else setState("error"); };
  useEffect(() => {
    if (placedOn) return;
    let live = true;
    ask(false).then((o) => { if (live) show(o); });
    return () => { live = false; };
  }, [ask, placedOn]);

  const copy = async (text: string, what: string) => { try { await navigator.clipboard.writeText(text); setCopied(what); setTimeout(() => setCopied(""), 2500); } catch { setCopied(""); } };
  const box = (children: React.ReactNode) => (
    <section id="tag" className="card stack g16" aria-labelledby="tag-h" style={{ maxWidth: 820, scrollMarginTop: 80 }}>
      <div className="stack g8">
        <div className="eyebrow">{t("With Sol", "Con Sol")}</div>
        <h2 id="tag-h" className="h3" style={{ fontSize: 19 }}>{t("Your tracking tag", "Su etiqueta de seguimiento")}</h2>
      </div>
      {children}
    </section>
  );

  if (placedOn || out?.placed) return box(<p className="note note-ok" role="status">{t("Your tracking is in place and counting. There is nothing for you to do here.", "Su seguimiento está instalado y contando. No tiene nada que hacer aquí.")}</p>);
  if (state === "loading") return box(<p className="p" style={{ fontSize: 14 }} role="status">{t("Sol is looking at your website…", "Sol está revisando su sitio web…")}</p>);
  if (state === "error" || !out) return box(<p className="p" style={{ fontSize: 14 }}>{t("We could not load this right now. Ask Sol in the chat or in your Slack channel and we will walk you through it there.", "No pudimos cargar esto ahora. Pregúntele a Sol en el chat o en su canal de Slack y le guiamos por ahí.")}</p>);
  if (out.found || out.seen) return box(
    <p className="note note-ok" role="status">{t("I can see your tag on your website. You are good: there is nothing more for you to do. Our team is confirming that it counts, and you will see “Tracking placed” ticked above.", "Ya veo su etiqueta en su sitio web. Todo bien: no necesita hacer nada más. Nuestro equipo confirma que está contando, y verá marcado “Seguimiento instalado” arriba.")}</p>
  );

  const g = GUIDES[out.guide];
  const calm = (
    <p className="note" style={{ background: "var(--chip)", color: "var(--body)" }}>
      <b>{t("Nothing here can break your website.", "Nada de esto puede dañar su sitio web.")}</b> {t("The tag is one small piece of code that counts the visits and results your ads produce. It changes nothing your visitors see, and taking it out again undoes it completely.", "La etiqueta es un pequeño fragmento de código que cuenta las visitas y los resultados que producen sus anuncios. No cambia nada de lo que ven sus visitantes, y al quitarla todo queda como antes.")}
    </p>
  );
  if (!out.hasTag) return box(<>
    {calm}
    <p className="p" style={{ fontSize: 14 }}>{out.website
      ? (out.reachable && out.platform
        ? t(`We are preparing your tag now. I looked at ${out.website}: it is built with ${g.name.en === "your website" ? out.platform : g.name.en}, so when your tag is ready I will show you exactly where it goes, one small step at a time. We will tell you by email and in your Slack channel.`, `Estamos preparando su etiqueta. Revisé ${out.website}: está hecho con ${g.name.es === "su sitio web" ? out.platform : g.name.es}, así que cuando su etiqueta esté lista le muestro exactamente dónde va, un paso pequeño a la vez. Le avisamos por correo y en su canal de Slack.`)
        : t("We are preparing your tag now. When it is ready I will show you exactly where it goes, one small step at a time. We will tell you by email and in your Slack channel.", "Estamos preparando su etiqueta. Cuando esté lista le muestro exactamente dónde va, un paso pequeño a la vez. Le avisamos por correo y en su canal de Slack."))
      : t("Tell us your website address in your plan answers below, and we will prepare your tag for it.", "Indíquenos la dirección de su sitio web en las respuestas de su plan, más abajo, y preparamos su etiqueta.")}</p>
  </>);

  const snippet = out.snippet || "";
  const tagBox = (
    <div className="stack g8">
      <pre className="dm-code" style={{ margin: 0, whiteSpace: "pre-wrap", wordBreak: "break-all", maxHeight: 180, overflow: "auto" }} aria-label={t("Your tag", "Su etiqueta")}>{snippet}</pre>
      <div style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
        <button type="button" className="btn btn-line" onClick={() => copy(snippet, "tag")}>{copied === "tag" ? t("Copied", "Copiada") : t("Copy my tag", "Copiar mi etiqueta")}</button>
      </div>
    </div>
  );
  const check = async () => { setState("checking"); setChecked(false); show(await ask(true)); setChecked(true); };
  const checkRow = (
    <div className="stack g8">
      <div style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
        <button type="button" className="btn btn-blue" disabled={state === "checking"} onClick={check}>{state === "checking" ? t("Looking at your website…", "Revisando su sitio web…") : t("Check my website", "Revisar mi sitio web")}</button>
        <span className="small">{t("I only read your public pages. I never sign in to your website.", "Solo leo sus páginas públicas. Nunca inicio sesión en su sitio web.")}</span>
      </div>
      {checked && state === "ready" && !out.found && (
        <p className="note note-err" role="status">{out.reachable
          ? t("I do not see it yet. That is common and nothing is wrong with your website. Check that you saved (and published, if your builder asks), wait a minute, and try again. If it still does not show, tell Sol in your Slack channel and we will look with you.", "Todavía no la veo. Es común y no hay nada malo con su sitio web. Revise que guardó (y publicó, si su creador de sitios lo pide), espere un minuto e intente de nuevo. Si sigue sin aparecer, avísele a Sol en su canal de Slack y lo revisamos con usted.")
          : t("I could not open your website just now. Try again in a minute. If it keeps happening, tell Sol in your Slack channel.", "No pude abrir su sitio web en este momento. Intente de nuevo en un minuto. Si sigue pasando, avísele a Sol en su canal de Slack.")}</p>
      )}
    </div>
  );

  if (!g.selfServe) return box(<>{calm}<p className="p" style={{ fontSize: 14 }}>{g.intro[lang]}</p></>);

  if (mode === "choose") return box(<>
    {calm}
    <p className="p" style={{ fontSize: 14 }}>{g.intro[lang]}</p>
    <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
      <button type="button" className="btn btn-blue" onClick={() => { setMode("me"); setStep(0); }}>{t("Walk me through it", "Guíeme paso a paso")}</button>
      <button type="button" className="btn btn-line" onClick={() => setMode("them")}>{t("Someone else looks after my website", "Otra persona se encarga de mi sitio web")}</button>
    </div>
    <p className="small">{t("Would rather not touch it at all? Tell Sol in your Slack channel and our team will arrange it with you.", "¿Prefiere no tocar nada? Avísele a Sol en su canal de Slack y nuestro equipo lo coordina con usted.")}</p>
  </>);

  if (mode === "them") {
    const text = guideText(out.guide, lang, snippet, business);
    const subject = t(`Tracking tag for the ${business || "our"} website`, `Etiqueta de seguimiento para el sitio web de ${business || "nuestro negocio"}`);
    return box(<>
      <p className="p" style={{ fontSize: 14 }}>{t("Send them this. It has your tag and the steps for your website, and it takes them a few minutes. When they tell you it is on, come back and press “Check my website”.", "Envíeles esto. Incluye su etiqueta y los pasos para su sitio web, y les toma unos minutos. Cuando le avisen que ya está, vuelva y presione “Revisar mi sitio web”.")}</p>
      <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
        <a className="btn btn-blue" href={`mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(text)}`}>{t("Email it to my web person", "Enviarlo por correo")}</a>
        <button type="button" className="btn btn-line" onClick={() => copy(text, "all")}>{copied === "all" ? t("Copied", "Copiado") : t("Copy the message", "Copiar el mensaje")}</button>
      </div>
      {checkRow}
      <button type="button" className="dm-link" style={{ alignSelf: "flex-start" }} onClick={() => setMode("choose")}>{t("Back", "Volver")}</button>
    </>);
  }

  const last = step >= g.steps.length;
  const s = g.steps[Math.min(step, g.steps.length - 1)];
  return box(<>
    <p className="small">{g.undo[lang]}</p>
    {!last ? (
      <div className="stack g12">
        <div className="eyebrow">{t(`Step ${step + 1} of ${g.steps.length}`, `Paso ${step + 1} de ${g.steps.length}`)} · {g.name[lang]}</div>
        <h3 className="h3" style={{ fontSize: 17 }}>{s.title[lang]}</h3>
        <p className="p">{s.body[lang]}</p>
        {/paste|pegue|pega/i.test(s.title[lang] + s.body[lang]) && tagBox}
        <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
          <button type="button" className="btn btn-blue" onClick={() => setStep(step + 1)}>{step + 1 === g.steps.length ? t("Done, check my website", "Listo, revisar mi sitio web") : t("Done, next step", "Listo, siguiente paso")}</button>
          <button type="button" className="btn btn-line" onClick={() => (step === 0 ? setMode("choose") : setStep(step - 1))}>{t("Back", "Volver")}</button>
        </div>
      </div>
    ) : (
      <div className="stack g12">
        <h3 className="h3" style={{ fontSize: 17 }}>{t("Let me check it for you", "Déjeme revisarlo por usted")}</h3>
        <p className="p">{t("Press the button and I will look at your website and tell you whether I can see the tag.", "Presione el botón y reviso su sitio web para decirle si veo la etiqueta.")}</p>
        {checkRow}
        <button type="button" className="dm-link" style={{ alignSelf: "flex-start" }} onClick={() => setStep(g.steps.length - 1)}>{t("Back to the last step", "Volver al último paso")}</button>
      </div>
    )}
  </>);
}
