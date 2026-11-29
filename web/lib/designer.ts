import { generateText, Output, type ModelMessage } from "ai";
import { z } from "zod";
import { BANNER_SIZES, hostNote, type BannerCopy, type CreativeCopy } from "./creative";
import { claude } from "./planner";

// The ad studio: Claude as art director and designer. For one business it sets three distinct creative concepts,
// designs every banner size by hand in HTML/CSS for each, then reviews the rendered images and fixes what's off.

export const DESIGN_MODEL = process.env.DESIGN_MODEL || "claude-sonnet-5-5";
export type SizeKey = `${number}x${number}`;
export const SIZE_KEYS = BANNER_SIZES.map((s) => `${s.w}x${s.h}` as SizeKey);

export type Concept = { name: string; idea: string; direction: string; headFont: string; bodyFont: string; angle: number; palette: string[] };
export type DesignedConcept = Concept & { html: Record<string, string> };
export type Asset = { key: string; dataUrl: string; w: number; h: number; note: string };

export type BrandBrief = {
  business: string; host: string; industry: string; area: string; offer: string; customer: string; lang: "en" | "es";
  colors: string[]; fonts: string[]; serif: boolean; siteTitle: string; siteDescription: string; headings: string[];
};

const imgPart = (dataUrl: string) => {
  const [head, b64] = dataUrl.split(",");
  return { type: "file" as const, data: b64, mediaType: head.replace(/^data:|;base64$/g, "") };
};

const ART_SYSTEM = `You are the executive creative director of an award-winning advertising agency. You set the creative direction for a set of display banner ads for one specific local or online business, using its real brand: logo, colours, fonts, photos and voice.

Your job is to make ads that look like a top designer made them for this brand alone. Never generic, never template-like.

Write three distinct creative concepts. They must differ in idea, composition and typographic voice. For example: photo-led and emotional; bold typographic statement; graphic and offer-led with a distinctive device drawn from the brand (a shape from the logo, a pattern, a colour-blocking system). Each concept names:
- a one-line idea,
- a precise visual direction (composition, how the photo is used and cropped, colour use with exact hex values from the brand, type treatment, graphic devices, how the call-to-action button looks),
- a headline font and a body font, both real Google Fonts families. Use the brand's own fonts when they are Google Fonts; otherwise pick a pairing that matches the brand's personality,
- which copy angle (0, 1 or 2) it uses.
Stay true to the brand's colours. Respect the brand: a law firm is not playful, a children's party venue is not austere.`;

const conceptSchema = z.object({
  concepts: z.array(z.object({
    name: z.string().describe("Short concept name, 2-4 words."),
    idea: z.string().describe("The idea in one sentence."),
    direction: z.string().describe("Precise art direction for the designer, 60-140 words."),
    headFont: z.string().describe("Google Fonts family for headlines, exact name."),
    bodyFont: z.string().describe("Google Fonts family for body and button text, exact name."),
    angle: z.number().int().min(0).max(2),
    palette: z.array(z.string()).describe("The exact hex colours this concept uses, main colour first (3 to 5)."),
  })).length(3),
});

const DESIGN_SYSTEM = `You are a senior digital designer at a top agency, hand-crafting display banner ads in HTML and CSS for one brand, following the creative director's concept. Your banners must look custom-designed for this brand, at the level of a professional agency, not a template.

Craft:
- Compose each size for its own shape. A 728x90 leaderboard and a 160x600 skyscraper are different compositions, not the same layout squeezed. Use real typographic hierarchy, deliberate alignment, generous but purposeful spacing and contrast.
- Use the brand's colours (exact hex values given), the concept's fonts and the brand's real logo and photos. Use CSS freely: absolute positioning, flexbox, grid, clip-path, border-radius, gradients, mix-blend-mode, filters, transforms, shapes and lines. Crop photos with object-fit and object-position so the subject is well placed.
- Text over a photo must stay clearly readable (overlay, scrim, panel or careful placement).
- Every size shows the logo, the headline and a clear call-to-action button. The supporting line is optional on 728x90, 320x50 and 160x600 if space is tight; on 320x50 use the short line instead of the headline. Minimum text size 11px (10px allowed on 320x50).
- Use the copy exactly as given. Do not add claims, prices, ratings, badges, phone numbers or words of your own.
- No emoji, arrows, icons or special symbols in text (fonts don't have them; draw an arrow with CSS if needed), no clip art, no fake UI, no lorem ipsum.

Technical rules:
- For each size return one HTML fragment: a single root <div class="ad"> exactly that many pixels wide and tall (position:relative; overflow:hidden), with one <style> element inside it. Scope every CSS rule under .ad. Use px units.
- Fonts: use the font-family names given; they are loaded for you. Always add a generic fallback (sans-serif or serif).
- Images: use only these placeholders as src or url() values: {{LOGO}} and the {{PHOTO_n}} placeholders listed. No other URLs, no external resources, no JavaScript.
- If the background is white or very light, give the root a 1px solid border in a light grey so the ad's edge is visible.`;


