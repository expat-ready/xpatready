// GMAIL-FILING-PROOF (item R1.80, LIVE-CONNECTIONS-DEMO; inventory row 4, "Gmail: read and file the client's email"):
// proves on staging, with no person signing in, that the Gmail mailbox sync files a client's email to a lead. Read only:
// it writes nothing to staging and changes no setting (only GETs, then the sign-out of its own session).
// .github/workflows/staging-walk.yml runs it when started by hand with the input gmail_filing ticked (main only, the same
// gate, quiet-staging wait, role and secret read as the walk; the proposed patch
// product/qa/reviews/claude-runtime-gmail-filing-proof.workflow.patch).
// The steps, over HTTP, as the smoke staff user (xr/staging/SMOKE_STAFF_TOTP, the walk's user; no Owner secret is
// stored, so a smoke user who may not see leads or emails is a FAIL that says which key is missing):
//   1. sign in on our own doors: POST /api/platform/session/sign-in (email, password), then .../sign-in/code with an
//      authenticator code made here (RFC 6238), as check_r15c4_deactivation_walk.ts does;
//   2. the lead by its number (GMAIL_FILING_LEAD, default L-00002), never a fixed id: GET /api/front-office/leads?view=all
//      (then view=closed), the row whose number matches;
//   3. the Gmail mailboxes the user can see: GET /api/platform/mailboxes (the firm's, with
//      agent/integration-mail-receive:manage, and the user's own), provider GOOGLE, each with its status and its last
//      sync (lastCheckedAt: the sync job stamps it after every pass, about every 5 minutes, Sample interval);
//   4. the lead's filed email: GET /api/platform/emails?kind=fo-lead&id=<id>, the read the lead page's Emails section
//      (thread-panel.tsx, EmailSection) draws; each thread names the mailbox it came through ("via ••••@domain").
// PASS when the lead holds an inbound email filed through a Gmail mailbox (its thread's via is that mailbox) that arrived
// no later than that mailbox's last sync (so a sync had run to file it), and that mailbox is CONNECTED with no error code
// and synced within the last FRESH_MIN minutes (so the sync is live now). Otherwise FAIL, printing every Gmail mailbox's
// status and last sync time, and the lead's newest filed entries (direction, sender's domain, subject, sent time).
// Why not "filed at or after the last sync" (the request's words): lastCheckedAt is stamped after each pass's filing
// (sync.ts: filedAt = the message's own pass time, then lastCheckedAt = later), and every 5 minutes even with nothing new,
// so a filed email is always before the last sync; and the emails read answers sentAt, not filedAt (threads.ts). The
// test therefore reads "filed by a sync that has run, and the sync is live". The PR says so for the tech lead.
// Nothing printed holds the email, the password, the key, a code, a token, an email's text or any address beyond its
// domain; subjects are cut to 80 characters with control characters removed.
// Input: the URL as the one argument; the secret's JSON {email, password, totpKey} on stdin (never a command line, never
// a file). SMOKE_INSECURE=1 (a self-signed staging) is a FAIL: nothing was read. Every sign-in starts within 4 minutes
// of the start (the deploy smoke test signs in as the same user; the walk's header). US$0, never calls a model.
// Exit: 0 PASS, 1 FAIL, 2 usage (no arguments at all: a SKIP line, exit 0, for the regression runner). Test (a fake API on 127.0.0.1): tests/check_staging_gmail_filing_fake.ts.
//   aws secretsmanager get-secret-value --secret-id xr/staging/SMOKE_STAFF_TOTP --query SecretString --output text \
//     | tsx studio/tests/check_staging_gmail_filing.ts https://staging.lab.expatready.com
import { createHmac } from "node:crypto";

