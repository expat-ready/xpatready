// FO-6v (BACKLOG row FO-6v; P-561, P-563): the BoldSign adapter behind SigningPort (../port.ts), by `fetch` on the
// Canada-region API only. P-561's four conditions are built in, not settings: (1) every call goes to
// https://api-ca.boldsign.com and the adapter has no other base; (2) every send says disableEmails, disableSMS and enableReassign false, and
// each signer gets a made-up address on a non-routable domain (`<signerId>@signers.invalid`, the port file's note for
// FO-6v), so the vendor can never mail a person; (3) every signer's authenticationType is "None" and no identity
// verification setting is sent (our own email code, P-564, runs before the embedded link); (4) no vendor integration:
// documents go up as bytes, never by a URL the vendor fetches. One platform account serves every firm (FO-5r (a)), so
// each envelope carries our firm id in its metadata and every read checks it: another firm's document reads as not
// found. A second send of one request is refused: the envelope carries the label `er-<requestId>` and the send looks for
// it first, so a lost answer never makes a second envelope.
// Wire format read from BoldSign's own Node SDK, `boldsign@4.0.0` (npm, published by BoldSign; api/documentApi.ts,
// api/apis.ts generateFormData, WebhookUtility.ts, model/*.ts), because the vendor's docs host is not reachable from a
// cloud lane; no vendor call was made. Owed to the one sandbox run on the Mac (FO-6v Done when): which signer a
// Signed/Viewed/Declined event names (read here from `context.actor` against `signerDetails`; unknown → signerId null,
// which the server refuses without changing anything), whether a signer needs a placed signature field (Sample: one
// field on page 1), the label filter's query form, and the vendor's answer for an unknown document id.
// Every value is Sample. Legal points (e-signature identity, the vendor's audit file naming made-up addresses):
// Unconfirmed: no counsel.
import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import type { Secret } from "../../../platform/config/secret.ts";
import { SigningEnded, SigningNotCompleted, SigningNotFound, SigningRefused, SigningSend, type SigningFile, type SigningHookEvent, type SigningPort } from "../port.ts";

/** The only base this adapter calls (P-561 (1)): BoldSign's Canada region. */
export const BOLDSIGN_CA = "https://api-ca.boldsign.com";
/** SEC-2c: the origin of the Canada region's embedded signing page, the one outside host our pages may frame (frame-src).
 *  Seen in BoldSign's sandbox run on the Mac (qa/reports/2026-12-06-capability-r154-boldsign.md, W2: the door frames it). */
export const BOLDSIGN_SIGN_PAGE = "https://app-ca.boldsign.com";
export const BOLDSIGN_SIGNATURE_HEADER = "x-boldsign-signature";   // WebhookUtility.BOLD_SIGN_SIGNATURE_HEADER, read lower case
export const BOLDSIGN_EVENT_HEADER = "x-boldsign-event";           // WebhookUtility.BOLD_SIGN_EVENT_HEADER, read lower case
const SIGNER_DOMAIN = "signers.invalid";
const LINK_MINUTES = 10;          // Sample, as the fake: our 30-minute signing session asks again
const TOLERANCE_SECONDS = 300;    // WebhookUtility.DEFAULT_TIME_TOLERANCE
const CALL_MS = 30_000;           // Sample: one vendor call's time limit
const DOC_ID = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,199}$/;
const Uuid = z.uuid();

type Fetch = (url: string, init: RequestInit) => Promise<Response>;
export type BoldSignOptions = { apiKey: Secret; webhookSecret: Secret; fetch?: Fetch; now?: () => Date };

/** A vendor answer this adapter does not expect. Its message names the call and the status only: never the key, the
 *  vendor's body (it may echo a request) or a person's details. */
export class BoldSignFailed extends Error {
  constructor(readonly call: string, readonly status: number | null) { super(`BoldSign ${call} failed${status === null ? " (no answer)" : ` (${status})`}`); this.name = "BoldSignFailed"; }
}

export const signerAddress = (signerId: string) => `${signerId.toLowerCase()}@${SIGNER_DOMAIN}`;
const signerOf = (address: unknown) => {
  const m = typeof address === "string" ? /^([0-9a-f-]{36})@signers\.invalid$/i.exec(address.trim()) : null;
  return m && Uuid.safeParse(m[1].toLowerCase()).success ? m[1].toLowerCase() : null;
};
export const requestLabel = (requestId: string) => `er-${requestId.toLowerCase()}`;

