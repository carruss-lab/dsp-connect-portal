import { generateText, Output } from "ai";
import { z } from "zod";
import type { Plan } from "./plan";
import { ATTEMPTS } from "./planner";
import type { Brand, Signals } from "./scan";

// Sample ads made from a prospect's ad plan and their own website: a set of banners in their brand, and the
// scripts for a 15- and a 30-second commercial. Everything shown before they pay is a watermarked sample;
// the clean files are only produced once their account is open and funded.

export const BANNER_SIZES = [
  { w: 300, h: 250, name: "Medium rectangle" },
  { w: 728, h: 90, name: "Leaderboard" },
  { w: 320, h: 50, name: "Mobile banner" },
  { w: 160, h: 600, name: "Wide skyscraper" },
  { w: 300, h: 600, name: "Half page" },
  { w: 970, h: 250, name: "Billboard" },
] as const;
export const VARIANTS = 3;

export type BannerCopy = { headline: string; line: string; cta: string };
export type SpotScene = { onscreen: string; say: string; footage: string };
export type Spot = { seconds: 15 | 30; scenes: SpotScene[] };
export type CreativeCopy = { banners: BannerCopy[]; short: string; spots: Spot[]; mood: Mood };
export const MOODS = ["upbeat", "warm", "confident", "calm", "energetic"] as const;
export type Mood = (typeof MOODS)[number];

/** What's stored with the plan (strategies.creative). */
export type Video = { seconds: 15 | 30; status: "queued" | "rendering" | "ready" | "failed"; url?: string; started?: number; eta?: number; retried?: boolean; ver?: number; stale?: boolean };

/** The commercial maker's version. A preview made by an older one is remade once, automatically, the next time
 *  its plan is opened. 2 = the footage editor (2026-11-28 23:54 UTC); 3 = measured title-safe check, symbol
 *  clean-up and a second, broader footage round; 4 = watermark text drawn with real fonts (before, the server
 *  had none and the corner label came out as empty boxes), so every earlier preview is remade. */
export const VIDEO_VERSION = 4;
const EDITOR_SINCE = 1795911257319;
export const videoStale = (v?: Video | null) => !!v && v.status !== "rendering" && v.status !== "queued" && (v.ver ?? ((v.started || 0) >= EDITOR_SINCE ? 3 : 1)) < VIDEO_VERSION;
/** The banner set's repair version: 2 = watermark drawn with real fonts; 3 = sizes whose design had failed are
 *  designed and filled in. Older studio sets are re-drawn from their saved designs (same ads) the next time the
 *  plan is opened. */
export const WATERMARK_VERSION = 3;

export type Creative = {
  /** Banner watermark version (see WATERMARK_VERSION) and when a re-draw started. */
  wm?: number; wmStarted?: number;
  copy?: CreativeCopy;
  brand?: Brand & { name: string };
  copy_model?: string;
  /** designing → ready. "studio" = designed by the ad studio (stored images); "template" = brand templates. */
  status?: "queued" | "designing" | "ready";
  /** When it joined the studio line (status "queued"). */
  queued?: number;
  mode?: "studio" | "template";
  started?: number; finished?: number; eta?: number;
  /** The studio's concepts and their HTML per size (kept to re-render clean files once the account is funded). */
  designs?: { v: number; name: string; idea: string; direction?: string; palette?: string[]; headFont: string; bodyFont: string; angle: number; html: Record<string, string> }[];
  /** When this business already had sample ads from an earlier plan, the plan they belong to. */
  from?: string;
  /** The commercials, once rendered: watermarked preview URLs. */
  v15?: Video; v30?: Video;
};