const args = process.argv.slice(2);
// No arguments: the regression runner (run-suites.sh runs every tests/check_*.ts plainly, with no URL and no secret). This
// check reads staging only, so there it proves nothing and says so; its regression suite is check_staging_gmail_filing_fake.ts.
if (args.length === 0) { console.log("SKIP  gmail-filing: staging only (a URL and the secret on stdin); the regression suite is tests/check_staging_gmail_filing_fake.ts"); process.exit(0); }
if (args.length !== 1 || args[0].startsWith("--")) { console.error("usage: check_staging_gmail_filing.ts <url>   (the secret's JSON on stdin)"); process.exit(2); }
const base = new URL(args[0]);
const loopback = ["localhost", "127.0.0.1"].includes(base.hostname);
if (base.protocol !== "https:" && !loopback) { console.error("check_staging_gmail_filing: the URL must be HTTPS"); process.exit(2); }
const BASE = base.origin;
const LEAD = process.env.GMAIL_FILING_LEAD || "L-00002";
if (!/^L-\d{5}$/.test(LEAD)) { console.error("check_staging_gmail_filing: GMAIL_FILING_LEAD must look like L-00002"); process.exit(2); }
/** The sync must have run within this many minutes (three 5-minute passes, Sample). */
const FRESH_MIN = 15;
const BUDGET_MS = 240_000, STARTED = Date.now();
const NOW = () => (process.env.GMAIL_FILING_NOW ? Date.parse(process.env.GMAIL_FILING_NOW) : Date.now());   // the fake test's clock only
if (process.env.GMAIL_FILING_NOW && !loopback) { console.error("check_staging_gmail_filing: GMAIL_FILING_NOW is for the local test only"); process.exit(2); }

const out = (w: string) => console.log(w);
const failed = (w: string): never => { out(`FAIL  gmail-filing: ${w}`); process.exit(1); };
if (process.env.SMOKE_INSECURE === "1") failed("staging has a self-signed certificate (STAGING_SELF_SIGNED=1): nothing was read, nobody signed in");

// ------------------------------------------------------------------ the secret
function unbase32(s: string): Buffer | null {
  const A = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567"; let bits = 0, v = 0; const o: number[] = [];
  for (const ch of s.replace(/[\s=]/g, "").toUpperCase()) { const i = A.indexOf(ch); if (i < 0) return null; v = ((v << 5) | i) & 0xffff; bits += 5; if (bits >= 8) { bits -= 8; o.push((v >> bits) & 255); } }
  return o.length ? Buffer.from(o) : null;
}
const raw = await new Promise<string>((resolve) => { const c: Buffer[] = []; process.stdin.on("data", (d) => c.push(d)); process.stdin.on("end", () => resolve(Buffer.concat(c).toString("utf8"))); });
const secret = ((): Record<string, unknown> | null => { try { const j = JSON.parse(raw); return j && typeof j === "object" ? j : null; } catch { return null; } })();
const email = typeof secret?.email === "string" ? secret.email : "", password = typeof secret?.password === "string" ? secret.password : "";
const key = typeof secret?.totpKey === "string" ? unbase32(secret.totpKey) : null;
if (!email || !password || !key || key.length > 64) failed("the secret on stdin is not a JSON object with the text fields email, password and a base32 totpKey");
const SECRETS = [email, password, String(secret!.totpKey)];

// ------------------------------------------------------------------ HTTP (GETs only, plus our own session's doors)
type Answer = { status: number; code: string; body: unknown };
async function call(method: "GET" | "POST", path: string, o: { bearer?: string; body?: unknown } = {}): Promise<Answer> {
  const headers: Record<string, string> = { accept: "application/json" };
  if (o.body !== undefined) headers["content-type"] = "application/json";
  if (o.bearer) headers.authorization = `Bearer ${o.bearer}`;   // as the web app's staffApi sends it
  let r: Response;
  try { r = await fetch(`${BASE}${path}`, { method, headers, body: o.body === undefined ? undefined : JSON.stringify(o.body), signal: AbortSignal.timeout(30_000) }); }
  catch { return { status: 0, code: "NO_ANSWER", body: null }; }   // never an error's own words (they can quote the URL's query)
  const body: unknown = await r.json().catch(() => null);
  const c = (body as { code?: unknown } | null)?.code;
  return { status: r.status, code: typeof c === "string" ? c.replace(/[^A-Z_]/g, "").slice(0, 40) : "", body };
}
const said = (a: Answer) => `${a.status}${a.code ? ` ${a.code}` : ""}`;
const obj = (b: unknown): Record<string, unknown> => (b && typeof b === "object" && !Array.isArray(b) ? b as Record<string, unknown> : {});
const str = (v: unknown) => (typeof v === "string" ? v : "");
function totp(k: Buffer, step: number) {
  const c = Buffer.alloc(8); c.writeBigUInt64BE(BigInt(step));
  const h = createHmac("sha1", k).update(c).digest(), o = h[h.length - 1] & 15;
  return String((h.readUInt32BE(o) & 0x7fffffff) % 1_000_000).padStart(6, "0");
}
/** A code of a 30-second step later than the one this run started in (Cognito takes a code once; the walk may have used it). */
async function freshCode() {
  const first = Math.floor(Date.now() / 30_000);
  for (;;) {
    const now = Date.now() / 1000, step = Math.floor(now / 30);
    if ((step > first || loopback) && now % 30 < 25) return totp(key!, step);
    await new Promise((r) => setTimeout(r, Math.max(200, ((step + 1) * 30 - now) * 1000 + 300)));
  }
}

