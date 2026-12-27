import { after } from "next/server";
import { POST as makePlan } from "../strategy/route";
import { GET as adsStatus } from "../creative/route";
import { POST as openAccount } from "../lead/route";
import { CHANNELS, planBudget, split, type Plan } from "@/lib/plan";
import { INDUSTRIES, MIN_BUDGET, PLAN_BUDGET, SETUP_DAYS, siteOrigin } from "@/lib/site";
import { isUuid } from "@/lib/server";

// DSP Connect as an MCP server, so a business owner asking ChatGPT, Claude, Perplexity or any other AI
// assistant about advertising can get an ad plan, sample ads and a commercial, and open a paid campaign,
// without leaving the chat. Every tool reuses the site's own routes, so a plan made here is the same plan
// (same limits, same emails, same lead, same Stripe payment) as one made on getdspconnect.com/planner.
//
// Transport: MCP Streamable HTTP, stateless. Each POST carries one JSON-RPC message (or a batch) and gets a
// plain JSON answer. GET is not offered (no server-to-client stream), which the spec allows.

export const maxDuration = 60;

const PROTOCOL_VERSIONS = ["2025-11-25", "2025-06-18", "2025-03-26", "2024-11-05"];
const SERVER = { name: "dsp-connect", title: "DSP Connect", version: "1.0.0", websiteUrl: "https://getdspconnect.com" };

// Describes what the server does. Directory reviewers (Claude, ChatGPT) reject text that steers the model or
// promotes, so this says what the tools are for and nothing more.
const INSTRUCTIONS =
  "DSP Connect plans and runs streaming TV (CTV) and online advertising for businesses of any size. " +
  "These tools write a free ad plan and strategy from a business's website (channels, budget split, audiences, ads needed, how results are counted), " +
  "return the sample banner ads and 15-second commercial designed for that plan in the business's brand, and, where offered, open the business's account so the owner can pay their starting ad budget. " +
  "The plan is emailed to the owner, so ask the user for their email rather than guessing it. Advertising cannot guarantee results.";

// ChatGPT's app directory allows commerce only for physical goods and no links to a checkout page, so the
// ChatGPT listing (/api/mcp?client=chatgpt) leaves out launch_campaign and points to the plan page on our
// own site, where the owner opens their account. Every other client gets all three tools.
const isChatGpt = (req: Request) => new URL(req.url).searchParams.get("client") === "chatgpt";

const TERMS = () => `${siteOrigin()}/terms`;
const REFUNDS = () => `${siteOrigin()}/refunds`;

