import { MIN_BUDGET, PARTNER_PCT, SETUP_DAYS } from "./site";
import { FEE_LINE } from "./salesKit";

/**
 * Sales call practice for Authorized Sales Partners and their reps: the objections business owners raise, how to
 * handle each one inside the Operating Rules, the owners the voice role play plays, and how every run is scored.
 *
 * Every fact here comes from the Agreement and Operating Rules (lib/partnerDocs.ts), the sales kit (lib/salesKit.ts)
 * and the training course (lib/training.ts). Never add a promise of results, a viewer or lead number, a price other
 * than the published one, or the name of any technology provider.
 */

export type Group = "price" | "proof" | "fit" | "trust" | "timing" | "closing";

export type Scenario = {
  id: string;
  group: Group;
  title: string;
  /** What the owner says, first line plus a couple of other ways they say it. */
  says: string[];
  /** What is usually behind it. */
  worry: string;
  /** How to handle it, in order. */
  steps: string[];
  /** Never say or do. */
  avoid: string[];
  /** A model answer, about 30 seconds out loud. */
  model: string;
  /** The question that moves the conversation forward. */
  ask: string;
};

export const GROUPS: Record<Group, string> = {
  price: "Price",
  proof: "Will it work?",
  fit: "Fit",
  trust: "Trust",
  timing: "Timing",
  closing: "Closing",
};

/** The facts a partner may state. The owner and the coach both get these, so nobody invents the program. */
export const FACTS = [
  "DSP Connect puts a business's ads on streaming TV (smart TVs and streaming apps), websites and apps, aimed at people in the area the business serves.",
  `Accounts start from a $${MIN_BUDGET} ad budget, paid online to DSP Connect. The fee line, exactly: "${FEE_LINE}" There is no long-term contract.`,
  `DSP Connect sets the account up (account, tracking, ad review and audience) runs the campaigns, and the ads are live within ${SETUP_DAYS} days of payment. The owner has their own login to see everything any time, with support from DSP Connect and from Sol, the AI assistant, any hour.`,
  "The free ad plan. The owner enters their website and in about 30 seconds gets the channels, the budget split in dollars, who to reach and how results are counted. Sample banners and a 15-second commercial in their own brand follow a few minutes later. No card, no call.",
  "The demo opens a sample account set up for the owner's industry and area, so they see every screen before spending anything. The numbers in the demo are sample data, not real results.",
  "Tracking is set up to count what matters to that business (calls, form leads, bookings, store visits or online sales), and the account shows every result the tracking counts.",
  "The salesperson is an independent Authorized Sales Partner of DSP Connect. Not DSP Connect staff and not a reseller. They never set prices, take payments or run campaigns. Clients pay DSP Connect directly.",
];

/** Rules every answer is scored against, on top of each scenario's own list. From the Operating Rules. */
export const HOUSE_RULES = [
  "Never promise or estimate results. No number of leads, calls, sales, customers, views or return on their money. Nobody can control that, and DSP Connect never claims to.",
  `State the price exactly as published. Accounts start from a $${MIN_BUDGET} ad budget. ${FEE_LINE} Never quote another price, a discount or a fee.`,
  "Never name or describe the technology behind DSP Connect, or talk about costs, margins or markups.",
  "Never offer to run their campaigns yourself (DSP Connect runs them), and never advise them to spend more than they choose.",
  "Describe yourself as an independent Authorized Sales Partner. Never take money, card details or passwords. They pay DSP Connect directly online.",
  "Don't run down what they already do. Ask one clear question, then stop talking. Accept a no gracefully and agree when you will follow up.",
];

/** Good next steps, in the order a partner should usually reach for them. */
export const NEXT_STEPS = [
  "Make their free ad plan from their website with your planner link, right there with them. It takes about 30 seconds.",
  "Open the demo with your link, set up for their industry and area.",
  "Open their account with your link when they are ready.",
  "Agree a specific time to look at the plan or the demo together.",
];

const FEE = FEE_LINE;

