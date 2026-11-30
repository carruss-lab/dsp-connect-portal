import { secretRpc } from "./server";

// Owner rule (2026-11-29): a client who came through an agency's PartnerStack link stays with the agency.
// We never contact them. Every update we would have sent them goes to the agency instead; if we do not yet know
// who the agency is (it has not been added in the back office with its partner key), the update is held.
export type AgencyRoute = { key: string; client_email: string; business: string | null; agency: { id: string; email: string; name: string | null; lang: string | null } | null };

const seen = new Map<string, AgencyRoute | null>();
/** Null unless this lead is an agency's client. */
export async function agencyOf(lead: string): Promise<AgencyRoute | null> {
  if (seen.has(lead)) return seen.get(lead) || null;
  const a = await secretRpc<AgencyRoute | null>("lead_agency", { p_lead: lead }).catch(() => null);
  if (!a || a.agency) seen.set(lead, a); // an agency still to be added is looked up again next time
  return a;
}

/** The note put above an update that goes to the agency in place of its client. */
export function agencyIntro(a: AgencyRoute): string {
  const es = a.agency?.lang === "es";
  const biz = (a.business || (es ? "su cliente" : "your client")).replace(/[<>&]/g, "");
  return es
    ? `<p style="background:#F2F5FA;padding:12px 14px;border-radius:6px"><b>Para su cliente ${biz}.</b> No contactamos a sus clientes: este es el aviso que les habríamos enviado. Actúe usted o reenvíelo. Los enlaces abren la página de configuración de esa cuenta.</p>`
    : `<p style="background:#F2F5FA;padding:12px 14px;border-radius:6px"><b>For your client ${biz}.</b> We do not contact your clients: this is the update we would have sent them. Act on it yourself or pass it on. The links open that account's setup page.</p>`;
}
