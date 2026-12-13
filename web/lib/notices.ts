import { agencyIntro, agencyOf } from "./agencyClient";
import { ensureSubjectChannel, inviteExternal, mirror, slackOn } from "./slack";
import { button, emailOn, esc, send, wrap } from "./email";
import { channelName } from "./plan";
import { ensureAttributes, syncPerson } from "./intercom";
import { refreshPayouts } from "./partnerStripe";
import { secretRpc } from "./server";
import { CHANNELS, planBudget, split, type Plan } from "./plan";
import { BUSINESS_ADDRESS, LEGAL_ENTITY, LOGIN_URL, MIN_BUDGET, PARTNERSTACK_AGENCY_URL, SETUP_DAYS, SHARE_PCT, siteOrigin } from "./site";

// The proactive side: emails to clients at each setup step, a weekly account summary,
// low-budget warnings, and a daily list for the team. Every message is recorded in the
// database first, so the same message is never sent twice, however often this runs.

type FeedLead = {
  intake_at?: string | null; plan_sent_at?: string | null; plan_approved_at?: string | null;
  /** They made a free ad plan (with sample ads) before paying. Their brief is that plan, confirmed: no second approval. */
  has_plan?: boolean;
  id: string; email: string; name: string | null; business: string | null; industry: string | null; market: string | null;
  amount_paid: number | null; paid_at: string; setup_due: string | null;
  step_account_at: string | null; step_tracking_at: string | null; step_ads_at: string | null; step_audience_at: string | null; live_at: string | null;
  partner_id: string | null; partner_name: string | null; partner_email: string | null; lang?: string; partner_lang?: string;
  spent_total: number; spent_7d: number; last_spend_day: string | null;
};
type Unpaid = { id: string; email: string; name: string | null; business: string | null; budget: number | null; lang?: string };
type Demo = { id: string; email: string; name: string | null; business: string | null; industry: string | null; market: string | null; days: number; lang?: string; plan?: { id: string; website: string; plan: Plan } | null };
type Agency = { id: string; email: string; name: string | null; business: string | null; days: number; lang?: string };
type Onboarding = {
  id: string; name: string; email: string; lang?: string; status: string; invite_token: string; payouts_ready: boolean; company_name: string | null; stripe_account_id?: string | null;
  days_approved: number; days_signed: number | null; days_trained: number | null; trained: boolean; clients: number;
};
type Member = { id: string; name: string; email: string; lang?: string; company: string | null; owner: string | null; days: number };
type Feed = { today: string; leads: FeedLead[]; members?: Member[]; unpaid?: Unpaid[]; demo?: Demo[]; agency?: Agency[]; partner_onboarding?: Onboarding[]; applications_waiting?: string[]; pending_commission: number; due_commission: number; partners_not_ready: string[] };
export type Report = { sent: string[]; failed: string[]; emailOn: boolean };

const TEAM = "00000000-0000-0000-0000-000000000000";
const STEPS: [keyof FeedLead, string, string][] = [
  ["step_account_at", "account", "Your account is created and your budget is loaded"],
  ["step_tracking_at", "tracking", "Tracking is in place on your website"],
  ["step_ads_at", "ads", "Your ads are reviewed and approved"],
  ["step_audience_at", "audience", "Your audience is built"],
];
const usd = (v: number) => "$" + Number(v).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const longDay = (iso: string) => new Date(iso.slice(0, 10) + "T12:00:00Z").toLocaleDateString("en-US", { month: "long", day: "numeric", timeZone: "UTC" });
const daysSince = (iso: string | null, today: string) => (iso ? Math.floor((Date.parse(today + "T23:59:59Z") - Date.parse(iso)) / 86400000) : Infinity);
const hi = (l: FeedLead) => `<p>Hello${l.name ? " " + esc(l.name.split(" ")[0]) : ""},</p>`;
const loginLine = () => (LOGIN_URL.startsWith("http") ? `<p>You can see your results at any time: <a href="${LOGIN_URL}">log in to your account</a>.</p>` : "");

/** Budget facts for one client, worked out from the spend we have on record. */
export function budget(l: FeedLead) {
  const paid = Number(l.amount_paid || 0), spent = Number(l.spent_total || 0), week = Number(l.spent_7d || 0);
  const left = Math.max(0, Math.round((paid - spent) * 100) / 100);
  const perDay = week / 7;
  const daysLeft = perDay > 0 ? Math.floor(left / perDay) : null;
  return { paid, spent, week, left, daysLeft, low: spent > 0 && paid > 0 && left <= paid * 0.25 };
}

async function deliver(r: Report, subject: string, type: "lead" | "partner" | "team", kind: string, to: string, title: string, html: string, lang: "en" | "es" = "en") {
  if (!emailOn() || !to) return;
  // An agency's client is never contacted: what was meant for them goes to the agency (and the agency's Slack channel).
  // If the agency is not on file yet, the update is held and tried again on the next run.
  let slackSubject = subject;
  if (type === "lead") {
    const a = await agencyOf(subject);
    if (a && to.toLowerCase() === a.client_email.toLowerCase()) {
      if (!a.agency) { r.failed.push(`HELD (agency client, agency ${a.key} not on file): ${title} → ${a.business || to}`); return; }
      to = a.agency.email; title = `[${a.business || "your client"}] ${title}`; html = agencyIntro(a) + html; slackSubject = a.agency.id;
    }
  }
  const id = await secretRpc<string | null>("notice_claim", { p_subject: subject, p_type: type, p_kind: kind, p_to: to, p_title: title });
  if (!id) return; // already sent, or being sent right now
  const out = await send(to, title, wrap(html, lang));
  await secretRpc("notice_result", { p_id: id, p_ok: out.ok, p_error: out.error || null });
  (out.ok ? r.sent : r.failed).push(`${title} → ${to}`);
  // The same message goes in their Slack channel (or the team's), so nobody has to open email to know.
  if (out.ok) await mirror(slackSubject, type, kind, to, title, html).catch((err) => console.error("slack mirror failed", kind, err));
}

function checklist(l: FeedLead) {
  const rows = STEPS.map(([k, , label]) => `<li style="margin:4px 0">${l[k] ? "✅" : "⬜"} ${esc(label)}${l[k] ? "" : " <span style=\"color:#5B6577\">(in progress)</span>"}</li>`).join("");
  return `<ul style="list-style:none;padding:0">${rows}</ul>`;
}

async function clientNotices(r: Report, l: FeedLead, today: string) {
  await partnerClientPaid(r, l, today);
  await clientExtras(r, l, today);
  if (l.lang === "es") return clientNoticesEs(r, l, today);
  const done = STEPS.filter(([k]) => l[k]).length;
  const due = l.setup_due ? `Your ads will be live by <b>${longDay(l.setup_due)}</b>.` : `Your ads will be live within ${SETUP_DAYS} days of your payment.`;

  // One email per setup step, sent when the team ticks it off. Old ticks are not mailed late.
  for (const [k, key, label] of STEPS) {
    if (!l[k] || l.live_at || daysSince(l[k] as string, today) > 3) continue;
    await deliver(r, l.id, "lead", `step_${key}`, l.email, `Setup update: ${label.toLowerCase().replace(/^your /, "your ")}`,
      hi(l) + `<p><b>${esc(label)}.</b> That is step ${done} of ${STEPS.length} done.</p>` + checklist(l) + `<p>${done < STEPS.length ? due : "All four steps are done. We are making final checks before your ads go live."}</p>` +
      `<p><a href="${origin()}/welcome?id=${l.id}">See your setup progress</a>. Questions? Reply to this email or use the chat on our website.</p>`);
  }
  if (l.live_at && daysSince(l.live_at, today) <= 3) {
    await deliver(r, l.id, "lead", "live", l.email, "Your ads are live",
      hi(l) + `<p><b>Your ads are now live.</b></p>` +
      `<p>What to expect:</p><ul><li>The first two weeks are a learning period. The system is finding the people most likely to respond, so results usually improve after it.</li>` +
      `<li>Every Monday we will email you a short summary of your budget and what, if anything, we recommend.</li>` +
      `<li>We will warn you before your budget runs low, so your ads do not stop without notice.</li></ul>` + loginLine() +
      `<p>Questions? Reply to this email or use the chat on our website.</p>`);
  }
  // A single reminder if we are still waiting on ads three days after payment.
  const paidDays = daysSince(l.paid_at, today);
  if (!l.live_at && !l.step_ads_at && !l.intake_at && paidDays >= 3 && paidDays <= 10) {
    await deliver(r, l.id, "lead", "need_ads", l.email, "Your campaign brief is the next step",
      hi(l) + `<p>To keep your launch on time, we need your campaign brief. It covers your goals, your customers, the campaigns you want, your ads and your website, so we build the right thing first time.</p>` +
      `<p><a href="${origin()}/welcome?id=${l.id}#brief">Fill in your campaign brief</a>. It takes about ten minutes.</p>` +
      `<p>Stuck on a question? Reply to this email or ask in the chat on your setup page. ${due}</p>`);
  }
  const b = budget(l);
  if (l.live_at && b.low) {
    await deliver(r, l.id, "lead", `low_budget_${Math.round(b.paid)}`, l.email, "Your ad budget is running low",
      hi(l) + `<p>You have <b>${usd(b.left)}</b> of your ${usd(b.paid)} ad budget left.` +
      (b.daysLeft !== null ? ` At your current pace that is about <b>${b.daysLeft} more day${b.daysLeft === 1 ? "" : "s"}</b> of advertising.` : "") + `</p>` +
      (b.left < FRESH_ADS_MIN ? `<p>${FRESH_EN}</p>` : "") +
      `<p>This is for your information. When the budget is used, your ads pause until you decide what to do next. Reply to this email if you have questions.</p>`);
  }
}


/** Fresh monthly ads are made only while the balance is at least this and ads are actively running (owner rule). */
const FRESH_ADS_MIN = 250;
const FRESH_EN = `Fresh monthly ads are made only while your balance is $${FRESH_ADS_MIN} or more and your ads are actively running. Below that, making new ads pauses; the ads you already have keep running until the budget is used.`;
const FRESH_ES = `Los anuncios nuevos de cada mes se hacen solo mientras su saldo sea de $${FRESH_ADS_MIN} o más y sus anuncios estén activos. Por debajo de eso, la creación de anuncios nuevos se pausa; los anuncios que ya tiene siguen activos hasta que se use el presupuesto.`;

/**
 * The follow-through between payment and the first weeks live, in the client's language: a second nudge for the
 * brief, the campaign plan (a reminder to approve it, a note when it's approved), a progress update at one week,
 * an honest note if launch runs late, and where their budget stands (the $250 line for fresh ads; budget used).
 */
