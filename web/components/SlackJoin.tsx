"use client";
import { useState } from "react";
import { useLang } from "@/lib/useLang";
import { tr } from "@/lib/i18n";

/** On the setup page: joining the private Slack channel is one of the client's setup steps. The invitation is emailed
 *  automatically when they pay; this sends it again, and shows when they are in. */
export default function SlackJoin({ lead, email, invited, joined }: { lead: string; email: string; invited?: boolean; joined?: boolean }) {
  const lang = useLang(); const t = tr(lang);
  const [state, setState] = useState<"idle" | "busy" | "sent">("idle");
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
  if (joined) {
    return (
      <section id="slack" className="card stack g12" aria-labelledby="slack-h" style={{ maxWidth: 820, scrollMarginTop: 80 }}>
        <h2 id="slack-h" className="h3" style={{ fontSize: 19 }}>{t("Your Slack channel", "Su canal de Slack")}</h2>
        <p className="note note-ok" role="status">{t("You are in. Every update is posted there as it happens, and Sol answers there at any hour.", "Ya está dentro. Ahí publicamos cada avance en el momento, y Sol responde ahí a cualquier hora.")}</p>
      </section>
    );
  }
  return (
    <section id="slack" className="card stack g12" aria-labelledby="slack-h" style={{ maxWidth: 820, scrollMarginTop: 80 }}>
      <h2 id="slack-h" className="h3" style={{ fontSize: 19 }}>{t("Join your private Slack channel", "Únase a su canal privado de Slack")}</h2>
      <p className="p" style={{ fontSize: 14 }}>{t("This is where setup happens with you. We post every update as it happens: each setup step, the day you go live, your weekly summary and where your budget stands. Sol walks you through anything we need from you there, one small step at a time, and you can ask anything, any hour. Slack is free to use.", "Aquí es donde hacemos la configuración con usted. Publicamos cada avance en el momento: cada paso de la configuración, el día en que sale al aire, su resumen semanal y cómo va su presupuesto. Ahí Sol le guía en lo que necesitemos de usted, un paso pequeño a la vez, y puede preguntar lo que quiera, a cualquier hora. Slack es gratis.")}</p>
      {(invited || state === "sent") && <p className="note note-ok" role="status">{state === "sent" ? t(`Invitation sent again to ${email}.`, `Invitación enviada de nuevo a ${email}.`) : t(`We emailed your invitation to ${email}.`, `Enviamos su invitación a ${email}.`)} {t("Open the email from Slack and accept it. Check your spam folder if you do not see it.", "Abra el correo de Slack y acéptela. Revise su carpeta de spam si no la ve.")}</p>}
      <div style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
        <button type="button" className="btn btn-line" disabled={state === "busy"} onClick={go}>{state === "busy" ? t("Sending…", "Enviando…") : invited || state === "sent" ? t("Send it again", "Enviarla de nuevo") : t("Send my Slack invitation", "Enviar mi invitación de Slack")}</button>
        <span className="small">{t(`It goes to ${email}.`, `Se envía a ${email}.`)}</span>
      </div>
      {error && <p className="note note-err" role="alert">{error}</p>}
    </section>
  );
}
