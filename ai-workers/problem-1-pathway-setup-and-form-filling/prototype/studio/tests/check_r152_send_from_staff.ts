// R1.52-F1 (QA-925, Major; R1.52 clause 1 "a connected mailbox sends from the staff address and files replies on the
// record"): on a local copy the send goes through the same mailbox binding as connect and sync (features/platform-mailbox.ts
// MAILBOX_BINDING: Gmail when set, else on PLATFORM_ENVIRONMENT=local only MailboxPort's fake), so a copy with no Google
// client proves the send end to end with no live call:
//   SF1 a staff member connects their own mailbox (PERSONAL, the copy's stand-in consent page) at their own work address;
//   SF2 a lead's email to it is filed on the lead by rule;
//   SF3 their reply (POST /api/platform/emails/:id/reply) leaves the outbox: SENT, never QUEUED with NOT_SET_UP (QA-925);
//   SF4 the sent copy comes back from the mailbox and is filed on the lead, OUTBOUND, from the staff member's own address,
//       in the same thread as the email it answers, and the record's email read (GET /api/platform/emails) shows it there;
//   SF5 (fail case, no server) off local with no Google client the binding is still none: the send path has no port and a
//       mailbox send is refused NOT_SET_UP, so the stand-in never reaches test or production.
// Usage (the form run-suites.sh reads; it starts and stops the copy itself):
//   zsh studio/tools/isolated.sh r152send 4473 start AI_LIVE=off PLATFORM_IDENTITY=local && tsx studio/tests/check_r152_send_from_staff.ts 4473 xr_studio_r152send
// Sample data only, US$0, live AI off; never :4400.
import { client, recorder } from "./runtime/api.ts";

const [PORT, DBNAME] = [Number(process.argv[2] ?? 4473), process.argv[3] ?? "xr_studio_r152send"];
if (PORT === 4400) { console.log("refused: never the demo on :4400"); process.exit(2); }
const BASE = `http://127.0.0.1:${PORT}`;
const { ok, summary } = recorder();
const { sql: rawSql, until } = client(PORT, DBNAME);
const sql = (q: string) => rawSql(q).split("\n")[0]!.trim();
type Ans = { status: number; body: any; headers: Headers };   // eslint-disable-line @typescript-eslint/no-explicit-any -- loose API reads
const call = async (t: string | null, method: string, path: string, body?: unknown, extra: Record<string, string> = {}): Promise<Ans> => {
  const form = typeof body === "string";
  const r = await fetch(`${BASE}${path}`, { method, redirect: "manual", headers: { "content-type": form ? "application/x-www-form-urlencoded" : "application/json", ...(t ? { authorization: `Bearer ${t}` } : {}), ...extra }, body: body === undefined ? undefined : form ? body : JSON.stringify(body) });
  const text = await r.text(); let b: unknown = text; try { b = JSON.parse(text); } catch { /* text */ }
  return { status: r.status, body: b, headers: r.headers };
};
const api = (t: string | null, method: string, path: string, body?: unknown) => call(t, method, `/api${path}`, body);

// SF5 first: no server needed, and it must hold whatever the copy does.
process.env.PLATFORM_ENVIRONMENT ??= "local";   // features/platform-messages.ts reads the loader at import (PF-24w)
{
  const { makeMailboxBinding, MAILBOX_BINDING } = await import("../api/src/features/platform-mailbox.ts");
  const messagesFeature = await import("../api/src/features/platform-messages.ts");
  const { mailboxSendDeps, MESSAGE_PORT } = messagesFeature;
  // The provider itself, not only the helper (review r1 Nit 1): MESSAGE_PORT is built from the one mailbox binding.
  const provider = (messagesFeature.default.providers as { provide?: unknown; inject?: unknown[] }[]).find((p) => p?.provide === MESSAGE_PORT);
  const wired = !!provider?.inject?.includes(MAILBOX_BINDING) && typeof mailboxSendDeps === "function";
  const { withMailbox, MailboxSendRefused } = await import("../api/src/platform/messages/channels/mailbox/adapter.ts");
  const { fakeSecretBox } = await import("../ports/secret-box.ts");
  const at = (environment: string) => makeMailboxBinding({ environment, gmail: null, box: () => fakeSecretBox(), ring: false, appUrl: BASE });
  const local = at("local"), prod = at("production"), test = at("test");
  const refused = !wired ? "not wired" : await withMailbox({ provider: "x", deliver: async () => ({ providerId: "platform" }) }, mailboxSendDeps(prod))
    .deliver({} as never, { firmId: "00000000-0000-0000-0000-000000000001", mailbox: { mailboxId: "00000000-0000-0000-0000-000000000002", cc: [], references: [] } } as never)
    .then(() => "sent", (e) => (e instanceof MailboxSendRefused ? e.code : String(e)));
  ok("R1.52-F1 SF5: the send uses the one mailbox binding: the fake on local; none on test or production without Google (a mailbox send refused NOT_SET_UP)",
    wired && mailboxSendDeps(local).port() === local.port && local.port !== null && mailboxSendDeps(local).box === local.box
    && mailboxSendDeps(prod).port() === null && mailboxSendDeps(test).port() === null && refused === "NOT_SET_UP", { wired, refused });
}