async function clientExtras(r: Report, l: FeedLead, today: string) {
  const es = l.lang === "es", lang = es ? "es" as const : "en" as const;
  const T = (en: string, sp: string) => (es ? sp : en);
  const hello = es ? hola(l.name) : hi(l);
  const page = `${origin()}${es ? "/es" : ""}/welcome?id=${l.id}`;
  const day = es ? longDayEs : longDay;
  const help = T("Questions? Reply to this email or use the chat on your setup page.", "¿Preguntas? Responda a este correo o use el chat de su página de configuración; le atendemos en español.");
  const paidDays = daysSince(l.paid_at, today);
  const list = es ? checklistEs(l) : checklist(l);
  const due = l.setup_due ? T(`Your ads are due live by <b>${day(l.setup_due)}</b>.`, `Sus anuncios deben estar activos a más tardar el <b>${day(l.setup_due)}</b>.`) : "";

  if (!l.live_at) {
    if (l.has_plan && !l.intake_at && !l.step_ads_at && paidDays >= 3 && paidDays <= 10) {
      await deliver(r, l.id, "lead", "need_ads", l.email, T("Confirm your ad plan so we can build it", "Confirme su plan de anuncios para que lo armemos"),
        hello + T(`<p>You already did the hard part: the ad plan you made from your website, with your sample ads. Your setup page has it ready, with the answers filled in from it.</p><p>Check them, change anything you like, and send. It takes about three minutes, and it is your go-ahead for us to build the campaign. ${due}</p>`,
          `<p>Usted ya hizo lo más difícil: el plan de anuncios que hizo a partir de su sitio web, con sus anuncios de muestra. Su página de configuración ya lo tiene listo, con las respuestas llenas a partir de él.</p><p>Revíselas, cambie lo que quiera y envíe. Toma unos tres minutos, y es su visto bueno para que armemos la campaña. ${due}</p>`) +
        button(`${page}#brief`, T("Review and confirm your plan", "Revisar y confirmar su plan")) + `<p>${help}</p>`, lang);
    }
    // The brief is still missing a week in: one more nudge, saying plainly that the launch date depends on it.
    if (!l.intake_at && !l.step_ads_at && paidDays >= 10 && paidDays <= 12) {
      await deliver(r, l.id, "lead", "need_brief_2", l.email, T("We still need your campaign brief to launch on time", "Todavía necesitamos el resumen de su campaña para lanzar a tiempo"),
        hello + (l.has_plan ? T(`<p>Your ad plan is still waiting for your confirmation, and it is the one thing your launch is waiting on. The answers are already filled in from the plan you made; check them and send. ${due}</p>`,
          `<p>Su plan de anuncios sigue esperando su confirmación, y es lo único que su lanzamiento está esperando. Las respuestas ya están llenas a partir del plan que hizo; revíselas y envíe. ${due}</p>`)
        : T(`<p>We have not received your campaign brief yet, and it is the one thing your launch is waiting on. Without it we cannot write your campaign plan or prepare your ads. ${due}</p>`,
          `<p>Todavía no recibimos el resumen de su campaña, y es lo único que su lanzamiento está esperando. Sin él no podemos escribir el plan de su campaña ni preparar sus anuncios. ${due}</p>`)) +
        button(`${page}#brief`, T("Fill in your campaign brief", "Llenar el resumen de su campaña")) +
        T(`<p>It takes about ten minutes and only a few answers are required. If a question is holding you up, reply with what you have and we will fill in the rest with you.</p>`,
          `<p>Toma unos diez minutos y solo algunas respuestas son obligatorias. Si alguna pregunta lo detiene, responda con lo que tenga y completamos el resto con usted.</p>`), lang);
    }
    // We sent the campaign plan and have not heard back.
    const sent = daysSince(l.plan_sent_at || null, today);
    if (l.plan_sent_at && !l.plan_approved_at && sent >= 2 && sent <= 6) {
      await deliver(r, l.id, "lead", "plan_reminder", l.email, T("Your campaign plan is waiting for your approval", "El plan de su campaña espera su aprobación"),
        hello + T(`<p>We emailed you your campaign plan on ${day(l.plan_sent_at)}. We build your campaign once you approve it, so your launch is waiting on your reply.</p><p>Reply to that email (or this one) with "approved", or tell us what to change. ${due}</p>`,
          `<p>Le enviamos el plan de su campaña el ${day(l.plan_sent_at)}. Armamos su campaña cuando usted lo aprueba, así que su lanzamiento espera su respuesta.</p><p>Responda a ese correo (o a este) con "aprobado", o díganos qué cambiar. ${due}</p>`) +
        `<p>${help}</p>`, lang);
    }
    if (l.plan_approved_at && daysSince(l.plan_approved_at, today) <= 3) {
      await deliver(r, l.id, "lead", "plan_approved", l.email, T("Campaign plan approved: we are building it now", "Plan de campaña aprobado: ya lo estamos armando"),
        hello + T(`<p>Thank you. Your campaign plan is approved and we are building your campaign from it now.</p>`, `<p>Gracias. El plan de su campaña está aprobado y ya estamos armando su campaña a partir de él.</p>`) + list +
        `<p>${due} <a href="${page}">${T("See your setup progress", "Vea el avance de su configuración")}</a>.</p><p>${help}</p>`, lang);
    }
    // One week in: where things stand, and whether anything is waiting on them. Sent even when no step was ticked,
    // so nobody sits in silence between payment and launch.
    if (paidDays >= 7 && paidDays <= 9) {
      const waiting = !l.intake_at && !l.step_ads_at && l.has_plan ? T(`<p><b>Waiting on you:</b> your confirmation of the ad plan you made. <a href="${page}#brief">Review and confirm it here</a>; it takes about three minutes.</p>`, `<p><b>Esperando de su parte:</b> su confirmación del plan de anuncios que hizo. <a href="${page}#brief">Revíselo y confírmelo aquí</a>; toma unos tres minutos.</p>`)
        : !l.intake_at && !l.step_ads_at ? T(`<p><b>Waiting on you:</b> your campaign brief. <a href="${page}#brief">Fill it in here</a>.</p>`, `<p><b>Esperando de su parte:</b> el resumen de su campaña. <a href="${page}#brief">Llénelo aquí</a>.</p>`)
        : l.plan_sent_at && !l.plan_approved_at ? T(`<p><b>Waiting on you:</b> your approval of the campaign plan we emailed on ${day(l.plan_sent_at)}. Reply "approved" or tell us what to change.</p>`, `<p><b>Esperando de su parte:</b> su aprobación del plan de campaña que le enviamos el ${day(l.plan_sent_at)}. Responda "aprobado" o díganos qué cambiar.</p>`)
        : T(`<p><b>Nothing is waiting on you right now.</b> We are working through the steps below.</p>`, `<p><b>No hay nada pendiente de su parte por ahora.</b> Estamos avanzando con los pasos de abajo.</p>`);
      await deliver(r, l.id, "lead", "setup_week1", l.email, T("Your setup, one week in", "Su configuración, a una semana"),
        hello + T(`<p>It has been a week since your payment. Here is where your setup stands.</p>`, `<p>Ha pasado una semana desde su pago. Así va su configuración.</p>`) + list + waiting +
        `<p>${due} <a href="${page}">${T("See your setup page", "Vea su página de configuración")}</a>.</p><p>${help}</p>`, lang);
    }
    // Past the date we promised: say so, once, with what is left.
    if (l.setup_due) {
      const late = Math.round((Date.parse(today) - Date.parse(l.setup_due)) / 86400000);
      if (late >= 1 && late <= 7) {
        const ours = !!l.intake_at && (!l.plan_sent_at || !!l.plan_approved_at);
        await deliver(r, l.id, "lead", "setup_late", l.email, T("Your launch is running late: where it stands", "Su lanzamiento va con retraso: así está"),
          hello + T(`<p>Your ads were due live by ${day(l.setup_due)} and they are not live yet. ${ours ? "That is on us, and we are sorry." : "We want to get you live as soon as we can."} Here is what is done and what is left.</p>`,
            `<p>Sus anuncios debían estar activos a más tardar el ${day(l.setup_due)} y todavía no lo están. ${ours ? "Eso es responsabilidad nuestra, y le pedimos una disculpa." : "Queremos activarlos lo antes posible."} Esto es lo que está listo y lo que falta.</p>`) + list +
          (!l.intake_at ? T(`<p><b>We still need your campaign brief.</b> <a href="${page}#brief">Fill it in here</a> and we can finish.</p>`, `<p><b>Todavía necesitamos el resumen de su campaña.</b> <a href="${page}#brief">Llénelo aquí</a> y podemos terminar.</p>`)
            : l.plan_sent_at && !l.plan_approved_at ? T(`<p><b>We still need your approval of the campaign plan</b> we emailed on ${day(l.plan_sent_at)}.</p>`, `<p><b>Todavía necesitamos su aprobación del plan de campaña</b> que le enviamos el ${day(l.plan_sent_at)}.</p>`) : "") +
          T(`<p>Your ad budget is untouched until your ads start running. We will email you the moment you are live. Our <a href="${origin()}/refunds">refund policy</a> applies if you would rather not wait.</p>`,
            `<p>Su presupuesto publicitario no se toca hasta que sus anuncios empiecen a salir. Le escribiremos en cuanto estén activos. Nuestra <a href="${origin()}/es/refunds">política de reembolsos</a> aplica si prefiere no esperar.</p>`) + `<p>${help}</p>`, lang);
      }
    }
    return;
  }

  // Live: where the budget stands.
  const b = budget(l);
  if (b.paid <= 0 || b.spent <= 0) return;
  if (b.left <= 0.5) {
    await deliver(r, l.id, "lead", `budget_out_${Math.round(b.paid)}`, l.email, T("Your ad budget has been used: your ads are paused", "Su presupuesto publicitario se usó: sus anuncios están en pausa"),
      hello + T(`<p>Your ${usd(b.paid)} ad budget has been used, so your ads are paused. Nothing more is charged; you only ever spend what you have paid in.</p>` +
        `<p>Your account, tracking, audience and ads all stay in place. If you decide to continue, reply to this email or ask in the chat and we will send you a secure payment link; your ads start again once the new budget is loaded.</p><p>${FRESH_EN}</p>` +
        `<p>If you would like a summary of what your budget did before you decide, reply and ask. There is no deadline.</p>`,
        `<p>Su presupuesto publicitario de ${usd(b.paid)} ya se usó, así que sus anuncios están en pausa. No se cobra nada más; usted solo gasta lo que ha pagado.</p>` +
        `<p>Su cuenta, el seguimiento, la audiencia y los anuncios quedan como están. Si decide continuar, responda a este correo o pregunte en el chat y le enviamos un enlace de pago seguro; sus anuncios vuelven a salir cuando se cargue el nuevo presupuesto.</p><p>${FRESH_ES}</p>` +
        `<p>Si quiere un resumen de lo que hizo su presupuesto antes de decidir, responda y pídalo. No hay fecha límite.</p>`), lang);
  } else if (b.left < FRESH_ADS_MIN && !b.low) {
    await deliver(r, l.id, "lead", `budget_${FRESH_ADS_MIN}_${Math.round(b.paid)}`, l.email, T(`Your ad balance is below $${FRESH_ADS_MIN}`, `Su saldo publicitario está por debajo de $${FRESH_ADS_MIN}`),
      hello + T(`<p>You have <b>${usd(b.left)}</b> of your ${usd(b.paid)} ad budget left.` + (b.daysLeft !== null ? ` At your current pace that is about ${b.daysLeft} more day${b.daysLeft === 1 ? "" : "s"} of advertising.` : "") + `</p><p>${FRESH_EN}</p><p>This is for your information. Reply to this email if you have questions.</p>`,
        `<p>Le quedan <b>${usd(b.left)}</b> de su presupuesto publicitario de ${usd(b.paid)}.` + (b.daysLeft !== null ? ` Al ritmo actual, eso es aproximadamente ${b.daysLeft} día${b.daysLeft === 1 ? "" : "s"} más de publicidad.` : "") + `</p><p>${FRESH_ES}</p><p>Esto es solo para su información. Si tiene preguntas, responda a este correo.</p>`), lang);
  }
}

/** One reminder to a rep a Sales Partner added who has not started the training. */
async function memberReminder(r: Report, m: Member) {
  if (!BUSINESS_ADDRESS) return;
  const es = m.lang === "es";
  const portal = `${origin()}${es ? "/es" : ""}/partner`;
  const who = esc(m.owner || (es ? "Su gerente" : "Your manager")), co = esc(m.company || (es ? "su equipo" : "your team"));
  await deliver(r, m.id, "partner", "member_start", m.email, es ? "Su portal de ventas de DSP Connect está listo" : "Your DSP Connect sales portal is ready",
    (es ? hola(m.name) : `<p>Hello ${esc(m.name.split(" ")[0])},</p>`) +
    (es ? `<p>${who} lo agregó al equipo de <b>${co}</b> hace unos días, y su portal lo espera. Adentro tiene sus propios enlaces al planificador de anuncios gratis y a la demostración, un kit de ventas con correos listos y videos cortos de capacitación.</p>` +
        `<p>Una buena forma de empezar: vea el primer video (unos minutos) y luego haga un plan de anuncios gratis para un negocio que ya conozca, con su enlace.</p>` + button(portal, "Abrir su portal") +
        `<p>Inicie sesión con este correo; le enviamos un enlace de acceso. ¿Preguntas? Use el chat de su portal.</p>` +
        `<p style="color:#5B6577;font-size:12px;margin-top:28px">Es el único recordatorio que le enviaremos. ${esc(LEGAL_ENTITY)}, ${esc(BUSINESS_ADDRESS)}.</p>`
      : `<p>${who} added you to the <b>${co}</b> team a few days ago, and your portal is waiting. Inside are your own links to the free ad planner and the demo, a sales kit with ready-to-send emails, and short training videos.</p>` +
        `<p>A good way to start: watch the first video (a few minutes), then make a free ad plan for a business you already know, using your link.</p>` + button(portal, "Open your portal") +
        `<p>Sign in with this email address; we send you a sign-in link. Questions? Use the chat in your portal.</p>` +
        `<p style="color:#5B6577;font-size:12px;margin-top:28px">This is the only reminder we will send. ${esc(LEGAL_ENTITY)}, ${esc(BUSINESS_ADDRESS)}.</p>`), es ? "es" : "en");
}