const REVIEW_SYSTEM = `You are the executive creative director reviewing rendered banner ads before they go to the client. You see the actual images. Be demanding, as at a top agency.

Check each size for: text cut off or overflowing, decorative elements or devices clipped awkwardly by the ad's edge, headline letters touching or cut by the edge (keep at least 8px clear unless it is an unmistakable, intentional full-bleed treatment), overlapping elements, illegible text (contrast, size), a missing or tiny logo, a weak or missing call-to-action button, a badly cropped photo (cut-off faces, subject hidden behind text), awkward empty space, misalignment, and anything that looks generic or template-like rather than crafted for this brand.

Return corrected HTML only for the sizes that clearly need it (at most 3), keeping what works, following the same technical rules (single root <div class="ad"> of exact size, scoped <style>, placeholders only, no JavaScript). Return an empty list if every size is already at a professional standard.`;

const reviewSchema = z.object({
  fixes: z.array(z.object({ size: z.enum(SIZE_KEYS as [string, ...string[]]), problem: z.string(), html: z.string() })),
});

function brandText(b: BrandBrief, assets: Asset[], copy: CreativeCopy) {
  return [
    `Business: ${hostNote(b.business, b.host)}, ${b.industry}${b.area ? `, ${b.area}` : ""}.`,
    `Offer: ${b.offer}. Customers: ${b.customer}.`,
    `Website title: ${b.siteTitle}. Description: ${b.siteDescription}.`,
    b.headings.length ? `Website headings: ${b.headings.slice(0, 10).join(" | ")}` : "",
    `Brand colours (from their website, most used first): ${b.colors.join(", ") || "none found; derive a fitting palette from the logo and photos"}.`,
    `Fonts their website uses: ${b.fonts.join(", ") || "unknown"}${b.serif ? " (serif headings)" : ""}.`,
    `Assets (shown as images, in this order): ${assets.map((a) => `{{${a.key}}} ${a.w}x${a.h} ${a.note}`).join("; ") || "no logo or photos found; design with type, colour and shape, and show the business name as a wordmark"}.`,
    `Copy angles:\n${copy.banners.map((c, i) => `${i}: headline "${c.headline}" | line "${c.line}" | button "${c.cta}"`).join("\n")}\nShort line for 320x50: "${copy.short}"`,
    b.lang === "es" ? "The ads are in Spanish (copy above is final)." : "",
  ].filter(Boolean).join("\n");
}

// The brand images and brief are the same for every call of a run, so they're cached after the first one.
const cache = { anthropic: { cacheControl: { type: "ephemeral" } } };
const withImages = (text: string, assets: Asset[], extra?: string): ModelMessage[] => [
  { role: "user", content: [...assets.map((a) => imgPart(a.dataUrl)), { type: "text", text, providerOptions: cache }, ...(extra ? [{ type: "text" as const, text: extra }] : [])] },
];

export async function artDirect(b: BrandBrief, assets: Asset[], copy: CreativeCopy): Promise<Concept[] | null> {
  const model = claude(DESIGN_MODEL);
  if (!model) return null;
  const { output } = await generateText({
    model, system: ART_SYSTEM, messages: withImages(`Set the creative direction.${b.lang === "es" ? " Write each concept's name and idea in Spanish (usted), since the client reads them; the art direction for the designer can stay in English." : ""}\n\n${brandText(b, assets, copy)}`, assets),
    output: Output.object({ schema: conceptSchema }), maxOutputTokens: 3000, maxRetries: 1, abortSignal: AbortSignal.timeout(60_000),
  });
  return (output as z.infer<typeof conceptSchema>).concepts;
}

