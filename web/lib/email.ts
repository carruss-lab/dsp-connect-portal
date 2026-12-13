import { slackOn, teamAlert } from "./slack";
import { HELP_URL, LEGAL_ENTITY, SETUP_DAYS, SUPPORT_EMAIL, siteOrigin } from "./site";

// Sends through Resend. Does nothing until RESEND_API_KEY is set, so forms keep working without it.
const FROM = process.env.EMAIL_FROM || "DSP Connect <dspsupport@getdspconnect.com>";
// Replies go to the support address, which is passed into Intercom where Fin answers. REPLY_TO overrides it.
const REPLY_TO = process.env.REPLY_TO || SUPPORT_EMAIL;
export const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

// The newer key name wins, so replacing a key never needs the old one deleted first.
const apiKey = () => process.env.RESEND_API_KEY_2 || process.env.RESEND_API_KEY_1 || process.env.RESEND_API_KEY;
export const emailOn = () => !!apiKey();

/** Sends one email. Answers whether the mail service accepted it. */
export type Attachment = { filename: string; content: string /* base64 */ };
export async function send(to: string, subject: string, html: string, replyTo?: string, attachments?: Attachment[], bcc?: string): Promise<{ ok: boolean; error?: string }> {
  const key = apiKey();
  if (!key || !to) return { ok: false, error: "email is not connected" };
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: FROM, to: to.split(",").map((t) => t.trim()).filter(Boolean), subject, html, ...(replyTo || REPLY_TO ? { reply_to: replyTo || REPLY_TO } : {}), ...(attachments?.length ? { attachments } : {}), ...(bcc ? { bcc: bcc.split(",").map((t) => t.trim()).filter(Boolean) } : {}) }),
    });
    if (res.ok) { console.log("email accepted", subject, (await res.json().catch(() => ({}))).id); return { ok: true }; }
    const error = `${res.status} ${await res.text()}`;
    console.error("email failed", error);
    return { ok: false, error };
  } catch (err) {
    console.error("email failed", err);
    return { ok: false, error: String(err) };
  }
}

export const wrap = (body: string, lang: "en" | "es" = "en") =>
  `<div${lang === "es" ? ' lang="es"' : ""} style="font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.6;color:#0B1220;max-width:560px">${body}<p style="color:#5B6577;font-size:13px;margin-top:28px">${lang === "es" ? `DSP Connect, un servicio de ${LEGAL_ENTITY}` : `DSP Connect, a service of ${LEGAL_ENTITY}`}</p></div>`;

/** The standard call-to-action button in an email. */
export const button = (href: string, label: string, color = "#1A14D4") =>
  `<p><a href="${href}" style="display:inline-block;background:${color};color:#fff;padding:12px 18px;border-radius:6px;text-decoration:none;font-weight:600">${label}</a></p>`;

type Lead = Record<string, string | number | null | undefined>;

/** Tells the DSP Connect team about a new sign-up, demo request or agency enquiry. */
export async function notifyTeam(kind: string, lead: Lead) {
  const to = process.env.NOTIFY_EMAIL;
  if (!to) return;
  const label = { market_check: "Demo opened", account: "Account sign-up started", agency: "Agency enquiry", paid: "Payment received", intake: "Client sent their campaign brief", plan_edit: "Client changed their ad plan", plan: "Ad plan made", survey: "Survey answered", credit: "Survey ad credit added" }[kind] || kind;
  const rows = Object.entries(lead)
    .filter(([, v]) => v !== null && v !== undefined && v !== "")
    .map(([k, v]) => `<tr><td style="padding:4px 12px 4px 0;color:#5B6577">${esc(k)}</td><td style="padding:4px 0">${esc(String(v))}</td></tr>`)
    .join("");
  await teamAlert(kind, label, lead as Record<string, unknown>).catch((err) => console.error("slack alert failed", err));
  await send(to, `${label}: ${lead.business || lead.email || ""}`, wrap(`<p><b>${esc(label)}</b></p><table>${rows}</table>`), typeof lead.email === "string" ? lead.email : undefined);
}

