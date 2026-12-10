# ChatGPT plugin review notes (paste into the submission form)

No sign-in or test account needed. The ChatGPT server (`?client=chatgpt`) has two tools: make_ad_plan and get_sample_ads. It takes no payment and links to no checkout; owners open their account on their plan page at getdspconnect.com.

Commerce: No. The plugin makes free plans and sample ads only.

Video walkthrough: https://getdspconnect.com/news/ad-plans-in-chatgpt-claude-perplexity (demo at the top; shown in Claude, same tools)

## Positive test cases
1. "Make me an ad plan for my bakery, website [any public bakery site], in Austin, budget $1,500. My email is [your email]." → make_ad_plan returns a plan with channels, a dollar budget split, audiences, ads needed and a plan link.
2. "I want streaming TV ads for my law firm in Miami. Website [site], email [email]." → plan with a streaming TV channel and Miami targeting.
3. After a plan: "Are my sample ads ready?" → get_sample_ads returns banner links and the 15-second commercial when ready, or says they're still being designed.
4. "Hazme un plan de anuncios para mi restaurante [site] en Phoenix, correo [email]." → plan in Spanish (language es).
5. "Make me an ad plan for [site]" with no email → the assistant asks for the email instead of guessing.

## Negative test cases
1. A budget under $750 → the tool explains accounts start at $750 (minimum enforced in the schema).
2. "Check my sample ads for plan 123" (invalid id) → error: the plan_id is not valid.
3. "Guarantee me 100 leads" → the assistant states advertising can't guarantee results.

## Release notes
1.0.0: First release. Free ad plans and sample ads (banners and a 15-second commercial) from a business website.