const htmlSchema = z.object({ html: z.string().describe("The complete HTML fragment for this size.") });

function conceptBrief(c: Concept, b: BrandBrief, assets: Asset[], copy: CreativeCopy) {
  const angle: BannerCopy = copy.banners[c.angle] || copy.banners[0];
  return `${brandText(b, assets, copy)}

The concept to design: "${c.name}". ${c.idea}
Art direction: ${c.direction}
Fonts: headlines "${c.headFont}", body and button "${c.bodyFont}".
Copy for every size: headline "${angle.headline}" | supporting line "${angle.line}" | button "${angle.cta}" | 320x50 line "${copy.short}".`;
}

async function designOne(brief: string, assets: Asset[], extra: string) {
  const model = claude(DESIGN_MODEL)!;
  const { output } = await generateText({
    model, system: DESIGN_SYSTEM, messages: withImages(brief, assets, extra),
    output: Output.object({ schema: htmlSchema }), maxOutputTokens: 6000, maxRetries: 1, abortSignal: AbortSignal.timeout(110_000),
  });
  return (output as { html: string }).html;
}

/** One size of a concept, in the visual language of its approved 300x250 master; one more try if the first fails. */
export async function designSize(c: Concept, b: BrandBrief, assets: Asset[], copy: CreativeCopy, size: SizeKey, master: string) {
  const extra = `Here is the approved 300x250 master for this concept:\n${master}\n\nNow design the ${size} size in the same visual language (same fonts, colours, devices and photo treatment), composed specifically for a ${size} format.`;
  const brief = conceptBrief(c, b, assets, copy);
  return designOne(brief, assets, extra).catch(() => designOne(brief, assets, extra)).catch((e) => { console.error("size design failed twice", c.name, size, e); return ""; });
}

/** One concept: the 300x250 first (the master that sets the look), then the other sizes from it, in parallel. */
export async function designConcept(c: Concept, b: BrandBrief, assets: Asset[], copy: CreativeCopy): Promise<DesignedConcept> {
  const master = await designOne(conceptBrief(c, b, assets, copy), assets, "Design the 300x250 medium rectangle. It is the master that sets this concept's look for every other size.");
  const rest = await Promise.all(SIZE_KEYS.filter((k) => k !== "300x250").map(async (k) => [k, await designSize(c, b, assets, copy, k, master)] as const));
  return { ...c, html: { "300x250": master, ...Object.fromEntries(rest.filter(([, h]) => h)) } };
}

export async function reviewConcept(d: DesignedConcept, renders: Record<string, Buffer>, b: BrandBrief, assets: Asset[], copy: CreativeCopy, measured: Record<string, string[]> = {}) {
  const model = claude(DESIGN_MODEL)!;
  const parts = SIZE_KEYS.flatMap((k) => renders[k] ? [{ type: "text" as const, text: `Rendered ${k}:` }, { type: "file" as const, data: renders[k].toString("base64"), mediaType: "image/png" }] : []);
  const text = `Brand and copy:\n${brandText(b, assets, copy)}\n\nConcept "${d.name}": ${d.idea}\nArt direction: ${d.direction}\nFonts: "${d.headFont}" / "${d.bodyFont}".\n\nThe HTML of each size:\n${SIZE_KEYS.map((k) => `--- ${k} ---\n${d.html[k]}`).join("\n")}${Object.values(measured).some((m) => m.length) ? `\n\nMeasured from the browser's layout (exact, trust these over your eye; fix each one, they count toward the 3):\n${Object.entries(measured).filter(([, m]) => m.length).map(([k, m]) => `${k}: ${m.join("; ")}`).join("\n")}` : ""}`;
  const { output } = await generateText({
    model, system: REVIEW_SYSTEM,
    messages: [{ role: "user", content: [...parts, { type: "text", text }] }],
    output: Output.object({ schema: reviewSchema }), maxOutputTokens: 12000, maxRetries: 1, abortSignal: AbortSignal.timeout(110_000),
  });
  return (output as z.infer<typeof reviewSchema>).fixes.filter((f) => f.html.includes('class="ad'));
}
