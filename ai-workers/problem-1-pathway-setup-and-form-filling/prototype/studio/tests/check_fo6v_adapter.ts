// FO-6v (BACKLOG row FO-6v; P-561, P-563, P-606 (8)): the BoldSign adapter (api/src/front-office/signing/adapters/
// boldsign.ts) passes SigningPort's contract unchanged, on a stand-in for the vendor's API, plus the adapter's own
// promises: P-561's four conditions on every request, the firm wall in the vendor's metadata, a lost answer never making
// a second envelope, the key never in a URL or an error, and the webhook's signature, freshness and acting signer.
// The stand-in answers with the shapes of BoldSign's own Node SDK, boldsign@4.0.0 (model/documentProperties.ts,
// documentSignerDetails.ts, documentCreated.ts, embeddedSigningLink.ts, documentRecords.ts, webhookEvent.ts,
// WebhookUtility.ts): no recorded sandbox answer exists yet (the one sandbox run is owed on the Mac, FO-6v Done when).
// No network, no server, no database, no model call (US$0). Every value is Sample.
//   tsx studio/tests/check_fo6v_adapter.ts
import { createHmac, randomUUID } from "node:crypto";
import { runContract } from "../ports/contracts/contract.ts";
import { signingPortContract } from "../api/src/front-office/signing/contract.ts";
import { BOLDSIGN_CA, BoldSignFailed, boldSignSigning, requestLabel, signerAddress } from "../api/src/front-office/signing/adapters/boldsign.ts";
import { SigningRefused, type SigningHookCall } from "../api/src/front-office/signing/port.ts";
import { Secret } from "../api/src/platform/config/secret.ts";

let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 400)}` : ""}`); };

const KEY = "sample-boldsign-api-key-0f6v", HOOK_KEY = "sample-boldsign-webhook-key-0f6v";   // made-up values, never a secret
type Req = { method: string; url: URL; headers: Record<string, string>; form: FormData | null; json: unknown };
type Doc = { id: string; status: string; title: string; labels: string[]; metaData: Record<string, string>; signers: { id: string; signerEmail: string; signerName: string; status: string; isViewed: boolean }[]; events: number };