// The parts of the vendor's answers this adapter reads (model/documentProperties.ts, documentSignerDetails.ts,
// documentRecords.ts, documentCreated.ts, embeddedSigningLink.ts); the vendor's other fields pass unread.
const Signer = z.object({ id: z.string().nullish(), signerEmail: z.string().nullish(), status: z.string().nullish() });
const Properties = z.object({ documentId: z.string().nullish(), status: z.string(), signerDetails: z.array(Signer).nullish(), metaData: z.record(z.string(), z.string().nullable()).nullish() });
type Properties = z.infer<typeof Properties>;
// Break M2: the list must prove its answer: a result array whose every row carries its labels (a row without, or a null
// result, fails the parse: BoldSignFailed, nothing sent).
const Records = z.object({ result: z.array(z.object({ documentId: z.string().nullish(), labels: z.array(z.string()) })) });
const Created = z.object({ documentId: z.string().regex(DOC_ID) });
// Break m2: the vendor's own https host only (boldsign.com or a subdomain), as a parsed URL.
const Link = z.object({ signLink: z.string().max(2000).refine((u) => { try { const x = new URL(u); return x.protocol === "https:" && (x.hostname === "boldsign.com" || x.hostname.endsWith(".boldsign.com")) && !x.username && !x.password && !/["'<>\s]/.test(u); } catch { return false; } }) });
// WebhookUtility.parseEvent / model/webhookEvent.ts: { event: { id, created, eventType }, context: { actor }, data }.
const Hook = z.object({
  // FO-6v part 2: the event id in the receipt table's own pattern (fo_signing_ref_ok: 1-200 of A-Z a-z 0-9 . _ : -), so a
  // verified call is always storable (else a database refusal, answered 409, would be retried by the vendor for ever).
  event: z.object({ id: z.string().regex(DOC_ID), eventType: z.string().regex(/^[A-Za-z][A-Za-z]{0,59}$/), created: z.union([z.number(), z.string().max(40)]) }),
  context: z.object({ actor: z.object({ userType: z.string().nullish(), id: z.string().nullish() }).nullish() }).nullish(),
  data: z.object({ object: z.literal("document"), documentId: z.string().regex(DOC_ID), signerDetails: z.array(Signer).nullish() }),
});

// Review I1: the file goes up named by its type; any other type is refused before a call (a consultation agreement is a
// Word file, booking/consultation-agreement/service.ts). Whether the vendor converts a .docx is owed to the sandbox run.
const FILE_NAMES: Record<string, string> = { "application/pdf": "document.pdf", "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "document.docx" };
const ENDED: Record<string, string> = { Revoked: "cancelled", Declined: "declined", Completed: "completed", Expired: "expired" };

export function boldSignSigning(opts: BoldSignOptions): SigningPort {
  const call = opts.fetch ?? ((u, i) => fetch(u, i));
  const now = opts.now ?? (() => new Date());
  const sending = new Set<string>();   // break M1: one send per firm and request at a time in this process (our table holds it across processes, #2038)

  async function vendor(name: string, method: "GET" | "POST", path: string, query: [string, string][], body?: BodyInit, json?: boolean): Promise<Response> {
    const qs = new URLSearchParams(query).toString();
    let res: Response;
    try {
      res = await call(`${BOLDSIGN_CA}${path}${qs ? `?${qs}` : ""}`, {
        method, body, redirect: "error", signal: AbortSignal.timeout(CALL_MS),
        headers: { "X-API-KEY": opts.apiKey.reveal(), accept: "application/json", ...(json ? { "content-type": "application/json" } : {}) },
      });
    } catch { throw new BoldSignFailed(name, null); }
    return res;
  }
  async function readJson<T>(name: string, res: Response, schema: z.ZodType<T>): Promise<T> {
    if (!res.ok) throw new BoldSignFailed(name, res.status);
    try { return schema.parse(await res.json()); } catch { throw new BoldSignFailed(name, res.status); }
  }

  /** The envelope's properties when it is this firm's; another firm's, an unknown or a malformed id: not found. */
  async function properties(firmId: string, providerDocumentId: string): Promise<Properties> {
    if (typeof providerDocumentId !== "string" || !DOC_ID.test(providerDocumentId)) throw new SigningNotFound();
    const res = await vendor("properties", "GET", "/v1/document/properties", [["documentId", providerDocumentId]]);
    if (res.status === 400 || res.status === 403 || res.status === 404) throw new SigningNotFound();
    const p = await readJson("properties", res, Properties);
    if (p.metaData?.erFirmId !== String(firmId).toLowerCase()) throw new SigningNotFound();
    return p;
  }
  const signerIn = (p: Properties, signerId: string) => {
    if (!Uuid.safeParse(signerId).success) return null;
    return p.signerDetails?.find((s) => signerOf(s.signerEmail) === signerId.toLowerCase()) ?? null;
  };
  async function file(name: string, path: string, providerDocumentId: string): Promise<SigningFile> {
    const res = await vendor(name, "GET", path, [["documentId", providerDocumentId]]);
    if (!res.ok) throw new BoldSignFailed(name, res.status);
    let bytes: Uint8Array;
    try { bytes = new Uint8Array(await res.arrayBuffer()); } catch { throw new BoldSignFailed(name, res.status); }   // break m3
    // Break m4: the sealed and audit files are PDFs (the SDK's downloadDocument and downloadAuditLog); anything else is refused.
    if (bytes.length < 5 || Buffer.from(bytes.subarray(0, 5)).toString("latin1") !== "%PDF-") throw new BoldSignFailed(name, res.status);
    return { bytes, contentType: "application/pdf" };
  }

  async function sendOnce(s: z.output<typeof SigningSend>, firmId: string, label: string) {
    // A second send of one request (or a retry after a lost answer) finds the envelope the first one made. Break M2: every
    // row must carry our label (the filter honoured), else the vendor's answer proves nothing and nothing is sent.
    const fileName = FILE_NAMES[s.document.contentType.split(";")[0].trim().toLowerCase()];
    if (!fileName) throw new SigningRefused("only a PDF or a Word (.docx) file can be sent for signature");
    const found = await readJson("list", await vendor("list", "GET", "/v1/document/list", [["Page", "1"], ["PageSize", "10"], ["Labels", label]]), Records);
    if (found.result.some((d) => !d.labels.includes(label))) throw new BoldSignFailed("list (label filter not honoured)", 200);
    if (found.result.length > 0) throw new SigningRefused("this request was sent already");
    const form = new FormData();
    form.append("files", new Blob([s.document.bytes], { type: s.document.contentType }), fileName);
    form.append("title", s.title);
    s.signers.forEach((x, i) => form.append("signers", JSON.stringify({
      name: x.name, emailAddress: signerAddress(x.signerId), signerType: "Signer", authenticationType: "None",
      // Sample placement: one required signature box each on page 1 (owed to the sandbox run: is a field required?).
      formFields: [{ fieldType: "Signature", pageNumber: 1, isRequired: true, bounds: { x: 50, y: 620 - i * 60, width: 200, height: 40 } }],
    })));
    form.append("disableEmails", "true");
    form.append("disableSMS", "true");
    form.append("enableReassign", "false");        // review I2: the SDK's default is true; a signer must never hand it to an address
    form.append("enableSigningOrder", "false");   // the order (clients, then the firm) is checked on our server (FO-6)
    form.append("labels", label);
    form.append("metaData[erFirmId]", firmId);
    form.append("metaData[erRequestId]", s.requestId.toLowerCase());
    const made = await readJson("send", await vendor("send", "POST", "/v1/document/send", [], form), Created);
    return { providerDocumentId: made.documentId };
  }
  async function link(firmId: string, providerDocumentId: string, signerId: string) {
    const p = await properties(firmId, providerDocumentId), s = signerIn(p, signerId);
    if (!s) throw new SigningNotFound();
    if (p.status !== "InProgress") throw new SigningEnded(ENDED[p.status] ?? p.status.toLowerCase());
    if (s.status === "Completed") throw new SigningEnded("signed");
    if (s.status === "Declined") throw new SigningEnded("declined");
    const expiresAt = new Date(now().getTime() + LINK_MINUTES * 60_000);
    const l = await readJson("embeddedLink", await vendor("embeddedLink", "GET", "/v1/document/getEmbeddedSignLink",
      [["DocumentId", providerDocumentId], ["SignerEmail", signerAddress(signerId)], ["SignLinkValidTill", expiresAt.toISOString()]]), Link);
    return { url: l.signLink, expiresAt };
  }

  return {
    provider: "BOLDSIGN",
    async send(input) {
      const s = SigningSend.parse(input), firmId = s.firmId.toLowerCase(), label = requestLabel(s.requestId), key = `${firmId}|${label}`;
      if (sending.has(key)) throw new SigningRefused("this request is being sent already");
      sending.add(key);
      try { return await sendOnce(s, firmId, label); } finally { sending.delete(key); }
    },
    async embeddedLink(firmId, providerDocumentId, signerId) {
      return link(firmId, providerDocumentId, signerId);
    },
    async cancel(firmId, providerDocumentId) {
      const p = await properties(firmId, providerDocumentId);
      if (p.status === "Revoked" || p.status === "Expired") return;   // already beyond signing: no change
      if (p.status === "Completed" || p.status === "Declined") throw new SigningEnded(ENDED[p.status]);
      const res = await vendor("revoke", "POST", "/v1/document/revoke", [["documentId", providerDocumentId]], JSON.stringify({ message: "Withdrawn by the firm." }), true);
      if (!res.ok) {   // review nit 4: it completed or was declined between the read and the revoke
        const after = await properties(firmId, providerDocumentId);
        if (after.status === "Revoked" || after.status === "Expired") return;
        if (after.status === "Completed" || after.status === "Declined") throw new SigningEnded(ENDED[after.status]);
        throw new BoldSignFailed("revoke", res.status);
      }
    },
    async fetchFiles(firmId, providerDocumentId) {
      const p = await properties(firmId, providerDocumentId);
      if (p.status !== "Completed") throw new SigningNotCompleted();
      return { sealed: await file("download", "/v1/document/download", providerDocumentId), audit: await file("auditLog", "/v1/document/downloadAuditLog", providerDocumentId) };
    },
    async verifyWebhook(c) {
      try {
        const header: unknown = Object.entries(c.headers).find(([k]) => k.toLowerCase() === BOLDSIGN_SIGNATURE_HEADER)?.[1];
        if (typeof header !== "string" || header.length > 1000) return null;
        // "t=<unix seconds>,s0=<hex>[,s1=<hex>]" (WebhookUtility.parseSignatureHeader); any malformed part: not the vendor's.
        const parts: Record<string, string[]> = {};
        for (const part of header.split(",")) {
          const i = part.indexOf("="), k = part.slice(0, i).trim(), v = part.slice(i + 1).trim();
          if (i < 1 || !v) return null;
          (parts[k] ??= []).push(v);
        }
        const t = parts.t?.length === 1 ? parts.t[0] : null;
        if (!t || !/^\d{1,12}$/.test(t)) return null;
        const want = createHmac("sha256", opts.webhookSecret.reveal()).update(`${t}.`).update(c.body).digest();
        const given = [...(parts.s0 ?? []), ...(parts.s1 ?? [])].filter((x) => /^[0-9a-fA-F]{64}$/.test(x)).map((x) => Buffer.from(x, "hex"));
        if (!given.some((g) => g.length === want.length && timingSafeEqual(g, want))) return null;
        if (Math.abs(Math.floor(now().getTime() / 1000) - Number(t)) > TOLERANCE_SECONDS) return null;
        const j = Hook.parse(JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(c.body)));
        // The vendor also names the event in X-BoldSign-Event (WebhookUtility.BOLD_SIGN_EVENT_HEADER): when present it
        // must say what the signed body says (an empty, repeated or other value is not the vendor's call).
        const named = Object.entries(c.headers).find(([k]) => k.toLowerCase() === BOLDSIGN_EVENT_HEADER);
        if (named && named[1] !== undefined && named[1] !== j.event.eventType) return null;
        const map: Record<string, SigningHookEvent["type"]> = { Viewed: "viewed", Signed: "signed", Declined: "declined", Completed: "completed" };
        const type = map[j.event.eventType] ?? "other";
        let signerId: string | null = null;
        if (type === "viewed" || type === "signed" || type === "declined") {
          const actor = j.context?.actor?.id?.toLowerCase();
          const who = actor ? (j.data.signerDetails ?? []).filter((s) => s.id?.toLowerCase() === actor || s.signerEmail?.toLowerCase() === actor) : [];
          signerId = who.length === 1 ? signerOf(who[0].signerEmail) : null;   // break m5: two matches name nobody
        }
        const c0 = j.event.created, created = typeof c0 === "string" && /^\d{1,13}$/.test(c0) ? Number(c0) : c0;   // break m6: seconds as a string
        const at = typeof created === "number" ? new Date(created < 1e12 ? created * 1000 : created) : new Date(created);
        if (Number.isNaN(at.getTime())) return null;
        // FO-6v part 2: the receipt table keeps the provider's name in lower case (fo_signing_hook_receipt event_type,
        // ^[a-z][a-z_.]{0,59}$); BoldSign's "Signed" is stored as "signed".
        return { provider: "BOLDSIGN", providerDocumentId: j.data.documentId, eventId: j.event.id, type, providerType: j.event.eventType.toLowerCase(), signerId, at };
      } catch { return null; }
    },
  };
}
