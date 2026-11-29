"use client";
import { useState } from "react";
import { useLang } from "@/lib/useLang";
import { tr } from "@/lib/i18n";

/** On the setup page: a paying client asks for their private Slack channel with our team. Optional; email and chat stay as they are. */
export default function SlackJoin({ lead, email, invited }: { lead: string; email: string; invited?: boolean }) {
  const lang = useLang(); const t = tr(lang);
  const [state, setState] = useState<"idle" | "busy" | "sent">(invited ? "sent" : "idle");
  const [error, setError] = useState("");
  async function go() {
    setError(""); setState("busy");
    try {
      const res = await fetch("/api/client/slack", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ lead, lang }) });
      const out = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(out.error || t("Something went wrong. Please try again.", "Algo salió mal. Inténtelo de nuevo."));
      setState("sent");
    } catch (err) { setError(err instanceof Error ? err.message : t("Something went wrong. Please try again.", "Algo salió mal. Inténtelo de nuevo.")); setState("idle"); }
  }
  return (
    <section className="card stack g12" aria-labelledby="slack-h" style={{ maxWidth: 820 }}>
      <h2 id="slack-h" className="h3" style={{ fontSize: 19 }}>{t("Prefer Slack? Get a private channel with our team", "¿Prefiere Slack? Tenga un canal privado con nuestro equipo")}</h2>
      <p className="p" style={{ fontSize: 14 }}>{t("We post every update there as it happens: each setup step, the day you go live, your weekly summary and where your budget stands. You can ask anything, any hour. It is optional; email and this page keep working the same.", "Ahí publicamos cada avance en el momento: cada paso de la configuración, el día en que sale al aire, su resumen semanal y cómo va su presupuesto. Puede preguntar lo que quiera, a cualquier hora. Es opcional; el correo y esta página siguen funcionando igual.")}</p>
      {state === "sent"
        ? <p className="note note-ok" role="status">{t(`Invitation sent to ${email}. Open the email from Slack and accept it; you can use your own Slack or a free one.`, `Invitación enviada a ${email}. Abra el correo de Slack y acéptela; puede usar su propio Slack o uno gratis.`)}</p>
        : <div style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
            <button type="button" className="btn btn-line" disabled={state === "busy"} onClick={go}>{state === "busy" ? t("Sending…", "Enviando…") : t("Send my Slack invitation", "Enviar mi invitación de Slack")}</button>
            <span className="small">{t(`It goes to ${email}.`, `Se envía a ${email}.`)}</span>
          </div>}
      {error && <p className="note note-err" role="alert">{error}</p>}
    </section>
  );
}
