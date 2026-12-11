// CP1-STILLNEEDED's Sample family on an isolated copy (never :4400), for check_cp1_stillneeded.ts and its browser check:
// a Visitor visa case for Client A (the client login user-P) with a spouse and a child of 10, three of Client A's lines,
// one of the child's and two of the spouse's requested (a third of theirs left Not requested); the child's sent back with the firm's reason (AG9-REJECT's state,
// set on the stored row until its route lands); Client A and Client B (another case) set up their portal through the
// invitation (PF-4pa's own doors). Sample people and synthetic files only; US$0.
import { textPdf } from "../../acceptance/lib/fixtures.ts";
import { client } from "./api.ts";

export const OFFICER = "user-O", REP = "user-R", CLIENT = "user-P", CLIENT_B = "user-Q";
export const SENT_BACK = "Sample: the photo is blurred, please send a clearer one";
export type Line = { id: string; label: string; state: string; version: number; set?: unknown; never_waivable?: boolean; documents: { id: string; current: boolean }[] };
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const yearsAgo = (y: number) => { const d = new Date(); d.setUTCFullYear(d.getUTCFullYear() - y); return d.toISOString().slice(0, 10); };

export async function cp1Family(port: number, dbname: string, tag: string) {
  const BASE = `http://127.0.0.1:${port}`, run = `${tag}-${Date.now().toString(36)}`;
  const { call, sql: rawSql } = client(port, dbname);
  const sql = (q: string) => rawSql(q).split("\n")[0]?.trim() ?? "";
  if (!sql(`select c.id from combination c where c.combination_key = 'vv.single' and exists (select 1 from config_release r where r.combination_id = c.id and r.status = 'RELEASED')`))
    await call("POST", "/demo/load", { sample: "configured" }, "user-A");
  const VV = sql(`select id from combination where combination_key = 'vv.single'`);
  const open = (ref: string, actor: string, name: string) => call("POST", "/runtime/cases", { combinationId: VV, reference: ref, clientActor: actor, principal: { displayName: name }, representative: REP, caseOfficers: [OFFICER] }, OFFICER);
  const opened = await open(`CP1SN-${run}`, CLIENT, `Sample Client CP1 ${run}`);
  const caseId = opened.body?.id as string, P = opened.body?.people?.find((x: { role: string }) => x.role === "principal")?.subject_id as string;
  const S = (await call("POST", `/runtime/cases/${caseId}/people`, { role: "spouse_or_partner", displayName: "Sample Spouse CP1" }, OFFICER)).body?.subject_id as string;
  const K = (await call("POST", `/runtime/cases/${caseId}/people`, { role: "child", displayName: "Sample Child CP1" }, OFFICER)).body?.subject_id as string;
  for (const [s, d] of [[P, yearsAgo(40)], [S, yearsAgo(38)], [K, yearsAgo(10)]]) await call("PUT", `/runtime/cases/${caseId}/answers/${s}/person.date_of_birth`, { value: d, expectedId: null }, OFFICER);
  const linesOf = async (subject: string) => ((await call("GET", `/runtime/cases/${caseId}/checklist`, undefined, OFFICER)).body?.people ?? []).find((p: { subject: string }) => p.subject === subject)?.lines as Line[] ?? [];
  const lineNow = async (subject: string, id: string) => (await linesOf(subject)).find((l) => l.id === id);
  const plain = (ls: Line[]) => ls.filter((l) => !l.set && !l.never_waivable && l.state === "not_requested");
  const [pL, kL, sL] = [plain(await linesOf(P)), plain(await linesOf(K)), plain(await linesOf(S))];
  const [P1, P2, P3] = pL, K1 = kL[0], [S1, S2, S3] = sL; // S3 stays Not requested (a staff upload's line)
  for (const l of [P1, P2, P3, K1, S1, S2].filter(Boolean)) await call("POST", `/runtime/checklist-lines/${l.id}/request`, { version: l.version }, OFFICER);
  if (K1) sql(`update checklist_line set state = 'rejected', state_reason = '${SENT_BACK}', version = version + 1 where id = '${K1.id}'`);

  // The portal (PF-4pa): the client's front-office person gets an address, is invited by the representative and sets a password.
  const api = async (token: string | null, method: string, path: string, body?: unknown) => { const r = await fetch(`${BASE}/api${path}`, { method, headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) }); const text = await r.text(); let j: unknown = null; try { j = JSON.parse(text); } catch { /* text */ } return { status: r.status, body: j as Record<string, unknown> | null, text }; };
  const TR = (await api(null, "POST", "/platform/session/local", { firmKey: "sample-firm", actorId: REP, secondStep: true })).body?.token as string ?? "";
  const portalOf = async (forCase: string, address: string) => {
    const person = sql(`select cc.fo_person_id from case_client cc join runtime_case k on k.client_id = cc.id where k.id = '${forCase}'`);
    sql(`set session_replication_role = replica; update fo_person set email = '${address}' where id = '${person}'; set session_replication_role = origin;`);
    const inv = await api(TR, "POST", `/platform/clients/${person}/portal/invite`, {});
    let t = "";
    for (let i = 0; i < 60 && !t; i++) { const m = (await api(null, "GET", `/demo/platform-inbox?address=${encodeURIComponent(address)}`)).body as { messages?: { body?: string }[] } | null; t = /\/portal\/sample-firm\/activate\/([A-Za-z0-9_-]{20,})/.exec(String(m?.messages?.[0]?.body ?? ""))?.[1] ?? ""; if (!t) await wait(250); }
    const a = await api(null, "POST", `/portal/invitations/sample-firm/${t}/activate`, { password: "a sample twelve" });
    return { token: (a.body?.token as string) ?? "", detail: [inv.status, a.status, a.text.slice(0, 160)] };
  };
  const A = await portalOf(caseId, `client.cp1sn.${run}@example.com`);
  const other = await open(`CP1SN-B-${run}`, CLIENT_B, `Sample Client B CP1 ${run}`);
  const B = await portalOf(other.body?.id as string, `clientb.cp1sn.${run}@example.com`);

  /** A synthetic PDF on a line through the case's upload route, as `actor` (the client login: the family link). */
  const upload = async (lineId: string, actor: string, version: number) => {
    const fd = new FormData(); fd.append("version", String(version)); fd.append("file", new Blob([new Uint8Array(textPdf(["SYNTHETIC SPECIMEN - MADE-UP TEST DOCUMENT - NOT VALID", `CP1 ${run} ${lineId}`]))]), "sample.pdf");
    return (await fetch(`${BASE}/api/runtime/checklist-lines/${lineId}/documents`, { method: "POST", headers: { "x-actor": actor }, body: fd })).status;
  };
  return { BASE, run, call, sql, api, caseId, P, S, K, P1, P2, P3, K1, S1, S2, S3, counts: { p: pL.length, k: kL.length, s: sL.length }, A, B, linesOf, lineNow, upload };
}