const scene = z.object({
  onscreen: z.string().describe("Short on-screen text for this shot, at most 6 words. No punctuation at the end."),
  say: z.string().describe("What the voiceover says during this shot."),
  footage: z.string().describe("A stock footage search for this shot, in English, 2 to 4 plain words (e.g. 'dentist smiling patient', 'family backyard summer'). Real-world scenes only, no text or logos."),
});
const schema = z.object({
  banners: z.array(z.object({
    headline: z.string().describe("Banner headline, at most 32 characters. The offer or main benefit, in the business's own terms."),
    line: z.string().describe("Supporting line, at most 70 characters: what makes them the choice, or the area they serve."),
    cta: z.string().describe("Button text, at most 16 characters, matching the action people take on the site (Book now, Call today, Shop now, Get a quote)."),
  })).describe("Exactly 3 different angles: 1) the offer, 2) the reason to choose them, 3) local / convenience."),
  short: z.string().describe("A single line for a tiny 320x50 mobile banner, at most 28 characters."),
  spot15: z.array(scene).describe("A 15-second commercial in 3 or 4 shots. The voiceover across all shots is 30 to 36 words in total."),
  spot30: z.array(scene).describe("A 30-second commercial in 5 to 7 shots. The voiceover across all shots is 62 to 72 words in total. The last shot is the call to action with the website address."),
  mood: z.enum(MOODS).describe("The music mood that suits the business."),
});

const SYSTEM = `You are a senior advertising copywriter at DSP Connect. You write sample ads for a local or online business, from its ad plan and what its website says.

Rules you must follow:
- Use only what the website and plan say: the real offer, services, products and area. Never invent prices, discounts, awards, years in business, ratings, guarantees or claims. If the site shows a specific offer, you may use it.
- No results promises ("double your sales", "best in town") and no superlatives the site does not state.
- For health, legal, financial and insurance businesses, be especially careful: no outcome claims.
- Plain, confident, specific copy. No exclamation marks, no emojis, no hashtags. Keep within the character limits.
- The business's logo appears on every ad, so headlines don't need the business name.
- The last commercial shot ends with the call to action and the website address in its on-screen text (domain only, e.g. "smilestudio.com").
- Footage searches describe real-world scenes that match the business (people, places, products in use). Never search for logos, text or a specific brand.`;

const SPANISH = `

Language: write all ad copy (headline, line, cta, short, onscreen, say) in neutral US Spanish, addressing the customer as "usted". Footage searches stay in English. "mood" stays as listed.`;

