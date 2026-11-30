"use client";
import { useCallback, useEffect, useState } from "react";

type Link = { subject_id: string; kind: string; channel_id: string; channel_name: string | null; invited_email: string | null; invited_at: string | null };
type Row = { id: string; type: "Client" | "Sales Partner" | "Agency"; name: string; email: string; live?: boolean; approved?: boolean; viaAgency?: boolean; key?: string | null };

const day = (s: string) => new Date(s).toLocaleDateString("en-US", { month: "short", day: "numeric" });

/** The back office's Slack panel: connection, one-time setup, a channel per client, partner and agency, invitations, and wins. */
export default function AdminSlack({ token, rows }: { token: string; rows: Row[] }) {
  const [on, setOn] = useState<boolean | null>(null);
  const [links, setLinks] = useState<Link[]>([]);
  const [lines, setLines] = useState<string[]>([]);
  const [busy, setBusy] = useState("");
  const [win, setWin] = useState<{ id: string; text: string } | null>(null);
  const [okd, setOkd] = useState<string[]>([]);
  const [ag, setAg] = useState({ business: "", name: "", email: "", key: "" });
  const [keys, setKeys] = useState<Record<string, string>>({});
  const [err, setErr] = useState("");

  const call = useCallback(async (body: Record<string, unknown>, tag = "x") => {
    setBusy(tag); setErr("");
    try {
      const res = await fetch("/api/admin/slack", { method: "POST", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const out = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(out.error || "Slack did not answer.");
      setOn(!!out.on); setLinks(out.links || []); if (body.action !== "status") setLines(out.lines || []); else if (!out.on) setLines(out.lines || []);
      return true;
    } catch (e) { setErr(e instanceof Error ? e.message : "Slack did not answer."); return false; } finally { setBusy(""); }
  }, [token]);
  useEffect(() => { call({ action: "status" }, "status"); }, [call]);

  const of = (id: string) => links.find((l) => l.subject_id === id);
  const internal = links.filter((l) => l.kind === "internal").length;

  return (
    <section className="stack g16" aria-labelledby="slack-admin-h">
      <h2 id="slack-admin-h" className="h3" style={{ fontSize: 18 }}>Slack</h2>
      {on === null && <p className="small">Checking Slack…</p>}
      {on === false && <p className="note note-err">{lines[0] || "Slack is not connected."}</p>}
      {on && (
        <>
          <p className="small">Only paying clients, approved Sales Partners and approved agencies get a channel. Clients and partners get theirs automatically. For an agency, mark it approved here once PartnerStack has approved it, then create its channel. Every email the system sends them is also posted there. The person joins when you (or, for clients, they) send the invitation.</p>
          <div style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
            <button className="btn btn-line" disabled={!!busy} onClick={() => call({ action: "setup" }, "setup")}>{busy === "setup" ? "Working…" : internal >= 6 ? "Check the team channels" : "Set up the team channels"}</button>
            <button className="btn btn-line" disabled={!!busy} onClick={() => call({ action: "demo" }, "demo")}>{busy === "demo" ? "Working…" : "Create the example client channel"}</button>
            <span className="small">{internal} of 6 team channels ready.</span>
          </div>
          {lines.length > 0 && <ul className="note note-ok small" role="status" style={{ margin: 0, paddingLeft: 28 }}>{lines.map((l) => <li key={l}>{l}</li>)}</ul>}
          {err && <p className="note note-err" role="alert">{err}</p>}
          <form className="card stack g12" style={{ maxWidth: 820 }} onSubmit={async (e) => { e.preventDefault(); if (await call({ action: "add_agency", ...ag }, "add")) setAg({ business: "", name: "", email: "", key: "" }); }}>
            <div className="stack g8">
              <h3 className="h3" style={{ fontSize: 16 }}>Add an approved agency</h3>
              <p className="small">When PartnerStack approves an agency, add it here with its PartnerStack partner key. From then on, everything we would send one of its clients goes to the agency instead; we never contact an agency&rsquo;s clients. Without the key, those updates are held.</p>
            </div>
            <div className="grid cols-2" style={{ gap: 12 }}>
              <div className="field"><label htmlFor="ag-b">Agency name</label><input id="ag-b" className="input" required value={ag.business} onChange={(e) => setAg({ ...ag, business: e.target.value })} /></div>
              <div className="field"><label htmlFor="ag-e">Agency email</label><input id="ag-e" className="input" type="email" required value={ag.email} onChange={(e) => setAg({ ...ag, email: e.target.value })} /></div>
              <div className="field"><label htmlFor="ag-n">Contact name <span className="small">(optional)</span></label><input id="ag-n" className="input" value={ag.name} onChange={(e) => setAg({ ...ag, name: e.target.value })} /></div>
              <div className="field"><label htmlFor="ag-k">PartnerStack partner key</label><input id="ag-k" className="input mono" value={ag.key} onChange={(e) => setAg({ ...ag, key: e.target.value })} placeholder="From the agency's row in PartnerStack" /></div>
            </div>
            <button className="btn btn-line" style={{ alignSelf: "flex-start" }} disabled={!!busy}>{busy === "add" ? "Adding…" : "Add agency"}</button>
          </form>
          {rows.length > 0 && (
            <div className="tablebox"><table>
              <thead><tr><th scope="col">Account</th><th scope="col">Type</th><th scope="col">Channel</th><th scope="col">In the channel?</th><th scope="col">Actions</th></tr></thead>
              <tbody>
                {rows.map((r) => {
                  const l = of(r.id);
                  return (
                    <tr key={r.id}>
                      <th scope="row">{r.name}<div className="small">{r.email}</div></th>
                      <td>{r.viaAgency ? "Agency’s client" : r.type}{r.type === "Agency" && r.key ? <div className="small mono">{r.key}</div> : null}</td>
                      <td>{l ? `#${l.channel_name}` : r.type === "Agency" && !r.approved && !okd.includes(r.id) ? "Not approved yet" : "None yet"}</td>
                      <td>{l?.invited_at ? `Invited ${day(l.invited_at)}` : l ? "Not invited" : ""}</td>
                      <td>
                        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                          {r.viaAgency && <span className="small">Stays with their agency. No channel, and we do not contact them.</span>}
                          {!l && r.type === "Agency" && !r.approved && !okd.includes(r.id) && (
                            <span style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                              <input className="input mono" aria-label={`PartnerStack partner key for ${r.name}`} placeholder="PartnerStack partner key" value={keys[r.id] || ""} onChange={(e) => setKeys({ ...keys, [r.id]: e.target.value })} style={{ width: 220, minHeight: 36 }} />
                              <button className="btn btn-line" style={{ minHeight: 36 }} disabled={!!busy} onClick={async () => { if (await call({ action: "approve_agency", subject: r.id, key: keys[r.id] || "" }, r.id)) setOkd((x) => [...x, r.id]); }}>{busy === r.id ? "Working…" : "Mark approved on PartnerStack"}</button>
                            </span>
                          )}
                          {!l && !r.viaAgency && (r.type !== "Agency" || r.approved || okd.includes(r.id)) && <button className="btn btn-line" style={{ minHeight: 36 }} disabled={!!busy} onClick={() => call({ action: "create", subject: r.id }, r.id)}>{busy === r.id ? "Working…" : "Create channel"}</button>}
                          {l && <button className="btn btn-line" style={{ minHeight: 36 }} disabled={!!busy} onClick={() => call({ action: "invite", subject: r.id }, r.id)}>{busy === r.id ? "Sending…" : l.invited_at ? "Invite again" : `Invite ${r.email}`}</button>}
                          {l && r.type === "Client" && <button className="btn btn-line" style={{ minHeight: 36 }} disabled={!!busy} onClick={() => setWin({ id: r.id, text: "" })}>Post a win</button>}
                        </div>
                        {win?.id === r.id && (
                          <div className="stack g8" style={{ marginTop: 8 }}>
                            <label className="label" htmlFor={`win-${r.id}`}>The win, as a fact: what ran and what was counted. It goes to the client, their Sales Partner and #dsp-wins.</label>
                            <textarea id={`win-${r.id}`} className="input" value={win.text} onChange={(e) => setWin({ id: r.id, text: e.target.value })} placeholder="Your streaming TV commercial was shown in full 4,210 times this week, and 23 people who saw an ad then visited your booking page." />
                            <div style={{ display: "flex", gap: 8 }}>
                              <button className="btn btn-blue" style={{ minHeight: 36 }} disabled={!!busy || !win.text.trim()} onClick={async () => { if (await call({ action: "win", subject: r.id, text: win.text }, r.id)) setWin(null); }}>Post it</button>
                              <button className="btn btn-line" style={{ minHeight: 36 }} onClick={() => setWin(null)}>Cancel</button>
                            </div>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table></div>
          )}
        </>
      )}
    </section>
  );
}
