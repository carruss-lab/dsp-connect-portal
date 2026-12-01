import type { Metadata } from "next";
import { Footer, Header } from "@/components/Chrome";
import IdentifyClient from "@/components/IdentifyClient";
import { messengerJwt } from "@/lib/chatId";
import { Remember } from "@/components/Personal";
import IntakeForm from "@/components/IntakeForm";
import PlanView from "@/components/PlanView";
import PlanEditor from "@/components/PlanEditor";
import SlackJoin from "@/components/SlackJoin";
import TagGuide from "@/components/TagGuide";
import { SolAudience } from "@/components/SolPrompts";
import { joined, linkOf, slackOn } from "@/lib/slack";
import { agencyOf } from "@/lib/agencyClient";
import { CHANNELS, type Plan } from "@/lib/plan";
import { isUuid, secretRpc } from "@/lib/server";
import { HELP_URL, SETUP_DAYS, SUPPORT_EMAIL } from "@/lib/site";
import { getLang } from "@/lib/lang";
import { tr, type Lang } from "@/lib/i18n";

export async function generateMetadata(): Promise<Metadata> {
  return { title: tr(await getLang())("Your setup", "Su configuración"), robots: { index: false, follow: false } };
}

type Status = {
  email: string; business: string | null; name: string | null; paid_at: string; amount_paid: number | null; setup_due: string | null; website: string | null;
  step_account_at: string | null; step_tracking_at: string | null; step_ads_at: string | null; step_audience_at: string | null; live_at: string | null; intake_at: string | null; plan_sent_at?: string | null; plan_approved_at?: string | null; plan_edited_at?: string | null;
  intake: Record<string, string> | null; formats: string | null; market: string | null; goals: string | null;
  strategy_id?: string | null; plan?: Plan | null; industry?: string | null;
};

