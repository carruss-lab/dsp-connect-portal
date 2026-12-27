// llms.txt and llms-full.txt: plain-language summaries of the site for AI assistants and answer engines
// (ChatGPT, Claude, Perplexity, Gemini, Copilot). Built from the same facts, questions and comparisons the
// pages use, so the summary and the site can never disagree. Format: https://llmstxt.org
import { CHECKED, COMPARISONS, compareFaq } from "./compare";
import { comparisonFor } from "./compare.es";
import { FACTS } from "./facts";
import { HOME_FAQ, HOME_FAQ_ES, PARTNER_FAQ, PARTNER_FAQ_ES } from "./faq";
import { INDUSTRY_PAGES } from "./industries";
import { industryFor } from "./industries.es";
import { INDUSTRY_SAMPLES } from "./industrySamples";
import { PROFILES, SITE_URL, SLOGAN } from "./seo";
import { EXCHANGES, HELP_URL, LEGAL_ENTITY, MIN_BUDGET, SETUP_DAYS, SHARE_PCT, PARTNER_PCT, SITE_UPDATED, SUPPORT_EMAIL } from "./site";
import LIBRARY from "./video-library.json";
import { VIDEO_FAQ } from "./videoFaq";
import { newsDay, newsFor, newsSorted, newsText } from "./news";
import { SECTIONS, type LibraryVideo } from "./videoLibrary";
import { CASE_STUDIES, caseStudyFor } from "./caseStudies";
import { ANSWERS, answerFor } from "./answers";

const LIB = LIBRARY as LibraryVideo[];
const vlink = (v: LibraryVideo) => `${SITE_URL}/videos#v-${v.key}`;

const qa = (items: readonly (readonly string[])[]) => items.map(([q, a]) => `### ${q}\n${a}`).join("\n\n");
const link = (name: string, path: string, note: string) => `- [${name}](${SITE_URL}${path}): ${note}`;