/** A stand-in for BoldSign's API (the SDK's paths and shapes), in memory, for one account. */
function vendor(opts: { now?: () => Date; loseNextSendAnswer?: boolean; failWith?: { status: number; body: string }; sendDelayMs?: number; list?: (rows: { documentId: string; labels: string[]; status: string }[]) => unknown; signLink?: string; file?: () => Response } = {}) {
  const now = opts.now ?? (() => new Date());
  const docs = new Map<string, Doc>(), requests: Req[] = [];
  let lose = opts.loseNextSendAnswer ?? false;
  const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
  const props = (d: Doc) => ({ documentId: d.id, messageTitle: d.title, status: d.status, labels: d.labels, metaData: d.metaData, disableEmails: true,
    signerDetails: d.signers.map((s, i) => ({ id: s.id, signerName: s.signerName, signerEmail: s.signerEmail, status: s.status, isViewed: s.isViewed, order: i + 1, signerType: "Signer", authenticationType: "None" })) });
  const hook = (d: Doc, eventType: string, actor: { userType: string; id: string } | null, secret = HOOK_KEY, at = now()): SigningHookCall => {
    const body = new TextEncoder().encode(JSON.stringify({ event: { id: `${d.id}-${++d.events}`, created: Math.floor(at.getTime() / 1000), eventType, environment: "Test" },
      context: actor ? { eventType, actor } : null, data: { object: "document", ...props(d) } }));
    const t = String(Math.floor(at.getTime() / 1000)), s0 = createHmac("sha256", secret).update(`${t}.`).update(body).digest("hex");
    return { headers: { "x-boldsign-signature": `t=${t}, s0=${s0}`, "x-boldsign-event": eventType, "content-type": "application/json" }, body };
  };
  async function fetch(u: string, init: RequestInit): Promise<Response> {
    const url = new URL(u), headers = Object.fromEntries(Object.entries((init.headers ?? {}) as Record<string, string>).map(([k, v]) => [k.toLowerCase(), v]));
    const form = init.body instanceof FormData ? init.body : null, body = typeof init.body === "string" ? JSON.parse(init.body) : null;
    requests.push({ method: init.method ?? "GET", url, headers, form, json: body });
    if (url.origin !== BOLDSIGN_CA) throw new TypeError("not the Canada region");
    if (headers["x-api-key"] !== KEY) return json(401, { error: "Unauthorized" });
    if (opts.failWith) return new Response(opts.failWith.body, { status: opts.failWith.status });
    const q = url.searchParams, find = (id: string | null) => (id && docs.get(id)) || null;
    switch (`${init.method} ${url.pathname}`) {
      case "GET /v1/document/list": { const label = q.get("Labels"), all = [...docs.values()].map((d) => ({ documentId: d.id, labels: d.labels, status: d.status })); return json(200, opts.list ? opts.list(all) : { pageDetails: { page: 1 }, result: all.filter((d) => !label || d.labels.includes(label)) }); }
      case "POST /v1/document/send": {
        if (!form) return json(400, { error: "files required" });
        const id = randomUUID(), meta: Record<string, string> = {};
        for (const [k, v] of form.entries()) { const m = /^metaData\[(\w+)\]$/.exec(k); if (m) meta[m[1]] = String(v); }
        const signers = form.getAll("signers").map((s) => JSON.parse(String(s))).map((s: { name: string; emailAddress: string }) => ({ id: randomUUID(), signerEmail: s.emailAddress, signerName: s.name, status: "NotCompleted", isViewed: false }));
        docs.set(id, { id, status: "InProgress", title: String(form.get("title")), labels: form.getAll("labels").map(String), metaData: meta, signers, events: 0 });
        if (opts.sendDelayMs) await new Promise((res) => setTimeout(res, opts.sendDelayMs));
        if (lose) { lose = false; throw new TypeError("connection reset after the vendor made the envelope"); }
        return json(201, { documentId: id });
      }
      case "GET /v1/document/properties": { const d = find(q.get("documentId")); return d ? json(200, props(d)) : json(404, { error: "Invalid Document ID" }); }
      case "GET /v1/document/getEmbeddedSignLink": {
        const d = find(q.get("DocumentId")), s = d?.signers.find((x) => x.signerEmail === q.get("SignerEmail"));
        if (!d || !s) return json(400, { error: "Invalid signer" });
        return json(200, { signLink: opts.signLink ?? `https://app-ca.boldsign.com/document/sign/?documentId=${d.id}s_${s.id}` });
      }
      case "POST /v1/document/revoke": { const d = find(q.get("documentId")); if (!d) return json(404, { error: "Invalid Document ID" }); if (d.status !== "InProgress") return json(400, { error: "Document cannot be revoked" }); d.status = "Revoked"; return new Response(null, { status: 204 }); }
      case "GET /v1/document/download": case "GET /v1/document/downloadAuditLog": {
        const d = find(q.get("documentId")); if (!d || d.status !== "Completed") return json(400, { error: "Document is not completed" });
        if (opts.file) return opts.file();
        const audit = url.pathname.endsWith("AuditLog");
        return new Response(new TextEncoder().encode(`%PDF-1.7 SAMPLE ${audit ? "AUDIT TRAIL" : "SEALED"} ${d.id}`), { status: 200, headers: { "content-type": "application/pdf" } });
      }
      default: return json(404, { error: "no such route" });
    }
  }
  /** A signer's step at the vendor (the contract harness's act): the webhook calls the vendor would make. */
  function act(_firmId: string, providerDocumentId: string, signerId: string, step: "viewed" | "signed" | "declined"): SigningHookCall[] {
    const d = docs.get(providerDocumentId), s = d?.signers.find((x) => x.signerEmail === signerAddress(signerId));
    if (!d || !s) throw new Error("no such document or signer at the vendor");
    if (d.status !== "InProgress" || s.status !== "NotCompleted") throw Object.assign(new Error(`document is ${d.status}`), { name: "SigningEnded" });
    const actor = { userType: "Signer", id: s.id };
    if (step === "viewed") { s.isViewed = true; return [hook(d, "Viewed", actor)]; }
    if (step === "declined") { s.status = "Declined"; d.status = "Declined"; return [hook(d, "Declined", actor)]; }
    s.status = "Completed";
    const out = [hook(d, "Signed", actor)];
    if (d.signers.every((x) => x.status === "Completed")) { d.status = "Completed"; out.push(hook(d, "Completed", null)); }
    return out;
  }
  return { fetch, act, docs, requests, hook, other: (id: string) => hook(docs.get(id)!, "Sent", null) };
}

