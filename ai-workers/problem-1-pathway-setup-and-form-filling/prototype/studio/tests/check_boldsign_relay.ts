// FO-6jb (R1.54, QA-879): j_54's BoldSign relay (tests/journeys/boldsign-relay.ts) against a recorded vendor, no network.
// Each rule has a pass and a fail: the events it sends pass the real adapter's webhook check (adapters/boldsign.ts
// verifyWebhook) and name the right signer; a wrong secret is refused by that same check; it sends only what BoldSign
// reports (no Signed for a signer still in progress, no Completed before the envelope is); each event once, and again
// after a refused delivery; a properties answer that is not 200 sends nothing; the clean-up revokes only an envelope in
// progress; the API key and the webhook secret never reach a log line or a delivered body. US$0, no vendor call.
//   tsx studio/tests/check_boldsign_relay.ts
import { boldSignSigning } from "../api/src/front-office/signing/adapters/boldsign.ts";
import { Secret } from "../api/src/platform/config/secret.ts";
import { readFileSync } from "node:fs";
import { BOLDSIGN_API, BoldSignRelay, hideLinks, holdsSigningLink, RelayBudgetSpent } from "./journeys/boldsign-relay.ts";
import { recorder } from "./runtime/api.ts";

const { ok, summary } = recorder();
const KEY = "Sample-boldsign-key-0123456789", HOOK = "Sample-hook-secret-0123456789", DOC = "sample-doc-1";
const A = "a1b2c3d4-0000-4000-8000-000000000001@signers.invalid", B = "a1b2c3d4-0000-4000-8000-000000000002@signers.invalid";
const adapter = (secret: string) => boldSignSigning({ apiKey: new Secret("PLATFORM_BOLDSIGN_API_KEY", KEY), webhookSecret: new Secret("PLATFORM_BOLDSIGN_WEBHOOK_SECRET", secret), fetch: async () => new Response("", { status: 599 }) });

/** A recorded vendor: properties answer `env` (or `status`), revoke answers 200, the hook answers `hook` in turn. */
function vendor(state: { status: string; signers: { signerEmail: string; status: string }[] }, o: { props?: number; hook?: number[] } = {}) {
  const posts: { headers: Record<string, string>; body: string }[] = [], calls: string[] = [], hook = [...(o.hook ?? [])];
  const fetchFn = async (url: string, init: RequestInit) => {
    calls.push(`${init.method} ${url.split("?")[0]}`);
    if (url.startsWith(`${BOLDSIGN_API}/v1/document/properties`)) return new Response(JSON.stringify({ documentId: DOC, status: state.status, signerDetails: state.signers }), { status: o.props ?? 200 });
    if (url.startsWith(`${BOLDSIGN_API}/v1/document/revoke`)) return new Response("", { status: 200 });
    posts.push({ headers: init.headers as Record<string, string>, body: String(init.body) });
    return new Response("{}", { status: hook.shift() ?? 200 });
  };
  return { posts, calls, fetchFn };
}
const logs: string[] = [];
const relay = (v: ReturnType<typeof vendor>) => new BoldSignRelay({ apiKey: KEY, hookSecret: HOOK, hookUrl: "http://127.0.0.1:1/api/hooks/signing/boldsign", fetchFn: v.fetchFn, log: (l) => logs.push(l) });
const verify = (secret: string, p: { headers: Record<string, string>; body: string }) => adapter(secret).verifyWebhook({ headers: p.headers, body: Buffer.from(p.body) });

