import { agencyOf } from "./agencyClient";
import { secretRpc } from "./server";
import { siteOrigin } from "./site";

// Slack: one private channel per paying client, per Sales Partner and per agency, plus internal channels for the team.
// Every email the system sends to a client or partner is also posted in their channel, so progress and wins are
// seen without anyone asking. Nothing here runs unless SLACK_BOT_TOKEN is set; a Slack failure never blocks an email.

const token = () => process.env.SLACK_BOT_TOKEN || "";
export const slackOn = () => !!token();

type Res = { ok: boolean; error?: string } & Record<string, unknown>;
const READS = /(\.list|\.info|\.test|lookupByEmail|\.members)$/;

/** One Slack Web API call. Errors named in `quiet` are expected and not logged. */
export async function slack(method: string, body: Record<string, unknown> = {}, quiet: string[] = []): Promise<Res> {
  if (!slackOn()) return { ok: false, error: "not_configured" };
  const form = READS.test(method);
  try {
    const res = await fetch(`https://slack.com/api/${method}`, {
      method: "POST", cache: "no-store",
      headers: { Authorization: `Bearer ${token()}`, "Content-Type": form ? "application/x-www-form-urlencoded" : "application/json; charset=utf-8" },
      body: form ? new URLSearchParams(Object.entries(body).map(([k, v]) => [k, typeof v === "string" ? v : JSON.stringify(v)])).toString() : JSON.stringify(body),
    });
    const out = (await res.json().catch(() => ({ ok: false, error: `http_${res.status}` }))) as Res;
    if (!out.ok && !quiet.includes(out.error || "")) console.error("slack", method, out.error, JSON.stringify((out as { response_metadata?: unknown }).response_metadata || ""));
    return out;
  } catch (err) {
    console.error("slack", method, err);
    return { ok: false, error: "network" };
  }
}

// ---------- links: which channel belongs to whom ----------
export type Link = { subject_id: string; kind: string; channel_id: string; channel_name: string | null; invited_email: string | null; invited_at: string | null; created_at: string };
export type Subject = { type: "client" | "agency" | "partner"; name: string | null; email: string; business: string | null; lang: string | null; paid: boolean; live: boolean; partner_id: string | null };

export const linkOf = (subject: string) => secretRpc<Link | null>("slack_link_get", { p_subject: subject }).catch(() => null);
export const allLinks = () => secretRpc<Link[]>("slack_links_all", {}).catch(() => [] as Link[]);
const subjectOf = (subject: string) => secretRpc<Subject | null>("slack_subject", { p_subject: subject }).catch(() => null);
const saveLink = (subject: string, kind: string, channel: string, name: string) => secretRpc("slack_link_put", { p_subject: subject, p_kind: kind, p_channel: channel, p_name: name });

/** The team's own channels. Fixed ids so each is created once and found again. */
export const INTERNAL = {
  leads: { id: "00000000-0000-4000-8000-000000000001", name: "dsp-leads", purpose: "New demo opens, ad plans and sign-ups, as they happen." },
  payments: { id: "00000000-0000-4000-8000-000000000002", name: "dsp-payments", purpose: "Every payment received. Each one starts the 14-day setup clock." },
  setup: { id: "00000000-0000-4000-8000-000000000003", name: "dsp-client-setup", purpose: "Briefs, plan confirmations and plan changes from paying clients: what to build or change next." },
  daily: { id: "00000000-0000-4000-8000-000000000004", name: "dsp-daily", purpose: "The daily team list (8:00 Phoenix): what needs doing today, most urgent first." },
  wins: { id: "00000000-0000-4000-8000-000000000005", name: "dsp-wins", purpose: "Clients going live, and every win shared with a client or partner." },
  partners: { id: "00000000-0000-4000-8000-000000000006", name: "dsp-partners", purpose: "Sales Partner applications, approvals, team changes and payout setup." },
} as const;
export type InternalKey = keyof typeof INTERNAL;
const DEMO_ID = "00000000-0000-4000-8000-0000000000d0";

export const slug = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/&/g, " and ").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "account";