const make = (o: Parameters<typeof vendor>[0] = {}, now?: () => Date) => {
  const v = vendor({ now, ...o });
  const port = boldSignSigning({ apiKey: new Secret("PLATFORM_BOLDSIGN_API_KEY", KEY), webhookSecret: new Secret("PLATFORM_BOLDSIGN_WEBHOOK_SECRET", HOOK_KEY), fetch: v.fetch, now });
  return { v, port };
};

// The contract: the harness's act turns the stand-in's SigningEnded-named error into the port's class, as the fake's act does.
const { SigningEnded } = await import("../api/src/front-office/signing/port.ts");
await runContract(signingPortContract, "boldSignSigning (stand-in vendor)", () => {
  const { v, port } = make();
  return { port, other: async (_f: string, d: string) => v.other(d),
    act: async (f: string, d: string, s: string, step: "viewed" | "signed" | "declined") => { try { return v.act(f, d, s, step); } catch (e) { if (e instanceof Error && e.name === "SigningEnded") throw new SigningEnded(e.message); throw e; } } };
}, ok);

const FIRM_A = "0f060f06-0000-4000-8000-0000000000a1", FIRM_B = "0f060f06-0000-4000-8000-0000000000b2";
const id = (n: number) => `0f060f06-0000-4000-8000-${String(n).padStart(12, "0")}`;
const doc = { bytes: new TextEncoder().encode("%PDF-1.7 Sample agreement"), contentType: "application/pdf" };
const signers = [{ signerId: id(11), role: "CLIENT" as const, name: "Client A" }, { signerId: id(21), role: "FIRM" as const, name: "Representative" }];

/** P-561's conditions as the vendor sees one send request; the reasons any fail (empty: all hold). */
function conditionsBroken(r: Req): string[] {
  const out: string[] = [], f = r.form;
  if (r.url.origin !== BOLDSIGN_CA) out.push("(1) not the Canada region");
  if (!f) return [...out, "no form"];
  if (f.get("disableEmails") !== "true") out.push("(2) vendor emails not off");
  if (f.get("disableSMS") !== "true") out.push("(2) vendor SMS not off");
  if (f.get("enableReassign") !== "false") out.push("(2) a signer may reassign to an address");
  for (const raw of f.getAll("signers")) {
    const s = JSON.parse(String(raw));
    if (!/@signers\.invalid$/.test(s.emailAddress ?? "")) out.push("(2) a routable signer address");
    if (s.authenticationType !== "None" || s.identityVerificationSettings || s.kbaSettings || s.enableEmailOTP || s.phoneNumber) out.push("(3) vendor ID check or vendor code");
  }
  if (f.has("fileUrls") || f.has("AutoDetectFields") || f.has("useTextTags")) out.push("(4) a vendor fetch or vendor AI field detection");
  return out;
}