/** Tells the Sales Partner, in their language, that a client they brought has paid. */
async function partnerClientPaid(r: Report, l: FeedLead, today: string) {
  if (!l.partner_id || !l.partner_email || daysSince(l.paid_at, today) > 3) return;
  if (l.partner_lang === "es") {
    const due = l.setup_due ? `Sus anuncios estarán activos a más tardar el <b>${longDayEs(l.setup_due)}</b>.` : `Sus anuncios estarán activos en ${SETUP_DAYS} días desde su pago.`;
    await deliver(r, l.id, "lead", "partner_client_paid", l.partner_email, `Nuevo cliente: ${l.business || "un cliente que usted presentó"} abrió una cuenta`,
      `<p>Hola${l.partner_name ? ", " + esc(l.partner_name.split(" ")[0]) : ""}:</p><p><b>${esc(l.business || "Un cliente que usted presentó")}</b> pagó y abrió una cuenta de DSP Connect. Se le acredita a usted.</p>` +
      `<p>Estamos configurando su cuenta ahora. ${due} Su comisión empieza cuando sus anuncios empiecen a invertir.</p>`, "es");
    return;
  }
  const due = l.setup_due ? `Their ads will be live by <b>${longDay(l.setup_due)}</b>.` : `Their ads will be live within ${SETUP_DAYS} days of their payment.`;
  await deliver(r, l.id, "lead", "partner_client_paid", l.partner_email, `New client: ${l.business || "a client you referred"} has opened an account`,
    `<p>Hello${l.partner_name ? " " + esc(l.partner_name.split(" ")[0]) : ""},</p><p><b>${esc(l.business || "A client you referred")}</b> has paid and opened a DSP Connect account. They are credited to you.</p>` +
    `<p>We are setting up their account now. ${due} Your commission starts when their ads start spending.</p>`);
}

// Recommendations never include adding money. They are about getting more from the budget already there.
function clientTips(l: FeedLead, today: string): string[] {
  const live = daysSince(l.live_at, today);
  const tips: string[] = [];
  if (live < 14) tips.push(`<b>Leave your ads as they are for now.</b> You are in the first two weeks, when the system is still learning who responds. Changes now reset that learning.`);
  if (live >= 14 && live < 21) tips.push(`<b>Check we are counting the right result.</b> Tell us what a good lead looks like for you (a call, a form, a booking), so we can aim your ads at more of them.`);
  if (live >= 42) tips.push(`<b>Send us fresh ads.</b> Your ads have run for six weeks. Response usually falls once the same people have seen the same ad many times.`);
  if (!tips.length) tips.push(`<b>No action needed this week.</b>`);
  return tips;
}

/** What a Sales Partner should raise with one of their clients, as a consultant would. Never about adding money. */
function partnerAdvice(l: FeedLead, today: string): string[] {
  const out: string[] = [];
  const who = esc(l.business || "the client");
  if (!l.live_at) {
    const left = l.setup_due ? Math.round((Date.parse(l.setup_due) - Date.parse(today)) / 86400000) : null;
    if (!l.step_ads_at) out.push(`Their ads are not approved yet. Ask ${who} for their images or video, logo and the web page people should land on. Missing ads are the most common reason a launch runs late.`);
    if (!l.step_tracking_at) out.push(`Tracking is not on their website yet. Find out who manages the site and introduce that person to us.`);
    if (left !== null && left <= 3) out.push(left < 0 ? `Their launch is ${-left} day${left === -1 ? "" : "s"} late. Call them today so they hear it from you first.` : `Their launch is due in ${left} day${left === 1 ? "" : "s"}. Check nothing is waiting on them.`);
    if (!out.length) out.push(`Setup is on track. Tell them what the first two weeks will look like, so early numbers do not worry them.`);
    return out;
  }
  const live = daysSince(l.live_at, today);
  const b = budget(l);
  if (live < 14) out.push(`They are in the two-week learning period. Set the expectation that results settle after it, and advise against changing ads or audience until then.`);
  if (b.week <= 0 && live >= 3) out.push(`No ad spend is on record for the last 7 days. Check in: their ads may be paused or waiting on approval.`);
  if (live >= 14 && live < 28) out.push(`Ask what counts as a good lead for them, and confirm that is what tracking is counting. Results can only be improved against the right target.`);
  if (live >= 28) out.push(`Book a results review. Walk through which ads and placements bring leads, and agree one change to test over the next two weeks.`);
  if (live >= 42) out.push(`Their ads have run for six weeks. Recommend fresh ads; response usually falls once the same people have seen the same ad many times.`);
  if (!out.length) out.push(`Nothing needs raising this week. A short check-in still helps the relationship.`);
  return out;
}

/** Monday brief for each Sales Partner: every client credited to them, with what to raise. */
async function partnerBriefs(r: Report, f: Feed) {
  const mine = new Map<string, FeedLead[]>();
  for (const l of f.leads) if (l.partner_id && l.partner_email) mine.set(l.partner_id, [...(mine.get(l.partner_id) || []), l]);
  for (const [pid, leads] of mine) {
    const first = leads[0];
    if (first.partner_lang === "es") { await partnerBriefEs(r, pid, leads, f.today); continue; }
    const blocks = leads.map((l) => {
      const b = budget(l);
      const state = l.live_at ? `Live since ${longDay(l.live_at)} · ${usd(b.week)} ad spend in the last 7 days` : `In setup · ${STEPS.filter(([k]) => l[k]).length} of ${STEPS.length} steps done${l.setup_due ? ` · due live ${longDay(l.setup_due)}` : ""}`;
      return `<p style="margin:20px 0 4px"><b>${esc(l.business || l.email)}</b><br><span style="color:#5B6577">${state}</span></p><ul>${partnerAdvice(l, f.today).map((t) => `<li style="margin:4px 0">${t}</li>`).join("")}</ul>`;
    }).join("");
    await deliver(r, pid, "partner", `brief_${f.today}`, first.partner_email!, `Your client brief: ${leads.length} account${leads.length === 1 ? "" : "s"}`,
      `<p>Hello${first.partner_name ? " " + esc(first.partner_name.split(" ")[0]) : ""},</p><p>Here is what to raise with each of your clients this week.</p>${blocks}` +
      `<p>Want help preparing for a client conversation? Use the chat on our website.</p>`);
    await syncPerson({ email: first.partner_email!, name: first.partner_name, role: "sales_partner", extra: { partner_stage: "active", partner_clients: leads.length } });
  }
}

// ─── Spanish ─────────────────────────────────────────────────────────────────────────────────────
// The same emails for people who use DSP Connect in Spanish: same timing, same rules, same caps
// (each uses the same notice kind as its English twin, so nobody ever gets both).

const STEPS_ES: Record<string, string> = {
  account: "Su cuenta está creada y su presupuesto está cargado",
  tracking: "El seguimiento está instalado en su sitio web",
  ads: "Sus anuncios están revisados y aprobados",
  audience: "Su audiencia está armada",
};
const longDayEs = (iso: string) => new Date(iso.slice(0, 10) + "T12:00:00Z").toLocaleDateString("es-US", { month: "long", day: "numeric", timeZone: "UTC" });
const hola = (name: string | null) => `<p>Hola${name ? ", " + esc(name.split(" ")[0]) : ""}:</p>`;
const loginLineEs = () => (LOGIN_URL.startsWith("http") ? `<p>Puede ver sus resultados en cualquier momento: <a href="${LOGIN_URL}">inicie sesión en su cuenta</a> (la plataforma está en inglés).</p>` : "");
const ask = "¿Preguntas? Responda a este correo o use el chat de nuestro sitio web; le atendemos en español.";

function checklistEs(l: FeedLead) {
  const rows = STEPS.map(([k, key]) => `<li style="margin:4px 0">${l[k] ? "✅" : "⬜"} ${esc(STEPS_ES[key])}${l[k] ? "" : " <span style=\"color:#5B6577\">(en proceso)</span>"}</li>`).join("");
  return `<ul style="list-style:none;padding:0">${rows}</ul>`;
}

async function clientNoticesEs(r: Report, l: FeedLead, today: string) {
  const done = STEPS.filter(([k]) => l[k]).length;
  const due = l.setup_due ? `Sus anuncios estarán activos a más tardar el <b>${longDayEs(l.setup_due)}</b>.` : `Sus anuncios estarán activos en ${SETUP_DAYS} días desde su pago.`;
  const page = `${origin()}/es/welcome?id=${l.id}`;
  for (const [k, key] of STEPS) {
    if (!l[k] || l.live_at || daysSince(l[k] as string, today) > 3) continue;
    const label = STEPS_ES[key];
    await deliver(r, l.id, "lead", `step_${key}`, l.email, `Avance de su configuración: ${label.charAt(0).toLowerCase() + label.slice(1)}`,
      hola(l.name) + `<p><b>${esc(label)}.</b> Ya van ${done} de ${STEPS.length} pasos.</p>` + checklistEs(l) + `<p>${done < STEPS.length ? due : "Los cuatro pasos están listos. Estamos haciendo las revisiones finales antes de activar sus anuncios."}</p>` +
      `<p><a href="${page}">Vea el avance de su configuración</a>. ${ask}</p>`, "es");
  }
  if (l.live_at && daysSince(l.live_at, today) <= 3) {
    await deliver(r, l.id, "lead", "live", l.email, "Sus anuncios están activos",
      hola(l.name) + `<p><b>Sus anuncios ya están activos.</b></p>` +
      `<p>Qué esperar:</p><ul><li>Las primeras dos semanas son un periodo de aprendizaje. El sistema está encontrando a las personas con más probabilidad de responder, así que los resultados suelen mejorar después.</li>` +
      `<li>Cada lunes le enviaremos un resumen corto de su presupuesto y de lo que, en su caso, le recomendamos.</li>` +
      `<li>Le avisaremos antes de que su presupuesto se esté acabando, para que sus anuncios no se detengan sin aviso.</li></ul>` + loginLineEs() +
      `<p>${ask}</p>`, "es");
  }
  const paidDays = daysSince(l.paid_at, today);
  if (!l.live_at && !l.step_ads_at && !l.intake_at && paidDays >= 3 && paidDays <= 10) {
    await deliver(r, l.id, "lead", "need_ads", l.email, "El resumen de su campaña es el siguiente paso",
      hola(l.name) + `<p>Para que su lanzamiento salga a tiempo, necesitamos el resumen de su campaña. Cubre sus objetivos, sus clientes, las campañas que quiere, sus anuncios y su sitio web, para crear lo correcto desde la primera vez.</p>` +
      `<p><a href="${page}#brief">Llene el resumen de su campaña</a>. Toma unos diez minutos.</p>` +
      `<p>¿Tiene dudas con alguna pregunta? Responda a este correo o pregunte en el chat de su página de configuración. ${due}</p>`, "es");
  }
  const b = budget(l);
  if (l.live_at && b.low) {
    await deliver(r, l.id, "lead", `low_budget_${Math.round(b.paid)}`, l.email, "Su presupuesto publicitario se está acabando",
      hola(l.name) + `<p>Le quedan <b>${usd(b.left)}</b> de su presupuesto publicitario de ${usd(b.paid)}.` +
      (b.daysLeft !== null ? ` Al ritmo actual, eso es aproximadamente <b>${b.daysLeft} día${b.daysLeft === 1 ? "" : "s"} más</b> de publicidad.` : "") + `</p>` +
      (b.left < FRESH_ADS_MIN ? `<p>${FRESH_ES}</p>` : "") +
      `<p>Esto es solo para su información. Cuando se use el presupuesto, sus anuncios se pausan hasta que decida qué hacer. Si tiene preguntas, responda a este correo.</p>`, "es");
  }
}

