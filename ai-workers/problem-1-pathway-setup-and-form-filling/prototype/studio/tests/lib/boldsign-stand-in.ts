// FO-6v: a stand-in for BoldSign's API, in memory, for one account, with the paths and shapes of BoldSign's own Node SDK,
// boldsign@4.0.0 (model/documentProperties.ts, documentSignerDetails.ts, documentCreated.ts, embeddedSigningLink.ts,
// documentRecords.ts, webhookEvent.ts, WebhookUtility.ts). Moved here from check_fo6v_adapter.ts (part 1, #4584) so part 2's
// check_fo6v_bind.ts answers with the same replies. No recorded sandbox answer exists yet (the one sandbox run is owed on
// the Mac). No network. Every value is Sample; the two keys are made up, never a secret.
import { createHmac, randomUUID } from "node:crypto";
import { BOLDSIGN_CA, signerAddress } from "../../api/src/front-office/signing/adapters/boldsign.ts";
import type { SigningHookCall } from "../../api/src/front-office/signing/port.ts";

export const KEY = "sample-boldsign-api-key-0f6v", HOOK_KEY = "sample-boldsign-webhook-key-0f6v";   // made-up values, never a secret
export type Req = { method: string; url: URL; headers: Record<string, string>; form: FormData | null; json: unknown };
export type Doc = { id: string; status: string; title: string; labels: string[]; metaData: Record<string, string>; signers: { id: string; signerEmail: string; signerName: string; status: string; isViewed: boolean }[]; events: number };

/** A stand-in for BoldSign's API (the SDK's paths and shapes), in memory, for one account. */
export function vendor(opts: { now?: () => Date; loseNextSendAnswer?: boolean; failWith?: { status: number; body: string }; sendDelayMs?: number; list?: (rows: { documentId: string; labels: string[]; status: string }[]) => unknown; signLink?: string; file?: () => Response } = {}) {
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