/** The brief starts from the ad plan they made before signing up, where it has an answer. */
const fromPlan = (p: Plan | null | undefined): Record<string, string> => !p ? {} : {
  promoting: p.learned.offer, ideal_customer: p.learned.customer, areas: p.targeting.locations.join(", "), result_definition: p.tracking.action,
  formats: [...new Set(p.channels.map((c) => CHANNELS[c.key].format))].join(", "),
  campaign_types: [p.channels.some((c) => c.key === "retargeting") ? "Bring back people who visited my website" : "", "Reach new people in my area"].filter(Boolean).join(", "),
};
const stepsFor = (t: ReturnType<typeof tr>): [keyof Status, string, string][] => [
  ["step_account_at", t("Account created", "Cuenta creada"), t("Your account exists and your ad budget is loaded.", "Su cuenta ya existe y su presupuesto de anuncios está cargado.")],
  ["step_tracking_at", t("Tracking placed", "Seguimiento instalado"), t("Your website counts the visits and leads your ads produce.", "Su sitio web cuenta las visitas y los contactos que producen sus anuncios.")],
  ["step_ads_at", t("Ads approved", "Anuncios aprobados"), t("Your ads are checked and accepted by the ad exchanges.", "Sus anuncios están revisados y aceptados por los exchanges de anuncios.")],
  ["step_audience_at", t("Audience built", "Audiencia creada"), t("Your ads are aimed at the right people in your area.", "Sus anuncios van dirigidos a las personas correctas en su zona.")],
];
const TODO = (s: Status, t: ReturnType<typeof tr>, day: (iso: string) => string, slack: { on: boolean; joined: boolean }): [boolean, string, React.ReactNode][] => {
  const own = !!(s.plan && s.strategy_id); // they made their own ad plan before paying: confirming it is the approval
  return [
  own
    ? [!!s.intake_at, t("Confirm your ad plan", "Confirme su plan de anuncios"), <>{t("You already made it. The answers below are filled in from your plan: check them, change anything, and send. About three minutes.", "Usted ya lo hizo. Las respuestas de abajo están llenas a partir de su plan: revíselas, cambie lo que quiera y envíe. Unos tres minutos.")} <a href="#brief">{t("Go to your plan answers", "Ir a las respuestas de su plan")}</a>.</>]
    : [!!s.intake_at, t("Fill in your campaign brief", "Llene el resumen de su campaña"), <>{t("Your goals, customers, campaigns, ads and website.", "Sus metas, clientes, campañas, anuncios y sitio web.")} <a href="#brief">{t("Go to the brief", "Ir al resumen")}</a>. {t("Please send it within 5 days of paying.", "Envíelo en un plazo de 5 días después de pagar, por favor.")}</>],
  own && !s.plan_sent_at && !s.plan_approved_at
    ? [!!s.intake_at, t("Approve your campaign plan", "Apruebe el plan de su campaña"),
      s.intake_at ? t(`Done when you confirmed your plan on ${day(s.intake_at)}. We are building from it. To change something before launch, edit your answers below and send again, or reply to any of our emails.`, `Listo desde que confirmó su plan el ${day(s.intake_at)}. Estamos armando a partir de él. Para cambiar algo antes del lanzamiento, edite sus respuestas abajo y envíe de nuevo, o responda a cualquiera de nuestros correos.`)
      : t("Your plan is already written, so confirming it above is your approval. There is no second plan to wait for.", "Su plan ya está escrito, así que confirmarlo arriba es su aprobación. No hay un segundo plan que esperar.")]
    : [!!s.plan_approved_at, t("Approve your campaign plan", "Apruebe el plan de su campaña"),
    s.plan_approved_at ? t(`You approved your campaign plan on ${day(s.plan_approved_at)}. We are building your campaign from it.`, `Aprobó el plan de su campaña el ${day(s.plan_approved_at)}. Estamos armando su campaña a partir de él.`)
    : s.plan_sent_at ? <b>{t(`We emailed you your campaign plan on ${day(s.plan_sent_at)}. Reply to that email with "approved", or tell us what to change. Your launch is waiting on this.`, `Le enviamos el plan de su campaña el ${day(s.plan_sent_at)}. Responda a ese correo con "aprobado", o díganos qué cambiar. Su lanzamiento espera esto.`)}</b>
    : t("Once your brief is in, we email you your campaign plan. Reply to approve it, or ask for changes.", "Cuando recibamos su resumen, le enviamos por correo el plan de su campaña. Responda para aprobarlo o pida cambios.")],
  ...(slack.on ? [[slack.joined, t("Join your Slack channel", "Únase a su canal de Slack"), slack.joined
    ? t("You are in your private channel with our team. Updates are posted there and Sol answers at any hour.", "Ya está en su canal privado con nuestro equipo. Ahí publicamos los avances y Sol responde a cualquier hora.")
    : <>{t("Slack emailed you an invitation to your private channel with our team. Accept it: this is where we do setup with you.", "Slack le envió por correo una invitación a su canal privado con nuestro equipo. Acéptela: ahí hacemos la configuración con usted.")} <a href="#slack">{t("Send it again", "Enviarla de nuevo")}</a>.</>] as [boolean, string, React.ReactNode]] : []),
  [false, t("Watch for your login emails", "Esté atento a sus correos de acceso"), t("Once your account is approved, your login details arrive in separate emails. Keep them safe.", "Cuando se apruebe su cuenta, sus datos de acceso llegan en correos aparte. Guárdelos en un lugar seguro.")],
];
};
const dayFor = (lang: Lang) => (iso: string) => new Date(iso.slice(0, 10) + "T12:00:00Z").toLocaleDateString(lang === "es" ? "es-US" : "en-US", { month: "long", day: "numeric", timeZone: "UTC" });