/** Confirms a payment to the client and tells them what happens next. */
export async function confirmPayment(email: string, amount: number, lead?: string, lang: "en" | "es" = "en", hasPlan = false) {
  const usd = "$" + amount.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const page = lead ? `${siteOrigin()}${lang === "es" ? "/es" : ""}/welcome?id=${lead}` : "";
  if (lang === "es") {
    await send(email, "Pago recibido. Su configuración de DSP Connect ya empezó", wrap(
      `<p>Gracias. Recibimos su presupuesto publicitario de <b>${usd}</b>.</p>` +
      `<p>Sus anuncios estarán activos en ${SETUP_DAYS} días. Esto es lo que hacemos ahora:</p>` +
      `<ol><li>Crear su cuenta y cargar su presupuesto.</li><li>Colocar el seguimiento en su sitio web.</li><li>Revisar sus anuncios.</li><li>Armar su audiencia.</li></ol>` +
      (hasPlan ? `<p><b>Una cosa que necesitamos de usted, en los próximos 5 días:</b> confirmar su plan de anuncios. Usted ya lo hizo, con sus anuncios de muestra; su página de configuración lo tiene listo con las respuestas llenas. Revíselas, cambie lo que quiera y envíe. Toma unos tres minutos y es su visto bueno para que armemos la campaña.</p>`
        : `<p><b>Una cosa que necesitamos de usted, en los próximos 5 días:</b> el resumen de su campaña. Pregunta por sus objetivos, sus clientes, las campañas que quiere, sus anuncios y su sitio web, para crear lo correcto desde la primera vez. Toma unos diez minutos. Con él escribimos el plan de su campaña y se lo enviamos para que lo apruebe.</p>`) +
      (page ? button(page, hasPlan ? "Revisar y confirmar su plan" : "Llenar el resumen de su campaña", "#0A4FD6") + `<p>Guarde este enlace. Es su página privada de configuración y muestra su avance.</p>` : `<p>Responda a este correo con ambas cosas.</p>`) +
      (slackOn() && page ? `<p><b>Únase a su canal de Slack.</b> Slack le envía por correo una invitación a su canal privado con nuestro equipo: acéptela, es parte de su configuración. Ahí publicamos cada avance y puede preguntar a cualquier hora. Si no la encuentra, su página de configuración la envía de nuevo.</p>` : "") +
      `<p><b>Lo que recibirá de nosotros:</b> un correo cada vez que se termine un paso de la configuración, y uno cuando sus anuncios estén activos. Sus datos de acceso llegan en correos aparte una vez aprobada su cuenta. La plataforma de anuncios está en inglés; nuestro equipo y el chat le ayudan en español.</p>` +
      `<p>¿Preguntas? Responda a este correo, en español, o visite <a href="${HELP_URL}">nuestro centro de ayuda</a>.</p>`, "es"));
    return;
  }
  await send(
    email,
    "Payment received. Your DSP Connect setup has started",
    wrap(
      `<p>Thank you. We have received your ad budget of <b>${usd}</b>.</p>` +
        `<p>Your ads will be live within ${SETUP_DAYS} days. Here is what we do now:</p>` +
        `<ol><li>Create your account and load your budget.</li><li>Place tracking on your website.</li><li>Review your ads.</li><li>Build your audience.</li></ol>` +
        (hasPlan ? `<p><b>One thing we need from you, within 5 days:</b> confirm your ad plan. You already made it, with your sample ads; your setup page has it ready with the answers filled in. Check them, change anything you like, and send. It takes about three minutes, and it is your go-ahead for us to build the campaign.</p>`
          : `<p><b>One thing we need from you, within 5 days:</b> your campaign brief. It asks about your goals, your customers, the campaigns you want, your ads and your website, so we build the right thing first time. It takes about ten minutes. From it we write your campaign plan and email it to you to approve.</p>`) +
        (page ? `<p><a href="${page}" style="display:inline-block;background:#0A4FD6;color:#fff;padding:12px 18px;border-radius:6px;text-decoration:none;font-weight:600">${hasPlan ? "Review and confirm your plan" : "Fill in your campaign brief"}</a></p><p>Keep this link. It is your private setup page, and it shows your progress.</p>` : `<p>Reply to this email with both.</p>`) +
        (slackOn() && page ? `<p><b>Join your Slack channel.</b> Slack is emailing you an invitation to your private channel with our team: accept it, it is part of your setup. We post every update there and you can ask anything, any hour. If you cannot find it, your setup page sends it again.</p>` : "") +
        `<p><b>What you will hear from us:</b> an email each time a setup step is finished, and one when your ads go live. Your login details arrive in separate emails once your account is approved.</p>` +
        `<p>Questions? Reply to this email, or see <a href="${HELP_URL}">our help center</a>.</p>`,
    ),
  );
}