// 1. Only what BoldSign reports: A Completed, B in progress, the envelope in progress → one Signed (A), no Completed.
const st = { status: "InProgress", signers: [{ signerEmail: A, status: "Completed" }, { signerEmail: B, status: "NotCompleted" }] };
const v1 = vendor(st), r1 = relay(v1);
await r1.poll(DOC);
const types = v1.posts.map((p) => p.headers["x-boldsign-event"]);
ok("FO-6jb relay: a signer BoldSign reports Completed gets one Signed; the one in progress none; no Completed before the envelope is", types.join(",") === "Signed", types);
const e1 = v1.posts[0] ? await verify(HOOK, v1.posts[0]) : null;
ok("FO-6jb relay: its Signed passes the real adapter's webhook check and names signer A", e1?.type === "signed" && e1.providerDocumentId === DOC && e1.signerId === A.split("@")[0], e1);
ok("FO-6jb relay fail: the same event under another secret is refused by the adapter's check", v1.posts[0] ? (await verify("Another-hook-secret-0123456789", v1.posts[0])) === null : false);
// 2. Once each: a second pass sends nothing new; then B and the envelope complete → Signed (B) and Completed, once each.
await r1.poll(DOC);
ok("FO-6jb relay: a second pass with nothing new sends nothing", v1.posts.length === 1, v1.posts.length);
st.status = "Completed"; st.signers[1].status = "Completed";
await r1.poll(DOC); await r1.poll(DOC);
const t2 = v1.posts.map((p) => p.headers["x-boldsign-event"]).join(",");
const e2 = v1.posts[2] ? await verify(HOOK, v1.posts[2]) : null;
ok("FO-6jb relay: B's Signed and the envelope's Completed follow, once each, and Completed passes the adapter's check", t2 === "Signed,Signed,Completed" && e2?.type === "completed", { t2, e2 });
// 3. A refused delivery is sent again on the next pass (and only then marked).
const v3 = vendor({ status: "InProgress", signers: [{ signerEmail: A, status: "Completed" }] }, { hook: [503] }), r3 = relay(v3);
await r3.poll(DOC);
ok("FO-6jb relay fail: a delivery the copy refuses (503) is not marked delivered", r3.delivered.size === 0 && v3.posts.length === 1, r3.delivered.size);
await r3.poll(DOC);
ok("FO-6jb relay: the next pass sends it again and marks it", r3.delivered.size === 1 && v3.posts.length === 2, r3.delivered.size);
// 4. A properties answer that is not 200 sends nothing.
const v4 = vendor({ status: "Completed", signers: [{ signerEmail: A, status: "Completed" }] }, { props: 401 }), r4 = relay(v4);
ok("FO-6jb relay fail: BoldSign answers 401 → nothing is sent", (await r4.poll(DOC)) === "" && v4.posts.length === 0, v4.posts.length);
// 5. Clean-up: revoke only an envelope in progress.
const v5 = vendor({ status: "InProgress", signers: [] }), v6 = vendor({ status: "Completed", signers: [] });
const rv5 = await relay(v5).revokeIfOpen(DOC), rv6 = await relay(v6).revokeIfOpen(DOC);
ok("FO-6jb relay: the clean-up revokes an envelope still in progress", rv5 === "revoked" && v5.calls.includes(`POST ${BOLDSIGN_API}/v1/document/revoke`), { rv5, calls: v5.calls });
ok("FO-6jb relay fail: the clean-up never revokes an envelope that ended (Completed)", rv6 === "ended" && !v6.calls.some((c) => c.includes("revoke")), { rv6, calls: v6.calls });
// 7. Budget (review I1): past the budget a read throws in words and calls nothing; the clean-up is never stopped by it.
const v7 = vendor({ status: "InProgress", signers: [{ signerEmail: A, status: "NotCompleted" }] });
const r7 = new BoldSignRelay({ apiKey: KEY, hookSecret: HOOK, hookUrl: "http://127.0.0.1:1/h", fetchFn: v7.fetchFn, budget: 3 });
for (let i = 0; i < 3; i++) await r7.poll(DOC);
const spent = await r7.poll(DOC).then(() => null, (e: Error) => e);
ok("FO-6jb relay: 3 reads within a budget of 3 are made", v7.calls.length === 3, v7.calls.length);
ok("FO-6jb relay fail: a 4th read past the budget throws in words and calls BoldSign no more", spent instanceof RelayBudgetSpent && /budget \(3 envelope reads/.test(spent.message) && v7.calls.length === 3, { msg: spent?.message, calls: v7.calls.length });
ok("FO-6jb relay: the clean-up still reads and revokes past the budget", (await r7.revokeIfOpen(DOC)) === "revoked" && v7.calls.length === 5, v7.calls.length);
// 8. Time limit (Copilot on #5316): a read or a delivery that never answers fails in words within the limit; nothing is marked.
const hang = (_u: string, i: RequestInit) => new Promise<Response>((_r, reject) => i.signal?.addEventListener("abort", () => reject(i.signal?.reason)));
const keepAlive = setInterval(() => undefined, 1_000);   // AbortSignal.timeout's timer does not hold the process open by itself
const l8: string[] = [], t8 = Date.now();
const r8 = new BoldSignRelay({ apiKey: KEY, hookSecret: HOOK, hookUrl: "http://127.0.0.1:1/h", fetchFn: hang, timeoutMs: 300, log: (l) => l8.push(l) });
const s8 = await r8.poll(DOC);
ok("FO-6jb relay fail: a read BoldSign never answers ends within its limit, in words, and sends nothing", s8 === "" && Date.now() - t8 < 3_000 && l8.some((l) => /properties did not answer within 0.3 s/.test(l)) && r8.delivered.size === 0, { ms: Date.now() - t8, l8 });
const v9 = vendor({ status: "InProgress", signers: [{ signerEmail: A, status: "Completed" }] });
const hookHangs = (u: string, i: RequestInit) => u.startsWith(BOLDSIGN_API) ? v9.fetchFn(u, i) : hang(u, i);
const l9: string[] = [], r9 = new BoldSignRelay({ apiKey: KEY, hookSecret: HOOK, hookUrl: "http://127.0.0.1:1/h", fetchFn: hookHangs, timeoutMs: 300, log: (l) => l9.push(l) });
await r9.poll(DOC);
ok("FO-6jb relay fail: a delivery the copy never answers counts as refused (not marked), in words", r9.delivered.size === 0 && l9.some((l) => /Signed delivery did not answer/.test(l)), l9);
// 9. No signing link in a log line (Lead 36 on #5316): a bearer link, and the walk's log is public.
const vendorLink = "https://app-ca.boldsign.com/document/sign/?documentId=Sample1a2b3c4d&s=eyJhbGciOiJIUzI1NiJ9SampleToken0123456789";
const standIn = "http://localhost:4454/api/public/sign-fake/fake-3b55e552-f1cf-46a3-ae02-f064ce81c585/bf31c21d-a606-4993";
const w3 = JSON.stringify({ link: { status: 200, body: JSON.stringify({ url: vendorLink, expiresAt: "2026-12-06T03:00:00Z" }).slice(0, 160) }, how: "signed" });
ok("FO-6jb links fail: a log line holding a signing link (BoldSign's or the stand-in's) is refused", holdsSigningLink(vendorLink) && holdsSigningLink(standIn) && holdsSigningLink(w3), { w3: w3.slice(0, 60) });
const hidden = hideLinks(w3);
ok("FO-6jb links: hidden, W3's detail keeps only the host (no path, no query, no token) and still reads as JSON", !holdsSigningLink(hidden) && hidden.includes("https://app-ca.boldsign.com/…") && !hidden.includes("SampleToken") && !hidden.includes("documentId") && JSON.parse(hidden).how === "signed", hidden);
ok("FO-6jb links: the stand-in's link keeps only its origin", hideLinks(`how: ${standIn}`) === "how: http://localhost:4454/…", hideLinks(standIn));
const pwError = `page.goto: Timeout 60000ms exceeded.\nCall log:\n  - navigating to "${vendorLink}", waiting until "load"`;
ok("FO-6jb links fail (re-review I1): Playwright's timeout message names the signing link", holdsSigningLink(pwError));
ok("FO-6jb links (re-review I1): hidden, the timeout message keeps only the host", !holdsSigningLink(hideLinks(pwError)) && hideLinks(pwError).includes("https://app-ca.boldsign.com/…"), hideLinks(pwError));
const escaped = JSON.stringify(vendorLink).replace(/\//g, "\\/").replace(/&/g, "\\u0026");
ok("FO-6jb links (re-review N1): a link written with \\/ and \\u0026 is found, and hidden", holdsSigningLink(escaped) && !holdsSigningLink(hideLinks(escaped)) && !hideLinks(escaped).includes("SampleToken"), hideLinks(escaped));
const j54 = readFileSync(new URL("./journeys/j_54.ts", import.meta.url), "utf8");
ok("FO-6jb links: every j_54 step's detail passes through hideLinks (its one ok wrapper)", /const ok = \(name: string, c: unknown, detail\?: unknown\) => record\([^\n]*hideLinks\(JSON\.stringify\(detail\)\)/.test(j54) && (j54.match(/\brecord\(/g) ?? []).length === 1);
ok("FO-6jb links (re-review I1): an error the walk throws is a FAIL step through ok(), and BoldSign's page load answers its host only",
  /\} catch \(e\) \{[\s\S]{0,400}ok\("J-54: the walk stopped on an error", false, hideLinks\(/.test(j54) && /pg\.goto\(u\.toString\(\), \{ timeout: 60_000 \}\)\.then\(\(\) => "", \(e: Error\) => `BoldSign's page did not load \(\$\{u\.host\}\)/.test(j54));
// 6. No secret in a log line or a delivered body.
const all = [...logs, ...v1.posts.map((p) => p.body + JSON.stringify(p.headers))].join("\n");
ok("FO-6jb relay: neither the API key nor the webhook secret reaches a log line or a delivered event", !all.includes(KEY) && !all.includes(HOOK) && logs.length > 0, logs.slice(0, 3));
clearInterval(keepAlive);
process.exit(summary() ? 1 : 0);
