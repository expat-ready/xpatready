// GMAIL-FILING-PROOF (item R1.80): the local proof of tests/check_staging_gmail_filing.ts, run against a fake API served
// from this process on 127.0.0.1, never staging. The fake answers the doors and reads the check uses (sign-in, the code,
// the lead list, the mailboxes, the lead's emails, sign-out) from a scenario, and records every request. The secret is a
// Sample one made here (an example.com email, a random password and key), handed to the check on stdin as the workflow
// does. The clock is fixed by GMAIL_FILING_NOW (allowed on 127.0.0.1 only).
//   G1  a Gmail email filed to L-00002, sent before the mailbox's last sync, which is 3 minutes old: PASS, exit 0; the
//       lead is found by its number (its id is random), in the closed view when not in all;
//   G2  no email on the lead: FAIL, exit 1, printing the mailbox's last sync time;
//   G3  the only Gmail email is newer than the mailbox's last sync (no sync has filed it): FAIL, exit 1;
//   G4  the email is there but the last sync is 2 hours old (the sync is not live), or the mailbox is FAILED: FAIL;
//   G5  the email came through another (non-Gmail) mailbox only: FAIL;
//   G6  the smoke user may not list leads (403), or may not read emails (403): FAIL naming the missing key;
//   G7  read only: every request is a GET, except the sign-in, the code and the sign-out of the check's own session;
//       the check signs out after a PASS and after a FAIL;
//   G8  nothing printed holds the email, the password, the key, the token, an email's text or a whole address (only
//       "••••@domain"); the newest entries are printed on a FAIL (sender's domain, subject, time);
//   G9  usage: no arguments (the regression runner) is a SKIP line and exit 0; a plain-http URL that is not this machine
//       is exit 2; a bad secret or a refused password is a FAIL and exit 1; nothing is read;
//   P1  the proposed workflow patch applies cleanly to .github/workflows/staging-walk.yml (or is applied already): the
//       input gmail_filing (boolean, default false), read from the environment, runs only this check, refuses film with
//       it, and leaves the triggers, the permissions and the one secret read as they are.
//   tsx studio/tests/check_staging_gmail_filing_fake.ts       (TSX=<path to tsx> when the studio's packages are not installed)
import { spawn, spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";

const STUDIO = join(import.meta.dirname, ".."), ROOT = join(STUDIO, "..", "..", "..", "..");
const CHECK = join(STUDIO, "tests", "check_staging_gmail_filing.ts");
const TSX = process.env.TSX || join(STUDIO, "node_modules", ".bin", "tsx");
let bad = 0;
const ok = (name: string, pass: boolean, why = "") => { if (!pass) bad++; console.log(`${pass ? "PASS" : "FAIL"}  ${name}${pass || !why ? "" : ` (${why})`}`); };

// ------------------------------------------------------------------ the Sample secret
const B32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
const key = Array.from(randomBytes(20), (b) => B32[b & 31]).join("");
const SECRET = { email: `smoke-${randomBytes(4).toString("hex")}@sample-firm.example.com`, password: `Pw-${randomBytes(9).toString("base64url")}`, totpKey: key };
const TOKEN = `tok-${randomBytes(16).toString("hex")}`;
const NOW = Date.parse("2026-12-17T10:00:00Z");
const ago = (min: number) => new Date(NOW - min * 60_000).toISOString();
const CLIENT = "client.person@clientmail.example.org", BODY = `Hello, my passport scan is attached ${randomBytes(4).toString("hex")}`;

// ------------------------------------------------------------------ the scenarios
type Mailbox = { id: string; kind: "FIRM" | "PERSONAL"; provider: string; address: string; isMain: boolean; status: string; lastCheckedAt: string | null; lastErrorCode: string | null };
type Msg = { sentAt: string; direction?: "INBOUND" | "OUTBOUND"; via?: string };
type Scenario = { leadIn?: "all" | "closed" | "none"; leads403?: boolean; emails403?: boolean; firm?: Mailbox[] | null; mine?: Mailbox[]; msgs?: Msg[] };
const gmail = (o: Partial<Mailbox> = {}): Mailbox => ({ id: "mb-1", kind: "FIRM", provider: "GOOGLE", address: "••••@sample-firm.example.com", isMain: true, status: "CONNECTED", lastCheckedAt: ago(3), lastErrorCode: null, ...o });
const LEAD_ID = randomBytes(8).toString("hex");

type Seen = { method: string; path: string };
async function run(sc: Scenario, argv?: string[], stdin = JSON.stringify(SECRET)): Promise<{ code: number; out: string; seen: Seen[] }> {
  const seen: Seen[] = [];
  const server = createServer((req: IncomingMessage, res: ServerResponse) => {
    const u = new URL(req.url ?? "/", "http://x"), p = u.pathname, m = req.method ?? "";
    seen.push({ method: m, path: `${p}${u.search}` });
    const send = (status: number, body: unknown) => { res.writeHead(status, { "content-type": "application/json" }); res.end(JSON.stringify(body)); };
    const authed = req.headers.authorization === `Bearer ${TOKEN}`;
    let raw = ""; req.on("data", (d) => (raw += d)); req.on("end", () => {
      const b = (() => { try { return JSON.parse(raw || "{}"); } catch { return {}; } })();
      if (m === "POST" && p === "/api/platform/session/sign-in") return b.email === SECRET.email && b.password === SECRET.password ? send(200, { step: "code", attempt: "att-1" }) : send(401, { code: "SIGN_IN_REFUSED" });
      if (m === "POST" && p === "/api/platform/session/sign-in/code") return b.attempt === "att-1" && /^\d{6}$/.test(String(b.code)) ? send(200, { token: TOKEN }) : send(401, { code: "CODE_REFUSED" });
      if (m === "POST" && p === "/api/platform/session/sign-out") return send(200, {});
      if (!authed) return send(401, { code: "NOT_SIGNED_IN" });
      if (m === "GET" && p === "/api/front-office/leads") {
        if (sc.leads403) return send(403, { code: "MISSING_PERMISSION" });
        const view = u.searchParams.get("view"), others = [{ id: "x1", number: "L-00001" }, { id: "x3", number: "L-00003" }];
        return send(200, [...others, ...((sc.leadIn ?? "all") === view ? [{ id: LEAD_ID, number: "L-00002", name: "Client A" }] : [])]);
      }
      if (m === "GET" && p === "/api/platform/mailboxes") return send(200, { firm: sc.firm === undefined ? [gmail()] : sc.firm, mine: sc.mine ?? [], canConnectFirm: true, provider: "GOOGLE" });
      if (m === "GET" && p === "/api/platform/emails") {
        if (sc.emails403) return send(403, { code: "MISSING_PERMISSION" });
        if (u.searchParams.get("kind") !== "fo-lead" || u.searchParams.get("id") !== LEAD_ID) return send(404, { code: "NOT_FOUND" });
        const msgs = sc.msgs ?? [];
        return send(200, { record: { kind: "fo-lead", id: LEAD_ID, label: "L-00002" }, total: msgs.length, shown: msgs.length,
          threads: msgs.map((x, i) => ({ key: String(i + 1), subject: `Documents for my file ${i + 1}`, via: x.via ?? "••••@sample-firm.example.com", mailbox: "FIRM", count: 1, lastAt: x.sentAt,
            messages: [{ id: `e${i}`, direction: x.direction ?? "INBOUND", from: CLIENT, to: ["info@sample-firm.example.com"], cc: [], subject: `Documents for my file ${i + 1}`, sentAt: x.sentAt, text: BODY }] })) });
      }
      return send(404, { code: "NOT_FOUND" });
    });
  });
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", () => r()));
  const port = (server.address() as { port: number }).port;
  // tsx hands its own --tsconfig to children as a relative TSX_TSCONFIG_PATH, wrong from the studio folder (pr-suites run
  // 1 on this PR): the child gets the studio's api/tsconfig.json by its absolute path instead, as the workflow passes it.
  const env: NodeJS.ProcessEnv = { ...process.env, GMAIL_FILING_NOW: new Date(NOW).toISOString() }; delete env.SMOKE_INSECURE; delete env.GMAIL_FILING_LEAD; delete env.TSX_TSCONFIG_PATH;
  try {
    return await new Promise((resolve) => {
      const ch = spawn(TSX, ["--tsconfig", join(STUDIO, "api", "tsconfig.json"), CHECK, ...(argv ?? [`http://127.0.0.1:${port}`])], { cwd: STUDIO, env, stdio: ["pipe", "pipe", "pipe"] });
      let out = ""; ch.stdout.on("data", (d) => (out += d)); ch.stderr.on("data", (d) => (out += d));
      ch.on("error", () => resolve({ code: -1, out: "(tsx could not be started)", seen }));
      ch.stdin.on("error", () => undefined);   // a child that exits before reading stdin (usage) closes the pipe
      ch.on("close", (code) => resolve({ code: code ?? -1, out, seen }));
      ch.stdin.end(stdin);
    });
  } finally { server.close(); }
}

/** What must never be printed: the secret's fields, the token, the email's text, the client's whole address. */
const leaks = (out: string) => [SECRET.email, SECRET.password, SECRET.totpKey, TOKEN, BODY, CLIENT, "client.person"].filter((x) => out.toLowerCase().includes(x.toLowerCase()));
const readOnly = (seen: Seen[]) => seen.every((s) => s.method === "GET" || ["/api/platform/session/sign-in", "/api/platform/session/sign-in/code", "/api/platform/session/sign-out"].includes(s.path));
const signedOut = (seen: Seen[]) => seen.at(-1)?.path === "/api/platform/session/sign-out";
const last = (out: string) => out.trim().split("\n").at(-1) ?? "";
const brief = (r: { code: number; out: string }) => `exit ${r.code}; ${last(r.out).slice(0, 220)}`;

if (!existsSync(TSX) && !process.env.TSX) { console.log(`FAIL  tsx not found at ${TSX} (npm ci in the studio, or set TSX)`); process.exit(1); }

// G1
const g1 = await run({ msgs: [{ sentAt: ago(30) }, { sentAt: ago(400), direction: "OUTBOUND" }] });
ok("G1 a Gmail email filed to L-00002 before a 3-minute-old sync: PASS, exit 0, found by its number", g1.code === 0 && /^PASS {2}gmail-filing: lead L-00002 holds an email from ••••@clientmail\.example\.org \("Documents for my file 1", sent 2026-12-17T09:30:00Z\) filed by the Gmail sync of ••••@sample-firm\.example\.com, which last synced 2026-12-17T09:57:00Z/m.test(g1.out) && g1.seen.some((s) => s.path === `/api/platform/emails?kind=fo-lead&id=${LEAD_ID}`), brief(g1));
const g1b = await run({ leadIn: "closed", msgs: [{ sentAt: ago(30) }] });
ok("G1 the lead is found in the closed view when not in all", g1b.code === 0 && g1b.seen.some((s) => s.path === "/api/front-office/leads?view=closed"), brief(g1b));
// G2
const g2 = await run({ msgs: [] });
ok("G2 no email on the lead: FAIL, exit 1, with the mailbox's last sync time", g2.code === 1 && /^FAIL {2}gmail-filing: lead L-00002 holds no received email/m.test(g2.out) && /last sync 2026-12-17T09:57:00Z/.test(g2.out), brief(g2));
// G3
const g3 = await run({ msgs: [{ sentAt: ago(1) }] });
ok("G3 the only Gmail email is newer than the last sync: FAIL, exit 1, the newest entries printed", g3.code === 1 && /^FAIL {2}gmail-filing: lead L-00002's Gmail email is newer than its mailbox's last sync/m.test(g3.out) && /^INFO {2}gmail-filing: {3}2026-12-17T09:59:00Z {2}received from ••••@clientmail\.example\.org via ••••@sample-firm\.example\.com: "Documents for my file 1"$/m.test(g3.out), brief(g3));
// G4
const g4 = await run({ firm: [gmail({ lastCheckedAt: ago(120) })], msgs: [{ sentAt: ago(300) }] });
const g4b = await run({ firm: [gmail({ status: "FAILED", lastErrorCode: "revoked" })], msgs: [{ sentAt: ago(30) }] });
ok("G4 a 2-hour-old sync, or a FAILED mailbox: FAIL, exit 1, the sync is not live", g4.code === 1 && /the sync is not live/.test(last(g4.out)) && /last sync 2026-12-17T08:00:00Z/.test(g4.out) && g4b.code === 1 && /the sync is not live/.test(last(g4b.out)) && /FAILED, error revoked/.test(g4b.out), `${brief(g4)} | ${brief(g4b)}`);
// G5
const g5 = await run({ firm: [gmail(), { ...gmail({ id: "mb-2", provider: "IMAP", address: "••••@other-host.example.net" }) }], msgs: [{ sentAt: ago(30), via: "••••@other-host.example.net" }] });
ok("G5 the email came through a non-Gmail mailbox only: FAIL", g5.code === 1 && /came through no Gmail mailbox/.test(last(g5.out)), brief(g5));
const g5b = await run({ firm: null, mine: [], msgs: [{ sentAt: ago(30) }] });
ok("G5 no Gmail mailbox the user can see: FAIL, saying the firm's are hidden", g5b.code === 1 && /no Gmail mailbox is connected/.test(last(g5b.out)) && /agent\/integration-mail-receive:manage is missing/.test(g5b.out), brief(g5b));
// G6
const g6 = await run({ leads403: true }), g6b = await run({ emails403: true, msgs: [{ sentAt: ago(30) }] });
ok("G6 a 403 on the lead list or on the emails: FAIL naming the missing key", g6.code === 1 && /agent\/prospect:show is missing/.test(last(g6.out)) && g6b.code === 1 && /agent\/communication:view is missing/.test(last(g6b.out)), `${brief(g6)} | ${brief(g6b)}`);
// G7, G8
const all = [g1, g1b, g2, g3, g4, g4b, g5, g5b, g6, g6b];
ok("G7 read only: GETs, plus the sign-in, the code and the sign-out of its own session; signed out after every PASS and FAIL", all.every((r) => readOnly(r.seen) && signedOut(r.seen)), all.map((r) => r.seen.filter((s) => s.method !== "GET").map((s) => s.path).join(",")).join(" | "));
const leaked = all.flatMap((r) => leaks(r.out));
ok("G8 nothing printed holds the email, the password, the key, the token, an email's text or a whole address", leaked.length === 0, `${leaked.length} value(s) leaked`);
// G9
const g9 = await run({}, ["http://staging.example.com"]), g9n = await run({}, [], ""), g9b = await run({}, undefined, "{}"), g9c = await run({}, undefined, JSON.stringify({ ...SECRET, password: "wrong" }));
ok("G9 no arguments (the regression runner): a SKIP line, exit 0, nothing requested", g9n.code === 0 && /^SKIP {2}gmail-filing: staging only/m.test(g9n.out) && g9n.seen.length === 0, brief(g9n));
ok("G9 plain http off this machine: exit 2; a bad secret: FAIL exit 1, nothing read; a refused password: FAIL exit 1, nothing read", g9.code === 2 && g9.seen.length === 0 && g9b.code === 1 && g9b.seen.length === 0 && g9c.code === 1 && /the password door answered 401/.test(g9c.out) && g9c.seen.length === 1 && leaks(g9b.out + g9c.out).length === 0, `${brief(g9)} | ${brief(g9b)} | ${brief(g9c)}`);

// ------------------------------------------------------------------ P1: the proposed workflow patch
{
  const LIVE = join(ROOT, ".github", "workflows", "staging-walk.yml"), PATCH_NAME = "claude-runtime-gmail-filing-proof.workflow.patch";
  const PATCH = join(ROOT, spawnSync("git", ["ls-files", "--", `*${PATCH_NAME}`], { cwd: ROOT, encoding: "utf8" }).stdout.trim().split("\n")[0] || PATCH_NAME);
  let wf = readFileSync(LIVE, "utf8");
  if (/^ {6}gmail_filing:$/m.test(wf)) ok("P1 the workflow has the gmail_filing input (the patch was applied): the checks read the workflow itself", true);
  else {
    const tmp = mkdtempSync(join(tmpdir(), "gmail-wf-"));
    try {
      mkdirSync(join(tmp, ".github", "workflows"), { recursive: true }); cpSync(LIVE, join(tmp, ".github", "workflows", "staging-walk.yml"));
      const ap = spawnSync("git", ["apply", "--verbose", PATCH], { cwd: tmp, encoding: "utf8", env: { ...process.env, GIT_DIR: join(tmp, "no-repository"), GIT_CEILING_DIRECTORIES: tmp } });
      ok("P1 the proposed workflow patch applies cleanly to the workflow as it is (proposed, not changed by this lane)", ap.status === 0, `${ap.stderr}`.trim().split("\n")[0]?.slice(0, 200));
      wf = readFileSync(join(tmp, ".github", "workflows", "staging-walk.yml"), "utf8");
    } finally { rmSync(tmp, { recursive: true, force: true }); }
  }
  const code = wf.replace(/^\s*#.*$/gm, ""), at = (w: string) => { const i = code.indexOf(w); return i < 0 ? NaN : i; };
  ok("P1 the input gmail_filing: boolean, default false, after film; read from the environment only", /\n {6}film:\n(?: {8}[^\n]+\n){3}(?: {6}[a-z_]+:\n(?: {8}[^\n]+\n){3})* {6}gmail_filing:\n {8}description: [^\n]+\n {8}type: boolean\n {8}default: false\n/.test(code) && (code.match(/inputs\.gmail_filing/g) ?? []).length === 2 && /\n {10}GMAIL_FILING: \$\{\{ inputs\.gmail_filing \}\}\n/.test(code));
  ok("P1 ticked, it runs only the check (then exits), after the quiet wait and the secret read; film with it is refused", /\n {10}kinds=0; for k in "\$FILM" "\$PHONE" "\$SCENES" "\$GMAIL_FILING" "\$FILM_BILLING"; do \[ "\$k" != true \] \|\| kinds=\$\(\(kinds \+ 1\)\); done\n {10}\[ "\$kinds" -le 1 \] \|\| \{ echo "::error::[^"]+"; exit 1; \}\n/.test(code) && /if \[ "\$GMAIL_FILING" = true \]; then\n[^\n]*tests\/check_staging_gmail_filing\.ts "\$URL" \|[^\n]*\n(?:[^\n]*\n){4} {12}exit "\$rc"\n {10}fi\n/.test(code) && (code.match(/tests\/check_staging_gmail_filing\.ts "\$URL"/g) ?? []).length === 1 && at("tests/check_staging_gmail_filing.ts \"$URL\"") > at("open=$(quiet 1800)") && at("tests/check_staging_gmail_filing.ts \"$URL\"") > at("--secret-id xr/staging/SMOKE_STAFF_TOTP") && at("tests/check_staging_gmail_filing.ts \"$URL\"") < at("tests/check_r15_staging_walk.ts \"$URL\" | tee"));
  const perms = code.match(/permissions: [^\n]+/g) ?? [], secrets = code.match(/secrets\.[A-Za-z_]+|--secret-id \S+/g) ?? [];
  ok("P1 triggers, permissions and the one secret read as before; the film input's references unchanged (check_film_staging_signin W1-W4)", /^on:\n {2}workflow_run:\n {4}workflows: \[deploy\]\n {4}types: \[completed\]\n {4}branches: \[main\]\n {2}workflow_dispatch:\n/m.test(code) && !/pull_request|\bpush:|schedule:/.test(code) && JSON.stringify(perms) === JSON.stringify(["permissions: {}", "permissions: { contents: read }", "permissions: { contents: read, id-token: write, actions: read }"]) && JSON.stringify(secrets) === JSON.stringify(["--secret-id xr/staging/SMOKE_STAFF_TOTP"]) && (code.match(/inputs\.film\b/g) ?? []).length === 3 && (code.match(/--film/g) ?? []).length === 1);
}

console.log(bad ? `check_staging_gmail_filing_fake: ${bad} check(s) failed` : "check_staging_gmail_filing_fake: every check passed");
process.exit(bad ? 1 : 0);