// ------------------------------------------------------------------ what may be printed
const domainOf = (a: unknown) => { const s = str(a), at = s.lastIndexOf("@"); return at > 0 ? `••••@${s.slice(at + 1).replace(/[^A-Za-z0-9.-]/g, "").slice(0, 80)}` : "••••"; };
/** Control, zero-width and direction characters (C0, DEL, C1, U+200B-U+200F, U+2028-U+202E) become spaces. */
const hidden = (c: number) => c < 0x20 || (c >= 0x7f && c <= 0x9f) || (c >= 0x200b && c <= 0x200f) || (c >= 0x2028 && c <= 0x202e);
const clean = (s: unknown, n = 80) => { const t = Array.from(str(s), (ch) => (hidden(ch.codePointAt(0)!) ? " " : ch)).join("").replace(/\s+/g, " ").trim(); return t.length > n ? `${t.slice(0, n - 1)}…` : t || "(no subject)"; };
const at = (t: number) => new Date(t).toISOString().replace(/\.\d{3}Z$/, "Z");
/** A line holding a secret is withheld whole, never printed. */
const safe = (w: string) => (SECRETS.some((x) => x && w.toLowerCase().includes(x.toLowerCase())) ? "(a line was withheld: it held a sign-in value)" : w);
const info = (w: string) => out(safe(`INFO  gmail-filing: ${w}`));

