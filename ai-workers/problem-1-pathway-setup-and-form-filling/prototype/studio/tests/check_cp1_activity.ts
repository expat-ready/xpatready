// CP1-ACTIVITY (R1.62; CR-647, CP-1-89; Lead 7's reduced scope, 13 Dec): every client act at a door we own leaves exactly
// one activity event of its kind (FO-14's stream, fo_portal_activity_event) and one line in the case's history (audit_event,
// action client.<act>, the case named), written after the act succeeded (fire-and-forget, so the check waits for them).
// Each door with a pass and a fail, on a Sample family (Client A the principal, a spouse; tests/runtime/cp1-family.ts):
//   A1 the portal's case view → VIEW; another client's case (the one 404) → none
//   The principal's link is the family link (the client login): a person link for the case's client is refused (409).
//   A2 the principal's link, questionnaire save → QUESTIONNAIRE_PROGRESS; a refused save (an unknown question), and the
//      case officer's save on the same route → none
//   A3 the principal's link, its documents list (Still needed on the family link) → VIEW_DOCUMENT; another client's login (refused) → none
//   A4 the principal's link, an upload → UPLOAD; a refused upload (the same seen version again, 409) → none
//   A5 the pay link: a card payment confirmed by the processor's event → PAID; a declined card → none
//   A6 the spouse's own person link (no client record): a save, the documents list and a finished upload → the history
//      line only, no event; before "Read this first" (403) and a refused upload (another person's line, 404) → nothing
//   A7 cross-firm denial: the other firm's staff read Client A's engagement as the one 404 and their firm's wall reads no
//      event; Client A's own firm reads them
// Left out (Lead 7, each waiting on a client door ADOPT-02C does not allow yet): MESSAGE, a link SUBMIT, the portal's
// document open. Sample people, synthetic files, the fake card rail; US$0, no model call. Run from prototype/:
//   zsh studio/tools/isolated.sh cp1act 4431 start AI_LIVE=off PLATFORM_IDENTITY=local && tsx studio/tests/check_cp1_activity.ts 4431 xr_studio_cp1act
import { textPdf } from "../acceptance/lib/fixtures.ts";
import { client, recorder } from "./runtime/api.ts";
import { CLIENT, CLIENT_B, cp1Family, OFFICER } from "./runtime/cp1-family.ts";
import { moneyVisible } from "./lib/money-visible.ts";

const { ok, summary } = recorder();
const PORT = Number(process.argv[2] ?? 4431), DBNAME = process.argv[3] ?? "xr_studio_cp1act";
if (PORT === 4400) { console.log("refused: never the demo on :4400"); process.exit(2); }
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

