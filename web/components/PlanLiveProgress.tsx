"use client";
import { useEffect, useState } from "react";
import { PLAN_BUDGET } from "@/lib/site";

/**
 * While the scorecard writes their ad plan (about 30 seconds), a live checklist that names their own website and area:
 * the current step pulses with a moving bar, finished steps tick off, and the last step holds until the plan is ready.
 * The steps follow what the planner really does, in order. Motion is switched off for people who ask for less motion.
 */
export default function PlanLiveProgress({ website, market, done, es }: { website: string; market: string; done: boolean; es: boolean }) {
  const host = website.replace(/^https?:\/\/(www\.)?/, "").replace(/\/.*$/, "") || (es ? "su sitio web" : "your website");
  const area = market || (es ? "su zona" : "your area");
  const budget = `$${PLAN_BUDGET.toLocaleString("en-US")}`;
  const steps = es
    ? [`Leyendo ${host}`, "Viendo qué vende y quién lo compra", `Ubicando a sus clientes en ${area}`, `Eligiendo canales y repartiendo ${budget}`, "Planeando sus anuncios de muestra", "Enviando su plan a su correo"]
    : [`Reading ${host}`, "Learning what you sell and who buys it", `Finding your customers in ${area}`, `Choosing your channels and splitting ${budget}`, "Planning your sample ads", "Sending your plan to your inbox"];
  const [i, setI] = useState(0);
  useEffect(() => {
    if (done) return;
    const t = setInterval(() => setI((x) => Math.min(x + 1, steps.length - 1)), 5000);
    return () => clearInterval(t);
  }, [done, steps.length]);
  const at = done ? steps.length : i;
  const pct = done ? 100 : Math.min(95, Math.round(((i + 0.5) / steps.length) * 100));

  return (
    <div className="plp stack g12" aria-live="polite">
      <style>{`
        .plp-track{height:8px;border-radius:99px;background:#E3E8F2;overflow:hidden;position:relative}
        .plp-fill{height:100%;border-radius:99px;background:linear-gradient(90deg,#1A14D4,#4F7BFF);transition:width .8s ease}
        .plp-shine{position:absolute;inset:0;background:linear-gradient(90deg,transparent,rgba(255,255,255,.7),transparent);width:40%;animation:plp-sweep 1.4s ease-in-out infinite}
        .plp-row{display:flex;align-items:center;gap:12px;font-size:15px;color:#8A94A6;transition:color .3s}
        .plp-row[data-on]{color:#0B1530;font-weight:600}
        .plp-row[data-done]{color:#0B1530}
        .plp-dot{flex:0 0 24px;height:24px;border-radius:50%;display:grid;place-items:center;border:2px solid #CBD3E1;font-size:13px;color:#fff}
        .plp-row[data-on] .plp-dot{border-color:#1A14D4;border-top-color:transparent;animation:plp-spin .8s linear infinite}
        .plp-row[data-done] .plp-dot{background:#0E8A5F;border-color:#0E8A5F;animation:plp-pop .35s ease-out}
        @keyframes plp-sweep{from{transform:translateX(-100%)}to{transform:translateX(250%)}}
        @keyframes plp-spin{to{transform:rotate(360deg)}}
        @keyframes plp-pop{0%{transform:scale(.4)}70%{transform:scale(1.15)}100%{transform:scale(1)}}
        @media (prefers-reduced-motion: reduce){.plp-shine,.plp-row[data-on] .plp-dot,.plp-row[data-done] .plp-dot{animation:none}.plp-fill{transition:none}}
      `}</style>
      <div className="plp-track" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}>
        <div className="plp-fill" style={{ width: `${pct}%` }} />
        {!done && <div className="plp-shine" />}
      </div>
      <ol style={{ listStyle: "none", padding: 0, margin: 0 }} className="stack g8">
        {steps.map((s, n) => (
          <li key={s} className="plp-row" data-on={n === at || undefined} data-done={n < at || undefined}>
            <span className="plp-dot" aria-hidden="true">{n < at ? "✓" : ""}</span>
            <span>{s}{n === at ? "…" : ""}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}