const TOOLS = [
  {
    name: "make_ad_plan",
    title: "Make a free ad plan",
    description:
      "Writes a free advertising plan and strategy for a business from its website: the channel mix (streaming TV / CTV, local radio, online video, display, native, retargeting), " +
      "the budget split in dollars, who to reach, the ads needed and how results are counted. It also starts designing free sample ads in the business's brand " +
      "(banner ads in 6 sizes and a 15-second TV commercial), ready a few minutes later. The plan is emailed to the owner and saved so it carries into their account. " +
      "For a business of any size that wants an advertising or marketing plan or strategy, TV or streaming TV (CTV) ads, a TV commercial, local radio ads, online video, banner or display ads, retargeting, or local advertising by city or ZIP code. The email must come from the user.",
    inputSchema: {
      type: "object",
      properties: {
        website: { type: "string", description: "The business's website, for example yourbusiness.com." },
        business: { type: "string", description: "The business name." },
        email: { type: "string", description: "The owner's work email. The plan is sent here and saved to it. Ask the user; never guess." },
        industry: { type: "string", enum: INDUSTRIES, description: "The closest industry. Use Other if none fits." },
        market: { type: "string", description: "Where their customers are: a city, ZIP codes, a region, a state or the whole country." },
        budget: { type: "integer", minimum: MIN_BUDGET, description: `Starting ad budget in US dollars, $${MIN_BUDGET} or more. If the user has none in mind, use ${PLAN_BUDGET}.` },
        language: { type: "string", enum: ["en", "es"], description: "Language for the plan and emails. Use es for Spanish speakers." },
      },
      required: ["website", "business", "email", "industry", "market"],
      additionalProperties: false,
    },
    annotations: { title: "Make a free ad plan", readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: true },
  },
  {
    name: "get_sample_ads",
    title: "Get the sample ads",
    description:
      "Checks on the free sample ads designed for a plan from make_ad_plan, and returns them when ready: banner ads in 6 sizes in three design directions and the 15-second commercial with its narration script. " +
      "They usually take a few minutes after the plan. Samples are watermarked previews; final ads with music and voice are made once the account is funded.",
    inputSchema: {
      type: "object",
      properties: { plan_id: { type: "string", description: "The plan_id that make_ad_plan returned." } },
      required: ["plan_id"],
      additionalProperties: false,
    },
    annotations: { title: "Get the sample ads", readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  },
  {
    name: "launch_campaign",
    title: "Launch the campaign",
    description:
      "Opens the business's DSP Connect account with their ad plan attached and returns a secure Stripe payment link for their starting ad budget. " +
      `Ads go live within ${SETUP_DAYS} days of payment, and the owner approves every ad before it runs. ` +
      "For when the owner has said they want to launch. It requires agreed_to_terms, which is true only when the owner has agreed to the terms and refund policy linked in the plan result. " +
      "It charges nothing itself: the owner pays on Stripe's page from the link it returns.",
    inputSchema: {
      type: "object",
      properties: {
        plan_id: { type: "string", description: "The plan_id that make_ad_plan returned." },
        email: { type: "string", description: "The same email the plan was made with." },
        name: { type: "string", description: "The owner's full name." },
        business: { type: "string", description: "The business name." },
        budget: { type: "integer", minimum: MIN_BUDGET, description: `Starting ad budget in US dollars to pay now, $${MIN_BUDGET} or more.` },
        phone: { type: "string", description: "Optional phone number." },
        website: { type: "string", description: "The business's website." },
        industry: { type: "string", enum: INDUSTRIES },
        market: { type: "string", description: "Where their customers are." },
        agreed_to_terms: { type: "boolean", description: "True only if the user has read and agreed to the DSP Connect terms in this conversation." },
        language: { type: "string", enum: ["en", "es"] },
      },
      required: ["plan_id", "email", "name", "business", "budget", "agreed_to_terms"],
      additionalProperties: false,
    },
    annotations: { title: "Launch the campaign", readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: true },
  },
];

type Json = Record<string, unknown>;
type RpcMsg = { jsonrpc?: string; id?: string | number | null; method?: string; params?: Json };

const str = (v: unknown) => (typeof v === "string" ? v : "");
const text = (t: string, structured?: Json, isError = false) => ({ content: [{ type: "text", text: t }], ...(structured ? { structuredContent: structured } : {}), ...(isError ? { isError: true } : {}) });

/** Calls one of the site's own route handlers with a JSON body, as the planner page would. */
async function call(handler: (req: Request) => Promise<Response>, path: string, body: Json, who: string) {
  const res = await handler(new Request(`${siteOrigin()}${path}`, {
    method: "POST",
    // The planner limits plans per visitor address. Requests from AI assistants all come from a few shared
    // servers, so each person counts by their email instead (the per-email limit still applies).
    headers: { "Content-Type": "application/json", "x-forwarded-for": `mcp:${who}` },
    body: JSON.stringify(body),
  }));
  let data: Json = {};
  try { data = (await res.json()) as Json; } catch {}
  return { ok: res.ok, status: res.status, data };
}

function planText(id: string, business: string, plan: Plan, es: boolean, canLaunch: boolean) {
  const budget = planBudget(plan);
  const link = `${siteOrigin()}${es ? "/es" : ""}/planner?plan=${id}`;
  const rows = split(plan.channels, budget).map((c) => `- ${CHANNELS[c.key].name}: ${c.pct}% ($${c.usd.toLocaleString("en-US")}). ${c.role}. ${c.why}`).join("\n");
  return [
    `Ad plan for ${business}`,
    plan.headline,
    plan.siteRead === false ? "(We could not read the website, so this plan rests on the details given.)" : "",
    `\nWhat we learned: ${plan.learned.offer}. Customers: ${plan.learned.customer} Area: ${plan.learned.area}.`,
    `\nGoal: ${plan.goal}. ${plan.goalWhy}`,
    `\nChannel mix for a $${budget.toLocaleString("en-US")} starting budget:\n${rows}`,
    `\nWho to reach: ${plan.targeting.audiences.join("; ")}. Locations: ${plan.targeting.locations.join(", ")}. Ages: ${plan.targeting.ages}.`,
    `\nAds needed:\n${plan.creative.map((c) => `- ${c.format} (${c.spec}): ${c.message}`).join("\n")}`,
    `\nHow results are counted: ${plan.tracking.action}.`,
    `\nFirst 30 days:\n${plan.launch.map((s, i) => `${i + 1}. ${s}`).join("\n")}`,
    `\nQuestions to confirm before launch:\n${plan.questions.map((q) => `- ${q}`).join("\n")}`,
    `\nFull plan: ${link}`,
    "The plan has also been emailed. Free sample ads in their brand (banners in 6 sizes and a 15-second commercial) are being designed now; call get_sample_ads in a few minutes, or open the plan link to watch them appear.",
    canLaunch
      ? `To launch: accounts start from $${MIN_BUDGET}, with no monthly platform fee (the fee is included in the price of the ads). Ads go live within ${SETUP_DAYS} days of payment, and the owner approves every ad first. Terms: ${TERMS()} Refunds: ${REFUNDS()}`
      : `To launch, the owner opens their account from the plan page (${link}). Ads go live within ${SETUP_DAYS} days of opening the account, and the owner approves every ad first.`,
    "Advertising can't guarantee results; the plan says what each channel is for and how results are counted.",
  ].filter(Boolean).join("\n");
}

async function runTool(name: string, args: Json, client: string, canLaunch: boolean): Promise<Json> {
  const es = args.language === "es";
  const email = str(args.email).trim().toLowerCase();

  if (name === "make_ad_plan") {
    const r = await call(makePlan, "/api/strategy", {
      website: args.website, business: args.business, email, industry: args.industry, market: args.market,
      budget: args.budget ?? PLAN_BUDGET, lang: es ? "es" : "en", source: `mcp | ${client}`.slice(0, 240),
    }, email || "unknown");
    if (!r.ok) return text(str(r.data.error) || "The planner is not available right now. Please try again shortly.", undefined, true);
    const id = str(r.data.id);
    const plan = r.data.plan as Plan;
    // Start the sample ads in their own function, the way the planner page does, so they keep going after this reply.
    after(() => fetch(`${siteOrigin()}/api/creative`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id }) }).catch((e) => console.error("mcp: sample ads start failed", e)));
    const link = `${siteOrigin()}${es ? "/es" : ""}/planner?plan=${id}`;
    return text(planText(id, str(r.data.business), plan, es, canLaunch), { plan_id: id, plan_url: link, business: r.data.business, budget: planBudget(plan), plan, terms_url: TERMS(), refunds_url: REFUNDS() });
  }

  if (name === "get_sample_ads") {
    const id = str(args.plan_id);
    if (!isUuid(id)) return text("That plan_id is not valid. Use the plan_id from make_ad_plan.", undefined, true);
    const res = await adsStatus(new Request(`${siteOrigin()}/api/creative?id=${id}`));
    if (!res.ok) return text("We could not find the sample ads for that plan.", undefined, true);
    const v = (await res.json()) as {
      ready: boolean; status: string; queue: { ahead: number } | null;
      banners: { w: number; h: number; v: number; name: string; src: string }[];
      spots: { seconds: number; scenes: { onscreen: string; say: string }[] }[];
      videos: { status?: string; url?: string; seconds?: number }[];
    };
    const link = `${siteOrigin()}/planner?plan=${id}`;
    if (v.status === "none") {
      after(() => fetch(`${siteOrigin()}/api/creative`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id }) }).catch(() => {}));
      return text(`The sample ads are starting now. Check again in a few minutes, or open ${link} to watch them appear.`, { ready: false, plan_url: link });
    }
    if (!v.ready) {
      const wait = v.queue ? ` There ${v.queue.ahead === 1 ? "is 1 business" : `are ${v.queue.ahead} businesses`} ahead in the design line.` : "";
      return text(`The sample ads are still being designed.${wait} Check again in a few minutes, or open ${link} to watch them appear.`, { ready: false, status: v.status, plan_url: link });
    }
    const banners = v.banners.map((b) => ({ ...b, src: `${siteOrigin()}${b.src}` }));
    const video = v.videos.find((x) => x.url);
    const script = v.spots.find((s) => s.seconds === 15) || v.spots[0];
    return text([
      `The sample ads are ready. See them all at ${link}`,
      `Banners (${banners.length}):\n${banners.map((b) => `- ${b.w}x${b.h}, design ${b.v + 1}: ${b.src}`).join("\n")}`,
      video?.url ? `15-second commercial: ${video.url}` : "The 15-second commercial is still being made; it will appear on the plan page.",
      script ? `Commercial script:\n${script.scenes.map((s) => `- On screen: ${s.onscreen} | Voice: ${s.say}`).join("\n")}` : "",
      "These are watermarked, silent previews. Final ads with music and the voice they choose, plus a 30-second commercial, are made once the account is open and funded, and the owner approves every ad before it runs.",
    ].filter(Boolean).join("\n\n"), { ready: true, plan_url: link, banners, commercial: video || null, script: script || null });
  }

  if (name === "launch_campaign" && canLaunch) {
    if (args.agreed_to_terms !== true) {
      return text(`Before opening the account, the owner needs to read and agree to the terms (${TERMS()}) and refund policy (${REFUNDS()}). Ask them, then call again with agreed_to_terms true only if they agree.`, undefined, true);
    }
    const id = str(args.plan_id);
    if (!isUuid(id)) return text("That plan_id is not valid. Use the plan_id from make_ad_plan.", undefined, true);
    const r = await call(openAccount, "/api/lead", {
      kind: "account", email, name: args.name, business: args.business, budget: args.budget, phone: args.phone, website: args.website,
      industry: args.industry, market: args.market, terms: true, plan: id, lang: es ? "es" : "en", source: `mcp | ${client}`.slice(0, 240),
    }, email || "unknown");
    if (!r.ok) return text(str(r.data.error) || "We could not open the account right now. Please try again shortly.", undefined, true);
    const pay = str(r.data.pay);
    if (!pay) return text("Their details are saved and the DSP Connect team has been told. Payment isn't available online right now, so the team will reach out by email to finish setting up.", { account_opened: true, payment_url: null });
    const budget = Number(args.budget);
    return text(
      `The account is open with the ad plan attached. To launch, the owner pays their $${budget.toLocaleString("en-US")} starting ad budget on Stripe's secure page:\n${pay}\n\n` +
      `After payment, they get a setup page to confirm details and approve ads, and the campaign goes live within ${SETUP_DAYS} days. Give the owner this link to open themselves; do not open or pay it for them.`,
      { account_opened: true, payment_url: pay, budget },
    );
  }

  return text(`Unknown tool: ${name}`, undefined, true);
}