try {
  const F = await cp1Family(PORT, DBNAME, "act");
  const { BASE, run, call, sql, api, caseId, P, S, P1, S1, S2, A, B, linesOf, upload: up } = F;
  const rawSql = client(PORT, DBNAME).sql;
  const FA = sql(`select id from platform_firm where key = 'sample-firm'`), FB = sql(`select id from platform_firm where key = 'sample-solo'`);
  const PA = sql(`select cc.fo_person_id from case_client cc join runtime_case k on k.client_id = cc.id where k.id = '${caseId}'`);
  ok("CP1-ACTIVITY setup: a Sample family whose client has a portal account and a client record", !!caseId && !!A.token && !!PA, { caseId, PA, A: A.detail.slice(0, 2) });   // review N2: statuses only, never the session token

  const events = (kind: string, person = PA) => Number(sql(`select count(*) from fo_portal_activity_event where person_id = '${person}' and kind = '${kind}' and case_id = '${caseId}'`));
  const lines = (action: string) => Number(sql(`select count(*) from audit_event where action = '${action}' and case_id = '${caseId}' and entity = 'fo_portal_activity_event'`));
  const allEvents = () => Number(sql(`select count(*) from fo_portal_activity_event where case_id = '${caseId}'`));
  /** The writes are fire-and-forget: wait until the counts settle (both reached, or 5 s). */
  const settle = async (want: () => boolean) => { for (let i = 0; i < 50 && !want(); i++) await wait(100); await wait(300); };
  const act = async (what: string, kind: string, action: string, doIt: () => Promise<number>, person = PA) => {
    const [e0, l0] = [events(kind, person), lines(action)];
    const status = await doIt();
    await settle(() => events(kind, person) > e0 && lines(action) > l0);
    return { status, events: events(kind, person) - e0, lines: lines(action) - l0, what };
  };
  const nothing = async (doIt: () => Promise<number>, action: string) => {
    const [e0, l0] = [allEvents(), lines(action)];
    const status = await doIt();
    await wait(1200);
    return { status, events: allEvents() - e0, lines: lines(action) - l0 };
  };

  // ------------------------------------------------------------------------------------------------ A1 the portal
  const v = await act("portal view", "VIEW", "client.case_viewed", async () => (await api(A.token, "GET", `/portal/cases/${caseId}`)).status);
  ok("CP1-ACTIVITY A1 pass: the portal's case view → exactly one VIEW event (the client, the case) and one history line naming the case", v.status === 200 && v.events === 1 && v.lines === 1, v);
  const lineWords = sql(`select summary || '|' || actor || '|' || (detail->>'kind') from audit_event where action = 'client.case_viewed' and case_id = '${caseId}' order by at desc limit 1`);
  ok("CP1-ACTIVITY A1 pass: the line names the case and the act, as the client (person:<their record>), never a name", /viewed the case/.test(lineWords) && lineWords.includes(`|person:${PA}|VIEW`) && !/Sample Client/.test(lineWords), lineWords);
  const vB = await nothing(async () => (await api(B.token, "GET", `/portal/cases/${caseId}`)).status, "client.case_viewed");
  ok("CP1-ACTIVITY A1 fail: another client's view of the case is the one 404 and leaves no event and no line", vB.status === 404 && vB.events === 0 && vB.lines === 0, vB);
  const vSn = await nothing(async () => (await api(A.token, "GET", `/portal/cases/${caseId}/still-needed`)).status, "client.case_viewed");
  ok("CP1-ACTIVITY A1 fail: the portal's other read of the case (Still needed) is no second case view (no event, no line)", vSn.status === 200 && vSn.events === 0 && vSn.lines === 0, vSn);
  const again = await nothing(async () => { let st = 0; for (let i = 0; i < 3; i++) st = (await api(A.token, "GET", `/portal/cases/${caseId}`)).status; return st; }, "client.case_viewed");
  ok("CP1-ACTIVITY A1 fail (review I1): the page's own re-reads of the case (on focus) within the window are no new view (no event, no line)", again.status === 200 && again.events === 0 && again.lines === 0, again);

  // ------------------------------------------------------- the principal's link: the family link (the client login)
  // The case's client cannot have a person link (person-link.ts: they answer on their own family link), so the
  // principal's link acts are the family link's, as the client login user-P.
  const refused = await call("POST", `/runtime/cases/${caseId}/people/${P}/link`, { address: `principal.cp1act.${run}@example.com` }, CLIENT);
  ok("CP1-ACTIVITY setup: the principal's link is the family link (a person link for the case's client is refused, 409)", refused.status === 409, refused.status);

  const q = await act("family save", "QUESTIONNAIRE_PROGRESS", "client.questionnaire_saved", async () => (await call("PUT", `/runtime/cases/${caseId}/answers/${P}/person.family_name`, { value: "Sample", expectedId: null }, CLIENT)).status);
  ok("CP1-ACTIVITY A2 pass: a questionnaire save on the principal's link → exactly one QUESTIONNAIRE_PROGRESS event (their client record) and one line", q.status < 300 && q.events === 1 && q.lines === 1, q);
  const qBad = await nothing(async () => (await call("PUT", `/runtime/cases/${caseId}/answers/${P}/no.such_question`, { value: "x", expectedId: null }, CLIENT)).status, "client.questionnaire_saved");
  ok("CP1-ACTIVITY A2 fail: a refused save (a question the case does not ask) leaves no event and no line", qBad.status >= 400 && qBad.events === 0 && qBad.lines === 0, qBad);
  const qStaff = await nothing(async () => (await call("PUT", `/runtime/cases/${caseId}/answers/${P}/person.given_names`, { value: "Sample", expectedId: null }, OFFICER)).status, "client.questionnaire_saved");
  ok("CP1-ACTIVITY A2 fail: the case officer's save on the same route is no client act (no event, no line)", qStaff.status < 300 && qStaff.events === 0 && qStaff.lines === 0, qStaff);

  const d = await act("family documents", "VIEW_DOCUMENT", "client.documents_viewed", async () => (await call("GET", `/runtime/cases/${caseId}/still-needed`, undefined, CLIENT)).status);
  ok("CP1-ACTIVITY A3 pass: the documents list on the principal's link → exactly one VIEW_DOCUMENT event and one line", d.status === 200 && d.events === 1 && d.lines === 1, d);
  await call("PUT", `/runtime/cases/${caseId}/answers/${P}/person.given_names`, { value: "Sample", expectedId: null }, CLIENT);
  const dRe = await nothing(async () => (await call("GET", `/runtime/cases/${caseId}/still-needed`, undefined, CLIENT)).status, "client.documents_viewed");
  ok("CP1-ACTIVITY A3 fail (review I1): the list's refetch after a save, within the window, is no second VIEW_DOCUMENT (no event, no line)", dRe.status === 200 && dRe.events === 0 && dRe.lines === 0, dRe);
  const dB = await nothing(async () => (await call("GET", `/runtime/cases/${caseId}/still-needed`, undefined, CLIENT_B)).status, "client.documents_viewed");
  ok("CP1-ACTIVITY A3 fail: another client's login reading the case's documents is refused and leaves no event and no line", dB.status >= 400 && dB.events === 0 && dB.lines === 0, dB);

  const v1 = (await linesOf(P)).find((l) => l.id === P1.id)!.version;
  const u = await act("family upload", "UPLOAD", "client.document_uploaded", () => up(P1.id, CLIENT, v1));
  ok("CP1-ACTIVITY A4 pass: an upload on the principal's link → exactly one UPLOAD event and one line", u.status < 300 && u.events === 1 && u.lines === 1, u);
  const uBad = await nothing(() => up(P1.id, CLIENT, v1), "client.document_uploaded");
  ok("CP1-ACTIVITY A4 fail: a refused upload (the same seen version again: 409) leaves no event and no line", uBad.status === 409 && uBad.events === 0 && uBad.lines === 0, uBad);

  // ------------------------------------------------------------------------------------------- A6 the spouse
  const inbox = async (a: string) => ((await call("GET", `/demo/inbox?address=${encodeURIComponent(a)}`, undefined, null)).body?.messages ?? []) as { kind: string; link?: string; body?: string }[];
  const sessionOf = async (a: string) => {
    const tok = /#t=([A-Za-z0-9_-]{43})/.exec((await inbox(a)).find((x) => x.kind === "link")?.link ?? "")?.[1] ?? "";
    await call("POST", "/link/code/send", { token: tok }, null);
    const code = (/code is (\d{3}) (\d{3})/.exec((await inbox(a)).find((x) => x.kind === "code")?.body ?? "") ?? []).slice(1).join("");
    return ((await call("POST", "/link/code", { token: tok, code }, null)).body?.session as string) ?? "";
  };
  const link = async (t: string, method: string, path: string, body?: unknown) => (await fetch(`${BASE}/api/link${path}`, { method, headers: { authorization: `Bearer ${t}`, "content-type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) })).status;
  const addrS = `spouse.cp1act.${run}@example.com`;
  await call("POST", `/runtime/cases/${caseId}/people/${S}/link`, { address: addrS }, CLIENT);
  const sesS = await sessionOf(addrS);
  const dS0 = await nothing(() => link(sesS, "GET", "/documents"), "client.documents_viewed");
  ok("CP1-ACTIVITY A6 fail: on a person link, the documents list before \"Read this first\" is refused (403) and leaves nothing", dS0.status === 403 && dS0.events === 0 && dS0.lines === 0, dS0);
  await link(sesS, "POST", "/consent");
  const lineOnly = async (action: string, doIt: () => Promise<number>) => {
    const [e0, l0] = [allEvents(), lines(action)];
    const status = await doIt();
    await settle(() => lines(action) > l0);
    const last = sql(`select actor || '|' || (detail->>'event') || '|' || (detail->>'source') from audit_event where action = '${action}' and case_id = '${caseId}' order by at desc limit 1`);
    return { status, events: allEvents() - e0, lines: lines(action) - l0, last };
  };
  const sp = await lineOnly("client.questionnaire_saved", () => link(sesS, "PUT", `/cases/${caseId}/people/${S}/answers/person.family_name`, { value: "Sample", expectedId: null }));
  const sd = await lineOnly("client.documents_viewed", () => link(sesS, "GET", "/documents"));
  ok("CP1-ACTIVITY A6 pass: the spouse's save and documents list on their own link (no client record) → one history line each, as their own link's person",
    sp.status < 300 && sd.status === 200 && sp.lines === 1 && sd.lines === 1 && sp.last === `person:${S}|no client record|link` && sd.last === `person:${S}|no client record|link`, { sp, sd });
  ok("CP1-ACTIVITY A6 fail: the spouse's acts leave no activity event (only the principal's link logs events)", sp.events === 0 && sd.events === 0, { sp: sp.events, sd: sd.events });
  const poll = await nothing(async () => { let st = 0; for (let i = 0; i < 5; i++) st = await link(sesS, "GET", "/documents"); return st; }, "client.documents_viewed");
  ok("CP1-ACTIVITY A6 fail (break M1): the link page's polling of the documents list (5 reads) writes no further line in the window", poll.status === 200 && poll.lines === 0, poll);
  const b64 = (t: string) => Buffer.from(t).toString("base64");
  const tusUp = async (t: string, lineId: string) => {
    const bytes = new Uint8Array(textPdf(["SYNTHETIC SPECIMEN - MADE-UP TEST DOCUMENT - NOT VALID", `CP1-ACTIVITY ${run} ${lineId}`]));
    const meta = Object.entries({ door: "CLIENT_LINK", lineId, filename: "sample.pdf", filetype: "application/pdf" }).map(([k, x]) => `${k} ${b64(x)}`).join(",");
    const h = { authorization: `Bearer ${t}`, "tus-resumable": "1.0.0" };
    const made = await fetch(`${BASE}/api/link/files/uploads`, { method: "POST", headers: { ...h, "upload-length": String(bytes.length), "upload-metadata": meta } });
    if (made.status !== 201) return made.status;
    const fin = await fetch(`${BASE}/api/link/files/uploads/${(made.headers.get("location") ?? "").split("/").pop()}`, { method: "PATCH", headers: { ...h, "upload-offset": "0", "content-type": "application/offset+octet-stream" }, body: Buffer.from(bytes) });
    return fin.status;
  };
  const su = await lineOnly("client.document_uploaded", () => tusUp(sesS, S1.id));
  ok("CP1-ACTIVITY A6 pass: the spouse's finished upload on their own link → one history line, no event", su.status === 204 && su.lines === 1 && su.events === 0 && su.last === `person:${S}|no client record|link`, su);
  const suBad = await nothing(() => tusUp(sesS, P1.id), "client.document_uploaded");
  ok("CP1-ACTIVITY A6 fail: a refused upload on the spouse's link (another person's line: the one 404) leaves no event and no line", suBad.status === 404 && suBad.events === 0 && suBad.lines === 0, suBad);
  const l0 = lines("client.document_uploaded");
  const [good, bad] = await Promise.all([tusUp(sesS, S2.id), tusUp(sesS, P1.id)]);
  await settle(() => lines("client.document_uploaded") > l0);
  ok("CP1-ACTIVITY A6 pass (review I2): two uploads at once on one link, one stored and one refused, give exactly one line (each request counts its own)", good === 204 && bad === 404 && lines("client.document_uploaded") - l0 === 1, { good, bad, lines: lines("client.document_uploaded") - l0 });

  // ------------------------------------------------------------------------------------------- A5 the pay link
  const staffEmail = (actor: string, f: string) => sql(`select email from platform_staff where actor_id = '${actor}' and firm_id = '${f}'`);
  const signIn = async (firmKey: string, email: string) => ((await api(null, "POST", "/platform/session/local", { firmKey, email, secondStep: true })).body?.token as string) ?? "";
  const TA = await signIn("sample-firm", staffEmail("user-R", FA)), TB = await signIn("sample-solo", staffEmail("user-S", FB));
  sql(`insert into money_payment_settings (firm_id, updated_by, updated_at) values ('${FA}', 'seed:CP1-ACTIVITY', now()) on conflict (firm_id) do nothing`);
  sql(`insert into money_payment_account (firm_id, stripe_account_id, status, charges_enabled, payouts_enabled, updated_at) values ('${FA}', 'acct_1SampleCp1${run.replace(/[^A-Za-z0-9]/g, "")}', 'PENDING', false, false, now()) on conflict (firm_id) do update set status = 'PENDING'`);
  await api(TA, "POST", "/front-office/money/payment-account/check");
  moneyVisible(sql, FA, "person", PA);
  const issued = async () => {
    const dr = await api(TA, "POST", "/front-office/money/invoices", { personId: PA, currency: "CAD" });
    const id = String(dr.body?.id ?? "");
    sql(`set session_replication_role = replica; update money_invoice set case_id = '${caseId}' where id = '${id}'; set session_replication_role = origin;`);   // Sample: the invoice is on the case
    await api(TA, "POST", `/front-office/money/invoices/${id}/lines`, { kind: "FEE", description: "Professional fee (Sample)", unitMinor: 20000 });
    await api(TA, "POST", `/front-office/money/invoices/${id}/issue`);
    const url = String((await api(TA, "POST", `/front-office/money/invoices/${id}/pay-link`)).body?.url ?? "");
    const page = String((await api(null, "POST", `/public/pay/${url.split("/money/pay/")[1] ?? ""}/session`)).body?.url ?? "");
    return { id, page: page.replace(/^https?:\/\/[^/]+/, BASE) };
  };
  const press = async (page: string, outcome: "pay" | "decline") => (await fetch(`${page}/${outcome}`, { method: "POST", redirect: "manual" })).status;
  const inv1 = await issued();
  const pd = await act("pay link", "PAID", "client.paid", () => press(inv1.page, "pay"));
  const paid = sql(`select count(*) from money_payment where invoice_id = '${inv1.id}'`);
  ok("CP1-ACTIVITY A5 pass: a card payment the processor confirmed on the pay link → exactly one PAID event (the invoice's client, its case) and one line", pd.status === 303 && paid === "1" && pd.events === 1 && pd.lines === 1, { ...pd, paid, page: inv1.page.slice(0, 60) });
  const inv2 = await issued();
  const dc = await nothing(() => press(inv2.page, "decline"), "client.paid");
  ok("CP1-ACTIVITY A5 fail: a declined card (nothing paid) leaves no event and no line", dc.status === 303 && sql(`select count(*) from money_payment where invoice_id = '${inv2.id}'`) === "0" && dc.events === 0 && dc.lines === 0, dc);

  // ------------------------------------------------------------------------------------------ A7 cross-firm
  const own = await api(TA, "GET", `/front-office/people/${PA}/engagement`), other = await api(TB, "GET", `/front-office/people/${PA}/engagement`);
  const kinds = new Set(((own.body?.activity ?? []) as { kind: string }[]).map((x) => x.kind));
  ok("CP1-ACTIVITY A7 pass: Client A's own firm reads the acts on their engagement (VIEW, QUESTIONNAIRE_PROGRESS, VIEW_DOCUMENT, UPLOAD, PAID)",
    own.status === 200 && ["VIEW", "QUESTIONNAIRE_PROGRESS", "VIEW_DOCUMENT", "UPLOAD", "PAID"].every((k) => kinds.has(k)), { status: own.status, kinds: [...kinds] });
  const walled = rawSql(`begin; set local role xr_app; select set_config('app.firm_id', '${FB}', true); select count(*) from fo_portal_activity_event where person_id = '${PA}'; commit;`).split("\n").filter((x) => /^\d+$/.test(x)).pop();
  ok("CP1-ACTIVITY A7 fail: the other firm's staff read Client A's engagement as the one 404, and their firm's wall reads none of the events", other.status === 404 && walled === "0" && !JSON.stringify(other.body).includes("QUESTIONNAIRE"), { other: other.status, walled });
} catch (e) {
  ok(`CP1-ACTIVITY: the check ran to its end (crashed: ${(e as Error).message})`, false);
}
process.exit(summary() ? 1 : 0);