function clientTipsEs(l: FeedLead, today: string): string[] {
  const live = daysSince(l.live_at, today);
  const tips: string[] = [];
  if (live < 14) tips.push(`<b>Deje sus anuncios como están por ahora.</b> Está en las primeras dos semanas, cuando el sistema todavía está aprendiendo quién responde. Los cambios ahora reinician ese aprendizaje.`);
  if (live >= 14 && live < 21) tips.push(`<b>Confirme que estamos contando el resultado correcto.</b> Díganos cómo es un buen cliente potencial para usted (una llamada, un formulario, una cita), para dirigir sus anuncios a conseguir más.`);
  if (live >= 42) tips.push(`<b>Envíenos anuncios nuevos.</b> Sus anuncios llevan seis semanas. La respuesta suele bajar cuando las mismas personas han visto el mismo anuncio muchas veces.`);
  if (!tips.length) tips.push(`<b>No necesita hacer nada esta semana.</b>`);
  return tips;
}

async function weeklyEs(r: Report, l: FeedLead, today: string) {
  const b = budget(l);
  await deliver(r, l.id, "lead", `weekly_${today}`, l.email, `Su resumen semanal: ${usd(b.week)} invertidos, ${usd(b.left)} disponibles`,
    hola(l.name) + `<p>Así va su cuenta en los últimos 7 días.</p>` +
    `<table style="border-collapse:collapse"><tr><td style="padding:4px 16px 4px 0;color:#5B6577">Invertido en los últimos 7 días</td><td><b>${usd(b.week)}</b></td></tr>` +
    `<tr><td style="padding:4px 16px 4px 0;color:#5B6577">Invertido en total</td><td>${usd(b.spent)}</td></tr>` +
    `<tr><td style="padding:4px 16px 4px 0;color:#5B6577">Presupuesto disponible</td><td><b>${usd(b.left)}</b></td></tr>` +
    (b.daysLeft !== null ? `<tr><td style="padding:4px 16px 4px 0;color:#5B6577">Días restantes a este ritmo</td><td>Unos ${b.daysLeft}</td></tr>` : "") + `</table>` +
    `<p><b>Lo que le recomendamos</b></p><ul>${clientTipsEs(l, today).map((t) => `<li>${t}</li>`).join("")}</ul>` + loginLineEs() +
    `<p>${ask}</p>`, "es");
}

function partnerAdviceEs(l: FeedLead, today: string): string[] {
  const out: string[] = [];
  const who = esc(l.business || "el cliente");
  if (!l.live_at) {
    const left = l.setup_due ? Math.round((Date.parse(l.setup_due) - Date.parse(today)) / 86400000) : null;
    if (!l.step_ads_at) out.push(`Sus anuncios todavía no están aprobados. Pídale a ${who} sus imágenes o video, su logotipo y la página web a la que debe llegar la gente. La falta de anuncios es la razón más común de que un lanzamiento se retrase.`);
    if (!l.step_tracking_at) out.push(`El seguimiento todavía no está en su sitio web. Averigüe quién administra el sitio y preséntenos a esa persona.`);
    if (left !== null && left <= 3) out.push(left < 0 ? `Su lanzamiento lleva ${-left} día${left === -1 ? "" : "s"} de retraso. Llámele hoy para que se entere por usted primero.` : `Su lanzamiento vence en ${left} día${left === 1 ? "" : "s"}. Confirme que nada está esperando de su parte.`);
    if (!out.length) out.push(`La configuración va a tiempo. Explíquele cómo serán las primeras dos semanas, para que los primeros números no le preocupen.`);
    return out;
  }
  const live = daysSince(l.live_at, today);
  const b = budget(l);
  if (live < 14) out.push(`Está en el periodo de aprendizaje de dos semanas. Explíquele que los resultados se estabilizan después, y recomiéndele no cambiar anuncios ni audiencia hasta entonces.`);
  if (b.week <= 0 && live >= 3) out.push(`No hay gasto publicitario registrado en los últimos 7 días. Comuníquese: sus anuncios pueden estar pausados o esperando aprobación.`);
  if (live >= 14 && live < 28) out.push(`Pregúntele qué cuenta como un buen cliente potencial para él, y confirme que eso es lo que mide el seguimiento. Los resultados solo se pueden mejorar con el objetivo correcto.`);
  if (live >= 28) out.push(`Agende una revisión de resultados. Revisen qué anuncios y ubicaciones traen clientes potenciales, y acuerden un cambio para probar en las próximas dos semanas.`);
  if (live >= 42) out.push(`Sus anuncios llevan seis semanas. Recomiéndele anuncios nuevos; la respuesta suele bajar cuando las mismas personas han visto el mismo anuncio muchas veces.`);
  if (!out.length) out.push(`No hay nada que plantear esta semana. Una llamada corta de seguimiento siempre ayuda a la relación.`);
  return out;
}

async function partnerBriefEs(r: Report, pid: string, leads: FeedLead[], today: string) {
  const first = leads[0];
  const blocks = leads.map((l) => {
    const b = budget(l);
    const state = l.live_at ? `Activo desde el ${longDayEs(l.live_at)} · ${usd(b.week)} de gasto publicitario en los últimos 7 días` : `En configuración · ${STEPS.filter(([k]) => l[k]).length} de ${STEPS.length} pasos listos${l.setup_due ? ` · activo a más tardar el ${longDayEs(l.setup_due)}` : ""}`;
    return `<p style="margin:20px 0 4px"><b>${esc(l.business || l.email)}</b><br><span style="color:#5B6577">${state}</span></p><ul>${partnerAdviceEs(l, today).map((t) => `<li style="margin:4px 0">${t}</li>`).join("")}</ul>`;
  }).join("");
  await deliver(r, pid, "partner", `brief_${today}`, first.partner_email!, `Resumen de sus clientes: ${leads.length} cuenta${leads.length === 1 ? "" : "s"}`,
    hola(first.partner_name) + `<p>Esto es lo que conviene plantear con cada uno de sus clientes esta semana.</p>${blocks}` +
    `<p>¿Quiere ayuda para preparar una conversación con un cliente? Use el chat de su portal, en español.</p>`, "es");
  await syncPerson({ email: first.partner_email!, name: first.partner_name, role: "sales_partner", lang: "es", extra: { partner_stage: "active", partner_clients: leads.length } });
}

const footEs = (id: string, last: string, q = `id=${id}`) =>
  `<p style="color:#5B6577;font-size:12px;margin-top:28px">${last}${esc(LEGAL_ENTITY)}, ${esc(BUSINESS_ADDRESS)}. <a href="${origin()}/es/unsubscribe?${q}">Cancelar suscripción</a>.</p>`;

async function finishSignupEs(r: Report, u: Unpaid) {
  await deliver(r, u.id, "lead", "finish_signup", u.email, "Su cuenta de DSP Connect está a un paso de empezar",
    hola(u.name) + `<p>Empezó a abrir una cuenta de DSP Connect${u.business ? ` para ${esc(u.business)}` : ""} y se detuvo antes del pago. No se le ha cobrado nada.</p>` +
    `<p>Si quiere continuar, su configuración de ${SETUP_DAYS} días empieza el día en que se pague su presupuesto publicitario: <a href="${origin()}/es/open-account">termine de abrir su cuenta</a>.</p>` +
    `<p>Si primero tiene preguntas, pregúntele a Sol en el chat de nuestro sitio web (en español) o responda a este correo. Nuestra <a href="${origin()}/es/refunds">política de reembolsos</a> explica qué pasa si cambia de opinión más adelante.</p>` +
    footEs(u.id, "Este es el único recordatorio que le enviaremos. "), "es");
}

async function demoFollowUpsEs(r: Report, d: Demo, step: number) {
  const hello = hola(d.name);
  const foot = (last: boolean) => footEs(d.id, last ? "Este es el último correo que le enviaremos sobre su demostración. " : "");
  const where = d.market ? ` en ${esc(d.market)}` : " en su propia zona";
  if (d.plan?.plan) return planFollowUpsEs(r, d, step, hello, foot);
  if (step === 1) {
    await deliver(r, d.id, "lead", "demo_1", d.email, "Su demostración de DSP Connect está guardada",
      hello + `<p>Gracias por abrir la demostración de DSP Connect. Le muestra cómo podrían verse sus anuncios en TV por streaming, sitios web y apps${where}, antes de gastar nada.</p>` +
      `<p>Puede volver a ella cuando quiera: <a href="${origin()}/es/demo">abrir la demostración</a>.</p>` +
      `<p>Cuando esté listo, las cuentas empiezan con un presupuesto publicitario de $${MIN_BUDGET}. Nosotros hacemos la configuración y sus anuncios están activos en ${SETUP_DAYS} días. Sin cuota mensual de plataforma y sin contrato a largo plazo.</p>` +
      `<p>¿Tiene alguna pregunta antes? Responda a este correo, en español.</p>` + foot(false), "es");
  } else if (step === 2) {
    await deliver(r, d.id, "lead", "demo_2", d.email, `Qué pasa en los ${SETUP_DAYS} días después de empezar`,
      hello + `<p>Algunas personas preguntan qué pasa entre abrir una cuenta y ver sus anuncios en marcha. Aquí está, en orden:</p>` +
      `<ol><li>Se crea su cuenta y se carga su presupuesto publicitario.</li><li>Se coloca el seguimiento en su sitio web, para contar visitas y clientes potenciales.</li><li>Se revisan y aprueban sus anuncios.</li><li>Se arma su audiencia, para que los anuncios lleguen a las personas correctas${where}.</li></ol>` +
      `<p>Nosotros hacemos los cuatro pasos y le avisamos por correo al terminar cada uno. Su parte es un resumen corto de su campaña y aprobar el plan de campaña que le enviamos.</p>` +
      `<p>Antes de pagar puede leer nuestros <a href="${origin()}/es/terms">términos</a> y nuestra <a href="${origin()}/es/refunds">política de reembolsos</a>. Puede cancelar en cualquier momento.</p>` +
      `<p><a href="${origin()}/es/open-account">Abra su cuenta</a> cuando esté listo, o responda con una pregunta.</p>` + foot(false), "es");
  } else {
    await deliver(r, d.id, "lead", "demo_3", d.email, "¿Tiene preguntas sobre su demostración?",
      hello + `<p>Hace poco vio la demostración de DSP Connect. Si le quedaron dudas sobre si es para su negocio, pregunte en el chat de nuestro sitio web, a cualquier hora y en español, o responda a este correo.</p>` +
      `<p>La demostración muestra las mismas pantallas que usted recibe: el creador de campañas, los endpoints de SSP donde pueden aparecer sus anuncios y los reportes por app, sitio y dispositivo.</p>` +
      `<p>Si prefiere verla otra vez por su cuenta, <a href="${origin()}/es/demo">aquí está la demostración</a>${d.industry ? ` y hay ejemplos para su industria <a href="${origin()}/es/industries">aquí</a>` : ""}.</p>` + foot(true), "es");
  }
}

