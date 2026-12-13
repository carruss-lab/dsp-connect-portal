"use client";
import { useEffect, useState } from "react";
import { useLang } from "@/lib/useLang";
import { tr } from "@/lib/i18n";
import { CREDIT_PCT } from "@/lib/site";

/** On the planner, after the survey: a reminder that the credit is tied to the same email. */
export default function SurveyCreditNote() {
  const t = tr(useLang());
  const [on, setOn] = useState(false);
  useEffect(() => { Promise.resolve().then(() => setOn(new URLSearchParams(location.search).get("survey") === "1")); }, []);
  if (!on) return null;
  return (
    <div className="wrap"><p className="note" role="status" style={{ marginBottom: 16 }}>
      {t(`Your scorecard credit is saved. You get ${CREDIT_PCT}% of your ad budget as free advertising when you open your account. Use the same email here and when you open your account.`,
        `Su crédito está guardado. Recibe el ${CREDIT_PCT}% de su presupuesto en publicidad gratis cuando abra su cuenta. Use el mismo correo aquí y al abrir su cuenta.`)}
    </p></div>
  );
}