{ // P-561's four conditions on the request the adapter really sends
  const { v, port } = make();
  await port.send({ firmId: FIRM_A, requestId: id(1), title: "Sample retainer", document: doc, signers });
  const sent = v.requests.find((r) => r.url.pathname === "/v1/document/send")!;
  ok("FO-6v pass: the send keeps P-561's four conditions (Canada host, emails and SMS off, made-up addresses, no vendor ID check, no vendor fetch)", conditionsBroken(sent).length === 0, conditionsBroken(sent));
  const bad = new FormData(); for (const [k, val] of sent.form!.entries()) bad.append(k, val); bad.set("disableEmails", "false");
  ok("FO-6v fail (the check works): the same request with vendor emails on is caught", conditionsBroken({ ...sent, form: bad }).includes("(2) vendor emails not off"));
  const noReassign = new FormData(); for (const [k, val] of sent.form!.entries()) if (k !== "enableReassign") noReassign.append(k, val);
  ok("FO-6v fail (review I2): the same request without enableReassign false is caught (the vendor's default lets a signer reassign)", conditionsBroken({ ...sent, form: noReassign }).includes("(2) a signer may reassign to an address"));
  ok("FO-6v pass: every call goes to the Canada region only", v.requests.length > 0 && v.requests.every((r) => r.url.origin === "https://api-ca.boldsign.com"), v.requests.map((r) => r.url.origin));
  ok("FO-6v pass: the key travels only in the X-API-KEY header, never in a URL or a body", v.requests.every((r) => r.headers["x-api-key"] === KEY && !r.url.href.includes(KEY)) && !JSON.stringify([...sent.form!.entries()].filter(([, x]) => typeof x === "string")).includes(KEY));
  const meta = Object.fromEntries([...sent.form!.entries()].filter(([k]) => k.startsWith("metaData[")));
  ok("FO-6v pass: the envelope carries the firm, the request and its label (ids only, no name or address in the metadata)", meta["metaData[erFirmId]"] === FIRM_A && sent.form!.get("labels") === requestLabel(id(1)) && !/Client A|@/.test(JSON.stringify(meta)), meta);
  await expectRejects(() => port.send({ firmId: FIRM_A, requestId: id(5), title: "Sample", document: doc, signers, sendEmails: true } as never), "FO-6v fail: a send asking for vendor emails is refused before any call", (e) => e instanceof Error && e.name === "ZodError");
}

{ // a lost answer never leaves a second envelope
  const { v, port } = make({ loseNextSendAnswer: true });
  await expectRejects(() => port.send({ firmId: FIRM_A, requestId: id(2), title: "Sample", document: doc, signers }), "FO-6v pass: a lost send answer is a BoldSignFailed (no answer)", (e) => e instanceof BoldSignFailed && e.status === null);
  await expectRejects(() => port.send({ firmId: FIRM_A, requestId: id(2), title: "Sample", document: doc, signers }), "FO-6v pass: the retry finds the envelope by its label and is refused", (e) => e instanceof SigningRefused);
  ok("FO-6v pass: the vendor holds one envelope for the request, not two", v.docs.size === 1, v.docs.size);
}

{ // the firm wall: one platform account, the firm in each envelope's metadata
  const { v, port } = make();
  const { providerDocumentId: d } = await port.send({ firmId: FIRM_A, requestId: id(3), title: "Sample", document: doc, signers });
  v.docs.get(d)!.metaData.erFirmId = FIRM_B;
  await expectRejects(() => port.embeddedLink(FIRM_A, d, id(11)), "FO-6v fail: an envelope whose metadata names another firm reads as not found", (e) => e instanceof Error && e.name === "SigningNotFound");
  delete v.docs.get(d)!.metaData.erFirmId;
  await expectRejects(() => port.cancel(FIRM_A, d), "FO-6v fail: an envelope with no firm in its metadata reads as not found (never cancelled)", (e) => e instanceof Error && e.name === "SigningNotFound");
  ok("FO-6v pass: nothing was revoked at the vendor", !v.requests.some((r) => r.url.pathname === "/v1/document/revoke"));
  await expectRejects(() => port.embeddedLink(FIRM_A, "../../v1/user", id(11)), "FO-6v fail: a malformed document id is not found before any call", (e) => e instanceof Error && e.name === "SigningNotFound");
}