async function planFollowUpsEs(r: Report, d: Demo, step: number, hello: string, foot: (last: boolean) => string) {
  const p = d.plan!.plan, total = planBudget(p);
  const where = d.market ? ` en ${esc(d.market)}` : "";
  const link = `${origin()}/es/planner?plan=${d.plan!.id}`;
  const host = esc(d.plan!.website.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, ""));
  const mix = split(p.channels, total).map((c) => `<li>${esc(channelName(c.key, "es"))}: ${c.pct}% ($${c.usd.toLocaleString("en-US")}). ${esc(c.role)}</li>`).join("");
  const formats = [...new Set(p.channels.map((c) => CHANNELS[c.key].format))].join(", ");
  const open = `${origin()}/es/open-account?${new URLSearchParams({ plan: d.plan!.id, budget: String(total), formats, goals: `${p.goal}: ${p.learned.action}`, ...(d.industry ? { industry: d.industry } : {}), ...(d.market ? { market: d.market } : {}) })}`;
  if (step === 1) {
    await deliver(r, d.id, "lead", "demo_1", d.email, "Su plan de anuncios, y cómo verlo en acción",
      hello + `<p>Su plan de anuncios para <b>${host}</b> está guardado. Esta es la combinación de canales para su presupuesto inicial de $${total.toLocaleString("en-US")}:</p><ul>${mix}</ul>` +
      `<p>Para verlo en acción, <a href="${link}">abra su plan</a>, elija <b>Verlo en su cuenta de demostración</b> y luego <b>Crear esta campaña</b>. El creador de campañas se llena con su plan, para que vea exactamente lo que se publicaría.</p>` +
      `<p>¿Preguntas sobre alguna parte? Responda a este correo o pregunte en el chat de nuestro sitio web.</p>` + foot(false), "es");
  } else if (step === 2) {
    await deliver(r, d.id, "lead", "demo_2", d.email, "De su plan de anuncios a anuncios activos: qué sigue",
      hello + `<p>Si decide seguir adelante con su plan, esto es lo que pasa, en orden:</p>` +
      `<ol><li>Abre su cuenta con el plan incluido y paga su presupuesto inicial.</li><li>Su plan se convierte en el inicio del resumen de su campaña, así que hay menos que llenar.</li><li>Creamos su cuenta, colocamos el seguimiento en su sitio web, revisamos sus anuncios y armamos su audiencia${where}.</li><li>Sus anuncios se activan en ${SETUP_DAYS} días, y le avisamos por correo al terminar cada paso.</li></ol>` +
      `<p>¿Prefiere la versión corta? <a href="https://www.youtube.com/watch?v=kp4etkGzXOI">Este video de un minuto y medio</a> recorre un plan de principio a fin.</p>` +
      `<p>Sin cuota mensual de plataforma. Nuestra tarifa está incluida en el precio de sus anuncios. Sin contrato a largo plazo; nuestra <a href="${origin()}/es/refunds">política de reembolsos</a> explica qué pasa si cambia de opinión.</p>` +
      `<p><a href="${open}">Abra su cuenta con este plan</a> cuando esté listo. No hay prisa: su plan queda guardado.</p>` + foot(false), "es");
  } else {
    const qs = p.questions.length ? `<p>Antes de publicar nada, confirmaríamos algunas cosas con usted:</p><ul>${p.questions.map((q) => `<li>${esc(q)}</li>`).join("")}</ul><p>Si ya sabe las respuestas, solo responda a este correo con ellas.</p>` : "";
    await deliver(r, d.id, "lead", "demo_3", d.email, "¿Tiene preguntas sobre su plan de anuncios?",
      hello + `<p>Hace poco creó un plan de anuncios para <b>${host}</b>. Un plan es un punto de partida, y la mayoría de las personas tiene una o dos preguntas antes de actuar.</p>` + qs +
      `<p>También puede preguntar en el chat de nuestro sitio web, a cualquier hora. <a href="${link}">Aquí está su plan</a> cuando lo necesite.</p>` + foot(true), "es");
  }
}

async function agencyFollowUpsEs(r: Report, a: Agency, step: number) {
  const hello = hola(a.name);
  const foot = (last: boolean) => footEs(a.id, last ? "Este es el último correo que le enviaremos sobre su consulta. " : "");
  if (step === 1) {
    await deliver(r, a.id, "lead", "agency_1", a.email, "Su consulta de agencia en DSP Connect",
      hello + `<p>Gracias por preguntar por un acuerdo para agencias${a.business ? ` para ${esc(a.business)}` : ""}. En resumen: usted maneja la publicidad de sus clientes en TV por streaming, sitios web y apps en DSP Connect, sus clientes siguen siendo suyos y gana el ${SHARE_PCT}% del gasto publicitario que administra.</p>` +
      `<p>La forma más rápida de ver si le conviene es la <a href="${origin()}/es/demo?view=agency">demostración para agencias</a>: sus clientes, el gasto administrado y su parte, en las mismas pantallas que usan sus clientes.</p>` +
      `<p>¿Preguntas? Solo responda a este correo.</p>` + foot(false), "es");
  } else if (step === 2) {
    await deliver(r, a.id, "lead", "agency_2", a.email, "Cómo manejan las agencias a sus clientes en DSP Connect",
      hello + `<p>Así funciona en el día a día:</p>` +
      `<ol><li><b>Sus clientes siguen siendo suyos.</b> Nunca los contactamos, les facturamos ni les vendemos.</li><li><b>Una cuenta para todos.</b> Cada cliente tiene su propio acceso, con los permisos que usted elija.</li><li><b>Configuramos a cada cliente.</b> Cuenta, seguimiento, revisión de anuncios y audiencia, activos en ${SETUP_DAYS} días.</li><li><b>Gana el ${SHARE_PCT}% del gasto publicitario que administra,</b> además de lo que ya les cobra.</li></ol>` +
      `<p>¿Preguntas sobre el acuerdo? Responda a este correo o pregunte en el chat de nuestro sitio web.</p>` + foot(false), "es");
  } else if (step === 3) {
    await deliver(r, a.id, "lead", "agency_3", a.email, "Cómo unirse al programa para agencias de DSP Connect",
      hello + `<p>Si todavía no se ha unido, el programa para agencias es una solicitud corta: <a href="${PARTNERSTACK_AGENCY_URL}">solicítelo aquí</a>. Cuando lo aprueben recibe su propio enlace de agencia, y cada cliente que traiga con él se le acredita a usted.</p>` +
      `<p>Si no es el momento, no hay problema: <a href="${origin()}/es/agencies">los detalles quedan aquí</a> para cuando lo sea. Cualquier pregunta, responda a este correo.</p>` + foot(false), "es");
  } else if (step === 4) {
    await deliver(r, a.id, "lead", "agency_4", a.email, "Su primer cliente en DSP Connect: empiece con su plan de anuncios",
      hello + `<p>El primer cliente más fácil es uno que ya tiene. Este es el camino que siguen la mayoría de las agencias:</p>` +
      `<ol><li><b>Haga su plan de anuncios.</b> Escriba el sitio web del cliente en el <a href="${origin()}/es/planner">planificador de anuncios gratis</a>. En un minuto tiene una mezcla de canales para su presupuesto y anuncios de muestra diseñados con su marca: banners en seis tamaños y un comercial de 15 segundos para TV por streaming.</li>` +
      `<li><b>Lléveselo.</b> Usted llega con un plan y la creatividad, no con una presentación de lo que podría hacer.</li>` +
      `<li><b>Abra su cuenta y cárguela.</b> Cada cliente tiene su propia cuenta y su propio presupuesto publicitario, desde $${MIN_BUDGET}. Nosotros la configuramos, activa en ${SETUP_DAYS} días.</li>` +
      `<li><b>Usted gana el ${SHARE_PCT}% del gasto publicitario que administra,</b> mientras siga activo.</li></ol>` +
      `<p>¿Quiere probarlo primero con un prospecto real? Responda con su sitio web y le decimos qué revisaríamos.</p>` + foot(false), "es");
  } else {
    await deliver(r, a.id, "lead", "agency_5", a.email, "Cómo sumar clientes en DSP Connect",
      hello + `<p>Una última nota de nuestra parte. A las agencias que les va bien en DSP Connect lo tratan como una línea que agregan a cada cliente, no como algo de una sola vez:</p>` +
      `<ul><li><b>Un plan por cliente.</b> El <a href="${origin()}/es/planner">planificador</a> es gratis y sin límite, así que cada propuesta y cada renovación puede empezar con un plan y anuncios de muestra.</li>` +
      `<li><b>Cada cliente carga su propia cuenta.</b> Su parte crece con el gasto publicitario que administra, en todos ellos.</li>` +
      `<li><b>Nosotros hacemos la configuración cada vez.</b> Cuenta, seguimiento, revisión de anuncios y audiencia, así que sumar un cliente no le suma trabajo a su equipo.</li></ul>` +
      `<p>La <a href="${origin()}/es/demo?view=agency">demostración para agencias</a> muestra varios clientes bajo un solo acceso. Si está listo, <a href="${PARTNERSTACK_AGENCY_URL}">únase al programa para agencias</a>; si tiene preguntas, responda a este correo o pregunte en el chat, a cualquier hora.</p>` + foot(true), "es");
  }
}

async function partnerOnboardingEs(r: Report, p: Onboarding) {
  const portal = `${origin()}/es/partner`;
  const hello = hola(p.name);
  const foot = `<p style="color:#5B6577;font-size:12px;margin-top:28px">Recibe esto porque fue aprobado como Socio de Ventas Autorizado de DSP Connect. ${esc(LEGAL_ENTITY)}, ${esc(BUSINESS_ADDRESS)}. <a href="${origin()}/es/unsubscribe?partner=${p.id}">Cancelar estos recordatorios</a>.</p>`;
  const help = `<p>¿Preguntas? Use el chat de su portal o responda a este correo, en español.</p>`;
  const tools = `<ul><li><b>Su kit de ventas:</b> correos para prospectos con sus enlaces ya incluidos, un guion para la primera llamada y respuestas a preguntas comunes. <a href="${portal}#kit">Abrir su kit de ventas</a></li><li><b>Su hoja informativa:</b> una hoja de una página con su propio código QR, para imprimir o adjuntar como PDF.</li><li><b>Sus enlaces:</b> los enlaces a la demostración y a la cuenta que le acreditan clientes.</li><li><b>Ayuda:</b> el chat de su portal, donde Sol le ayuda a preparar una conversación con un cliente.</li></ul>`;
  if (p.days_signed === null) {
    const k = p.days_approved >= 6 && p.days_approved <= 8 ? "partner_sign_2" : p.days_approved >= 2 && p.days_approved <= 4 ? "partner_sign_1" : "";
    if (!k) return;
    await deliver(r, p.id, "partner", k, p.email, "Su Acuerdo de Socio de Ventas está listo para firmar",
      hello + `<p>Su inscripción como Socio de Ventas Autorizado de DSP Connect${p.company_name ? ` para ${esc(p.company_name)}` : ""} está abierta. El siguiente paso es leer y firmar su acuerdo en línea. Toma unos diez minutos, lo puede leer en español y puede firmar a su nombre o en nombre de su empresa. Después verifíquese con Stripe y queda aprobado automáticamente.</p>` +
      button(`${origin()}/es/partners/join/${p.invite_token}`, "Firmar su acuerdo") +
      `<p>En cuanto lo firme recibe su kit de ventas, su hoja informativa y sus propios enlaces para clientes. Sus enlaces le acreditan desde el momento en que Stripe lo verifique.</p>` + help + foot, "es");
    return;
  }
  const open: string[] = [];
  if (!p.payouts_ready) open.push(`<li><b>Verifíquese con Stripe y configure sus pagos.</b> Esto es lo que lo aprueba: en cuanto Stripe lo verifique, sus enlaces empiezan a acreditarle y la comisión puede llegar a su banco. <a href="${portal}#pay">Verificarse con Stripe</a></li>`);
  if (!p.trained) open.push(`<li><b>Termine la capacitación:</b> lecciones cortas sobre el producto, la demostración, la conversación y las reglas. <a href="${portal}#tr">Ir a la capacitación</a></li>`);
  if (open.length) {
    const k = p.days_signed >= 8 && p.days_signed <= 10 ? "partner_setup_2" : p.days_signed >= 3 && p.days_signed <= 5 ? "partner_setup_1" : "";
    if (!k) return;
    await deliver(r, p.id, "partner", k, p.email, open.length > 1 ? "Le faltan dos pasos antes de su primer cliente" : "Le falta un paso antes de su primer cliente",
      hello + `<p>Su acuerdo está firmado. Esto es lo que falta:</p><ul>${open.join("")}</ul>` +
      `<p>Sus herramientas ya están listas en su portal:</p>` + tools + button(portal, "Abrir su portal") + help + foot, "es");
    return;
  }
  if (p.clients === 0 && p.days_trained !== null && p.days_trained >= 14 && p.days_trained <= 20) {
    await deliver(r, p.id, "partner", "partner_first_client", p.email, "¿Listo para su primer cliente?",
      hello + `<p>Ya está completamente configurado, y todo lo que necesita para traer a su primer cliente está en su portal:</p>` + tools +
      `<p>Una forma sencilla de empezar: elija a tres dueños de negocio que ya conozca, envíeles el primer correo de su kit y muéstrele la demostración al primero que le responda.</p>` +
      button(`${portal}#kit`, "Abrir su kit de ventas") + help + foot, "es");
  }
  if (p.clients === 0 && p.days_trained !== null && p.days_trained >= 35 && p.days_trained <= 41) {
    await deliver(r, p.id, "partner", "partner_first_client_2", p.email, "Una forma más fácil de abrir la conversación: un plan de anuncios gratis",
      hello + `<p>Si todavía no ha presentado DSP Connect a nadie, pruebe esto: no venda nada. Haga un plan.</p>` +
      `<ol><li>Abra el planificador de anuncios desde su portal (con su enlace, para que el negocio quede a su nombre).</li>` +
      `<li>Escriba el sitio web de un negocio que ya conozca. En un minuto tiene su plan y anuncios de muestra hechos con su marca: banners y un comercial de 15 segundos.</li>` +
      `<li>Envíeselo con una línea: "Hice esto para su negocio. ¿Lo vemos juntos 10 minutos?"</li></ol>` +
      `<p>Un dueño que ve sus propios anuncios hace mejores preguntas que uno que oye una presentación.</p>` +
      button(portal, "Abrir su portal") + help + foot, "es");
  }
}