// ------------------------------------------------------------------ the check
let token = "";
async function signOut() { if (token && Date.now() - STARTED < BUDGET_MS) await call("POST", "/api/platform/session/sign-out", { bearer: token }); token = ""; }
async function main(): Promise<string> {
  // 1. sign in
  const d1 = await call("POST", "/api/platform/session/sign-in", { body: { email, password } });
  const attempt = str(obj(d1.body).attempt);
  if (d1.status !== 200 || obj(d1.body).step !== "code" || !attempt) return `sign-in: the password door answered ${said(d1)}; nothing was read`;
  if (Date.now() - STARTED >= BUDGET_MS) return "sign-in: past the 4-minute budget (a deploy's smoke test could be signing in); nothing was read";
  const d2 = await call("POST", "/api/platform/session/sign-in/code", { body: { attempt, code: await freshCode() } });
  token = str(obj(d2.body).token);
  if (d2.status !== 200 || !token) return `sign-in: the code door answered ${said(d2)}; nothing was read`;
  out("PASS  gmail-filing: signed in as the smoke staff user (password, then an authenticator code)");

  // 2. the lead by its number
  let leadId = "";
  for (const view of ["all", "closed"]) {
    const l = await call("GET", `/api/front-office/leads?view=${view}`, { bearer: token });
    if (l.status === 403) return `the smoke staff user may not list leads (GET /api/front-office/leads answered ${said(l)}: agent/prospect:show is missing). An Owner sign-in would be needed and no Owner secret is stored: give the smoke user's role that key on staging, or store one`;
    if (l.status !== 200) return `GET /api/front-office/leads?view=${view} answered ${said(l)}`;
    const rows = Array.isArray(l.body) ? l.body : Array.isArray(obj(l.body).items) ? obj(l.body).items as unknown[] : [];
    const hit = rows.map(obj).find((r) => r.number === LEAD);
    if (hit) { leadId = str(hit.id); break; }
  }
  if (!leadId) return `lead ${LEAD} is not in the smoke staff user's lead list (views all and closed): not on staging, or not visible to this user`;
  out(`PASS  gmail-filing: found lead ${LEAD} by its number`);

  // 3. the Gmail mailboxes and their last sync
  const mb = await call("GET", "/api/platform/mailboxes", { bearer: token });
  if (mb.status !== 200) return `GET /api/platform/mailboxes answered ${said(mb)}`;
  const firmList = obj(mb.body).firm, mine = obj(mb.body).mine;
  const boxes = [...(Array.isArray(firmList) ? firmList : []), ...(Array.isArray(mine) ? mine : [])].map(obj).filter((m) => m.provider === "GOOGLE");
  const sync = boxes.map((m) => ({ kind: str(m.kind) || "?", via: domainOf(m.address), status: clean(m.status, 20), error: m.lastErrorCode ? clean(m.lastErrorCode, 40) : "", last: Date.parse(str(m.lastCheckedAt)) }));
  if (firmList === null) info("the firm's mailboxes are hidden from this user (agent/integration-mail-receive:manage is missing); only its own mailbox is read");
  for (const s of sync) info(`Gmail mailbox (${s.kind}) ${s.via}: ${s.status}${s.error ? `, error ${s.error}` : ""}, last sync ${Number.isNaN(s.last) ? "never" : at(s.last)}`);
  if (!sync.length) return "no Gmail mailbox is connected that this user can see (Settings › Connections for the firm's, My account › Email for one's own)";

  // 4. the lead's filed email (the lead page's Emails section)
  const em = await call("GET", `/api/platform/emails?kind=fo-lead&id=${encodeURIComponent(leadId)}`, { bearer: token });
  if (em.status === 403) return `the smoke staff user may not read emails (GET /api/platform/emails answered ${said(em)}: agent/communication:view is missing)`;
  if (em.status !== 200) return `GET /api/platform/emails for lead ${LEAD} answered ${said(em)}`;
  const threads = (Array.isArray(obj(em.body).threads) ? obj(em.body).threads as unknown[] : []).map(obj);
  const entries = threads.flatMap((t) => (Array.isArray(t.messages) ? t.messages : []).map(obj).map((m) => ({ via: str(t.via), dir: str(m.direction), from: domainOf(m.from), subject: clean(m.subject), at: Date.parse(str(m.sentAt)) })))
    .filter((e) => !Number.isNaN(e.at)).sort((a, b) => b.at - a.at);
  info(`lead ${LEAD} holds ${Number(obj(em.body).total) || entries.length} filed email(s); newest first:`);
  for (const e of entries.slice(0, 5)) info(`  ${at(e.at)}  ${e.dir === "OUTBOUND" ? "sent" : "received"} from ${e.from} via ${domainOf(e.via)}: "${e.subject}"`);

  const now = NOW();
  const proof = entries.filter((e) => e.dir === "INBOUND").flatMap((e) => sync.filter((s) => s.via === domainOf(e.via) && !Number.isNaN(s.last) && e.at <= s.last).map((s) => ({ e, s })))
    .find(({ s }) => s.status === "CONNECTED" && !s.error && now - s.last <= FRESH_MIN * 60_000 && s.last <= now + 60_000);
  if (proof) {
    out(safe(`PASS  gmail-filing: lead ${LEAD} holds an email from ${proof.e.from} ("${proof.e.subject}", sent ${at(proof.e.at)}) filed by the Gmail sync of ${proof.s.via}, which last synced ${at(proof.s.last)} (within ${FRESH_MIN} minutes, CONNECTED)`));
    return "";
  }
  const inbound = entries.filter((e) => e.dir === "INBOUND");
  if (!inbound.length) return `lead ${LEAD} holds no received email: nothing filed by a mailbox sync yet`;
  const viaGmail = inbound.filter((e) => sync.some((s) => s.via === domainOf(e.via)));
  if (!viaGmail.length) return `lead ${LEAD}'s received emails came through no Gmail mailbox this user can see`;
  const live = sync.filter((s) => s.status === "CONNECTED" && !s.error && !Number.isNaN(s.last) && now - s.last <= FRESH_MIN * 60_000);
  if (!live.length) return `no Gmail mailbox has synced in the last ${FRESH_MIN} minutes while CONNECTED with no error: the sync is not live (the lines above give each one's status and last sync)`;
  return `lead ${LEAD}'s Gmail email is newer than its mailbox's last sync, or came through a mailbox whose sync is not live`;
}

let why: string;
try { why = await main(); }
catch { why = "the check stopped on an unexpected answer (its own words are not printed)"; }
await signOut().catch(() => undefined);
if (why) failed(safe(why));
out("PASS  gmail-filing: done (read only: nothing written, no setting changed)");
process.exit(0);