const A = sql(`select id from platform_firm where key = 'sample-firm'`);
if (!A || sql(`select count(*) from msg_mailbox where firm_id = '${A}'`) !== "0") { console.error("STOP  start a fresh isolated copy (isolated.sh)"); process.exit(2); }
const [staffId, staffEmail] = sql(`select s.id || '|' || s.email from platform_staff s join platform_role_grant g on g.staff_id = s.id and g.ended_at is null where s.firm_id = '${A}' and g.role = 'OWNER' order by s.email limit 1`).split("|");
const T = String((await api(null, "POST", "/platform/session/local", { firmKey: "sample-firm", email: staffEmail, secondStep: true })).body?.token ?? "");
if (!T || !staffEmail) { console.error("STOP  could not sign in the Sample Owner"); process.exit(2); }
const address = staffEmail.toLowerCase();

try {
  // SF1 connect the person's own mailbox through the copy's stand-in consent page (no Google)
  const start = await api(T, "POST", "/platform/mailboxes/connect", { kind: "PERSONAL" });
  const cookie = (start.headers.get("set-cookie") ?? "").split(";")[0]!;
  const consent = new URL(String(start.body?.url ?? "http://x/"));
  const allow = await call(null, "POST", `${consent.pathname.replace(/\/consent$/, "/consent/allow")}${consent.search}`, `address=${encodeURIComponent(address)}`);
  const back = allow.headers.get("location") ? await call(null, "GET", allow.headers.get("location")!, undefined, { cookie }) : null;
  const MB = sql(`select id from msg_mailbox where firm_id = '${A}' and owner_staff_id = '${staffId}' and status = 'CONNECTED' and address = '${address}'`);
  ok("R1.52-F1 SF1: a staff member connects their own mailbox at their work address on the copy's stand-in (no live call)",
    start.status < 300 && consent.pathname.endsWith("/fake-mailbox/consent") && allow.status === 303 && back?.status === 303 && !!MB, { start: start.status, url: consent.pathname, allow: allow.status, back: back?.status, MB });

  // SF2 a lead's email to that mailbox is filed on the lead
  const lead = (await api(T, "POST", "/front-office/leads", { requestId: crypto.randomUUID(), givenNames: "Client E", familyName: "Sample", email: "client-e@sample.example", source: "Referral" })).body as { id: string };
  const d1 = await api(T, "POST", "/platform/fake-mailbox/deliver", { mailboxId: MB, from: "client-e@sample.example", subject: "Question about my study permit", text: "Hello, which documents do you need?" });
  const E1 = sql(`select id from msg_email where firm_id = '${A}' and mailbox_id = '${MB}' and subject = 'Question about my study permit'`);
  ok("R1.52-F1 SF2: the lead's email is filed on the lead by rule", d1.body?.outcome === "filed" && !!E1 && sql(`select filed_kind || ':' || filed_id || ':' || filed_by from msg_email where id = '${E1}'`) === `fo-lead:${lead?.id}:RULE`, { d1: d1.body });

  // SF3 the reply leaves the outbox through the stand-in (QA-925: it stayed QUEUED, NOT_SET_UP)
  const r1 = await api(T, "POST", `/platform/emails/${E1}/reply`, { text: "Thank you. Your passport and your letter of acceptance, please.", idempotencyKey: `r152-f1-${Date.now()}` });
  const outbox = String(r1.body?.outboxId ?? "");
  let state = "";
  await until(async () => { state = outbox ? sql(`select state from msg_outbox where id = '${outbox}'`) : ""; return /SENT|DELIVERED|FAILED|SUPPRESSED/.test(state); }, 60_000);
  ok("R1.52-F1 SF3: the reply is sent (outbox SENT), not left QUEUED by a refused mailbox send", r1.status < 300 && r1.body?.to === "client-e@sample.example" && /SENT|DELIVERED/.test(state), { status: r1.status, body: r1.body, state });

  // SF4 the sent copy comes back and is filed on the lead, from the staff member's own address, in the same thread
  await api(T, "POST", "/platform/fake-mailbox/deliver", { mailboxId: MB, from: "client-e@sample.example", subject: "Sync nudge", text: "x" });   // runs the sync now
  let out = "";
  await until(async () => { out = sql(`select from_address || '|' || coalesce(filed_kind, '') || ':' || coalesce(filed_id::text, '') || '|' || coalesce(in_reply_to, '') from msg_email where firm_id = '${A}' and mailbox_id = '${MB}' and direction = 'OUTBOUND'`); return out !== ""; }, 30_000);
  const parentId = sql(`select rfc_message_id from msg_email where id = '${E1}'`);
  ok("R1.52-F1 SF4: the sent copy is stored OUTBOUND from the staff member's own address, filed on the lead, answering the lead's email",
    out === `${address}|fo-lead:${lead?.id}|${parentId}`, { out, parentId });
  const read = await api(T, "GET", `/platform/emails?kind=fo-lead&id=${lead?.id}`);
  const thread = (read.body?.threads ?? []).find((t: { messages: { direction: string }[] }) => t.messages.some((m) => m.direction === "OUTBOUND"));
  const sentMsg = thread?.messages.find((m: { direction: string }) => m.direction === "OUTBOUND");
  ok("R1.52-F1 SF4: the record's email read shows the reply in the lead's thread, after the email it answers, from the staff member's (masked) address",
    read.status === 200 && !!thread && thread.messages[0]?.direction === "INBOUND" && sentMsg?.from === `••••@${address.split("@")[1]}` && String(sentMsg?.text ?? "").includes("letter of acceptance"),
    { status: read.status, threads: (read.body?.threads ?? []).map((t: { messages: { direction: string; from: string }[] }) => t.messages.map((m) => `${m.direction}:${m.from}`)) });
} catch (e) {
  ok("R1.52-F1: the walk ran to its end", false, String(e));
}
process.exit(summary() ? 1 : 0);