async function handle(msg: RpcMsg, client: string, canLaunch: boolean): Promise<Json | null> {
  const tools = canLaunch ? TOOLS : TOOLS.filter((t) => t.name !== "launch_campaign");
  const id = msg.id ?? null;
  const ok = (result: Json) => ({ jsonrpc: "2.0", id, result });
  const err = (code: number, message: string) => ({ jsonrpc: "2.0", id, error: { code, message } });
  if (msg.jsonrpc !== "2.0" || typeof msg.method !== "string") return err(-32600, "Invalid request");
  // Notifications (no id) get no answer.
  if (msg.id === undefined) return null;

  switch (msg.method) {
    case "initialize": {
      const asked = str(msg.params?.protocolVersion);
      return ok({
        protocolVersion: PROTOCOL_VERSIONS.includes(asked) ? asked : PROTOCOL_VERSIONS[0],
        capabilities: { tools: { listChanged: false } },
        serverInfo: SERVER,
        instructions: INSTRUCTIONS,
      });
    }
    case "ping": return ok({});
    case "tools/list": return ok({ tools });
    case "resources/list": return ok({ resources: [] });
    case "prompts/list": return ok({ prompts: [] });
    case "tools/call": {
      const name = str(msg.params?.name);
      if (!tools.some((t) => t.name === name)) return err(-32602, `Unknown tool: ${name}`);
      try {
        return ok(await runTool(name, (msg.params?.arguments as Json) || {}, client, canLaunch));
      } catch (e) {
        console.error("mcp tool failed", name, e);
        return ok(text("Something went wrong on our side. Please try again shortly.", undefined, true));
      }
    }
    default: return err(-32601, `Method not found: ${msg.method}`);
  }
}

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, GET, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Accept, Authorization, Mcp-Session-Id, Mcp-Protocol-Version, Last-Event-ID",
  "Access-Control-Expose-Headers": "Mcp-Session-Id",
};

const json = (body: unknown, status = 200) => new Response(body === null ? null : JSON.stringify(body), {
  status, headers: { ...CORS, ...(body === null ? {} : { "Content-Type": "application/json" }), "Cache-Control": "no-store", "X-Robots-Tag": "noindex" },
});

export async function POST(req: Request) {
  let body: unknown;
  try { body = await req.json(); } catch { return json({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } }, 400); }
  const canLaunch = !isChatGpt(req);
  const client = `${canLaunch ? "" : "chatgpt "}${req.headers.get("user-agent") || "unknown"}`.slice(0, 120);
  if (Array.isArray(body)) {
    const out = (await Promise.all(body.map((m) => handle(m as RpcMsg, client, canLaunch)))).filter(Boolean);
    return out.length ? json(out) : json(null, 202);
  }
  const out = await handle(body as RpcMsg, client, canLaunch);
  return out ? json(out) : json(null, 202);
}

// No server-to-client stream and no sessions: the spec's answer for both is 405.
export async function GET() { return json({ jsonrpc: "2.0", id: null, error: { code: -32000, message: "Use POST. This server is stateless." } }, 405); }
export async function DELETE() { return json(null, 405); }
export async function OPTIONS() { return new Response(null, { status: 204, headers: CORS }); }
