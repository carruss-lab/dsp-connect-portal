import { MIN_BUDGET } from "./site";

// The ad plan the planner writes from a prospect's website. Shared by the server (which writes it),
// the planner page, the demo account (which turns it into a campaign) and the setup page.

export const CHANNELS = {
  ctv: { name: "Streaming TV (CTV)", icon: "live_tv", format: "Video", devices: ["Connected TV", "Set Top Box"] },
  radio: { name: "Local radio", icon: "radio", format: "Audio", devices: ["Mobile", "Desktop", "Smart speaker"] },
  video: { name: "Online video", icon: "smart_display", format: "Video", devices: ["Mobile", "Desktop", "Tablet"] },
  display: { name: "Display", icon: "image", format: "Banner", devices: ["Mobile", "Desktop", "Tablet"] },
  native: { name: "Native", icon: "article", format: "Native", devices: ["Mobile", "Desktop", "Tablet"] },
  retargeting: { name: "Retargeting", icon: "sync", format: "Banner", devices: ["Mobile", "Desktop", "Tablet"] },
} as const;
export type ChannelKey = keyof typeof CHANNELS;
/** Spanish names for the channels and goals (the stored values stay in English). */
export const CHANNEL_ES: Record<ChannelKey, string> = { ctv: "TV por streaming (CTV)", radio: "Radio local", video: "Video en línea", display: "Display", native: "Native", retargeting: "Retargeting" };
export const GOAL_ES: Record<string, string> = { Awareness: "Reconocimiento", "Website visits": "Visitas al sitio web", Conversions: "Conversiones" };
export const channelName = (k: ChannelKey, lang: "en" | "es") => (lang === "es" ? CHANNEL_ES[k] : CHANNELS[k].name);
export const GOAL_OPTIONS = ["Awareness", "Website visits", "Conversions"] as const;
export const TAXONOMIES = ["IAB1 Arts & Entertainment", "IAB3 Business", "IAB5 Education", "IAB7 Health & Fitness", "IAB8 Food & Drink", "IAB10 Home & Garden", "IAB12 News", "IAB13 Personal Finance", "IAB17 Sports", "IAB19 Technology & Computing", "IAB20 Travel", "IAB21 Real Estate"];

export type PlanChannel = { key: ChannelKey; share: number; role: string; why: string; ads: string };
export type Plan = {
  /** The starting ad budget the visitor entered (MIN_BUDGET or more). */
  budget?: number;
  /** False when the website could not be read and the plan rests on what the visitor told us. */
  siteRead?: boolean;
  headline: string;
  learned: { offer: string; customer: string; area: string; action: string; notes: string[] };
  goal: (typeof GOAL_OPTIONS)[number];
  goalWhy: string;
  channels: PlanChannel[];
  targeting: { locations: string[]; ages: string; interests: string[]; audiences: string[]; exclude: string[] };
  tracking: { action: string; steps: string[] };
  creative: { format: string; spec: string; message: string }[];
  launch: string[];
  questions: string[];
  /** What the client asked for when they changed the plan on their setup page. */
  clientNote?: string;
};
export type SavedPlan = { id: string; business: string; website: string; industry: string; market: string; plan: Plan; created_at?: string };

/** The plan's starting budget: what the visitor entered, never below the minimum. */
export const planBudget = (p: Plan) => (p.budget && p.budget >= MIN_BUDGET ? p.budget : MIN_BUDGET);

/** The smallest radio budget we can run. A plan with radio gives it at least this much. */
export const RADIO_MIN = 250;
/** Raises radio to its minimum when a plan gives it less, and shares the rest out in the same proportions. */
export function fitRadio<T extends { key: ChannelKey; share: number }>(channels: T[], budget: number): T[] {
  const total = channels.reduce((t, c) => t + c.share, 0) || 1;
  const need = Math.ceil((RADIO_MIN / budget) * 100);
  const radio = channels.find((c) => c.key === "radio");
  if (!radio || channels.length === 1 || (radio.share / total) * 100 >= need) return channels;
  const rest = total - radio.share || 1;
  return channels.map((c) => ({ ...c, share: c.key === "radio" ? need : Math.max(1, Math.round((c.share / rest) * (100 - need))) }));
}

/** Dollars for each channel out of a starting budget, rounded to $5, adding up exactly. */
export function split(channels: PlanChannel[], budget = MIN_BUDGET) {
  const total = channels.reduce((t, c) => t + c.share, 0) || 1;
  const out = channels.map((c) => ({ ...c, pct: Math.round((c.share / total) * 100), usd: Math.round((budget * c.share) / total / 5) * 5 }));
  const drift = budget - out.reduce((t, c) => t + c.usd, 0);
  if (out.length) out[0].usd += drift;
  return out;
}