// ---------- channels ----------
type Chan = { id: string; name: string; is_member?: boolean; is_private?: boolean };
async function findChannel(name: string): Promise<Chan | null> {
  let cursor = "";
  for (let i = 0; i < 10; i++) {
    const r = await slack("conversations.list", { types: "public_channel,private_channel", exclude_archived: "true", limit: "1000", ...(cursor ? { cursor } : {}) });
    if (!r.ok) return null;
    const hit = ((r.channels as Chan[]) || []).find((c) => c.name === name);
    if (hit) return hit;
    cursor = ((r.response_metadata as { next_cursor?: string }) || {}).next_cursor || "";
    if (!cursor) break;
  }
  return null;
}

/** Finds or creates a channel by name. Returns its id, its final name, and whether it is new. */
export async function ensureChannel(name: string, priv: boolean): Promise<{ id: string; name: string; created: boolean } | null> {
  for (const n of [name, `${name}-2`, `${name}-3`]) {
    const made = await slack("conversations.create", { name: n, is_private: priv }, ["name_taken"]);
    if (made.ok) { const c = made.channel as Chan; return { id: c.id, name: c.name, created: true }; }
    if (made.error !== "name_taken") return null;
    const hit = await findChannel(n);
    if (hit) {
      if (!hit.is_member && !hit.is_private) await slack("conversations.join", { channel: hit.id });
      return { id: hit.id, name: hit.name, created: false };
    }
    // The name is taken by a private channel this app is not in: try the next name.
  }
  return null;
}

let team: string[] | null = null;
let finId: string | null = null;
/** Everyone on the team (full members, not guests, not apps). Also finds Fin, Intercom's app in this workspace. */
async function teamIds(): Promise<string[]> {
  if (team) return team;
  const r = await slack("users.list", { limit: "500" });
  type U = { id: string; name?: string; real_name?: string; deleted?: boolean; is_bot?: boolean; is_restricted?: boolean; is_app_user?: boolean };
  const all = r.ok ? ((r.members as U[]) || []) : [];
  team = all.filter((u) => !u.deleted && !u.is_bot && !u.is_app_user && !u.is_restricted && u.id !== "USLACKBOT").map((u) => u.id);
  finId = process.env.SLACK_FIN_USER_ID || all.find((u) => !u.deleted && u.is_bot && /^(fin|sol)$/i.test((u.real_name || u.name || "").trim()))?.id || null;
  return team;
}
/** Puts the team in a channel, and Fin too when asked, so Fin answers first there. */
async function inviteTeam(channel: string, withFin: boolean): Promise<boolean> {
  const ids = [...(await teamIds())];
  if (ids.length) await slack("conversations.invite", { channel, users: ids.join(","), force: true }, ["already_in_channel", "cant_invite_self"]);
  if (!withFin || !finId) return false;
  const r = await slack("conversations.invite", { channel, users: finId }, ["already_in_channel", "cant_invite_self"]);
  return r.ok || r.error === "already_in_channel";
}
/** Whether the client, partner or agency has joined their channel: someone in it who is not our team, the assistant or this app. */
export async function joined(link: Link | null): Promise<boolean> {
  if (!link) return false;
  try {
    const ours = new Set(await teamIds());
    const r = await slack("conversations.members", { channel: link.channel_id, limit: "200" });
    if (!r.ok) return false;
    const info = await slack("users.list", { limit: "500" });
    const mine = new Set(((info.ok ? info.members : []) as { id: string; is_bot?: boolean; is_app_user?: boolean; deleted?: boolean }[] || []).filter((u) => u.is_bot || u.is_app_user || u.id === "USLACKBOT").map((u) => u.id));
    return ((r.members as string[]) || []).some((id) => !ours.has(id) && !mine.has(id) && id !== finId);
  } catch { return false; }
}
/** Whether Fin was found in the workspace. */
export async function finFound(): Promise<boolean> { await teamIds(); return !!finId; }

/** A team channel, created the first time it is needed. */
export async function internal(key: InternalKey): Promise<string | null> {
  if (!slackOn()) return null;
  const c = INTERNAL[key];
  const have = await linkOf(c.id);
  if (have) return have.channel_id;
  const ch = await ensureChannel(c.name, false);
  if (!ch) return null;
  await saveLink(c.id, "internal", ch.id, ch.name);
  await slack("conversations.setPurpose", { channel: ch.id, purpose: c.purpose });
  await inviteTeam(ch.id, false);
  if (ch.created) await post(ch.id, `#${ch.name}`, c.purpose + "\nPosted automatically by the DSP Connect site.");
  return ch.id;
}

