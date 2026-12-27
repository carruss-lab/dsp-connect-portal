"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { CHANNELS, GOAL_ES, GOAL_OPTIONS, RADIO_MIN, channelName, fitRadio, planBudget, split, type ChannelKey, type Plan, type PlanChannel } from "@/lib/plan";
import { useLang } from "@/lib/useLang";
import { tr } from "@/lib/i18n";

const KEYS = Object.keys(CHANNELS) as ChannelKey[];

/** Lets a paying client change the ad plan they made, before launch: the goal, the channels and how the budget is split, where and who, and what counts as a result. */
export default function PlanEditor({ lead, plan, edited }: { lead: string; plan: Plan; edited?: string | null }) {
  const lang = useLang(); const t = tr(lang); const es = lang === "es";
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [state, setState] = useState<"idle" | "busy" | "saved">("idle");
  const [error, setError] = useState("");
  const [goal, setGoal] = useState<string>(plan.goal);
  const [shares, setShares] = useState<Record<string, number>>(() => Object.fromEntries(KEYS.map((k) => [k, plan.channels.find((c) => c.key === k)?.share || 0])));
  const [locations, setLocations] = useState(plan.targeting.locations.join(", "));
  const [ages, setAges] = useState(plan.targeting.ages);
  const [action, setAction] = useState(plan.tracking.action);
  const [note, setNote] = useState(plan.clientNote || "");

  const budget = planBudget(plan);
  const on = KEYS.filter((k) => shares[k] > 0);
  const total = on.reduce((s, k) => s + shares[k], 0);
  const mix = split(fitRadio(on.map((k) => ({ key: k, share: shares[k] }) as PlanChannel), budget), budget);
  const usd = (k: ChannelKey) => mix.find((m) => m.key === k)?.usd || 0;
  const set = (k: string, v: number) => { setShares((s) => ({ ...s, [k]: Math.max(0, Math.min(100, Math.round(v) || 0)) })); setState("idle"); };

  async function save(e: React.FormEvent) {
    e.preventDefault(); setError("");
    if (!on.length) { setError(t("Choose at least one channel.", "Elija al menos un canal.")); return; }
    setState("busy");
    try {
      const res = await fetch("/api/client/plan", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ lead, lang, goal, channels: on.map((k) => ({ key: k, share: shares[k] })), locations, ages, action, note }) });
      const out = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(out.error || t("Something went wrong. Please try again.", "Algo salió mal. Inténtelo de nuevo."));
      setState("saved"); setOpen(false); router.refresh();
    } catch (err) { setError(err instanceof Error ? err.message : t("Something went wrong. Please try again.", "Algo salió mal. Inténtelo de nuevo.")); setState("idle"); }
  }

  if (!open)
    return (
      <div className="stack g8">
        {state === "saved" && <p className="note note-ok" role="status">{t("Saved. This is now the plan we build from, and our team has been told about the change.", "Guardado. Este es ahora el plan a partir del cual armamos, y nuestro equipo ya sabe del cambio.")}</p>}
        <div style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
          <button type="button" className="btn btn-line" onClick={() => { setOpen(true); setState("idle"); }}>{t("Change this plan", "Cambiar este plan")}</button>
          <span className="small">{edited ? t(`You last changed it on ${new Date(edited).toLocaleDateString("en-US", { month: "long", day: "numeric" })}. `, `Lo cambió por última vez el ${new Date(edited).toLocaleDateString("es-US", { month: "long", day: "numeric" })}. `) : ""}{t("You can change it any time before your ads go live.", "Puede cambiarlo cuando quiera antes de que sus anuncios salgan.")}</span>
        </div>
      </div>
    );

  return (
    <form onSubmit={save} className="card stack g24" style={{ maxWidth: 820 }} aria-label={t("Change your ad plan", "Cambiar su plan de anuncios")}>
      <div className="stack g8">
        <h3 className="h3" style={{ fontSize: 18 }}>{t("Change your ad plan", "Cambiar su plan de anuncios")}</h3>
        <p className="small">{t("Change what you like and save. We build from the saved plan, and our team is told about every change. Your sample ads stay as they are.", "Cambie lo que quiera y guarde. Armamos a partir del plan guardado, y nuestro equipo se entera de cada cambio. Sus anuncios de muestra quedan como están.")}</p>
      </div>

      <fieldset className="stack g8" style={{ border: 0, padding: 0, margin: 0 }}>
        <legend className="label" style={{ padding: 0, marginBottom: 6 }}>{t("Your main goal", "Su meta principal")}</legend>
        <div className="ticks">
          {GOAL_OPTIONS.map((g) => (
            <label key={g} style={{ display: "flex", alignItems: "center", gap: 8, minHeight: 44 }}>
              <input type="radio" name="goal" value={g} checked={goal === g} onChange={() => setGoal(g)} style={{ width: 20, height: 20 }} /> {es ? GOAL_ES[g] || g : g}
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset className="stack g8" style={{ border: 0, padding: 0, margin: 0 }}>
        <legend className="label" style={{ padding: 0, marginBottom: 6 }}>{t(`Channels, and how your $${budget.toLocaleString()} is split`, `Canales, y cómo se reparte su presupuesto de $${budget.toLocaleString()}`)}</legend>
        {KEYS.map((k) => (
          <div key={k} style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap", minHeight: 48, borderTop: "1px solid var(--line)", paddingTop: 8 }}>
            <label style={{ display: "flex", alignItems: "center", gap: 8, flex: "1 1 200px" }}>
              <input type="checkbox" checked={shares[k] > 0} onChange={(e) => set(k, e.target.checked ? 20 : 0)} style={{ width: 20, height: 20, flexShrink: 0 }} /> {channelName(k, lang)}
            </label>
            <label style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <input className="input mono" aria-label={t(`Percent of budget for ${channelName(k, lang)}`, `Porcentaje del presupuesto para ${channelName(k, lang)}`)} type="number" min={0} max={100} step={5} inputMode="numeric" value={shares[k] || ""} placeholder="0" onChange={(e) => set(k, Number(e.target.value))} style={{ width: 84 }} /> %
            </label>
            <span className="mono small" style={{ minWidth: 72, textAlign: "right" }}>{shares[k] > 0 ? `$${usd(k).toLocaleString()}` : ""}</span>
          </div>
        ))}
        {shares.radio > 0 && <p className="small">{t(`Local radio needs at least $${RADIO_MIN}, so we give it that much or more.`, `La radio local necesita al menos $${RADIO_MIN}, así que le damos eso o más.`)}</p>}
        {on.length > 0 && total !== 100 && <p className="small" role="status">{t(`These add up to ${total}%. We scale them to 100%; the dollar amounts shown are what each channel gets.`, `Esto suma ${total}%. Lo ajustamos a 100%; los montos en dólares que se muestran son lo que recibe cada canal.`)}</p>}
      </fieldset>

      <div className="field"><label htmlFor="pe-where">{t("Where your ads show", "Dónde salen sus anuncios")}</label><input id="pe-where" className="input" value={locations} onChange={(e) => setLocations(e.target.value)} /><span className="small">{t("Cities, ZIP codes or areas, separated by commas.", "Ciudades, códigos postales o zonas, separados por comas.")}</span></div>
      <div className="field"><label htmlFor="pe-ages">{t("Ages", "Edades")}</label><input id="pe-ages" className="input" value={ages} onChange={(e) => setAges(e.target.value)} /></div>
      <div className="field"><label htmlFor="pe-action">{t("What counts as a result", "Qué cuenta como resultado")}</label><input id="pe-action" className="input" value={action} onChange={(e) => setAction(e.target.value)} /><span className="small">{t("For example: a booked appointment, a phone call, a purchase.", "Por ejemplo: una cita agendada, una llamada, una compra.")}</span></div>
      <div className="field"><label htmlFor="pe-note">{t("Anything else to change", "Algo más que cambiar")} <span className="small">{t("(optional)", "(opcional)")}</span></label><textarea id="pe-note" className="input" value={note} onChange={(e) => setNote(e.target.value)} placeholder={t("Tell us in your own words and we will make the change.", "Díganoslo con sus palabras y hacemos el cambio.")} /></div>

      {error && <p className="note note-err" role="alert">{error}</p>}
      <div style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
        <button className="btn btn-ink" disabled={state === "busy"}>{state === "busy" ? t("Saving…", "Guardando…") : t("Save my plan", "Guardar mi plan")}</button>
        <button type="button" className="btn btn-line" onClick={() => setOpen(false)}>{t("Cancel", "Cancelar")}</button>
      </div>
    </form>
  );
}
