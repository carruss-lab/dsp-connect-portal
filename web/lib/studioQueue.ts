import { button, esc, send, wrap } from "./email";
import { secretRpc } from "./server";
import { siteOrigin } from "./site";

// The ad studio's line. Every studio job (a set of banners, or a sample commercial) uses Claude heavily, and the
// account allows only so many requests at once: 8 runs together failed on 2026-11-28, 2 at a time never did.
// So jobs wait in public.studio_queue and at most STUDIO_MAX run at once. Each job runs in its own function
// call (/api/creative/pump), which starts the next one in line when it finishes.

export type Kind = "banners" | "video";
export const STUDIO_MAX = Math.max(1, Number(process.env.STUDIO_MAX) || 2);
/** Jobs ahead before we tell the owner we'll email their ads instead of asking them to wait on the page. */
export const BUSY_AT = 2;

/** Puts a job in line (once). Answers how many jobs are ahead of it. */
export const enqueue = (id: string, kind: Kind, notify = false) => secretRpc<number>("studio_enqueue", { p_id: id, p_kind: kind, p_notify: notify });
/** Jobs ahead of a waiting job, or null when it isn't waiting. */
export const position = (id: string, kind: Kind) => secretRpc<number | null>("studio_position", { p_id: id, p_kind: kind }).catch(() => null);
/** Claims the next job in line if a slot is free. */
export const claim = () => secretRpc<{ strategy_id: string; kind: Kind; notify: boolean }[]>("studio_claim", { p_max: STUDIO_MAX, p_stale: 900, p_take: 1 }).then((r) => r?.[0] || null);
/** Takes a finished job out of line. Answers whether the owner asked to be emailed. */
export const done = (id: string, kind: Kind) => secretRpc<boolean>("studio_done", { p_id: id, p_kind: kind }).catch(() => false);

/** Asks the pump to start whatever can run now, in a function call of its own. */
export async function kick() {
  const secret = process.env.SERVER_SECRET;
  if (!secret) return;
  await fetch(`${siteOrigin()}/api/creative/pump`, { method: "POST", headers: { "x-server-secret": secret }, cache: "no-store" }).catch((e) => console.error("studio kick failed", e));
}

type Row = { email?: string; lang?: string; business: string };

/** Emails an owner who left the page that their sample ads are ready: the first banner of each design, and a link to see everything. */
export async function emailReady(id: string, row: Row, looks: number, hasVideo: boolean) {
  if (!row.email) return;
  const es = row.lang === "es";
  const link = `${siteOrigin()}${es ? "/es" : ""}/planner?plan=${id}`;
  const stamp = Date.now();
  const imgs = Array.from({ length: Math.max(1, looks) }, (_, v) =>
    `<a href="${link}"><img src="${siteOrigin()}/api/creative/banner?id=${id}&s=300x250&v=${v}&r=${stamp}" width="300" height="250" alt="${es ? "Anuncio de muestra" : "Sample ad"}" style="display:block;margin:0 0 12px;border:1px solid #E3E7EE"></a>`).join("");
  const body = es
    ? `<p>Hola,</p><p>Los anuncios de muestra de <b>${esc(row.business)}</b> están listos: banners en los 6 tamaños estándar, en ${looks > 1 ? `${looks} diseños` : "su diseño"}${hasVideo ? ", y su comercial de 15 segundos para TV por streaming" : ""}. Los hicimos con su logotipo, sus colores y sus fotos.</p>${imgs}${button(link, hasVideo ? "Ver todos sus anuncios y su comercial" : "Ver todos sus anuncios")}<p style="color:#5B6577;font-size:13px">Son muestras con marca de agua. Los anuncios finales se hacen cuando su cuenta esté abierta y con fondos, y usted aprueba cada uno antes de que salga.</p>`
    : `<p>Hi,</p><p>The sample ads for <b>${esc(row.business)}</b> are ready: banners in the 6 standard sizes, in ${looks > 1 ? `${looks} designs` : "your design"}${hasVideo ? ", and your 15-second streaming TV commercial" : ""}. We made them from your logo, colors and photos.</p>${imgs}${button(link, hasVideo ? "See all your ads and your commercial" : "See all your ads")}<p style="color:#5B6577;font-size:13px">They're watermarked samples. The final ads are made once your account is open and funded, and you approve each one before it runs.</p>`;
  await send(row.email, es ? `Sus anuncios de muestra para ${row.business} están listos` : `Your sample ads for ${row.business} are ready`, wrap(body, es ? "es" : "en"));
}