/** The first campaign of a plan, as the demo's campaign builder fills it in. */
export function builderPreset(p: Plan, market: string) {
  // The demo builds screen campaigns; we set radio up for the client.
  const screens = p.channels.filter((c) => c.key !== "radio");
  const first = [...(screens.length ? screens : p.channels)].sort((a, b) => b.share - a.share)[0];
  const ch = first && first.key !== "radio" ? CHANNELS[first.key] : CHANNELS.display;
  return {
    name: `${ch.name} · ${p.learned.offer}`.slice(0, 60),
    goal: p.goal,
    format: ch.format,
    geo: p.targeting.locations[0] || (market === "your area" ? "" : market),
    devices: [...ch.devices],
    taxonomies: p.targeting.interests.filter((t) => TAXONOMIES.includes(t)),
    spend: String(planBudget(p)),
  };
}
export type BuilderPreset = ReturnType<typeof builderPreset>;

/** One line about a plan, for the team's email and Intercom. */
export const planSummary = (p: Plan) =>
  `$${planBudget(p).toLocaleString()} budget. ${p.goal}: ${split(p.channels, planBudget(p)).map((c) => `${CHANNELS[c.key].name} ${c.pct}%`).join(", ")}. ${p.headline}`.slice(0, 250);

/** Words for a channel the client adds to their plan themselves (the planner wrote the others). */
export const CHANNEL_DEFAULT: Record<ChannelKey, { en: [string, string, string]; es: [string, string, string] }> = {
  ctv: { en: ["On the big screen at home", "Your commercial plays on streaming TV in the homes you choose.", "15 or 30-second commercial (16:9)"], es: ["En la pantalla grande de casa", "Su comercial sale en TV por streaming en los hogares que usted elija.", "Comercial de 15 o 30 segundos (16:9)"] },
  radio: { en: ["Heard on the radio nearby", "Your ad plays on local radio stations people stream, on music apps and in podcasts, in the area you choose.", "15 or 30-second audio ad"], es: ["Escuchado en la radio local", "Su anuncio suena en emisoras de radio locales que la gente escucha en línea, en apps de música y en podcasts, en la zona que usted elija.", "Anuncio de audio de 15 o 30 segundos"] },
  video: { en: ["Video on phones and computers", "Your video plays before and during the online videos people in your area watch.", "15 or 30-second video"], es: ["Video en teléfonos y computadoras", "Su video sale antes y durante los videos en línea que ve la gente de su zona.", "Video de 15 o 30 segundos"] },
  display: { en: ["Visible every day", "Banner ads on the websites and apps your customers already use.", "Banners in the six standard sizes"], es: ["Visible todos los días", "Banners en los sitios web y apps que sus clientes ya usan.", "Banners en los seis tamaños estándar"] },
  native: { en: ["Part of what they read", "Ads that sit inside the articles and feeds people are reading.", "Image, headline and short text"], es: ["Parte de lo que leen", "Anuncios dentro de los artículos y feeds que la gente está leyendo.", "Imagen, titular y texto corto"] },
  retargeting: { en: ["Bring visitors back", "Ads shown to people who already visited your website.", "Banners in the six standard sizes"], es: ["Traer de vuelta a los visitantes", "Anuncios para las personas que ya visitaron su sitio web.", "Banners en los seis tamaños estándar"] },
};

export type PlanEdit = { goal?: string; channels?: { key: string; share: number }[]; locations?: string; ages?: string; action?: string; note?: string };

/** Applies a client's changes to their plan. Keeps everything the planner wrote that they did not touch. Null when nothing valid is left. */
export function applyPlanEdit(p: Plan, e: PlanEdit, lang: "en" | "es"): Plan | null {
  const seen = new Set<string>();
  const picked = (e.channels || []).filter((c) => c && c.key in CHANNELS && Number(c.share) > 0 && !seen.has(c.key) && seen.add(c.key)).map((c) => ({ key: c.key as ChannelKey, share: Math.min(100, Math.max(1, Math.round(Number(c.share)))) }));
  if (!picked.length) return null;
  const fitted = fitRadio(picked, planBudget(p));
  const total = fitted.reduce((t, c) => t + c.share, 0);
  const channels: PlanChannel[] = fitted.map((c) => {
    const old = p.channels.find((x) => x.key === c.key);
    const [role, why, ads] = CHANNEL_DEFAULT[c.key][lang];
    return { key: c.key, share: Math.max(1, Math.round((c.share / total) * 100)), role: old?.role || role, why: old?.why || why, ads: old?.ads || ads };
  }).sort((a, b) => b.share - a.share);
  const goal = (GOAL_OPTIONS as readonly string[]).includes(e.goal || "") ? (e.goal as Plan["goal"]) : p.goal;
  const locations = (e.locations || "").split(/[,\n;]+/).map((x) => x.trim().slice(0, 80)).filter(Boolean).slice(0, 12);
  const clean = (v: string | undefined, max: number, keep: string) => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : keep);
  return {
    ...p, goal,
    goalWhy: goal === p.goal ? p.goalWhy : lang === "es" ? "Usted eligió esta meta." : "You chose this goal.",
    channels,
    targeting: { ...p.targeting, locations: locations.length ? locations : p.targeting.locations, ages: clean(e.ages, 60, p.targeting.ages) },
    tracking: { ...p.tracking, action: clean(e.action, 200, p.tracking.action) },
    clientNote: typeof e.note === "string" ? e.note.trim().slice(0, 1000) : p.clientNote,
  };
}