{ // a vendor failure names the call and status only
  const { port } = make({ failWith: { status: 500, body: `{"error":"boom ${KEY} client-a@example.com"}` } });
  let msg = "";
  try { await port.send({ firmId: FIRM_A, requestId: id(4), title: "Sample", document: doc, signers }); } catch (e) { msg = `${e instanceof Error ? e.message : e} ${JSON.stringify(e)}`; }
  ok("FO-6v pass: a vendor 500 is BoldSignFailed naming the call and the status", /BoldSign list failed \(500\)/.test(msg), msg);
  ok("FO-6v fail (redaction): the vendor's body (echoing the key and an address) is not in the error", !msg.includes(KEY) && !msg.includes("@example.com"), msg);
}

{ // the webhook: the vendor's signature on the exact body, fresh, the acting signer named
  let clock = new Date("2026-12-02T03:00:00Z");
  const { v, port } = make({}, () => clock);
  const { providerDocumentId: d } = await port.send({ firmId: FIRM_A, requestId: id(6), title: "Sample", document: doc, signers });
  const [signed] = v.act(FIRM_A, d, id(11), "signed");
  const e = await port.verifyWebhook(signed);
  ok("FO-6v pass: a Signed event verifies and names our signer (from the actor and the made-up address)", e?.type === "signed" && e.signerId === id(11) && e.provider === "BOLDSIGN" && e.providerDocumentId === d, e);
  const dd = v.docs.get(d)!, other = v.hook(dd, "Signed", { userType: "Sender", id: "someone-else" });
  ok("FO-6v fail: a Signed event whose actor is not one of the signers names no signer (the server then refuses it)", (await port.verifyWebhook(other))?.signerId === null);
  const t = /t=(\d+)/.exec(signed.headers["x-boldsign-signature"]!)![1], s1 = createHmac("sha256", HOOK_KEY).update(`${t}.`).update(signed.body).digest("hex");
  ok("FO-6v pass: a signature in s1 (the vendor's second key while it rolls) verifies", (await port.verifyWebhook({ ...signed, headers: { ...signed.headers, "x-boldsign-signature": `t=${t},s0=${"0".repeat(64)},s1=${s1}` } }))?.type === "signed");
  ok("FO-6v fail: a call signed with another key is not verified", await port.verifyWebhook(v.hook(dd, "Viewed", null, "another-key")) === null);
  ok("FO-6v fail: the right signature with another timestamp is not verified", await port.verifyWebhook({ ...signed, headers: { ...signed.headers, "x-boldsign-signature": signed.headers["x-boldsign-signature"]!.replace(/t=\d+/, `t=${Number(t) + 1}`) } }) === null);
  clock = new Date(clock.getTime() + 300_000);
  ok("FO-6v pass: a call 300 s old still verifies (the vendor's tolerance)", (await port.verifyWebhook(signed)) !== null);
  clock = new Date(clock.getTime() + 1_000);
  ok("FO-6v fail: a replay 301 s later is not verified", await port.verifyWebhook(signed) === null);
  const ping = new TextEncoder().encode(JSON.stringify({ event: { id: "x", created: 1, eventType: "SenderIdentityCreated" }, data: { object: "senderIdentity" } }));
  const tp = String(Math.floor(clock.getTime() / 1000));
  ok("FO-6v fail: a genuine call about something other than a document is not a document event (null)", await port.verifyWebhook({ headers: { "x-boldsign-signature": `t=${tp},s0=${createHmac("sha256", HOOK_KEY).update(`${tp}.`).update(ping).digest("hex")}` }, body: ping }) === null);
}