async function weekly(r: Report, l: FeedLead, today: string) {
  const b = budget(l);
  if (!l.live_at || b.week <= 0) return; // no spend on record for the week: the team is told instead
  if (l.lang === "es") return weeklyEs(r, l, today);
  const tips = clientTips(l, today);
  await deliver(r, l.id, "lead", `weekly_${today}`, l.email, `Your weekly summary: ${usd(b.week)} spent, ${usd(b.left)} left`,
    hi(l) + `<p>Here is your account for the last 7 days.</p>` +
    `<table style="border-collapse:collapse"><tr><td style="padding:4px 16px 4px 0;color:#5B6577">Spent in the last 7 days</td><td><b>${usd(b.week)}</b></td></tr>` +
    `<tr><td style="padding:4px 16px 4px 0;color:#5B6577">Spent in total</td><td>${usd(b.spent)}</td></tr>` +
    `<tr><td style="padding:4px 16px 4px 0;color:#5B6577">Budget left</td><td><b>${usd(b.left)}</b></td></tr>` +
    (b.daysLeft !== null ? `<tr><td style="padding:4px 16px 4px 0;color:#5B6577">Days left at this pace</td><td>About ${b.daysLeft}</td></tr>` : "") + `</table>` +
    `<p><b>What we recommend</b></p><ul>${tips.map((t) => `<li>${t}</li>`).join("")}</ul>` + loginLine() +
    `<p>Questions? Reply to this email or use the chat on our website.</p>`);
}

async function teamDigest(r: Report, f: Feed, extra: string[] = []) {
  const to = process.env.NOTIFY_EMAIL;
  if (!to) return;
  const lines: string[] = [];
  for (const l of f.leads) {
    const name = esc(l.business || l.email);
    if (!l.live_at && l.setup_due) {
      const left = Math.round((Date.parse(l.setup_due) - Date.parse(f.today)) / 86400000);
      if (left < 0) lines.push(`<b>LATE:</b> ${name} was due live ${-left} day${left === -1 ? "" : "s"} ago.`);
      const paidDays = daysSince(l.paid_at, f.today);
      if (!l.intake_at && !l.step_ads_at && paidDays >= 2) lines.push(l.has_plan ? `<b>Plan not confirmed:</b> ${name} paid ${paidDays} days ago, made their own ad plan before paying, and has not confirmed it yet. They have been reminded by email; a personal note may help.` : `<b>No campaign brief:</b> ${name} paid ${paidDays} days ago and has not sent their brief. They have been reminded by email; a personal note may help.`);
      if (l.intake_at && !l.plan_sent_at && !l.has_plan && daysSince(l.intake_at, f.today) >= 2) lines.push(`<b>Campaign plan to send:</b> ${name} sent their brief ${daysSince(l.intake_at, f.today)} days ago. Email their campaign plan, then tick "Campaign plan sent" in the back office.`);
      if (l.plan_sent_at && !l.plan_approved_at && daysSince(l.plan_sent_at, f.today) >= 3) lines.push(`<b>Plan not approved:</b> ${name} was sent their campaign plan ${daysSince(l.plan_sent_at, f.today)} days ago. When they approve, tick "Campaign plan approved".`);
      else if (left <= 3) lines.push(`<b>Due soon:</b> ${name} must be live in ${left} day${left === 1 ? "" : "s"}.`);
    }
    if (l.live_at) {
      const b = budget(l);
      if (b.spent > 0 && b.left <= 0.5) lines.push(`<b>Budget used:</b> ${name} has used their whole ad budget. They have been told their ads are paused and how to continue.`);
      else if (b.low) lines.push(`<b>Low budget:</b> ${name} has ${usd(b.left)} left${b.daysLeft !== null ? ` (about ${b.daysLeft} days)` : ""}.`);
      if (daysSince(l.live_at, f.today) >= 2 && daysSince(l.last_spend_day ? l.last_spend_day + "T00:00:00Z" : null, f.today) > 3) lines.push(`<b>No spend entered:</b> ${name} has no ad spend on record for the last 3 days.`);
    }
  }
  lines.push(...extra);
  if (Number(f.due_commission) > 0) lines.push(`<b>Approved commission not paid:</b> ${usd(f.due_commission)} is approved and due but was not sent. See the reasons above, or press Pay now in the back office.`);
  if ((f.applications_waiting || []).length) lines.push(`<b>Sales Partner applications to review:</b> ${(f.applications_waiting || []).map(esc).join(", ")}. Approve or decline them in the back office.`);
  for (const n of f.partners_not_ready || []) lines.push(`<b>Payout account missing:</b> ${esc(n)} has commission owed but has not finished Stripe payout setup.`);
  if (!lines.length) return;
  await deliver(r, TEAM, "team", `team_${f.today}`, to, `DSP Connect: ${lines.length} thing${lines.length === 1 ? "" : "s"} need attention today`,
    `<p>Today's list from the back office:</p><ul>${lines.map((x) => `<li style="margin:6px 0">${x}</li>`).join("")}</ul>`);
}

const origin = siteOrigin;

/** One reminder to someone who started opening an account and did not pay. Needs our mailing address, by law. */
async function finishSignup(r: Report, u: Unpaid) {
  if (!BUSINESS_ADDRESS) return;
  if (u.lang === "es") return finishSignupEs(r, u);
  await deliver(r, u.id, "lead", "finish_signup", u.email, "Your DSP Connect account is one step from starting",
    `<p>Hello${u.name ? " " + esc(u.name.split(" ")[0]) : ""},</p><p>You started opening a DSP Connect account${u.business ? ` for ${esc(u.business)}` : ""} and stopped before payment. Nothing has been charged.</p>` +
    `<p>If you would like to carry on, your ${SETUP_DAYS}-day setup starts the day your ad budget is paid: <a href="${origin()}/open-account">finish opening your account</a>.</p>` +
    `<p>If you have questions first, ask Sol in the chat on our website or reply to this email. Our <a href="${origin()}/refunds">refund policy</a> explains what happens if you change your mind later.</p>` +
    `<p style="color:#5B6577;font-size:12px;margin-top:28px">This is the only reminder we will send. ${esc(LEGAL_ENTITY)}, ${esc(BUSINESS_ADDRESS)}. <a href="${origin()}/unsubscribe?id=${u.id}">Unsubscribe</a>.</p>`);
}

/**
 * Three short emails to someone who opened the demo and has not started an account: the day after,
 * day 4 and day 10. They stop the moment the person starts an account, enquires as an agency, pays or
 * unsubscribes, and nobody gets more than these three. Needs our mailing address, by law.
 */
async function demoFollowUps(r: Report, d: Demo) {
  if (!BUSINESS_ADDRESS) return;
  const step = d.days >= 10 && d.days <= 15 ? 3 : d.days >= 4 && d.days <= 9 ? 2 : d.days >= 1 && d.days <= 3 ? 1 : 0;
  if (!step) return;
  if (d.lang === "es") return demoFollowUpsEs(r, d, step);
  const hello = `<p>Hello${d.name ? " " + esc(d.name.split(" ")[0]) : ""},</p>`;
  const foot = (last: boolean) => `<p style="color:#5B6577;font-size:12px;margin-top:28px">${last ? "This is the last email we will send about your demo. " : ""}${esc(LEGAL_ENTITY)}, ${esc(BUSINESS_ADDRESS)}. <a href="${origin()}/unsubscribe?id=${d.id}">Unsubscribe</a>.</p>`;
  const where = d.market ? ` in ${esc(d.market)}` : " in your own area";
  // Made an ad plan: the same three emails (same days, same cap, same kinds, so never more than three)
  // are about carrying out their plan instead of the demo in general.
  if (d.plan?.plan) return planFollowUps(r, d, step, hello, foot);
  if (step === 1) {
    await deliver(r, d.id, "lead", "demo_1", d.email, "Your DSP Connect demo is saved",
      hello + `<p>Thanks for opening the DSP Connect demo. It shows what your ads could look like on streaming TV, websites and apps${where}, before you spend anything.</p>` +
      `<p>You can go back to it any time: <a href="${origin()}/demo">open the demo</a>.</p>` +
      `<p>When you are ready, accounts start from a $${MIN_BUDGET} ad budget. We do the setup for you and your ads are live within ${SETUP_DAYS} days. No monthly platform fee, and no long-term contract.</p>` +
      `<p>Have a question first? Reply to this email.</p>` + foot(false));
  } else if (step === 2) {
    await deliver(r, d.id, "lead", "demo_2", d.email, `What happens in the ${SETUP_DAYS} days after you start`,
      hello + `<p>A few people ask what happens between opening an account and seeing their ads run. Here it is, in order:</p>` +
      `<ol><li>Your account is created and your ad budget is loaded.</li><li>Tracking is placed on your website, so visits and leads are counted.</li><li>Your ads are checked and approved.</li><li>Your audience is built, so the ads reach the right people${where}.</li></ol>` +
      `<p>We do all four for you, and you get an email as each one is finished. Your part is one short campaign brief, and approving the campaign plan we send you.</p>` +
      `<p>Before you pay you can read our <a href="${origin()}/terms">terms</a> and <a href="${origin()}/refunds">refund policy</a>. You can cancel at any time.</p>` +
      `<p><a href="${origin()}/open-account">Open your account</a> when you are ready, or reply with a question.</p>` + foot(false));
  } else {
    await deliver(r, d.id, "lead", "demo_3", d.email, "Any questions about your demo?",
      hello + `<p>You looked at the DSP Connect demo a little while ago. If it left you with questions about whether this fits your business, ask them in the chat on our website, any hour, or reply to this email.</p>` +
      `<p>The demo shows the same screens you get: the campaign builder, the SSP endpoints your ads can run on, and reporting by app, site and device.</p>` +
      `<p>If you would rather look again on your own, <a href="${origin()}/demo">the demo is here</a>${d.industry ? ` and there are examples for your industry <a href="${origin()}/industries">here</a>` : ""}.</p>` + foot(true));
  }
}

/** The demo follow-ups for someone who made an ad plan: help them act on it, never pressure. */
async function planFollowUps(r: Report, d: Demo, step: number, hello: string, foot: (last: boolean) => string) {
  const p = d.plan!.plan, budget = planBudget(p);
  const where = d.market ? ` in ${esc(d.market)}` : "";
  const link = `${origin()}/planner?plan=${d.plan!.id}`;
  const host = esc(d.plan!.website.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, ""));
  const mix = split(p.channels, budget).map((c) => `<li>${esc(CHANNELS[c.key].name)}: ${c.pct}% ($${c.usd.toLocaleString()}). ${esc(c.role)}</li>`).join("");
  const formats = [...new Set(p.channels.map((c) => CHANNELS[c.key].format))].join(", ");
  const open = `${origin()}/open-account?${new URLSearchParams({ plan: d.plan!.id, budget: String(budget), formats, goals: `${p.goal}: ${p.learned.action}`, ...(d.industry ? { industry: d.industry } : {}), ...(d.market ? { market: d.market } : {}) })}`;
  if (step === 1) {
    await deliver(r, d.id, "lead", "demo_1", d.email, "Your ad plan, and how to see it run",
      hello + `<p>Your ad plan for <b>${host}</b> is saved. Here is the channel mix for your $${budget.toLocaleString()} starting budget:</p><ul>${mix}</ul>` +
      `<p>To see it in action, <a href="${link}">open your plan</a>, choose <b>See it in your demo account</b>, then <b>Build this campaign</b>. The campaign builder fills in from your plan, so you can see exactly what would run.</p>` +
      `<p>Questions about any part of it? Reply to this email or ask in the chat on our website.</p>` + foot(false));
  } else if (step === 2) {
    await deliver(r, d.id, "lead", "demo_2", d.email, "From your ad plan to live ads: what happens next",
      hello + `<p>If you decide to go ahead with your plan, here is what happens, in order:</p>` +
      `<ol><li>You open your account with the plan attached and pay your starting budget.</li><li>Your plan becomes the start of your campaign brief, so there is less to fill in.</li><li>We create your account, place tracking on your website, review your ads and build your audience${where}.</li><li>Your ads go live within ${SETUP_DAYS} days, and you get an email as each step is finished.</li></ol>` +
      `<p>No monthly platform fee. Our fee is included in the price of your ads. No long-term contract; our <a href="${origin()}/refunds">refund policy</a> explains what happens if you change your mind.</p>` +
      `<p>Want the short version? <a href="https://www.youtube.com/watch?v=7nS9qKPk-xE">This one-minute video</a> walks through a plan from start to finish.</p>` +
      `<p><a href="${open}">Open your account with this plan</a> when you are ready. There is no rush: your plan stays saved.</p>` + foot(false));
  } else {
    const qs = p.questions.length ? `<p>Before anything runs, we would confirm a few things with you:</p><ul>${p.questions.map((q) => `<li>${esc(q)}</li>`).join("")}</ul><p>If you know the answers, just reply to this email with them.</p>` : "";
    await deliver(r, d.id, "lead", "demo_3", d.email, "Any questions about your ad plan?",
      hello + `<p>You made an ad plan for <b>${host}</b> a little while ago. A plan is a starting point, and most people have a question or two before acting on it.</p>` + qs +
      `<p>You can also ask in the chat on our website, any hour. <a href="${link}">Your plan is here</a> whenever you want it.</p>` + foot(true));
  }
}