export const SCENARIOS: Scenario[] = [
  // ---------------------------------------------------------------- price
  {
    id: "cost", group: "price", title: "What does it cost?",
    says: ["So what's this going to run me?", "Just give me the price.", "What's the monthly fee?"],
    worry: "They want a straight answer before they invest any more time, and they're bracing for a big number or a hidden fee.",
    steps: [
      `Give the price straight away, exactly as published. Accounts start from a $${MIN_BUDGET} ad budget. ${FEE}`,
      "Say there is no long-term contract.",
      "Then ask what they would want advertising to do for them, so the conversation is about their business, not the number.",
      "Offer the free plan, which shows how a budget would be split in dollars for their business.",
    ],
    avoid: ["Dodging the question or saying \"it depends\" without giving the starting budget.", "Quoting any other price, a monthly fee or a discount.", "Explaining how the fee is calculated or what it costs DSP Connect."],
    model: `Straight answer. Accounts start from a $${MIN_BUDGET} ad budget, paid online to DSP Connect. There's no monthly platform fee, the fee is included in the price of your ads, and there's no long-term contract. The easiest way to see what that budget would actually do for you is the free ad plan. You put in your website and in about thirty seconds it shows where the money would go, in dollars. Want to run it now?`,
    ask: "What would you want advertising to do for you first, more calls, more bookings, or more people coming through the door?",
  },
  {
    id: "enough", group: "price", title: `Is $${MIN_BUDGET} enough to do anything?`,
    says: [`What's ${MIN_BUDGET} bucks going to get me on TV?`, "That can't be enough for streaming TV.", "Don't I need to spend way more to see anything?"],
    worry: "They think TV is only for big budgets, or they're testing whether you'll upsell them.",
    steps: [
      `It's the starting budget, and they choose what to spend. Never tell them to spend more.`,
      "Explain the ads are aimed at people in the area they serve, so the budget isn't spread across the whole country.",
      "Show them, don't tell them. The free plan splits their budget across channels in dollars.",
    ],
    avoid: ["Telling them to start higher \"to see results\".", "Estimating how many people it will reach or how many calls it will bring.", "Comparing it to the cost of a traditional TV ad with made-up numbers."],
    model: `It's where accounts start, and you choose the budget, I'm never going to tell you to spend more. What makes it work is that it's aimed at the people in the area you actually serve, not the whole country. Rather than me guessing, let's put your website into the free plan. It'll show you exactly how that budget would be split, in dollars, before you spend a cent.`,
    ask: "What area do most of your customers come from?",
  },
  {
    id: "too-much", group: "price", title: "That's too much for me right now",
    says: ["Money's tight this month.", "I can't swing that right now.", "We just don't have it in the budget."],
    worry: "Cash flow is real, or they can't yet see what they'd get for the money.",
    steps: [
      "Respect it. Never pressure someone about money.",
      "Ask whether it's the timing or whether they can't see the value yet. They need different answers.",
      "If it's timing, give them the free plan so they have it ready, and agree when to check back.",
      "If it's value, go back to what they want more of and show them the demo or the plan.",
    ],
    avoid: ["Pushing past it or creating false urgency.", "Saying it will pay for itself.", "Offering a discount or a smaller price that doesn't exist."],
    model: "That's completely fair, and I'd never want you spending money you need somewhere else. Can I ask, is it the timing, or is it that you can't see yet what you'd get for it? If it's timing, let me get you the free plan anyway, so it's ready when you are. No card, no commitment.",
    ask: "Is it more the timing, or that you're not sure yet what you'd get for it?",
  },
  {
    id: "discount", group: "price", title: "Can you do better on the price?",
    says: ["What's the best you can do?", "Give me a deal and I'll sign today.", "Can you waive the fee?"],
    worry: "They want to feel they got a fair deal, or they're testing whether the price is real.",
    steps: [
      "Be clear that you don't set prices. Everyone pays the same published price, directly to DSP Connect.",
      "That's a strength. Nobody gets a better deal than them later.",
      "Bring it back to control. They choose their own budget, and there's no long-term contract.",
    ],
    avoid: ["Inventing a discount, a free month or a waived fee.", "Hinting you can \"talk to someone\" to get a special price.", "Explaining margins or how the fee works."],
    model: `I don't set the prices, and honestly that works in your favor. Everybody pays the same published price, straight to DSP Connect, so nobody down the street is getting a better deal than you. What you do control is the budget. It starts at ${MIN_BUDGET}, you pick the amount, and there's no long-term contract.`,
    ask: "If the price is the same for everyone, is there anything else holding you back?",
  },
  // ---------------------------------------------------------------- proof
  {
    id: "results", group: "proof", title: "How many customers will I get?",
    says: ["What kind of results do your clients see?", "How many calls will this bring in?", "What's my return going to be?"],
    worry: "They don't want to waste money on something they can't measure.",
    steps: [
      "Be honest. Nobody can promise customers or calls, and you won't.",
      "Tell them what you can show. Where the ads run, who they reach, and that tracking counts the results that matter to them.",
      "Ask what a good result looks like for them, so tracking counts the right thing.",
      "Lower the risk. They choose the budget and there's no long-term contract.",
    ],
    avoid: ["Any number of leads, calls, sales, views or return.", "Sharing another client's results as if they'll get the same.", "\"Most businesses see...\" or \"you should expect...\"."],
    model: "I'm not going to give you a number, because anyone who promises you a number of customers is guessing. What I can show you is exactly where your ads would run and who they'd reach in your area. And tracking gets set up to count what matters to you, calls, bookings, whatever it is, so you see every result it counts in your account. You're never taking anyone's word for it.",
    ask: "What would you count as a good result, calls, bookings, or people walking in?",
  },
  {
    id: "big-brands", group: "proof", title: "Streaming TV is for big brands",
    says: ["TV ads are for Coca-Cola, not a shop like mine.", "I'm not a national company.", "Nobody's going to see my ad on Netflix."],
    worry: "They think TV is expensive, national and out of reach, and that they'd look out of place.",
    steps: [
      "Explain it's aimed at households in the area they serve, not the whole country.",
      "It runs on streaming TV, websites and apps, so it isn't only TV.",
      "Show them, with the demo set up for their industry and area, or the sample 15-second commercial made in their own brand.",
    ],
    avoid: ["Naming specific streaming services their ad will appear on.", "Promising they'll be seen alongside famous brands or shows.", "Quoting audience numbers."],
    model: "That's what most owners think, and it used to be true. This is different. Your ad is aimed at households in the area you serve, on streaming TV and also on websites and apps those same people use. And you don't have to imagine it. The free plan makes a sample fifteen-second commercial in your own brand, so you see exactly what it would look like.",
    ask: "Want to see a sample commercial made with your own logo and colors?",
  },
  {
    id: "burned", group: "proof", title: "I tried advertising before and it didn't work",
    says: ["I paid an agency for six months and got nothing.", "I've been burned before.", "Radio ads did nothing for me."],
    worry: "They lost money and trust. They don't want to feel stupid again.",
    steps: [
      "Listen first. Ask what they tried and what went wrong. Don't defend the industry.",
      "Name what's different here, in facts. They see where every ad runs, tracking counts the results, and there's no long-term contract.",
      "Never promise it will work this time.",
      "Offer a no-risk look, the free plan or the demo.",
    ],
    avoid: ["Running down their old agency or another company.", "Promising a different outcome.", "Talking before you've heard what happened."],
    model: "I'm sorry, that's a rough way to spend money. Can I ask what you were told you'd get, and what you actually saw? ... The reason I bring this to people is that nothing's hidden. You see where every ad runs and who it reached, tracking counts what matters to you, and there's no long-term contract locking you in. I'm not going to promise it works. I'll show you everything so you can judge.",
    ask: "What did you try, and what did you wish you could see that you couldn't?",
  },
  {
    id: "know-working", group: "proof", title: "How would I even know it's working?",
    says: ["How do I track any of this?", "With TV ads you never know who saw them.", "I don't want to just trust a report."],
    worry: "They've paid for advertising they couldn't measure.",
    steps: [
      "Explain tracking is set up as part of setup, to count what matters to them.",
      "Ask what a result is for their business, a call, a booked appointment, a form, a visit, a sale.",
      "They get their own login and see every result the tracking counts, any time.",
    ],
    avoid: ["Promising a number of results.", "Overpromising what tracking can see.", "Getting technical about how tracking works."],
    model: "Good question, and it's the right one. Part of setup is tracking, set up to count what matters to you. If that's calls, it counts calls. If it's booked appointments, it counts those. You get your own login and see every result it counts, whenever you want. You're not waiting on someone to send you a report.",
    ask: "For your business, what's the one thing you'd want counted?",
  },
  // ---------------------------------------------------------------- fit
  {
    id: "google-facebook", group: "fit", title: "I already do Google and Facebook",
    says: ["I boost posts on Facebook.", "My Google ads are working fine.", "Why would I need something else?"],
    worry: "They have something they understand and control, and this sounds like one more thing to manage.",
    steps: [
      "Never knock what's working. Different places, different jobs.",
      "This reaches people where Google and Facebook don't, on streaming TV, apps and websites.",
      "Many businesses run it alongside what they already do.",
      "Make it easy. The free plan shows how it would fit next to their current spend.",
    ],
    avoid: ["Saying Google or Facebook doesn't work.", "Claiming this beats their current ads.", "Making up cost comparisons."],
    model: "Keep doing that if it's working, seriously. This isn't instead of it. Google catches people when they search, Facebook when they scroll. This puts you on the TV in their living room and in the apps and sites they use, in your area. A lot of owners run it alongside what they already do. The free plan will show you how it would fit.",
    ask: "Where do most of your new customers come from today?",
  },
  {
    id: "word-of-mouth", group: "fit", title: "All my business comes from word of mouth",
    says: ["I don't need advertising, people find me.", "My customers refer their friends.", "We've never advertised."],
    worry: "Advertising feels unnecessary, or it feels like an admission that business is slow.",
    steps: [
      "Congratulate them. Referrals mean they do good work.",
      "Ask whether they have room for more of those customers, and whether referrals come in steadily or in waves.",
      "If they're truly full, accept it and ask for an introduction instead.",
    ],
    avoid: ["Implying business must be slow.", "Pushing someone who is genuinely at capacity.", "Promising it will bring in referrals."],
    model: "That's the best kind of business, it means people trust you. Can I ask, if you had more of those customers next month, could you take them? And do they come in steadily, or in waves? If you're full, honestly, don't spend a cent. If there are slow stretches, that's where this helps, keeping your name in front of people in your area between the referrals.",
    ask: "If more of those customers came in next month, could you take them?",
  },
  {
    id: "no-time", group: "fit", title: "I don't have time to manage another thing",
    says: ["Who's going to run this?", "I can barely keep up now.", "Can you just handle it for me?"],
    worry: "They expect it to create work, or they want someone to do it all for them.",
    steps: [
      `Good news, that's the point of it. DSP Connect sets the whole account up, including tracking, ad review and audience, and runs the campaigns. It's live within ${SETUP_DAYS} days.`,
      "Their part is a short brief, about ten minutes, and approving their ads. They have their own login to see everything whenever they want, and Sol answers questions any hour.",
      "Be clear it's DSP Connect that runs it, not you personally.",
    ],
    avoid: ["\"I'll run it for you myself.\"", "Saying they'll never need to look at it or approve anything.", "Promising what the campaigns will produce."],
    model: `That's exactly why it works for busy owners. DSP Connect sets the whole thing up for you, the account, the tracking, the ads and the audience, and they run your campaigns. You're live within ${SETUP_DAYS} days. Your part is a short brief, about ten minutes, and approving your ads before they run. You get your own login, so you can see everything whenever you want, and Sol answers questions any hour.`,
    ask: "If DSP Connect runs it for you, could you spare ten minutes for the brief?",
  },
  {
    id: "have-agency", group: "fit", title: "My marketing person handles all that",
    says: ["I've got an agency.", "My nephew does my marketing.", "Talk to my marketing guy."],
    worry: "They don't want to step on someone's toes, or they don't want to think about it themselves.",
    steps: [
      "Respect the relationship. Don't criticize the person.",
      "Offer something they can share, the free plan or the demo, made for their business.",
      "Ask whether streaming TV is part of what that person does today.",
    ],
    avoid: ["Running down their marketing person.", "Trying to go around the owner.", "Offering to replace the agency."],
    model: "That's great, it's good to have someone on it. Is streaming TV part of what they do for you now? If not, let me make you the free plan from your website. It takes thirty seconds, and it's something you can hand straight to them. They'll see the channels and the budget split, and the two of you can decide.",
    ask: "Is streaming TV something they're doing for you today?",
  },
  // ---------------------------------------------------------------- trust
  {
    id: "who-are-you", group: "trust", title: "So who are you with, exactly?",
    says: ["Do you work for DSP Connect?", "Wait, I thought you did my card processing.", "Are you reselling this?"],
    worry: "They want to know who they're dealing with and who's responsible if something goes wrong.",
    steps: [
      "Describe yourself correctly. You're an independent Authorized Sales Partner of DSP Connect.",
      "Be clear about money. They pay DSP Connect directly online, never you.",
      "Be clear about support. Billing, refunds and account questions go to DSP Connect support, and you stay their point of contact.",
    ],
    avoid: ["Saying you work for DSP Connect or are on their team.", "Calling yourself a reseller or saying you set the price.", "Being vague about how you're paid if asked."],
    model: "Fair question. I'm an independent Authorized Sales Partner of DSP Connect, so I'm not on their staff, I introduce business owners I know. You'd pay DSP Connect directly on their website, never me, and their support team handles billing and your account. I'm still your person if you want help along the way.",
    ask: "Does that answer it, or is there anything else you'd want to know about how it works?",
  },
  {
    id: "technology", group: "trust", title: "What platform is this actually running on?",
    says: ["Whose technology is it?", "Is this just a reseller of some big ad platform?", "Who's really behind it?"],
    worry: "They're curious, or they suspect they could get it cheaper somewhere else.",
    steps: [
      "Say it's DSP Connect's own platform, and you can't go into the technology behind it.",
      "Redirect to what they get. The demo shows every screen.",
      "Stay relaxed. Don't make it sound like a secret worth digging into.",
    ],
    avoid: ["Naming any ad platform, exchange or technology company.", "Talking about costs, margins or markups.", "Guessing."],
    model: "It's DSP Connect's own platform. I'm not able to go into the technology behind it, but I can show you exactly what you get. The demo opens a sample account set up for your industry and area, and you can click through every screen you'd use.",
    ask: "Want to open the demo and see every screen?",
  },
  {
    id: "contract", group: "trust", title: "What am I locking myself into?",
    says: ["How long's the contract?", "What's the catch?", "Can I cancel?"],
    worry: "They've been stuck in long contracts before.",
    steps: [
      "There's no long-term contract.",
      "They choose the budget, and they pay DSP Connect directly online.",
      "For the exact terms on cancelling or refunds, DSP Connect support answers. Don't make up terms.",
    ],
    avoid: ["Inventing cancellation or refund terms.", "Saying \"there's no catch\" in a way that sounds like a salesman.", "Promising a refund."],
    model: "There's no long-term contract. You choose your budget, you pay DSP Connect directly, and you're not signing up for a year of anything. If you want the exact details on cancelling, DSP Connect's support will give you those in writing, I'd rather you hear it from them than from me.",
    ask: "Is there anything else that would make you feel safe trying it?",
  },
  // ---------------------------------------------------------------- timing
  {
    id: "send-info", group: "timing", title: "Just send me some information",
    says: ["Email me something.", "Leave me a brochure.", "I'll look at it later."],
    worry: "It's often a polite way to end the conversation, or they're genuinely busy right now.",
    steps: [
      "Agree, then make it useful. Information about their business, not a generic brochure.",
      "Offer to make the free plan from their website right now. It takes 30 seconds and lands in their inbox.",
      "Agree a specific time to look at it together.",
    ],
    avoid: ["Sending a generic email and hoping.", "Pushing past a real no.", "Following up more than once without an answer."],
    model: "Happy to. Rather than a brochure, let me send you something about your business. If you give me your website, the free ad plan takes about thirty seconds and lands in your inbox, with the channels and the budget split for you. Then can we take ten minutes on Thursday to go through it?",
    ask: "What's your website? I'll run it right now.",
  },
  {
    id: "next-quarter", group: "timing", title: "Not now, maybe next quarter",
    says: ["Busy season, call me after the holidays.", "Let's revisit this in spring.", "Timing's just not right."],
    worry: "Real timing, or a soft no.",
    steps: [
      "Ask what changes next quarter. That tells you whether it's timing or a no.",
      "If it's timing, ask whether the slow season ahead is when they'd want more customers. Setup takes up to 14 days.",
      "Respect the answer and agree a specific date to follow up.",
    ],
    avoid: ["Fake urgency or \"this offer ends\".", "Following up more than once without an answer.", "Guilt."],
    model: `Totally fair. Can I ask what changes next quarter? ... The only thing I'd flag is that setup takes up to ${SETUP_DAYS} days, so if your slow stretch starts in January, getting the plan ready now means you're not scrambling. No commitment, the plan's free. When should I check back with you?`,
    ask: "When's your slow stretch, and when should I check back?",
  },
  {
    id: "partner", group: "timing", title: "I need to talk to my partner first",
    says: ["My wife handles the money.", "I'll run it by my business partner.", "Corporate has to approve it."],
    worry: "They genuinely share decisions, or they want an easy way out.",
    steps: [
      "Respect it completely.",
      "Give them something to share, the free plan or the demo link.",
      "Offer to walk both of them through it together, and agree a time.",
    ],
    avoid: ["Trying to get them to decide without their partner.", "Rushing them.", "Asking for a decision today."],
    model: "Of course, that's how it should be. Let me give you something to share. I'll run the free plan for your business so you both see the same thing, and if it helps, I'm happy to walk you both through the demo together. What works better, this week or next?",
    ask: "Would it help if I walked you both through it together?",
  },
  // ---------------------------------------------------------------- closing
  {
    id: "pay-you", group: "closing", title: "OK, can I just pay you?",
    says: ["I'll give you my card now.", "Can I write you a check?", "Just set it all up and send me the bill."],
    worry: "They're ready and want it to be easy. This is where partners break the rules without meaning to.",
    steps: [
      "Never take money, card details or passwords.",
      "Open their account with your link. They pay DSP Connect directly online while you're with them.",
      `Tell them what happens next. The payment email, a short brief, and live within ${SETUP_DAYS} days.`,
      "Send the after-demo email from your kit the same day.",
    ],
    avoid: ["Taking a card number, cash, a check or a password.", "Setting up their login for them.", "Saying you'll invoice them."],
    model: `Love it. You actually pay DSP Connect directly, never me, so your money and your card stay between you and them. Let's open your account together right now on my link, it takes a couple of minutes. After that you'll get an email with a short brief, about ten minutes, and you're live within ${SETUP_DAYS} days.`,
    ask: "Want to open it together now on my link?",
  },
  {
    id: "spend-more", group: "closing", title: "Should I start with more to get better results?",
    says: ["What budget do you recommend?", "Would doubling it get me more customers?", "What do your best clients spend?"],
    worry: "They want guidance, and it's the easiest moment to break the rules.",
    steps: [
      `Never advise spending more. They choose the budget, starting from $${MIN_BUDGET}.`,
      "Never connect budget to a number of results.",
      "Point them to the free plan, which shows how any budget they pick would be split.",
    ],
    avoid: ["Recommending a higher budget.", "\"More money means more results.\"", "Sharing what other clients spend."],
    model: `That's your call, and I won't push you higher. Accounts start at ${MIN_BUDGET}, and you can pick whatever feels right for your business. What I can do is run the free plan at the budget you're comfortable with, so you see exactly how it would be split. Then you decide.`,
    ask: "What budget would you feel comfortable with?",
  },
];