{ // the embedded link: asked for our 10 minutes (Sample) and for the made-up address only
  const clock = new Date("2026-12-02T03:00:00Z"), { v, port } = make({}, () => clock);
  const { providerDocumentId: d } = await port.send({ firmId: FIRM_A, requestId: id(7), title: "Sample", document: doc, signers });
  const l = await port.embeddedLink(FIRM_A, d, id(11)), r = v.requests.find((x) => x.url.pathname === "/v1/document/getEmbeddedSignLink")!;
  ok("FO-6v pass: the link is asked till now + 10 minutes for the made-up address, and the vendor's https link is returned", r.url.searchParams.get("SignLinkValidTill") === "2026-12-02T03:10:00.000Z" && r.url.searchParams.get("SignerEmail") === signerAddress(id(11)) && l.url.startsWith("https://app-ca.boldsign.com/") && l.expiresAt.toISOString() === "2026-12-02T03:10:00.000Z", { q: r.url.search, l });
}

{ // breaker round 1 (#4584): M1, M2 and m2-m6, each a failing case
  const send = (port: ReturnType<typeof make>["port"], requestId: string) => port.send({ firmId: FIRM_A, requestId, title: "Sample", document: doc, signers });
  { const { v, port } = make({ sendDelayMs: 20 }), r = await Promise.allSettled([send(port, id(30)), send(port, id(30))]);
    ok("FO-6v fail (break M1): two sends of one request at once make one envelope; the second is refused", v.docs.size === 1 && r.filter((x) => x.status === "rejected" && x.reason instanceof SigningRefused).length === 1, { docs: v.docs.size, r: r.map((x) => x.status) }); }
  { const { v, port } = make(), id1 = id(31); await send(port, id(32));
    const v2 = make({ list: (rows) => ({ result: rows }) });   // the vendor ignores the label filter
    await send(v2.port, id(33));
    await expectRejects(() => send(v2.port, id(34)), "FO-6v fail (break M2): a list that ignores the label filter sends nothing (BoldSignFailed)", (e) => e instanceof BoldSignFailed);
    ok("FO-6v pass (break M2): ...and the vendor still holds one envelope", v2.v.docs.size === 1, v2.v.docs.size);
    for (const [what, list] of [["rows without labels", () => ({ result: [{ documentId: "another-envelope" }] })], ["a null result", () => ({ result: null })]] as const) {
      const w = make({ list: list as never });
      await expectRejects(() => send(w.port, id1), `FO-6v fail (break M2): a list answer with ${what} sends nothing`, (e) => e instanceof BoldSignFailed && w.v.docs.size === 0);
    }
    ok("FO-6v pass: the stand-in kept its own envelope", v.docs.size === 1); }
  for (const bad of ["https://evil.example/phish", "http://app-ca.boldsign.com/x", "https://app-ca.boldsign.com/x\"onload=", "https://boldsign.com.evil.example/x"]) {
    const { port } = make({ signLink: bad }), { providerDocumentId: d } = await send(port, id(35));
    await expectRejects(() => port.embeddedLink(FIRM_A, d, id(11)), `FO-6v fail (break m2): a sign link off the vendor's https host is refused (${bad.slice(0, 40)})`, (e) => e instanceof BoldSignFailed);
  }
  { const { v, port } = make({ file: () => new Response("<html>not a pdf</html>", { status: 200, headers: { "content-type": "text/html" } }) }), { providerDocumentId: d } = await send(port, id(36));
    v.act(FIRM_A, d, id(11), "signed"); v.act(FIRM_A, d, id(21), "signed");
    await expectRejects(() => port.fetchFiles(FIRM_A, d), "FO-6v fail (break m4): a sealed file that is not a PDF is refused", (e) => e instanceof BoldSignFailed);
    const w = make({ file: () => new Response(new ReadableStream({ start(c) { c.error(new Error(`stream broke ${KEY}`)); } }), { status: 200 }) }), { providerDocumentId: d2 } = await send(w.port, id(37));
    w.v.act(FIRM_A, d2, id(11), "signed"); w.v.act(FIRM_A, d2, id(21), "signed");
    await expectRejects(() => w.port.fetchFiles(FIRM_A, d2), "FO-6v fail (break m3): a download body that breaks is BoldSignFailed, without its message", (e) => e instanceof BoldSignFailed && !String(e.message).includes(KEY)); }
  { const clock = new Date("2026-12-02T03:00:00Z"), { v, port } = make({}, () => clock), { providerDocumentId: d } = await send(port, id(38)), dd = v.docs.get(d)!;
    dd.signers[1].id = dd.signers[0].id;   // two entries match the actor
    const twin = v.hook(dd, "Signed", { userType: "Signer", id: dd.signers[0].id });
    ok("FO-6v fail (break m5): an actor matching two signers names nobody", (await port.verifyWebhook(twin))?.signerId === null);
    const [viewed] = v.act(FIRM_A, d, id(11), "viewed");
    ok("FO-6v pass (break m6): an X-BoldSign-Event key with no value is treated as absent", (await port.verifyWebhook({ ...viewed, headers: { ...viewed.headers, "x-boldsign-event": undefined } }))?.type === "viewed");
    const t = String(Math.floor(clock.getTime() / 1000)), body = new TextEncoder().encode(JSON.stringify({ event: { id: "e1", created: t, eventType: "Sent" }, data: { object: "document", documentId: d } }));
    const e = await port.verifyWebhook({ headers: { "x-boldsign-signature": `t=${t},s0=${createHmac("sha256", HOOK_KEY).update(`${t}.`).update(body).digest("hex")}` }, body });
    ok("FO-6v pass (break m6): created as seconds in a string is read", e?.at.toISOString() === clock.toISOString(), e); }
}