// ---------- posting ----------
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const unent = (s: string) => s.replace(/&nbsp;/g, " ").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&ldquo;|&rdquo;/g, '"').replace(/&rsquo;|&lsquo;/g, "'").replace(/&amp;/g, "&");

/** Turns one of our emails into Slack's text format: paragraphs, bold, links and lists. Drops the legal small print. */
export function htmlToMrkdwn(html: string): string {
  let s = html.replace(/<p[^>]*font-size:\s*1[0-2]px[^>]*>[\s\S]*?<\/p>/gi, ""); // footers
  s = s.replace(/<img[^>]*>/gi, "").replace(/\s*\n\s*/g, " ");
  const keep: string[] = [];
  const hold = (x: string) => { keep.push(x); return `\u0000${keep.length - 1}\u0000`; };
  s = s.replace(/<a\s[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi, (_m, href: string, text: string) => {
    const label = esc(unent(text.replace(/<[^>]+>/g, "").trim()));
    const url = unent(href).replace(/[<>|]/g, "");
    return hold(label && label !== url ? `<${url}|${label}>` : `<${url}>`);
  });
  s = s.replace(/<\/?(b|strong)>/gi, "\u0001").replace(/<li[^>]*>/gi, "\n•  ").replace(/<\/li>/gi, "").replace(/<\/(p|ol|ul|div|tr|h[1-6])>/gi, "\n\n").replace(/<br\s*\/?>/gi, "\n").replace(/<\/td>\s*<td[^>]*>/gi, ": ").replace(/<[^>]+>/g, "");
  s = esc(unent(s)).replace(/\u0001\s*([^\u0001]*?)\s*\u0001/g, (_m, t: string) => (t.trim() ? `*${t.trim()}*` : "")).replace(/\u0001/g, "");
  s = s.replace(/\u0000(\d+)\u0000/g, (_m, i: string) => keep[Number(i)]);
  return s.replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").replace(/[ \t]{2,}/g, " ").trim();
}

/** Posts a titled message. Long text is split across blocks. */
export async function post(channel: string, title: string, text: string, thread?: string): Promise<string | null> {
  const full = (title ? `*${esc(title)}*\n` : "") + text;
  const parts: string[] = [];
  let rest = full;
  while (rest.length > 2800) { const cut = rest.lastIndexOf("\n", 2800); const at = cut > 800 ? cut : 2800; parts.push(rest.slice(0, at)); rest = rest.slice(at); }
  parts.push(rest);
  const r = await slack("chat.postMessage", {
    channel, text: (title || text).slice(0, 300), unfurl_links: false, unfurl_media: false, ...(thread ? { thread_ts: thread } : {}),
    blocks: parts.slice(0, 20).map((p) => ({ type: "section", text: { type: "mrkdwn", text: p } })),
  });
  return r.ok ? (r.ts as string) : null;
}

// ---------- a channel for a client, a Sales Partner or an agency ----------
const first = (name: string | null) => (name ? name.split(" ")[0] : "");
function welcome(s: Subject, subject: string): { topic: string; title: string; text: string; link?: [string, string] } {
  const es = s.lang === "es";
  const biz = s.business || s.name || s.email;
  const o = siteOrigin() + (es ? "/es" : "");
  if (s.type === "client") {
    const page = `${o}/welcome?id=${subject}`;
    return {
      topic: es ? `${biz} · su página de configuración: ${page}` : `${biz} · your setup page: ${page}`,
      title: es ? `Bienvenido${first(s.name) ? ", " + first(s.name) : ""}` : `Welcome${first(s.name) ? ", " + first(s.name) : ""}`,
      text: es
        ? `Este es su canal privado con el equipo de DSP Connect para *${esc(biz)}*.\n\n•  *Aquí le contamos todo sin que tenga que preguntar:* cada paso de la configuración, el día en que sus anuncios salen, su resumen semanal y cómo va su presupuesto.\n•  *Pregunte lo que quiera, a cualquier hora.* Sol, nuestro asistente, responde primero y trae a nuestro equipo cuando hace falta. Le atendemos en español.\n•  *Su página de configuración:* <${page}|vea su avance y su plan>.\n\nLa publicidad no puede garantizar resultados; aquí verá siempre lo que se hizo y lo que se contó.`
        : `This is your private channel with the DSP Connect team for *${esc(biz)}*.\n\n•  *We tell you what is happening before you have to ask:* each setup step, the day your ads go live, your weekly summary and where your budget stands.\n•  *Ask anything here, any hour.* Sol, our assistant, answers first and brings in our team when needed.\n•  *Your setup page:* <${page}|see your progress and your plan>.\n\nAdvertising can't guarantee results; what you will always see here is what was done and what was counted.`,
      link: [es ? "Página de configuración" : "Setup page", page],
    };
  }
  if (s.type === "partner") {
    const portal = `${o}/partner`;
    return {
      topic: es ? `${biz} · Socio de Ventas Autorizado · portal: ${portal}` : `${biz} · Authorized Sales Partner · portal: ${portal}`,
      title: es ? `Bienvenido${first(s.name) ? ", " + first(s.name) : ""}` : `Welcome${first(s.name) ? ", " + first(s.name) : ""}`,
      text: es
        ? `Este es su canal privado con el equipo de DSP Connect.\n\n•  *Le avisamos aquí* cuando un cliente que usted presentó paga, sale al aire o tiene poco presupuesto, y cuando se paga su comisión.\n•  *Su equipo de ventas también puede estar aquí.* Pregunte lo que necesite para cerrar: Sol responde primero, a cualquier hora, y trae a nuestro equipo.\n•  *Su portal:* <${portal}|sus enlaces, su kit de ventas y la capacitación>.`
        : `This is your private channel with the DSP Connect team.\n\n•  *We post here* when a client you brought pays, goes live or runs low on budget, and when your commission is paid.\n•  *Your sales team can be here too.* Ask whatever you need to close: Sol answers first, any hour, and brings in our team.\n•  *Your portal:* <${portal}|your links, your sales kit and the training>.`,
      link: [es ? "Portal de socios" : "Partner portal", portal],
    };
  }
  const planner = `${o}/planner`;
  return {
    topic: es ? `${biz} · agencia · planificador: ${planner}` : `${biz} · agency · ad planner: ${planner}`,
    title: es ? `Bienvenidos, ${biz}` : `Welcome, ${biz}`,
    text: es
      ? `Este es el canal privado de su agencia con el equipo de DSP Connect.\n\n•  *Un hilo por cliente.* Empiece un hilo con el nombre del cliente y todo lo de esa cuenta queda ahí. Nosotros nunca contactamos a sus clientes.\n•  *Cada cliente nuevo empieza con un plan:* <${planner}|el planificador de anuncios gratis> le da el plan y anuncios de muestra con la marca del cliente.\n•  *Pregunte lo que quiera, a cualquier hora.* Sol responde primero y trae a nuestro equipo para lo que sea de una cuenta en particular.`
      : `This is your agency's private channel with the DSP Connect team.\n\n•  *One thread per client.* Start a thread with the client's name and everything about that account stays there. We never contact your clients.\n•  *Every new client starts with a plan:* <${planner}|the free ad planner> gives you the plan and sample ads in the client's brand.\n•  *Ask anything, any hour.* Sol answers first and brings in our team for anything about a specific account.`,
    link: [es ? "Planificador de anuncios" : "Ad planner", planner],
  };
}

/** The channel for a client, partner or agency: found, or created with the team in it and a welcome posted. */
/**
 * Who may have a channel (owner rule, 2026-11-29): paying clients, approved Sales Partners and approved agencies only.
 * A client's payment is checked here. A partner's or agency's approval is checked by the caller, who passes `approved`.
 * `only` limits the call to one kind of account (the client setup page may only ever act on a client).
 */
export async function ensureSubjectChannel(subject: string, opts: { approved?: boolean; only?: Subject["type"] } = {}): Promise<Link | null> {
  if (!slackOn()) return null;
  const have = await linkOf(subject);
  if (have && !opts.only) return have;
  const s = await subjectOf(subject);
  if (!s || (opts.only && s.type !== opts.only)) return null;
  if (s.type === "client" && !s.paid) return null;
  if (s.type === "client" && (await agencyOf(subject))) return null; // an agency's client stays with the agency: no channel with us
  if (have) return have;
  if (s.type !== "client" && !opts.approved) return null;
  const ch = await ensureChannel(`${s.type}-${slug(s.business || s.name || s.email.split("@")[0])}`, true);
  if (!ch) return null;
  await saveLink(subject, s.type, ch.id, ch.name);
  const w = welcome(s, subject);
  await inviteTeam(ch.id, true);
  await slack("conversations.setTopic", { channel: ch.id, topic: w.topic.slice(0, 250) });
  const ts = await post(ch.id, w.title, w.text);
  if (ts) await slack("pins.add", { channel: ch.id, timestamp: ts }, ["already_pinned"]);
  if (w.link) await slack("bookmarks.add", { channel_id: ch.id, title: w.link[0], type: "link", link: w.link[1] }, ["not_allowed_token_type", "restricted_action"]);
  const where = await internal(s.type === "partner" ? "partners" : s.type === "agency" ? "leads" : "setup");
  if (where) await post(where, "", `Channel <#${ch.id}> is ready for *${esc(s.business || s.name || s.email)}* (${s.type}). ${s.type === "client" ? "Their Slack invitation is emailed to them automatically; their setup page lets them send it again." : "They are not in it yet: invite them from the back office."}`);
  return linkOf(subject);
}

/** Invites the client, partner or agency into their channel by email (Slack Connect: they join from their own Slack, or a free one). */
export async function inviteExternal(subject: string, email?: string, opts: { approved?: boolean; only?: Subject["type"] } = {}): Promise<{ ok: boolean; error?: string; channel?: string }> {
  const link = await ensureSubjectChannel(subject, opts);
  if (!link) return { ok: false, error: "no_channel" };
  const to = (email || (await subjectOf(subject))?.email || "").trim().toLowerCase();
  if (!to) return { ok: false, error: "no_email" };
  await inviteTeam(link.channel_id, true); // the team and Fin are there before the guest arrives
  const r = await slack("conversations.inviteShared", { channel: link.channel_id, emails: [to], external_limited: true });
  if (!r.ok) return { ok: false, error: r.error, channel: link.channel_name || "" };
  await secretRpc("slack_link_invited", { p_subject: subject, p_email: to }).catch(() => null);
  return { ok: true, channel: link.channel_name || "" };
}

// ---------- hooks used by the rest of the site ----------
/** Posts an email the system just sent into the right channel: the client's, the partner's, or the team's daily list. */
export async function mirror(subject: string, type: "lead" | "partner" | "team", kind: string, to: string, title: string, html: string) {
  if (!slackOn()) return;
  if (type === "team") { const ch = await internal("daily"); if (ch) await post(ch, title, htmlToMrkdwn(html)); return; }
  const text = htmlToMrkdwn(html);
  const s = await subjectOf(subject);
  if (!s) return;
  const mine = s.email.toLowerCase() === to.toLowerCase();
  if (mine) {
    const link = await linkOf(subject);
    if (link) await post(link.channel_id, title, text);
  }
  // Their Sales Partner hears about it in the partner's own channel: the email meant for the partner, or one line on a milestone.
  if (s.partner_id) {
    const p = await linkOf(s.partner_id);
    if (p && !mine) await post(p.channel_id, title, text);
    else if (p && /^(live|low_budget_|budget_out_)/.test(kind)) await post(p.channel_id, "", `Your client *${esc(s.business || s.name || "a client you referred")}*: ${esc(title)}.`);
  }
  if (mine && kind === "live") { const w = await internal("wins"); if (w) await post(w, "", `:rocket: *${esc(s.business || s.email)}* is live.`); }
}

const TEAM_ROUTE: Record<string, InternalKey> = { paid: "payments", intake: "setup", plan_edit: "setup", market_check: "leads", account: "leads", agency: "leads", plan: "leads" };
/** The team alert that also goes by email, posted in the matching team channel. */
export async function teamAlert(kind: string, label: string, fields: Record<string, unknown>) {
  if (!slackOn()) return;
  // First alert after Slack is connected: build the team channels, the playbook and the example channel once.
  if (!(await linkOf(INTERNAL.daily.id))) { await setupWorkspace(); await demoChannel(); }
  const ch = await internal(TEAM_ROUTE[kind] || (/partner/i.test(kind) ? "partners" : "leads"));
  if (!ch) return;
  const who = String(fields.business || fields.Business || fields.email || "");
  const lines = Object.entries(fields).filter(([, v]) => v !== null && v !== undefined && v !== "")
    .map(([k, v]) => { const val = String(v); return `•  *${esc(k.replace(/_/g, " "))}:* ${/^https?:\/\/\S+$/.test(val) ? `<${val}>` : esc(val.slice(0, 600))}`; });
  await post(ch, `${label}${who ? ": " + who : ""}`, lines.join("\n"));
}

/** A win, told three ways at once: to the client, to their Sales Partner, and to the team. */
export async function postWin(subject: string, text: string): Promise<{ ok: boolean; where: string[] }> {
  const where: string[] = [];
  const s = await subjectOf(subject);
  if (!s || !text.trim()) return { ok: false, where };
  const body = esc(text.trim().slice(0, 2500));
  const es = s.lang === "es";
  const link = await ensureSubjectChannel(subject);
  if (link && (await post(link.channel_id, es ? ":trophy: Una buena noticia" : ":trophy: A win worth sharing", body))) where.push(`#${link.channel_name}`);
  if (s.partner_id) {
    const p = await linkOf(s.partner_id);
    if (p && (await post(p.channel_id, `:trophy: Your client ${s.business || ""}`.trim(), body))) where.push(`#${p.channel_name}`);
  }
  const w = await internal("wins");
  if (w && (await post(w, `:trophy: ${s.business || s.email}`, body))) where.push(`#${INTERNAL.wins.name}`);
  return { ok: where.length > 0, where };
}

// ---------- one-time setup and the example channel ----------
const PLAYBOOK = `# How we use Slack at DSP Connect

We keep clients by being proactive and over-communicating wins. Slack is where that happens without anyone having to ask.

## Channels
|Channel|Who is in it|What gets posted|
|---|---|---|
|client-(business)|The business owner, our team, Sol|Welcome, every setup step, going live, the weekly summary, budget notices, wins|
|partner-(name)|The Sales Partner and their reps, our team, Sol|A client they brought paid, went live or is running low; commission paid; wins for their clients|
|agency-(name)|The agency's people, our team, Sol|One thread per client. We never contact an agency's clients|
|dsp-leads|Team only|Demo opens, ad plans, sign-ups|
|dsp-payments|Team only|Every payment|
|dsp-client-setup|Team only|Briefs, plan confirmations, plan changes, new client channels|
|dsp-daily|Team only|The daily list of what needs doing|
|dsp-wins|Team only|Go-lives and every win shared|
|dsp-partners|Team only|Sales Partner applications, approvals, team changes|

## What is automatic
- Only paying clients, approved Sales Partners and approved agencies get a channel. A client's is created when they pay, a Sales Partner's when they are approved, and an agency's from the back office once it is marked approved.
- Every email the system sends a client or partner is also posted in their channel.
- Joining Slack is a setup step for every client: their invitation is emailed when they pay, and their setup page can send it again. Partners and agencies are invited from the back office.

## What we do by hand
- **Post wins.** In the back office, write the win once; it goes to the client, their Sales Partner and dsp-wins together.
- **Answer when Sol hands over.** Sol answers first in every client, partner and agency channel.

## Rules that never change
- No promised results. A win is a fact: what ran, what was counted.
- Sol never recommends adding money.
- We never send anyone to book a call.
- One client per channel. Never mention one client in another's channel.
`;

/** Creates the team channels and the playbook. Safe to run again. */
export async function setupWorkspace(): Promise<string[]> {
  const out: string[] = [];
  const who = await slack("auth.test", {});
  if (!who.ok) return [`Slack did not accept the token (${who.error}).`];
  out.push(`Connected to the "${who.team}" workspace as ${who.user}.`);
  for (const k of Object.keys(INTERNAL) as InternalKey[]) {
    const id = await internal(k);
    out.push(id ? `#${INTERNAL[k].name} is ready.` : `Could not create #${INTERNAL[k].name}.`);
  }
  const daily = await internal("daily");
  if (daily) {
    const c = await slack("conversations.canvases.create", { channel_id: daily, document_content: { type: "markdown", markdown: PLAYBOOK } }, ["channel_canvas_already_exists"]);
    out.push(c.ok ? "Playbook added as the canvas of #dsp-daily." : c.error === "channel_canvas_already_exists" ? "Playbook canvas already there." : `Playbook canvas not added (${c.error}).`);
  }
  // Fin joins every client, partner and agency channel that exists already, and each new one.
  if (await finFound()) {
    let n = 0;
    for (const l of await allLinks()) if (l.kind !== "internal" && (await inviteTeam(l.channel_id, true))) n++;
    out.push(`Sol is in the workspace and in ${n} client, partner and agency channel${n === 1 ? "" : "s"}; it is added to each new one.`);
  } else out.push("Sol was not found in this Slack workspace: connect Slack in Intercom (Settings > Channels > Slack).");
  return out;
}

/** An example client channel with a full timeline, so the team can see what a client sees. Fictional business. */
export async function demoChannel(): Promise<string[]> {
  const have = await linkOf(DEMO_ID);
  if (have) return [`The example channel #${have.channel_name} already exists.`];
  const ch = await ensureChannel("client-example-saguaro-smile", true);
  if (!ch) return ["Could not create the example channel."];
  await saveLink(DEMO_ID, "demo", ch.id, ch.name);
  await inviteTeam(ch.id, true);
  await slack("conversations.setTopic", { channel: ch.id, topic: "EXAMPLE ONLY · Saguaro Smile Studio is a fictional dental practice · this is what a client sees" });
  const o = siteOrigin();
  const posts: [string, string][] = [
    ["Example channel", "This channel shows what a client sees from payment through their first weeks live. *Saguaro Smile Studio is fictional and every number below is sample data.* Real client channels are created automatically when a client pays."],
    ["Welcome, Maya", `This is your private channel with the DSP Connect team for *Saguaro Smile Studio*.\n\n•  *We tell you what is happening before you have to ask:* each setup step, the day your ads go live, your weekly summary and where your budget stands.\n•  *Ask anything here, any hour.* Sol, our assistant, answers first and brings in our team when needed.\n•  *Your setup page:* <${o}/planner|see your progress and your plan>.\n\nAdvertising can't guarantee results; what you will always see here is what was done and what was counted.`],
    ["Plan confirmed: we are building your campaign", "Thank you. You confirmed your ad plan, and that is the go-ahead we needed. There is no second plan to approve.\n\n•  *We build your campaign from your plan:* account, tracking, ads and audience.\n•  *We make your final ads from your sample designs,* without the watermark, and you approve each one before it runs.\n•  *Your ads go live* within 14 days of your payment."],
    ["Setup step done: Account created", ":white_check_mark: Account created\n:white_check_mark: Tracking placed\n:white_large_square: Ads approved (in progress)\n:white_large_square: Audience built (in progress)\n\nNothing is waiting on you right now."],
    ["Your ads are live", "Your campaign started running today on streaming TV, display and retargeting across Phoenix. The first two weeks are the learning period, so we leave the ads and audience alone. Your first weekly summary arrives Monday."],
    ["Your week: $182 of your budget ran (sample data)", "•  *Spent this week:* $182.40\n•  *Budget left:* $1,317.60 of $1,500.00\n•  *At this pace:* about 7 more weeks\n\nThis is for your information. Reply here with any question."],
    [":trophy: A win worth sharing", "Your streaming TV commercial was shown in full 4,210 times this week, and 23 people who saw an ad then visited your booking page (sample data). We are moving more of next week's budget to the two placements that produced those visits."],
    ["Your ad balance is below $250 (sample data)", "You have *$236.10* of your $1,500.00 ad budget left.\n\nFresh monthly ads are made only while your balance is $250 or more and your ads are actively running. Below that, making new ads pauses; the ads you already have keep running until the budget is used.\n\nThis is for your information."],
  ];
  for (const [t, b] of posts) await post(ch.id, t, b);
  return [`Example channel #${ch.name} created with ${posts.length} posts.`];
}