/**
 * Three emails to someone who asked about an agency agreement and has not opened an account: day 2
 * (the team replies personally on day 1), day 6 and day 13. They stop when the person opens an account,
 * pays or unsubscribes. Needs our mailing address, by law.
 */
async function agencyFollowUps(r: Report, a: Agency) {
  if (!BUSINESS_ADDRESS) return;
  const step = a.days >= 34 && a.days <= 38 ? 5 : a.days >= 20 && a.days <= 24 ? 4 : a.days >= 13 && a.days <= 16 ? 3 : a.days >= 6 && a.days <= 9 ? 2 : a.days >= 2 && a.days <= 4 ? 1 : 0;
  if (!step) return;
  if (a.lang === "es") return agencyFollowUpsEs(r, a, step);
  const hello = `<p>Hello${a.name ? " " + esc(a.name.split(" ")[0]) : ""},</p>`;
  const foot = (last: boolean) => `<p style="color:#5B6577;font-size:12px;margin-top:28px">${last ? "This is the last email we will send about your enquiry. " : ""}${esc(LEGAL_ENTITY)}, ${esc(BUSINESS_ADDRESS)}. <a href="${origin()}/unsubscribe?id=${a.id}">Unsubscribe</a>.</p>`;
  if (step === 1) {
    await deliver(r, a.id, "lead", "agency_1", a.email, "Your DSP Connect agency enquiry",
      hello + `<p>Thanks for asking about an agency agreement${a.business ? ` for ${esc(a.business)}` : ""}. In short: you run your clients' advertising on streaming TV, websites and apps on DSP Connect, your clients stay yours, and you earn ${SHARE_PCT}% of the ad spend you manage.</p>` +
      `<p>The quickest way to see if it fits is the <a href="${origin()}/demo?view=agency">agency demo</a>: your clients, managed spend and your share, on the same screens your clients use.</p>` +
      `<p>Questions? Just reply to this email.</p>` + foot(false));
  } else if (step === 2) {
    await deliver(r, a.id, "lead", "agency_2", a.email, "How agencies run clients on DSP Connect",
      hello + `<p>Here is how it works day to day:</p>` +
      `<ol><li><b>Your clients stay yours.</b> We never contact, bill or sell to them.</li><li><b>One account for all of them.</b> Each client gets their own login, with the access you choose.</li><li><b>We set each client up.</b> Account, tracking, ad review and audience, live within ${SETUP_DAYS} days.</li><li><b>You earn ${SHARE_PCT}% of the ad spend you manage,</b> on top of the fees you already charge.</li></ol>` +
      `<p>Questions about the agreement? Reply to this email or ask in the chat on our website.</p>` + foot(false));
  } else if (step === 3) {
    await deliver(r, a.id, "lead", "agency_3", a.email, "Joining the DSP Connect agency program",
      hello + `<p>If you have not joined yet, the agency program is one short application: <a href="${PARTNERSTACK_AGENCY_URL}">apply here</a>. Once you are approved you get your own agency link, and every client you bring through it is credited to you.</p>` +
      `<p>If the timing is not right, no problem: <a href="${origin()}/agencies">the details stay here</a> for when it is. Any questions, reply to this email.</p>` + foot(false));
  } else if (step === 4) {
    await deliver(r, a.id, "lead", "agency_4", a.email, "Your first client on DSP Connect: start with their ad plan",
      hello + `<p>The easiest first client is one you already have. Here is the path most agencies take:</p>` +
      `<ol><li><b>Make their ad plan.</b> Enter the client's website in the <a href="${origin()}/planner">free ad planner</a>. In about a minute you have a channel mix for their budget, and sample ads designed in their own brand: banners in six sizes and a 15-second streaming TV commercial.</li>` +
      `<li><b>Take it to them.</b> You walk in with a plan and the creative, not a deck about what you could make.</li>` +
      `<li><b>Open and fund their account.</b> Each client has their own account and their own ad budget, from $${MIN_BUDGET}. We set it up, live within ${SETUP_DAYS} days.</li>` +
      `<li><b>You earn ${SHARE_PCT}% of the ad spend you manage,</b> for as long as it runs.</li></ol>` +
      `<p>Want to try it on a real prospect first? Reply with their website and we will tell you what we would look at.</p>` + foot(false));
  } else {
    await deliver(r, a.id, "lead", "agency_5", a.email, "Adding clients on DSP Connect",
      hello + `<p>A last note from us. Agencies that do well on DSP Connect treat it as a line they add to every client, not a one-off:</p>` +
      `<ul><li><b>One plan per client.</b> The <a href="${origin()}/planner">ad planner</a> is free and unlimited, so every pitch and every renewal can start with a plan and sample ads.</li>` +
      `<li><b>Each client funds their own account.</b> Your share grows with the ad spend you manage, across all of them.</li>` +
      `<li><b>We do the setup each time.</b> Account, tracking, ad review and audience, so adding a client does not add work for your team.</li></ul>` +
      `<p>The <a href="${origin()}/demo?view=agency">agency demo</a> shows several clients under one login. If you are ready, <a href="${PARTNERSTACK_AGENCY_URL}">join the agency program</a>; if you have questions, reply to this email or ask in the chat, any hour.</p>` + foot(true));
  }
}

/**
 * Helps approved Sales Partners get from approval to their first client, pointing them to the tools for
 * each step: the agreement, payouts, training, then their sales kit, leave-behind and links. A few
 * emails at most, each only while that step is still open. They stop if the partner unsubscribes.
 */
/** Where a Sales Partner is in onboarding, in words Fin can act on: it gives them only the next step. */
function partnerStage(p: Onboarding) {
  if (p.days_signed === null) return "approved_needs_to_sign";
  if (!p.payouts_ready) return "signed_needs_payouts";
  if (!p.trained) return "payouts_ready_needs_training";
  return p.clients > 0 ? "active" : "ready_no_clients_yet";
}

async function partnerOnboarding(r: Report, p: Onboarding) {
  // Stripe's verification approves them: check it daily too, for anyone who has not come back to their portal since.
  if (!p.payouts_ready && p.stripe_account_id) p.payouts_ready = await refreshPayouts({ invite_token: p.invite_token, stripe_account_id: p.stripe_account_id, payouts_ready: false });
  await syncPerson({ email: p.email, name: p.name, role: "sales_partner", ...(p.lang === "es" ? { lang: "es" as const } : {}), extra: { partner_stage: partnerStage(p), partner_clients: p.clients } }).catch(() => {});
  if (!BUSINESS_ADDRESS) return;
  if (p.lang === "es") return partnerOnboardingEs(r, p);
  const portal = `${origin()}/partner`;
  const hello = `<p>Hello ${esc(p.name.split(" ")[0])},</p>`;
  const foot = `<p style="color:#5B6577;font-size:12px;margin-top:28px">You are getting this because you were approved as a DSP Connect Authorized Sales Partner. ${esc(LEGAL_ENTITY)}, ${esc(BUSINESS_ADDRESS)}. <a href="${origin()}/unsubscribe?partner=${p.id}">Unsubscribe from these reminders</a>.</p>`;
  const help = `<p>Questions? Use the chat in your portal or reply to this email.</p>`;
  const btn = (href: string, label: string) => `<p><a href="${href}" style="display:inline-block;background:#1A14D4;color:#fff;padding:12px 18px;border-radius:6px;text-decoration:none;font-weight:600">${label}</a></p>`;
  const tools = `<ul><li><b>Your sales kit:</b> emails to prospects with your links already in them, a first-call script and answers to common questions. <a href="${portal}#kit">Open your sales kit</a></li><li><b>Your leave-behind:</b> a one-page sheet with your own QR code, to print or attach as a PDF.</li><li><b>Your links:</b> the demo and account links that credit clients to you.</li><li><b>Help:</b> the chat in your portal, where Sol can help you prepare for a client conversation.</li></ul>`;

  if (p.days_signed === null) {
    const k = p.days_approved >= 6 && p.days_approved <= 8 ? "partner_sign_2" : p.days_approved >= 2 && p.days_approved <= 4 ? "partner_sign_1" : "";
    if (!k) return;
    await deliver(r, p.id, "partner", k, p.email, "Your Sales Partner Agreement is ready to sign",
      hello + `<p>Your DSP Connect Authorized Sales Partner enrollment${p.company_name ? ` for ${esc(p.company_name)}` : ""} is open. The next step is to read and sign your agreement online. It takes about ten minutes, and you can sign as yourself or for your company. Then verify with Stripe, and you are approved automatically.</p>` +
      btn(`${origin()}/partners/join/${p.invite_token}`, "Sign your agreement") +
      `<p>Once it is signed you get your sales kit, your leave-behind and your own client links straight away. Your links credit you from the moment Stripe verifies you.</p>` + help + foot);
    return;
  }
  const open: string[] = [];
  if (!p.payouts_ready) open.push(`<li><b>Verify with Stripe and set up your payouts.</b> This is what approves you: once Stripe verifies you, your client links start crediting you and commission can reach your bank. <a href="${portal}#pay">Verify with Stripe</a></li>`);
  if (!p.trained) open.push(`<li><b>Finish the training:</b> six short lessons on the product, the demo, the conversation and the rules. <a href="${portal}#tr">Go to the training</a></li>`);
  if (open.length && p.days_signed !== null) {
    const k = p.days_signed >= 8 && p.days_signed <= 10 ? "partner_setup_2" : p.days_signed >= 3 && p.days_signed <= 5 ? "partner_setup_1" : "";
    if (!k) return;
    await deliver(r, p.id, "partner", k, p.email, open.length > 1 ? "Two steps left before your first client" : "One step left before your first client",
      hello + `<p>Your agreement is signed. Here is what is left:</p><ul>${open.join("")}</ul>` +
      `<p>Your tools are ready in your portal now:</p>` + tools + btn(portal, "Open your portal") + help + foot);
    return;
  }
  if (!open.length && p.clients === 0 && p.days_trained !== null && p.days_trained >= 14 && p.days_trained <= 20) {
    await deliver(r, p.id, "partner", "partner_first_client", p.email, "Ready for your first client?",
      hello + `<p>You are fully set up, and everything you need to bring in your first client is in your portal:</p>` + tools +
      `<p>A simple way to start: pick three business owners you already know, send them the first email from your kit, and walk the first one who replies through the demo.</p>` +
      btn(`${portal}#kit`, "Open your sales kit") + help + foot);
  }
  if (!open.length && p.clients === 0 && p.days_trained !== null && p.days_trained >= 35 && p.days_trained <= 41) {
    await deliver(r, p.id, "partner", "partner_first_client_2", p.email, "An easier way to open the conversation: a free ad plan",
      hello + `<p>If you have not introduced DSP Connect to anyone yet, try this: do not sell anything. Make a plan.</p>` +
      `<ol><li>Open the ad planner from your portal (with your link, so the business is credited to you).</li>` +
      `<li>Enter the website of a business you already know. In about a minute you have their plan and sample ads made in their brand: banners and a 15-second commercial.</li>` +
      `<li>Send it to them with one line: "I made this for your business. Can we look at it together for 10 minutes?"</li></ol>` +
      `<p>An owner looking at their own ads asks better questions than one listening to a pitch.</p>` +
      btn(portal, "Open your portal") + help + foot);
  }
}