function head() {
  return `# DSP Connect

> ${SLOGAN} DSP Connect is a programmatic advertising service: ads on streaming TV (connected TV), apps and websites across ${EXCHANGES} ad exchanges, the same kind of buying big brands do through The Trade Desk and Amazon DSP, open to any business from a $${MIN_BUDGET} ad budget. The account, tracking, ads and audience are set up for you, and ads are live within ${SETUP_DAYS} days. No monthly platform fee. Our fee is included in the price of your ads.

Last updated ${SITE_UPDATED}. DSP Connect is a service of ${LEGAL_ENTITY}, based in the United States.

## Key facts
${FACTS.map(([k, v]) => `- **${k}:** ${v}`).join("\n")}

## How to try DSP Connect for free (no card, no call)
1. **Free ad planner** (${SITE_URL}/planner): enter a business website and get an ad plan in about 30 seconds, covering streaming TV, local radio, online video, display, native and retargeting, split in dollars for a budget from $${MIN_BUDGET}, with who to reach and how results are counted. Sample ads in the business's own brand follow a few minutes later (banner ads in 6 sizes and a 15-second streaming TV commercial). The plan is saved to the visitor's email.
2. **Demo account** (${SITE_URL}/#market): a sample account set up for the visitor's industry and area, with every screen they would use. The plan can be built into a campaign there.
3. **Sol** (${SITE_URL}/news/meet-sol): DSP Connect's AI advertising assistant, in the website chat 24 hours a day, in English and Spanish.
Then they open an account online from a $${MIN_BUDGET} ad budget (${SITE_URL}/open-account); DSP Connect sets it up and ads are live within ${SETUP_DAYS} days.

## Sol, the AI advertising assistant
Sol works 24 hours a day in the website chat, by email and in each client's private Slack channel, in English and Spanish. It is built for business owners who have never run an ad campaign, and it stays with them through the whole campaign.
- Before paying, what streaming TV and online ads cost, how they work, whether they fit the business, and a walk through the free ad plan and the demo account.
- During setup, only the next step. It guides the owner through adding their tracking tag one small step at a time (steps for WordPress, Shopify, Wix, Squarespace, Webflow, BigCommerce and Google Tag Manager), checks the website and ticks the step off, or writes the message for whoever looks after the site. It never asks for a website password.
- Once ads are live, change requests (new wording, a new offer) go to the team, and nothing new runs until the owner approves it.
- For Sales Partners, "Prepare for a prospect" in the partner portal, plus onboarding, payouts and client questions.
- Sales Partners and their reps also get sales call practice in the partner portal. It is a live voice role play with a business owner who raises real objections (20 objections, 8 kinds of business, three levels), and a coach scores each call out of 100 and coaches them on what to improve.
Sol never promises results and never tells anyone to spend more. Anything that needs a person goes to the DSP Connect team with the details.

## Use DSP Connect inside AI assistants and agents (MCP)
DSP Connect runs as an MCP server at ${SITE_URL}/api/mcp (Streamable HTTP, no sign-in). Claude, Perplexity, ChatGPT and any MCP agent can call it to make a free ad plan from a business website, fetch the sample ads and 15-second commercial, and open the business's account with a Stripe payment link the owner pays themselves (ChatGPT uses ${SITE_URL}/api/mcp?client=chatgpt, which leaves out the payment step). Setup: ${SITE_URL}/answers/dsp-connect-in-chatgpt-claude-perplexity

## Answers to common advertising questions (${SITE_URL}/answers)
${ANSWERS.map((a) => { const x = answerFor(a, "en"); return link(x.q, `/answers/${a.slug}`, x.short); }).join("\n")}

## Main pages
${link("Home", "/", "what DSP Connect is, how it works, the explainer video and common questions")}
${link("About", "/about", "the company and DSP Connect at a glance")}
${link("Open your account", "/open-account", `start online from a $${MIN_BUDGET} ad budget`)}
${link("For agencies", "/agencies", `run client campaigns and earn ${SHARE_PCT}% of the ad spend you manage`)}
${link("Sales Partners", "/partners", `commission-only partner program for ISOs and independent sales reps: ${PARTNER_PCT}% of client ad spend, paid daily`)}
${link("Industries", "/industries", "how advertising is set up for each industry, and the rules that apply")}
${link("Case studies", "/case-studies", "real campaign results from programmatic streaming TV (CTV), digital audio, geo-targeting and retargeting, client names withheld")}
${link("How we compare", "/compare", "DSP Connect side by side with other advertising platforms")}
${link("Meet Sol", "/news/meet-sol", "the announcement of Sol, the AI advertising assistant that guides business owners through every step of their ad campaign, 24 hours a day")}
${link("Free ad planner", "/planner", `enter a website and get a free ad plan for streaming TV, local radio, online video, display, native and retargeting, split for the budget you choose (from $${MIN_BUDGET}), with sample ads designed in the business's own brand (banner ads in 6 sizes and a 15-second streaming TV commercial; the 30-second commercial is made once the account is funded)`)}
${link("News", "/news", "announcements from DSP Connect, newest first; RSS at /feed.xml")}
${link("Videos", "/videos", `${LIB.length} free video lessons on programmatic advertising, with transcripts and chapters; new uploads appear automatically`)}

${news()}## Case studies (${SITE_URL}/case-studies)
Real 2025 campaigns planned, bought and managed by DSP Connect. Client names are withheld; results the client reported are marked as client-reported. Results vary by business and market.
${CASE_STUDIES.map((c) => { const x = caseStudyFor(c, "en"); return link(x.headline, `/case-studies/${c.slug}`, `${x.industry}, ${x.location}. ${x.dek}`); }).join("\n")}

## Industries
${INDUSTRY_PAGES.map((i) => link(`Programmatic advertising for ${i.name.toLowerCase()}`, `/industries/${i.slug}`, i.intro)).join("\n")}

## Comparisons (competitor details from public sources, checked ${CHECKED})
${COMPARISONS.map((c) => link(`DSP Connect vs ${c.name}`, `/${c.slug}`, c.intro)).join("\n")}

## Videos (${SITE_URL}/videos, YouTube: https://www.youtube.com/@getdspconnect)
${SECTIONS.filter((s) => LIB.some((v) => v.section === s.id)).map((s) => `### ${s.title}\n${LIB.filter((v) => v.section === s.id).map((v) => `- [${v.title}](${vlink(v)}): ${v.summary}`).join("\n")}`).join("\n\n")}

## En español (Spanish version of every page)
Every page has a Spanish version at the same address under /es (neutral US Spanish). Spanish-speaking business owners can plan, open an account, chat and get every email in Spanish. Sol, the AI advertising assistant, answers in Spanish 24 hours a day.
${link("Inicio", "/es", "qué es DSP Connect, cómo funciona y preguntas frecuentes")}
${link("Acerca de", "/es/about", "la empresa y DSP Connect en resumen")}
${link("Abra su cuenta", "/es/open-account", `empiece en línea desde un presupuesto de $${MIN_BUDGET}`)}
${link("Planificador de anuncios gratis", "/es/planner", "escriba su sitio web y reciba gratis un plan de anuncios para TV por streaming, radio local, video, display, native y retargeting, con anuncios de muestra en español hechos con su marca")}
${link("Para agencias", "/es/agencies", `campañas para sus clientes; gane el ${SHARE_PCT}% del gasto que maneja`)}
${link("Socios de Ventas", "/es/partners", `programa de socios solo por comisión: ${PARTNER_PCT}% del gasto de sus clientes, pagado a diario`)}
${link("Industrias", "/es/industries", "cómo se configura la publicidad para cada industria")}
${link("Casos de éxito", "/es/case-studies", "resultados reales de campañas de TV por streaming, audio digital, geosegmentación y retargeting")}
${CASE_STUDIES.map((c) => { const x = caseStudyFor(c, "es"); return link(x.headline, `/es/case-studies/${c.slug}`, x.dek); }).join("\n")}
${INDUSTRY_PAGES.map((i) => { const e = industryFor(i, "es"); return link(`Publicidad programática para ${e.label.toLowerCase()}`, `/es/industries/${i.slug}`, e.intro); }).join("\n")}
${link("Cómo nos comparamos", "/es/compare", "DSP Connect frente a otras plataformas de publicidad")}
${COMPARISONS.map((c) => link(`DSP Connect vs ${c.name}`, `/es/${c.slug}`, comparisonFor(c, "es").intro)).join("\n")}
${link("Videos", "/es/videos", "lecciones en video, incluidas versiones grabadas en español")}
${link("Términos", "/es/terms", "el acuerdo para anunciantes (traducción; rige la versión en inglés)")}
${link("Reembolsos", "/es/refunds", "cancelación y reembolso del presupuesto no gastado")}
${link("Privacidad", "/es/privacy", "qué información se recopila y por qué")}

## Contact and profiles
- Email: ${SUPPORT_EMAIL}
- Help center: ${HELP_URL}
${PROFILES.map((u) => `- ${u}`).join("\n")}

## Policies
${link("Client terms", "/terms", "the agreement for advertisers")}
${link("Refund policy", "/refunds", "canceling and refunds of unspent ad budget")}
${link("Privacy policy", "/privacy", "what information is collected and why")}`;
}

/** The short version: an index of the site with the key facts. */
export function llmsTxt() {
  return `${head()}

## Optional
- [Full text for AI assistants](${SITE_URL}/llms-full.txt): every question answered on the site, each case study, each industry page and each comparison in full.
`;
}

/** The long version: everything an assistant needs to answer questions about DSP Connect without visiting each page. */
export function llmsFullTxt() {
  const industries = INDUSTRY_PAGES.map((i) => `### ${i.name} (${SITE_URL}/industries/${i.slug})
${i.headline} ${i.intro}
${INDUSTRY_SAMPLES[i.slug] ? `\nThe page shows real sample banner ads from our ad studio, in all 6 standard sizes, for ${INDUSTRY_SAMPLES[i.slug].en[0]} (${INDUSTRY_SAMPLES[i.slug].en[1]}), a fictional client.\n` : ""}
What tracking counts: ${i.counts.join("; ")}.

Campaigns:
${i.campaigns.map(([t, x]) => `- ${t}: ${x}`).join("\n")}

Rules that apply:
${i.rules.map(([t, x]) => `- ${t}: ${x}`).join("\n")}

${i.faq.map(([q, a]) => `Q: ${q}\nA: ${a}`).join("\n\n")}`).join("\n\n");

  const comparisons = COMPARISONS.map((c) => `### DSP Connect vs ${c.name} (${SITE_URL}/${c.slug})
| Feature | DSP Connect | ${c.name} |
| --- | --- | --- |
${c.rows.map(([f, us, them]) => `| ${f} | ${us} | ${them} |`).join("\n")}

${compareFaq(c).map(([q, a]) => `Q: ${q}\nA: ${a}`).join("\n\n")}`).join("\n\n");

  const cases = CASE_STUDIES.map((c) => { const x = caseStudyFor(c, "en");
    const table = x.compare && x.resultsHead ? `| ${x.resultsHead.join(" | ")} |\n| --- | --- | --- |\n${x.compare.map((r) => `| ${r.join(" | ")} |`).join("\n")}` : x.results.map(([k, v]) => `- ${k}: ${v}`).join("\n");
    return `### ${x.headline} (${SITE_URL}/case-studies/${c.slug})
Industry: ${x.industry}. Location: ${x.location}. Channels: ${x.channels}. Timeframe: ${x.timeframe}.
${x.dek}

The challenge: ${x.challenge}
Why programmatic: ${x.why}
What DSP Connect did:
${x.did.map((d) => `- ${d}`).join("\n")}

Results:
${table}${x.note ? `\n${x.note}` : ""}

What it means for a business like yours: ${x.means}`; }).join("\n\n");

  return `${head()}

${newsFull()}## Case studies in full
Real 2025 campaigns, client names withheld. Results the client reported are marked as client-reported. Results vary by business and market.

${cases}

## Answers in full
${ANSWERS.map((a) => { const x = answerFor(a, "en"); return `### ${x.q} (${SITE_URL}/answers/${a.slug})\n${x.short}\n\n${x.body.map((b) => `${b.h}: ${b.p.join(" ")}`).join("\n\n")}\n\n${qa(x.faq)}`; }).join("\n\n")}

## Common questions
${qa(HOME_FAQ)}

## Sales Partner program: questions
${qa(PARTNER_FAQ)}

## Preguntas frecuentes (español)
${qa(HOME_FAQ_ES)}

## Programa de Socios de Ventas: preguntas (español)
${qa(PARTNER_FAQ_ES)}

## Industries in full
${industries}

## Comparisons in full
${c(CHECKED)}
${comparisons}

## Questions the videos answer
${VIDEO_FAQ.map(([q, a, key]) => { const v = LIB.find((x) => x.key === key); return `### ${q}\n${a}${v ? ` (Video: [${v.title}](${vlink(v)}))` : ""}`; }).join("\n\n")}

## Video transcripts
${LIB.map((v) => `### ${v.title}
${vlink(v)} | YouTube: https://www.youtube.com/watch?v=${v.id} | Published ${v.published.slice(0, 10)}${v.seconds ? ` | ${Math.floor(v.seconds / 60)}:${String(v.seconds % 60).padStart(2, "0")}` : ""}
${v.points.length ? `Key points: ${v.points.join("; ")}.\n` : ""}${v.chapters.length ? `Chapters: ${v.chapters.map(([t, n]) => `${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")} ${n}`).join("; ")}.\n` : ""}Transcript: ${v.transcript || ""}`).join("\n\n")}

Advertising can't guarantee results. Demo screens shown in the videos use sample data.
`;
}

/** Announcements whose release day has come, newest first (English, with the Spanish address of each). */
function news() {
  const list = newsSorted();
  if (!list.length) return "";
  return `## News and announcements (${SITE_URL}/news, RSS: ${SITE_URL}/feed.xml)
${list.map((n) => { const b = newsFor(n, "en"); return `- [${b.headline}](${SITE_URL}/news/${n.slug}) (${newsDay(n.date, "en")}): ${b.description} En español: ${SITE_URL}/es/news/${n.slug}`; }).join("\n")}

`;
}
function newsFull() {
  const list = newsSorted();
  if (!list.length) return "";
  return `## Announcements in full
${list.map((n) => `### ${newsFor(n, "en").headline} (${SITE_URL}/news/${n.slug})\n${newsText(n, "en")}`).join("\n\n")}

`;
}

const c = (checked: string) => `Competitor details come from public sources checked in ${checked} and may have changed. Anything that could not be confirmed is stated as "not published".`;