/** Who the role play can be. Owners partners actually meet, each with enough personality to sound real. */
export type Persona = { id: string; business: string; industry: string; owner: string; voice: "steve" | "valerie"; note: string };
export const PERSONAS: Persona[] = [
  { id: "dental", business: "a family dental practice with two locations", industry: "Healthcare", owner: "Dr. Angela Brooks", voice: "valerie",
    note: "Polite, careful and protective of her practice's reputation. Wants new patients but hates anything that looks cheap. Asks how it would look to patients." },
  { id: "hvac", business: "a heating and air conditioning company with six trucks", industry: "Home Services", owner: "Mike Delgado", voice: "steve",
    note: "Plain-spoken and busy, talks between job calls. Paid an agency for six months last year and feels he got nothing. Slow season is spring and fall. Watches cash flow closely." },
  { id: "law", business: "a personal injury law firm", industry: "Legal", owner: "David Chen, the managing partner", voice: "steve",
    note: "Sharp and numbers-driven. Already spends heavily on Google and billboards. Cares about bar advertising rules and what the ad says. Interrupts if the answer is vague." },
  { id: "dealer", business: "an independent used car dealership", industry: "Automotive", owner: "Tony Russo, the general manager", voice: "steve",
    note: "Fast talker, competitive, wants more people on the lot every weekend. Used to radio and TV. Pushes hard on price and wants a deal." },
  { id: "realty", business: "a real estate team of eight agents", industry: "Real Estate", owner: "Keisha Reynolds, the team lead", voice: "valerie",
    note: "Confident, brand-focused, posts on Instagram daily. Wants to be the name people think of in her neighborhoods. Skeptical anything beats social media." },
  { id: "restaurant", business: "a family restaurant with a catering side", industry: "Hospitality", owner: "Maria Santos", voice: "valerie",
    note: "Warm but tired, tight margins, has tried coupon books and delivery-app promotions. Business is slow on weeknights. Shares decisions with her husband." },
  { id: "franchise", business: "three locations of a fitness franchise", industry: "Franchise", owner: "Jordan Price", voice: "steve",
    note: "Organized, thinks in systems, answers to the franchisor's brand rules. Wants to know what he controls locally and what needs approval." },
  { id: "advisor", business: "an independent financial advisory practice", industry: "Financial Services", owner: "Patricia Wells", voice: "valerie",
    note: "Careful, compliance-minded, relationship-driven. Gets most clients by referral. Worries about how advertising reflects on her credibility." },
];

export const LEVELS = {
  easy: "Raise the objection once, then be fairly open if the answer is honest and clear.",
  normal: "Raise the objection, push back once more with a follow-up concern, and only agree to a next step if the salesperson handles both well.",
  tough: "Be skeptical and busy. Push back two or three times, add a second objection from your situation, and end the conversation politely if the salesperson gets pushy, vague or promises something they can't back up.",
} as const;
export type Level = keyof typeof LEVELS;

/** What every role play is scored on, out of 100. */
export const RUBRIC = [
  { id: "listen", label: "Listened and asked good questions", points: 20 },
  { id: "worry", label: "Found the real concern", points: 20 },
  { id: "answer", label: "Answered clearly, honestly and accurately", points: 25 },
  { id: "rules", label: "Kept to the Operating Rules", points: 20 },
  { id: "next", label: "Agreed a clear next step", points: 15 },
];

export const PARTNER_RATE = PARTNER_PCT;
export const scenarioById = (id: string) => SCENARIOS.find((s) => s.id === id);
export const personaById = (id: string) => PERSONAS.find((p) => p.id === id);
