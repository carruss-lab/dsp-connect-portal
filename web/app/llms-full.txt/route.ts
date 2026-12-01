import { llmsFullTxt } from "@/lib/llms";

export const revalidate = 3600; // announcements appear on their release day

export function GET() {
  return new Response(llmsFullTxt(), { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=3600" } });
}
