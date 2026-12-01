import { NextResponse } from "next/server";
import { isUuid } from "@/lib/server";
import { tagState } from "@/lib/tagService";

export const maxDuration = 60;

// Sol's tag install guide, for a paying client's setup page. See lib/tagService.ts.
export async function POST(req: Request) {
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const lead = typeof b.lead === "string" ? b.lead.trim() : "";
  if (!isUuid(lead)) return NextResponse.json({ error: "not_found" }, { status: 404 });
  try {
    const s = await tagState(lead, { fresh: b.fresh === true });
    if (!s) return NextResponse.json({ error: "not_found" }, { status: 404 });
    const { email: _email, business: _business, lang: _lang, ...out } = s; void _email; void _business; void _lang;
    return NextResponse.json(out);
  } catch (err) {
    console.error("client tag failed", err);
    return NextResponse.json({ error: "failed" }, { status: 500 });
  }
}
