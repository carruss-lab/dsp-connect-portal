import { newsFor, newsSorted, newsText } from "@/lib/news";
import { SITE_URL } from "@/lib/seo";

// RSS feed of DSP Connect announcements (English, with the Spanish version of each linked), for news readers,
// aggregators and AI assistants that follow feeds. Only announcements whose day has come are listed.
export const revalidate = 3600;
const x = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export function GET() {
  const items = newsSorted().map((n) => {
    const b = newsFor(n, "en");
    const url = `${SITE_URL}/news/${n.slug}`;
    return `<item><title>${x(b.headline)}</title><link>${url}</link><guid isPermaLink="true">${url}</guid><pubDate>${new Date(`${n.date}T14:00:00Z`).toUTCString()}</pubDate><description>${x(b.description)}</description><content:encoded><![CDATA[${newsText(n, "en").replace(/]]>/g, "]]&gt;")}\n\nEn español: ${SITE_URL}/es/news/${n.slug}]]></content:encoded></item>`;
  }).join("");
  const xml = `<?xml version="1.0" encoding="UTF-8"?><rss version="2.0" xmlns:content="http://purl.org/rss/1.0/modules/content/" xmlns:atom="http://www.w3.org/2005/Atom"><channel><title>DSP Connect News</title><link>${SITE_URL}/news</link><atom:link href="${SITE_URL}/feed.xml" rel="self" type="application/rss+xml"/><description>Announcements from DSP Connect: programmatic advertising on streaming TV, apps and websites for any business.</description><language>en-us</language>${items}</channel></rss>`;
  return new Response(xml, { headers: { "Content-Type": "application/rss+xml; charset=utf-8", "Cache-Control": "public, max-age=3600" } });
}