// A paying client's private page: where their setup stands, and where they send us what we need.
export default async function Welcome({ searchParams }: PageProps<"/[lang]/welcome">) {
  const id = String((await searchParams).id || "");
  const lang = await getLang(); const t = tr(lang); const day = dayFor(lang); const STEPS = stepsFor(t);
  let s: Status | null = null;
  if (isUuid(id)) { try { s = await secretRpc<Status | null>("client_status", { p_lead: id }); } catch (err) { console.error("welcome failed", err); } }

  if (!s) {
    return (
      <>
        <Header />
        <main className="wrap stack g16" style={{ maxWidth: 640, padding: "96px 32px" }}>
          <h1 className="h2">{t("We could not find that setup page.", "No encontramos esa página de configuración.")}</h1>
          <p className="p">{t("Use the link in your payment email. If you cannot find it, email", "Use el enlace de su correo de pago. Si no lo encuentra, escriba a")} <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a> {t("and we will send it again.", "y se lo enviamos de nuevo.")}</p>
        </main>
        <Footer />
      </>
    );
  }
  const done = STEPS.filter(([k]) => s![k]).length;
  const slackLink = slackOn() ? await linkOf(id) : null;
  const viaAgency = await agencyOf(id);
  const slackState = { on: slackOn() && !viaAgency, joined: slackOn() && !viaAgency ? await joined(slackLink) : false };
  const todo = TODO(s, t, day, slackState);
  return (
    <>
      <Header />
      <SolAudience value={s.live_at ? "live" : "setup"} />
      <IdentifyClient email={s.email} name={s.name} jwt={messengerJwt(s.email, s.name)} />
      <Remember name={s.name || undefined} email={s.email} business={s.business || undefined} website={s.website || undefined} stage="paid" setup={id} />
      <main className="wrap narrow stack g32" style={{ padding: "64px 32px 80px" }}>
        <div className="stack g12">
          <div className="eyebrow">{t("Your setup", "Su configuración")}{s.business ? ` · ${s.business}` : ""}</div>
          <h1 className="h1" style={{ fontSize: "clamp(30px,4vw,42px)" }}>
            {s.live_at ? t("Your ads are live.", "Sus anuncios están activos.") : done === STEPS.length ? t("Setup is finished. Final checks before launch.", "La configuración está terminada. Últimas revisiones antes del lanzamiento.") : t(`${done} of ${STEPS.length} setup steps done.`, `${done} de ${STEPS.length} pasos de configuración listos.`)}
          </h1>
          <p className="lead">
            {s.live_at ? t(`They went live on ${day(s.live_at)}. You will get a summary every Monday.`, `Salieron al aire el ${day(s.live_at)}. Recibirá un resumen cada lunes.`)
              : s.setup_due ? t(`Your ads will be live by ${day(s.setup_due)}.`, `Sus anuncios estarán activos a más tardar el ${day(s.setup_due)}.`) : t(`Your ads will be live within ${SETUP_DAYS} days of your payment.`, `Sus anuncios estarán activos en ${SETUP_DAYS} días después de su pago.`)}
          </p>
        </div>

        <ol className="grid" style={{ listStyle: "none", padding: 0, margin: 0, gridTemplateColumns: "repeat(auto-fit,minmax(200px,1fr))" }}>
          {STEPS.map(([k, h, d], i) => (
            <li className="step stack g8" key={k} style={{ borderTopColor: s![k] ? "var(--blue)" : "var(--line)" }}>
              <div className="num">{String(i + 1).padStart(2, "0")} · {s![k] ? `${t("Done", "Listo")} ${day(s![k] as string)}` : t("In progress", "En curso")}</div>
              <h2 className="h3">{h}</h2>
              <p className="p" style={{ fontSize: 14 }}>{d}</p>
            </li>
          ))}
        </ol>

        <section className="stack g16">
          <h2 className="h3" style={{ fontSize: 19 }}>{todo.length === 4 ? t("Your part: four things", "Su parte: cuatro cosas") : t("Your part: three things", "Su parte: tres cosas")}</h2>
          <ol className="stack g12" style={{ listStyle: "none", padding: 0, margin: 0 }}>
            {todo.map(([done, h, d]) => (
              <li key={h} className="card" style={{ display: "flex", gap: 14, alignItems: "flex-start", padding: 16 }}>
                <span aria-hidden="true" style={{ flex: "0 0 24px", height: 24, borderRadius: 12, border: "2px solid", borderColor: done ? "var(--blue)" : "var(--line)", background: done ? "var(--blue)" : "transparent", color: "#fff", display: "inline-flex", alignItems: "center", justifyContent: "center", fontSize: 14 }}>{done ? "✓" : ""}</span>
                <div className="stack g8"><h3 className="h3" style={{ fontSize: 16 }}>{h}{done ? <span className="small"> · {t("done", "listo")}</span> : ""}</h3><p className="p" style={{ fontSize: 14 }}>{d}</p></div>
              </li>
            ))}
          </ol>
        </section>

        {s.plan && s.strategy_id && (
          <section className="stack g12" aria-labelledby="plan-h">
            <h2 id="plan-h" className="h3" style={{ fontSize: 19 }}>{t("Your ad plan", "Su plan de anuncios")}</h2>
            <p className="p" style={{ fontSize: 14 }}>{t("The plan you made from your website before you signed up, with your sample ads. This is what we build. Confirm it with the answers below.", "El plan que hizo a partir de su sitio web antes de registrarse, con sus anuncios de muestra. Esto es lo que armamos. Confírmelo con las respuestas de abajo.")}</p>
            <PlanView compact saved={{ id: s.strategy_id, business: s.business || "", website: s.website || "", industry: "", market: s.market || "", plan: s.plan }} />
            {!s.live_at && <PlanEditor lead={id} plan={s.plan} edited={s.plan_edited_at} />}
          </section>
        )}

        {!s.live_at && (
          <section id="brief" className="card stack g24" style={{ background: "var(--ground)", maxWidth: 820, scrollMarginTop: 80 }}>
            <div className="stack g8">
              <h2 className="h2" style={{ fontSize: 24 }}>{s.plan && s.strategy_id ? (s.intake_at ? t("Your confirmed plan answers", "Las respuestas confirmadas de su plan") : t("Confirm your plan: check these answers and send", "Confirme su plan: revise estas respuestas y envíe")) : s.intake_at ? t("Your campaign brief", "El resumen de su campaña") : t("Your campaign brief: tell us what you want to achieve", "El resumen de su campaña: cuéntenos qué quiere lograr")}</h2>
              <p className="p">
                {s.intake_at ? t(`You sent this on ${day(s.intake_at)}. Until launch you can change anything below and send it again; we load the change in for you.`, `Lo envió el ${day(s.intake_at)}. Hasta el lanzamiento puede cambiar lo que quiera abajo y enviarlo de nuevo; nosotros cargamos el cambio.`)
                  : s.plan && s.strategy_id ? t("We filled these in from the ad plan you made. Check them, change anything, and add what the plan could not know. Sending this is your go-ahead: we build your campaign from it, and make your final ads from your sample designs, which you approve before they run. About three minutes; only a few answers are required. To change the plan itself (the goal, the channels or how the budget is split), use “Change this plan” above.", "Llenamos esto a partir del plan de anuncios que hizo. Revíselo, cambie lo que quiera y agregue lo que el plan no podía saber. Al enviarlo nos da su visto bueno: armamos su campaña a partir de él, y hacemos sus anuncios finales a partir de sus diseños de muestra, que usted aprueba antes de que salgan. Unos tres minutos; solo algunas respuestas son obligatorias. Para cambiar el plan en sí (la meta, los canales o cómo se reparte el presupuesto), use “Cambiar este plan” arriba.")
                  : t("These are the questions an advertising consultant asks before building a first campaign. Your answers decide what we build, who we aim it at and what we count as a result. It takes about ten minutes, and only a few answers are required. The rest help us do a better job.", "Estas son las preguntas que hace un consultor de publicidad antes de armar una primera campaña. Sus respuestas deciden qué construimos, a quién lo dirigimos y qué contamos como resultado. Toma unos diez minutos, y solo algunas respuestas son obligatorias. Las demás nos ayudan a hacer un mejor trabajo.")}
              </p>
            </div>
            <IntakeForm lead={id} ownPlan={!!(s.plan && s.strategy_id)} saved={s.intake} defaults={{ ...fromPlan(s.plan), landing_page: s.website || "", ...(s.market && !s.plan ? { areas: s.market } : {}), ...(s.formats ? { formats: s.formats } : {}), other_goals: s.goals || "" }} />
          </section>
        )}

        {!viaAgency && !s.live_at && <TagGuide lead={id} business={s.business || ""} placedOn={s.step_tracking_at} />}

        {slackState.on && <SlackJoin lead={id} email={s.email} invited={!!slackLink?.invited_at} joined={slackState.joined} />}

        <section className="grid cols-3">
          <div className="stack g8"><h2 className="h3">{t("Emails to expect", "Correos que va a recibir")}</h2><p className="p" style={{ fontSize: 14 }}>{t("One from us each time a step is finished and when you go live. Your login details arrive in separate emails once your account is approved.", "Uno nuestro cada vez que se termina un paso y cuando sale al aire. Sus datos de acceso llegan en correos aparte cuando se apruebe su cuenta.")}</p></div>
          <div className="stack g8"><h2 className="h3">{t("Questions", "Preguntas")}</h2><p className="p" style={{ fontSize: 14 }}>{t("Use the chat on this page, read", "Use el chat de esta página, lea")} <a href={HELP_URL}>{t("the help center", "el centro de ayuda")}</a>{t(", or email", " o escriba a")} <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>.</p></div>
          <div className="stack g8"><h2 className="h3">{t("Anything else", "Cualquier otra cosa")}</h2><p className="p" style={{ fontSize: 14 }}>{t("Ask Sol in the chat at any hour. If something needs our team, Sol passes it on and we reply by email.", "Pregúntele a Sol en el chat a cualquier hora. Si algo necesita a nuestro equipo, Sol lo pasa y le respondemos por correo.")}</p></div>
        </section>
      </main>
      <Footer />
    </>
  );
}