/** Keeps Intercom's record of a client current, so Fin answers from the same facts the emails use. */
async function sync(l: FeedLead) {
  const b = budget(l);
  const done = STEPS.filter(([k]) => l[k]).length;
  const extra: Record<string, string | number> = { setup_progress: l.live_at ? "Live" : `${done} of ${STEPS.length} setup steps done` };
  // Where the campaign plan stands, in words Fin can read back.
  if (!l.live_at) extra.campaign_plan = l.plan_approved_at ? "approved" : l.plan_sent_at ? "sent_waiting_for_approval" : l.has_plan ? (l.intake_at ? "own_plan_confirmed" : "own_plan_waiting_for_confirmation") : l.intake_at ? "being_written" : "waiting_for_brief";
  if (l.live_at) {
    extra.went_live = Math.floor(Date.parse(l.live_at) / 1000);
    extra.budget_remaining = b.left; extra.spend_last_7_days = b.week;
    if (b.daysLeft !== null) extra.budget_days_left = b.daysLeft;
  }
  await syncPerson({ email: l.email, name: l.name, role: "client", ...(l.lang === "es" ? { lang: "es" as const } : {}), status: l.live_at ? "live" : "paid_in_setup", setupDue: l.setup_due, industry: l.industry, market: l.market, extra });
}

/**
 * Sends whatever is due. With `lead`, only that client (used right after the team changes something).
 * Without it, every client plus the team list; `weekly` adds the weekly summaries.
 */
export async function runNotices(opts: { lead?: string; weekly?: boolean; extra?: string[] } = {}): Promise<Report> {
  const r: Report = { sent: [], failed: [], emailOn: emailOn() };
  const f = await secretRpc<Feed>("ops_feed", { p_lead: opts.lead || null });
  if (!opts.lead) await ensureAttributes();
  // Every paying client and every approved Sales Partner has a Slack channel, made the first time we see them.
  // (An agency's is made from the back office once it is marked approved. Nobody else gets one.)
  if (slackOn()) {
    for (const l of f.leads) {
      // Joining Slack is part of setup (owner rule, 2026-11-30): the invitation goes out by itself, once, as soon as the channel exists.
      const link = await ensureSubjectChannel(l.id).catch((err) => { console.error("slack channel failed", l.id, err); return null; });
      if (link && link.kind === "client" && !link.invited_at) await inviteExternal(l.id, undefined, { only: "client" }).catch((err) => console.error("slack invite failed", l.id, err));
    }
    if (!opts.lead) for (const p of f.partner_onboarding || []) if (["invited", "admitted", "active"].includes(p.status)) await ensureSubjectChannel(p.id, { approved: true }).catch((err) => console.error("slack channel failed", p.id, err));
  }
  // Which clients in setup already made their own ad plan: they confirm that plan instead of starting a brief from nothing.
  await Promise.all(f.leads.filter((l) => !l.live_at).map(async (l) => {
    const st = await secretRpc<{ strategy_id: string | null; plan: unknown } | null>("client_status", { p_lead: l.id }).catch(() => null);
    l.has_plan = !!(st?.strategy_id && st.plan);
  }));
  for (const l of f.leads) {
    try {
      await clientNotices(r, l, f.today);
      if (opts.weekly) await weekly(r, l, f.today);
      await sync(l);
    } catch (err) {
      console.error("notices failed for", l.id, err);
      r.failed.push(`${l.business || l.email}: ${err instanceof Error ? err.message : "error"}`);
    }
  }
  if (!opts.lead) for (const u of f.unpaid || []) await finishSignup(r, u).catch((err) => console.error("reminder failed", u.id, err));
  if (!opts.lead) for (const d of f.demo || []) await demoFollowUps(r, d).catch((err) => console.error("demo follow-up failed", d.id, err));
  if (!opts.lead) for (const a of f.agency || []) await agencyFollowUps(r, a).catch((err) => console.error("agency follow-up failed", a.id, err));
  if (!opts.lead) for (const p of f.partner_onboarding || []) await partnerOnboarding(r, p).catch((err) => console.error("partner onboarding failed", p.id, err));
  if (!opts.lead) for (const m of f.members || []) await memberReminder(r, m).catch((err) => console.error("member reminder failed", m.id, err));
  if (!opts.lead) await creditNotices(r).catch((err) => console.error("credit notices failed", err));
  if (!opts.lead && opts.weekly) await partnerBriefs(r, f);
  if (!opts.lead) await teamDigest(r, f, opts.extra);
  return r;
}

/** Tells a partner that a commission payment is on its way. */
export async function notifyPayout(partner: { id: string; name: string; email: string; lang?: string }, amount: number, transfer: string) {
  const r: Report = { sent: [], failed: [], emailOn: emailOn() };
  if (partner.lang === "es") {
    await deliver(r, partner.id, "partner", `payout_${transfer}`, partner.email, `Comisión pagada: ${usd(amount)}`,
      `<p>Hola, ${esc(partner.name.split(" ")[0])}:</p><p>Enviamos <b>${usd(amount)}</b> de comisión a su cuenta de pagos de Stripe. Stripe lo depositará en su cuenta bancaria en su calendario habitual.</p>` +
      `<p>¿Preguntas sobre este pago? Responda a este correo.</p>`, "es");
    return r;
  }
  await deliver(r, partner.id, "partner", `payout_${transfer}`, partner.email, `Commission paid: ${usd(amount)}`,
    `<p>Hello ${esc(partner.name.split(" ")[0])},</p><p>We have sent <b>${usd(amount)}</b> in commission to your Stripe payout account. Stripe will deposit it in your bank account on its usual schedule.</p>` +
    `<p>Questions about this payment? Reply to this email.</p>`);
  return r;
}

/** Tells a client, once, that their campaign brief arrived and what happens next. Called when the brief is saved. */
export async function briefReceived(id: string, email: string, name: string | null, lang: "en" | "es", hasPlan = false) {
  const r: Report = { sent: [], failed: [], emailOn: emailOn() };
  const es = lang === "es";
  const page = `${origin()}${es ? "/es" : ""}/welcome?id=${id}`;
  if (hasPlan) {
    await deliver(r, id, "lead", "brief_received", email, es ? "Plan confirmado: ya estamos armando su campaña" : "Plan confirmed: we are building your campaign",
      (es ? hola(name) : `<p>Hello${name ? " " + esc(name.split(" ")[0]) : ""},</p>`) + (es
        ? `<p>Gracias. Confirmó su plan de anuncios, y ese es el visto bueno que necesitábamos. No hay un segundo plan que aprobar.</p>` +
          `<ol><li><b>Armamos su campaña a partir de su plan:</b> cuenta, seguimiento, anuncios y audiencia. Le escribimos al terminar cada paso.</li>` +
          `<li><b>Hacemos sus anuncios finales a partir de sus diseños de muestra,</b> sin marca de agua, y usted aprueba cada uno antes de que salga.</li>` +
          `<li><b>Sus anuncios salen</b> dentro de los ${SETUP_DAYS} días desde su pago, y le avisamos ese mismo día.</li></ol>` +
          `<p><b>¿Quiere cambiar algo?</b> Hasta el lanzamiento puede cambiar el plan en sí en <a href="${page}">su página de configuración</a> (la meta, los canales, cómo se reparte el presupuesto, dónde y a quién), o responder a este correo con el cambio. Nosotros lo cargamos. Si vemos algo en su plan que conviene ajustar, le escribimos antes de hacerlo.</p>`
        : `<p>Thank you. You confirmed your ad plan, and that is the go-ahead we needed. There is no second plan to approve.</p>` +
          `<ol><li><b>We build your campaign from your plan:</b> account, tracking, ads and audience. We email you as each step is finished.</li>` +
          `<li><b>We make your final ads from your sample designs,</b> without the watermark, and you approve each one before it runs.</li>` +
          `<li><b>Your ads go live</b> within ${SETUP_DAYS} days of your payment, and we tell you the same day.</li></ol>` +
          `<p><b>Want to change something?</b> Until launch you can change the plan itself on <a href="${page}">your setup page</a> (the goal, the channels, how the budget is split, where and who), or reply to this email with the change. We load it in for you. If we see something in your plan worth adjusting, we email you before we do it.</p>`), lang);
    return;
  }
  await deliver(r, id, "lead", "brief_received", email, es ? "Recibimos el resumen de su campaña: esto es lo que sigue" : "We have your campaign brief: here is what happens next",
    (es ? hola(name) : `<p>Hello${name ? " " + esc(name.split(" ")[0]) : ""},</p>`) + (es
      ? `<p>Gracias. Recibimos el resumen de su campaña y ya tenemos lo que necesitamos para empezar.</p>` +
        `<ol><li><b>Escribimos el plan de su campaña</b> a partir de sus respuestas y se lo enviamos por correo, normalmente en 2 días hábiles.</li>` +
        `<li><b>Usted lo aprueba</b> respondiendo a ese correo, o nos dice qué cambiar.</li>` +
        `<li><b>Armamos su campaña:</b> cuenta, seguimiento, anuncios y audiencia. Le escribimos al terminar cada paso.</li>` +
        `<li><b>Sus anuncios salen</b> dentro de los ${SETUP_DAYS} días desde su pago, y le avisamos ese mismo día.</li></ol>` +
        `<p>Puede cambiar sus respuestas cuando quiera en <a href="${page}">su página de configuración</a>. ¿Preguntas? Responda a este correo o use el chat de esa página; le atendemos en español.</p>`
      : `<p>Thank you. We have your campaign brief, and it gives us what we need to start.</p>` +
        `<ol><li><b>We write your campaign plan</b> from your answers and email it to you, usually within 2 business days.</li>` +
        `<li><b>You approve it</b> by replying to that email, or tell us what to change.</li>` +
        `<li><b>We build your campaign:</b> account, tracking, ads and audience. We email you as each step is finished.</li>` +
        `<li><b>Your ads go live</b> within ${SETUP_DAYS} days of your payment, and we tell you the same day.</li></ol>` +
        `<p>You can change your answers any time on <a href="${page}">your setup page</a>. Questions? Reply to this email or use the chat on that page.</p>`), lang);
}

/**
 * The survey ad credit, once unlocked (the client has spent half of what it paid): one email saying it has been added,
 * and a line to the team. It never suggests adding money. Sent once; the database records that it went out.
 */
async function creditNotices(r: Report) {
  if (!emailOn()) return;
  const due = await secretRpc<{ id: string; lead_id: string; email: string; business: string | null; lang?: string; amount: number }[]>("credits_to_notify", {});
  for (const c of due) {
    const es = c.lang === "es";
    await deliver(r, c.lead_id, "lead", `survey_credit_${c.id}`, c.email,
      es ? `Agregamos ${usd(c.amount)} en crédito de publicidad a su cuenta` : `We've added ${usd(c.amount)} in ad credit to your account`,
      es
        ? `<p>Hola:</p><p>Gracias por responder nuestra encuesta de publicidad para pequeñas empresas. Agregamos <b>${usd(c.amount)}</b> en crédito de publicidad gratis a su cuenta de DSP Connect.</p>` +
          `<p>Se usa después de su presupuesto pagado, así que sus anuncios siguen activos más tiempo. No tiene que hacer nada.</p><p>¿Preguntas? Responda a este correo.</p>`
        : `<p>Hello,</p><p>Thank you for answering our Small Business Advertising Survey. We've added <b>${usd(c.amount)}</b> in free ad credit to your DSP Connect account.</p>` +
          `<p>It's used after your paid budget, so your ads keep running for longer. There's nothing you need to do.</p><p>Questions? Reply to this email.</p>`,
      es ? "es" : "en");
    await deliver(r, TEAM, "team", `survey_credit_team_${c.id}`, process.env.NOTIFY_EMAIL || "", `Survey ad credit added: ${c.business || c.email}`,
      `<p>${esc(c.business || c.email)} has spent half of what they paid, so their survey credit of <b>${usd(c.amount)}</b> is now unlocked. ` +
      `Spend past what they paid is recorded as credit and earns no partner commission.</p>`);
    await secretRpc("credit_notified", { p_id: c.id });
  }
}