const fit = (s: string, n: number) => { const t = s.replace(/\s+/g, " ").replace(/!+/g, ".").trim(); return t.length <= n ? t : t.slice(0, n).replace(/\s+\S*$/, ""); };
const BANNED = /\b(epom|guarantee[ds]?|garantiza\w*|garantía\w*|#1|number one|best in)\b/i;

function tidy(o: z.infer<typeof schema>, host: string): CreativeCopy {
  const ok = (s: string) => !BANNED.test(s);
  const banners = o.banners.filter((b) => ok(b.headline + b.line + b.cta)).slice(0, VARIANTS)
    .map((b) => ({ headline: fit(b.headline, 34), line: fit(b.line, 72), cta: fit(b.cta, 18) }));
  const sc = (a: SpotScene[], n: number) => a.slice(0, n).map((x) => ({ onscreen: fit(x.onscreen, 44), say: fit(x.say, 260), footage: fit(x.footage.replace(/[^a-z0-9 ]/gi, " "), 40) }))
    .filter((x) => ok(x.onscreen + x.say));
  const s15 = sc(o.spot15, 4), s30 = sc(o.spot30, 7);
  for (const s of [s15, s30]) if (host && s.length && !s[s.length - 1].onscreen.toLowerCase().includes(host)) s[s.length - 1].onscreen = fit(`${s[s.length - 1].onscreen} · ${host}`, 60);
  return { banners, short: fit(o.short, 30), spots: [{ seconds: 15, scenes: s15 }, { seconds: 30, scenes: s30 }], mood: o.mood };
}

/** Plain copy from the plan alone, used when no model is available. */
export function ruleCopy(p: Plan, host: string, lang: "en" | "es"): CreativeCopy {
  const es = lang === "es";
  const action = p.learned.action || (es ? "Contáctenos" : "Get in touch");
  const cta = fit(/book|reserv|cita/i.test(action) ? (es ? "Reserve hoy" : "Book today") : /call|llam/i.test(action) ? (es ? "Llame hoy" : "Call today") : /buy|shop|compr/i.test(action) ? (es ? "Compre ahora" : "Shop now") : (es ? "Más información" : "Learn more"), 18);
  const offer = fit(p.learned.offer || (es ? "Su negocio local" : "Your local business"), 34);
  const area = fit(p.learned.area || "", 40);
  const banners = [
    { headline: offer, line: fit(p.learned.customer || "", 72), cta },
    { headline: fit(es ? "Atención en la que puede confiar" : "Service you can count on", 34), line: offer, cta },
    { headline: fit(area ? (es ? `Cerca de usted en ${area}` : `Near you in ${area}`) : offer, 34), line: fit(es ? `Visite ${host}` : `Visit ${host}`, 72), cta },
  ];
  const say15 = es ? `${offer}. Atención cercana, en ${area || "su zona"}. Visite ${host} hoy.` : `${offer}. Here for you in ${area || "your area"}. Visit ${host} today.`;
  return {
    banners, short: fit(`${offer}`, 30), mood: "warm",
    spots: [
      { seconds: 15, scenes: [{ onscreen: offer, say: say15, footage: "happy customer local business" }, { onscreen: host, say: "", footage: "smiling people city" }] },
      { seconds: 30, scenes: [{ onscreen: offer, say: say15, footage: "happy customer local business" }, { onscreen: area || offer, say: "", footage: "neighborhood street day" }, { onscreen: host, say: "", footage: "smiling people city" }] },
    ],
  };
}


// Stores on a platform's own subdomain (cartel-9.myshopify.com) shouldn't have that address shown in their ads:
// it looks unprofessional and isn't what customers know them by. Those ads use the business name instead.
const PLATFORM_HOST = /(^|\.)(myshopify\.com|wixsite\.com|squarespace\.com|godaddysites\.com|wordpress\.com|weebly\.com|square\.site|webflow\.io|carrd\.co|vercel\.app|netlify\.app|business\.site|blogspot\.com|github\.io|ueniweb\.com|mystrikingly\.com|jimdosite\.com|site123\.me)$/i;
/** The address to show in ads: the business's own domain, or "" when it only has a platform subdomain. */
export function adHost(website: string): string {
  const h = website.replace(/^https?:\/\//i, "").replace(/^www\./i, "").replace(/[/?#].*$/, "").toLowerCase();
  return PLATFORM_HOST.test(h) ? "" : h;
}
/** How a brief names the business and its address for the copywriter or designer. */
export const hostNote = (business: string, host: string) => host ? `${business} (${host})` : `${business} (no web address of its own: refer to the business by name and never show a web address)`;

export async function writeCreative(p: Plan, business: string, website: string, s: Signals | null, lang: "en" | "es"): Promise<{ copy: CreativeCopy; model: string }> {
  const host = adHost(website);
  const brief = [
    `Business: ${hostNote(business, host)}`, `Offer: ${p.learned.offer}`, `Customers: ${p.learned.customer}`, `Area: ${p.learned.area}`, `Action people take: ${p.learned.action}`,
    `Goal: ${p.goal}`, `Ad messages the plan calls for: ${p.creative.map((c) => `${c.format}: ${c.message}`).join(" | ")}`,
    s?.reachable ? `Website title: ${s.title}\nWebsite description: ${s.description}\nHeadings: ${s.headings.slice(0, 15).join(" | ")}\nPrices seen: ${s.prices.join(", ") || "none"}\nWebsite text (excerpt):\n${s.text.slice(0, 3500)}` : "The website could not be read; write from the plan.",
  ].join("\n");
  const deadline = Date.now() + 90_000;
  for (const { label, model } of ATTEMPTS) {
    const left = deadline - Date.now();
    if (left < 8_000) break;
    try {
      const { output } = await generateText({
        model, system: lang === "es" ? SYSTEM + SPANISH : SYSTEM, prompt: `Write the sample ads.\n\n${brief}`,
        output: Output.object({ schema }), maxOutputTokens: 8000, maxRetries: 1, abortSignal: AbortSignal.timeout(Math.min(60_000, left)),
      });
      const copy = tidy(output as z.infer<typeof schema>, host);
      if (copy.banners.length >= 2 && copy.spots.every((x) => x.scenes.length >= 2)) return { copy, model: label };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.error("creative model failed", label, msg.slice(0, 300));
      if (!label.startsWith("anthropic-direct/") && !/free tier|no_providers|not have access|not found|unsupported/i.test(msg)) break;
    }
  }
  return { copy: ruleCopy(p, host || business, lang), model: "rules" };
}
