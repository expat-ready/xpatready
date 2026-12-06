// qa R1.54 local webhook relay: a localhost copy has no public URL, so BoldSign's webhook cannot reach it. This reads the
// REAL envelope state from the BoldSign sandbox (properties, 1 API call) and delivers the matching Signed / Completed
// events to the copy's own webhook door, HMAC-signed with the copy's local test webhook secret (BoldSign's format).
// Usage: node relay.mjs <port> <documentId> [signed|completed|auto]. Env: BS_KEY, BS_HOOK. Prints statuses only.
import { createHmac, randomUUID } from "node:crypto";
const [port, doc, mode = "auto"] = process.argv.slice(2);
const r = await fetch(`https://api-ca.boldsign.com/v1/document/properties?documentId=${encodeURIComponent(doc)}`, { headers: { "X-API-KEY": process.env.BS_KEY, accept: "application/json" } });
if (!r.ok) { console.log("properties", r.status); process.exit(1); }
const p = await r.json();
const signers = (p.signerDetails ?? []).map((s) => ({ id: s.id ?? null, signerEmail: s.signerEmail, status: s.status }));
console.log("vendor status", p.status, "signers", signers.map((s) => s.status).join(","));
const post = async (eventType, actorId) => {
  const body = JSON.stringify({ event: { id: `qa-${randomUUID()}`, created: Math.floor(Date.now() / 1000), eventType },
    context: { actor: actorId ? { userType: "Signer", id: actorId } : null }, data: { object: "document", documentId: doc, signerDetails: signers } });
  const t = Math.floor(Date.now() / 1000), s0 = createHmac("sha256", process.env.BS_HOOK).update(`${t}.`).update(body).digest("hex");
  const a = await fetch(`http://127.0.0.1:${port}/api/hooks/signing/boldsign`, { method: "POST", headers: { "content-type": "application/json", "x-boldsign-signature": `t=${t},s0=${s0}`, "x-boldsign-event": eventType }, body });
  console.log(eventType, actorId ? "(signer)" : "", a.status, (await a.text()).slice(0, 200));
};
if (mode === "signed" || mode === "auto") for (const s of signers) if (s.status === "Completed") await post("Signed", s.signerEmail);
if ((mode === "completed" || mode === "auto") && p.status === "Completed") await post("Completed", null);