{ // review I1: the file goes up named by its type; other types are refused before a call
  const { v, port } = make(), docx = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
  await port.send({ firmId: FIRM_A, requestId: id(40), title: "Sample", document: { bytes: new Uint8Array([80, 75, 3, 4]), contentType: docx }, signers });
  const f = v.requests.find((r) => r.url.pathname === "/v1/document/send")!.form!.get("files") as File;
  ok("FO-6v pass (review I1): a Word file goes up as document.docx with its own type", f.name === "document.docx" && f.type === docx, { name: f.name, type: f.type });
  const before = v.requests.length;
  await expectRejects(() => port.send({ firmId: FIRM_A, requestId: id(41), title: "Sample", document: { bytes: new Uint8Array([1]), contentType: "text/html" }, signers }), "FO-6v fail (review I1): an HTML file is refused before any vendor call", (e) => e instanceof SigningRefused && v.requests.length === before);
}
{ // review nit 4: completed between the read and the revoke
  const { v, port } = make(), { providerDocumentId: d } = await port.send({ firmId: FIRM_A, requestId: id(42), title: "Sample", document: doc, signers });
  const inner = v.fetch; let raced = false;
  const p2 = boldSignSigning({ apiKey: new Secret("K", KEY), webhookSecret: new Secret("W", HOOK_KEY), fetch: async (u, i) => { if (!raced && u.includes("/revoke")) { raced = true; v.act(FIRM_A, d, id(11), "signed"); v.act(FIRM_A, d, id(21), "signed"); } return inner(u, i); } });
  await expectRejects(() => p2.cancel(FIRM_A, d), "FO-6v fail (review nit 4): a cancel racing the last signature is SigningEnded (completed), not a vendor failure", (e) => e instanceof SigningEnded && (e as InstanceType<typeof SigningEnded>).state === "completed");
}

async function expectRejects(f: () => Promise<unknown>, name: string, test: (e: unknown) => boolean) {
  try { await f(); ok(name, false, "resolved"); } catch (e) { ok(name, test(e), e instanceof Error ? `${e.name}: ${e.message}` : e); }
}

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
