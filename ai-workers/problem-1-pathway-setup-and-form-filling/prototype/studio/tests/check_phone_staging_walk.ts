// PHONE-STAGING-WALK (P-1080, Lead 10's addendum to the qa retest of 18 Dec; the founder's "Add phone staging walk"):
// the staging walk's phone mode (tests/check_r15_staging_walk.ts <url> --phone), run here against a stubbed sign-in page,
// never staging. The stub is one small page served from this process on 127.0.0.1 with the hooks the walk reads (the
// heading "Sign in to your firm", Email, Password, Next, [data-step="code"], [data-code-field], [data-account], a
// "Home" heading under /home, Sign out); it remembers the sign-in in localStorage, as the real page keeps a session, and
// tells this test what was typed. The secret is a Sample one made here (an example.com email, a random password and
// key), handed to the walk on stdin as the workflow does.
//   P1  a Home that fits a phone: exit 0; "PASS  phone: M5 staff Home on a phone (390 × 844)"; M1-M4 each a SKIP line
//       naming why staging cannot show them; signed in with the email, the password and a code of the key; signed out
//       at the end; one screenshot, phone-m5-home.png, 780 px wide (390 at device scale 2);
//   P2  a Home whose menu row runs off the screen's edge (QA-1460's shape) and whose one button is 16 px tall: exit 0
//       (report only, P-1080), a FAIL line naming the off-screen link and the small target;
//   P3  a page that never leaves the code step: exit 1, a FAIL line saying no verdict, no screenshot of Home;
//   P4  a secret of the wrong shape, or SMOKE_INSECURE=1: FAIL and exit 1, nothing opened (no request reached the stub);
//   P5  nothing printed (stdout or stderr) holds the email, the password, the key or a code typed;
//   U1  --phone with --film, or --phone without a URL: the usage line and exit 2;
//   W0-W3 the workflow's shape: while .github/workflows/staging-walk.yml has no phone input, W1-W3 read the workflow with
//       the proposed product/qa/reviews/claude-runtime-phone-staging-walk.workflow.patch applied (a lane may not change a
//       workflow, P-314; W0: it applies cleanly); once it has the input, they read the workflow itself. W1 the input
//       phone (boolean, default false) on workflow_dispatch next to film; W2 --phone passed only under PHONE=true, read
//       from the environment, and film with phone an error before the secret is read; W3 the film's own input, --film
//       line and uploads unchanged, permissions and the one secret id as before.
// Starts no studio server and no database; US$0, never calls a model. Run from prototype/:
//   tsx studio/tests/check_phone_staging_walk.ts
import { createHmac, randomBytes } from "node:crypto";
import { spawn, spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";

const STUDIO = join(import.meta.dirname, ".."), ROOT = join(STUDIO, "..", "..", "..", "..");
const WALK = join(STUDIO, "tests", "check_r15_staging_walk.ts"), TSX = join(STUDIO, "node_modules", ".bin", "tsx");
let bad = 0;
const ok = (name: string, cond: boolean, got = "") => { if (!cond) bad++; console.log(`${cond ? "PASS" : "FAIL"}  ${name}${cond || !got ? "" : `: ${got}`}`); };

// ------------------------------------------------------------------ the Sample secret
const B32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
const keyBytes = randomBytes(20);
const totpKey = (() => { let bits = "", out = ""; for (const b of keyBytes) bits += b.toString(2).padStart(8, "0"); for (let i = 0; i < bits.length; i += 5) out += B32[parseInt(bits.slice(i, i + 5).padEnd(5, "0"), 2)]; return out; })();
const EMAIL = `phone-walk-sample-${randomBytes(3).toString("hex")}@example.com`, PASSWORD = `Sample-${randomBytes(9).toString("base64url")}-pw`;
const SECRET = JSON.stringify({ email: EMAIL, password: PASSWORD, totpKey });
function totp(step: number) {
  const c = Buffer.alloc(8); c.writeBigUInt64BE(BigInt(step));
  const h = createHmac("sha1", keyBytes).update(c).digest(), o = h[h.length - 1] & 15;
  return String((h.readUInt32BE(o) & 0x7fffffff) % 1_000_000).padStart(6, "0");
}

// ------------------------------------------------------------------ the stubbed staging page
type Ev = { n: string; [k: string]: unknown };
type Mode = "ok" | "cut" | "stuck";
const CSS = "body{font:16px/1.5 sans-serif;margin:0;padding:16px;color:#111;background:#fff} button,a{display:inline-block;min-height:44px;min-width:44px;padding:8px 12px;color:#0b4fbd} button:focus-visible,a:focus-visible,input:focus-visible{outline:3px solid #0b4fbd;outline-offset:2px} input{min-height:44px;font-size:16px} label{display:block;margin:8px 0}";
const page = (mode: Mode) => `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Stub staging (Sample)</title><style>${CSS}</style></head><body><div id="app"></div><script>
const app = document.getElementById("app");
const ev = (n, d) => fetch("/ev", { method: "POST", body: JSON.stringify(Object.assign({ n }, d || {})) });
function card() {
  app.innerHTML = '<main><h1>Sign in to your firm</h1><form id="f"><label>Email <input id="e" type="text"></label><label>Password <input id="pw" type="password"></label><button>Next</button></form></main>';
  document.getElementById("f").onsubmit = (x) => { x.preventDefault(); const e = document.getElementById("e").value, pw = document.getElementById("pw").value; ev("password", { email: e, password: pw }); code(); };
}
function code() {
  app.innerHTML = '<main><div data-step="code"><form id="c"><label>6-digit code <input data-code-field inputmode="numeric"></label><button>Verify</button></form></div></main>';
  document.getElementById("c").onsubmit = (x) => { x.preventDefault(); ev("code", { code: document.querySelector("[data-code-field]").value }); ${mode === "stuck" ? "" : 'localStorage.setItem("stub-signed", "1"); signedIn();'} };
}
function header() { return '<header data-account><span>Sample firm (stub)</span> <button type="button" id="o">Sign out</button></header>'; }
function signedIn() {
  if (location.pathname !== "/home") { app.innerHTML = header() + '<main><h1>My account</h1></main>'; }
  else {
    const menu = ${mode === "cut" ? `'<nav aria-label="Menu" style="white-space:nowrap;overflow-x:auto">' + ["Work","Tasks","Leads","Prospects","Bookings","Clients","Cases","Employers","Settings","Profile","Reports","Complaints"].map((w) => '<a href="#">' + w + '</a>').join(" ") + '</nav>'` : `'<nav aria-label="Menu"><a href="#">Work</a> <a href="#">Cases</a></nav>'`};
    app.innerHTML = header() + menu + '<main><h1>Home</h1><p>Nothing needs you right now.</p>${mode === "cut" ? '<button type="button" style="min-height:0;height:16px;padding:0 4px;font-size:10px">Tiny</button>' : ""}</main>';
    ev("home");
  }
  document.getElementById("o").onclick = () => { ev("out"); localStorage.removeItem("stub-signed"); card(); };
}
if (localStorage.getItem("stub-signed") === "1") signedIn(); else card();
</script></body></html>`;

async function stub(mode: Mode) {
  const events: Ev[] = [], asked: string[] = [];
  const server = createServer((req, res) => {
    asked.push(`${req.method} ${req.url}`);
    if (req.method === "POST" && req.url === "/ev") {
      const c: Buffer[] = []; req.on("data", (d) => c.push(d));
      req.on("end", () => { try { events.push(JSON.parse(Buffer.concat(c).toString("utf8"))); } catch { /* not ours */ } res.writeHead(204).end(); });
      return;
    }
    if (req.method === "GET" && !req.url!.startsWith("/api/")) { res.writeHead(200, { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" }).end(page(mode)); return; }
    res.writeHead(404).end();
  });
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  const { port } = server.address() as { port: number };
  return { url: `http://127.0.0.1:${port}`, events, asked, close: () => new Promise<void>((r) => { server.closeAllConnections(); server.close(() => r()); }) };
}

/** The walk as the workflow starts it: the secret on stdin, the URL and the options as arguments. */
function walk(args: string[], env: Record<string, string>, stdin = SECRET, limitMs = 200_000) {
  const base = { ...process.env }; delete base.SMOKE_INSECURE; delete base.WALK_SHOTS; delete base.WALK_FILM;
  return new Promise<{ code: number | null; out: string }>((resolve) => {
    const ch = spawn(TSX, ["--tsconfig", join(STUDIO, "api", "tsconfig.json"), WALK, ...args], { cwd: STUDIO, env: { ...base, ...env }, stdio: ["pipe", "pipe", "pipe"] });
    let out = "";
    ch.stdout.on("data", (d) => { out += d; }); ch.stderr.on("data", (d) => { out += d; });
    const t = setTimeout(() => ch.kill("SIGKILL"), limitMs);
    ch.on("close", (code) => { clearTimeout(t); resolve({ code, out }); });
    ch.stdin.on("error", () => undefined); ch.stdin.end(stdin);
  });
}
const leaks = (text: string, events: Ev[]) => [
  ...(text.includes(EMAIL) || text.includes(EMAIL.split("@")[0]) ? ["the email"] : []), ...(text.includes(PASSWORD) ? ["the password"] : []),
  ...(text.includes(totpKey) ? ["the key"] : []), ...events.filter((e) => e.n === "code" && text.includes(String(e.code))).map(() => "a code typed"),
];
const pngWidth = (f: string) => { const b = readFileSync(f); return b.readUInt32BE(16); };

// ------------------------------------------------------------------ P: the phone mode against the stub
const dir = mkdtempSync(join(tmpdir(), "phone-walk-"));
try {
  const [s1, s2, s3, s4] = await Promise.all([stub("ok"), stub("cut"), stub("stuck"), stub("ok")]);
  const [r1, r2, r3, r4a, r4b] = await Promise.all([
    walk([s1.url, "--phone"], { WALK_SHOTS: join(dir, "p1") }), walk([s2.url, "--phone"], { WALK_SHOTS: join(dir, "p2") }),
    walk([s3.url, "--phone"], { WALK_SHOTS: join(dir, "p3") }, SECRET, 120_000),
    walk([s4.url, "--phone"], { WALK_SHOTS: join(dir, "p4a") }, JSON.stringify({ email: EMAIL })), walk([s4.url, "--phone"], { WALK_SHOTS: join(dir, "p4b"), SMOKE_INSECURE: "1" }),
  ]);
  await Promise.all([s1, s2, s3, s4].map((x) => x.close()));
  const pw1 = s1.events.find((e) => e.n === "password"), code1 = s1.events.find((e) => e.n === "code");
  const codeOk = !!code1 && Array.from({ length: 12 }, (_, i) => totp(Math.floor(Date.now() / 30_000) - i)).includes(String(code1.code));   // a code of the key, from the last 6 minutes
  const shot1 = join(dir, "p1", "01-phone-m5-home.png");
  ok("P1 a Home that fits a phone: exit 0, a PASS line for M5, a SKIP line for each of M1-M4, signed in with the email, password and a code of the key, signed out at the end, one 780 px wide screenshot",
    r1.code === 0 && /^PASS {2}phone: M5 staff Home on a phone \(390 × 844\): /m.test(r1.out) && ["M1", "M2", "M3", "M4"].every((m) => new RegExp(`^SKIP {2}phone: ${m} [^\\n]*not on staging today`, "m").test(r1.out))
    && pw1?.email === EMAIL && pw1?.password === PASSWORD && codeOk && s1.events.some((e) => e.n === "home") && s1.events.at(-1)?.n === "out" && existsSync(shot1) && pngWidth(shot1) === 780,
    `exit ${r1.code}; events ${s1.events.map((e) => e.n).join(",")}; shot ${existsSync(shot1)}\n${r1.out.slice(-600)}`);
  ok("P2 a Home whose menu runs off the screen's edge and with a 16 px button: exit 0 (report only), a FAIL line naming the off-screen link and the small target",
    r2.code === 0 && /^FAIL {2}phone: M5 staff Home on a phone \(390 × 844\): [^\n]*off the screen's edge a "Complaints"[^\n]*under 24 × 24 px: button "Tiny"[^\n]*report only/m.test(r2.out), `exit ${r2.code}\n${r2.out.slice(-700)}`);
  ok("P3 a page that never leaves the code step: exit 1, a FAIL line saying no verdict, no Home screenshot",
    r3.code === 1 && /^FAIL {2}phone: M5 [^\n]*no verdict/m.test(r3.out) && !existsSync(join(dir, "p3", "01-phone-m5-home.png")), `exit ${r3.code}\n${r3.out.slice(-500)}`);
  ok("P4 a secret of the wrong shape, and SMOKE_INSECURE=1: each FAIL and exit 1, and no request reached the stub",
    r4a.code === 1 && /^FAIL {2}phone: the secret on stdin/m.test(r4a.out) && r4b.code === 1 && /^FAIL {2}phone: staging has a self-signed certificate/m.test(r4b.out) && s4.asked.length === 0, `exits ${r4a.code}, ${r4b.code}; asked ${s4.asked.length}`);
  const leaked = [...leaks(r1.out, s1.events), ...leaks(r2.out, s2.events), ...leaks(r3.out, s3.events), ...leaks(r4a.out, []), ...leaks(r4b.out, [])];
  ok("P5 nothing printed holds the email, the password, the key or a code typed", leaked.length === 0, leaked.join(", "));
  const [u1, u2] = await Promise.all([walk(["http://127.0.0.1:9", "--phone", "--film"], {}), walk(["--phone"], {})]);
  ok("U1 --phone with --film, and --phone without a URL: the usage line and exit 2", u1.code === 2 && u2.code === 2 && /usage: check_r15_staging_walk\.ts <url> \[--film \| --phone\]/.test(u1.out + u2.out), `exits ${u1.code}, ${u2.code}`);
} finally { rmSync(dir, { recursive: true, force: true }); }

// ------------------------------------------------------------------ W: the workflow's shape
{
  const LIVE = join(ROOT, ".github", "workflows", "staging-walk.yml"), PATCH_NAME = "claude-runtime-phone-staging-walk.workflow.patch";
  const PATCH = join(ROOT, spawnSync("git", ["ls-files", "--", `*${PATCH_NAME}`], { cwd: ROOT, encoding: "utf8" }).stdout.trim().split("\n")[0] || PATCH_NAME);
  let wf = readFileSync(LIVE, "utf8");
  if (/^ {6}phone:$/m.test(wf)) ok("W0 the workflow has the phone input (the proposed patch was applied): W1-W3 read the workflow itself", true);
  else {
    const tmp = mkdtempSync(join(tmpdir(), "phone-wf-"));
    try {
      mkdirSync(join(tmp, ".github", "workflows"), { recursive: true }); cpSync(LIVE, join(tmp, ".github", "workflows", "staging-walk.yml"));
      const ap = spawnSync("git", ["apply", "--verbose", PATCH], { cwd: tmp, encoding: "utf8", env: { ...process.env, GIT_DIR: join(tmp, "no-repository"), GIT_CEILING_DIRECTORIES: tmp } });
      ok("W0 the proposed workflow patch applies cleanly to the workflow as it is (P-314: proposed, not changed by this lane): W1-W3 read the result", ap.status === 0, `${ap.stderr}`.trim().split("\n")[0]?.slice(0, 200));
      wf = readFileSync(join(tmp, ".github", "workflows", "staging-walk.yml"), "utf8");
    } finally { rmSync(tmp, { recursive: true, force: true }); }
  }
  const code = wf.replace(/^\s*#.*$/gm, "");
  ok("W1 workflow_dispatch has the input phone (boolean, default false) right after film; the triggers as before",
    /\n {2}workflow_dispatch:\n {4}inputs:\n {6}film:\n {8}description: [^\n]+\n {8}type: boolean\n {8}default: false\n {6}phone:\n {8}description: [^\n]+\n {8}type: boolean\n {8}default: false\n/.test(code)
    && /^on:\n {2}workflow_run:\n {4}workflows: \[deploy\]\n {4}types: \[completed\]\n {4}branches: \[main\]\n {2}workflow_dispatch:\n/m.test(code) && !/pull_request|\bpush:|schedule:/.test(code));
  const fp = code.indexOf('if [ "$FILM" = true ] && [ "$PHONE" = true ]'), sec = code.indexOf("--secret-id");
  ok("W2 --phone is passed only under PHONE=true from the environment; film with phone is an error before the secret is read",
    /\n {10}PHONE: \$\{\{ inputs\.phone \}\}\n/.test(code) && (code.match(/--phone/g) ?? []).length === 1 && /if \[ "\$PHONE" = true \]; then\n[^\n]*check_r15_staging_walk\.ts "\$URL" --phone \|/.test(code) && fp > 0 && sec > fp);
  const perms = code.match(/permissions: [^\n]+/g) ?? [], secrets = code.match(/secrets\.[A-Za-z_]+|--secret-id \S+/g) ?? [];
  ok("W3 the film's input, its one --film line and its uploads unchanged; permissions and the one secret id as before",
    /\n {10}FILM: \$\{\{ inputs\.film \}\}\n/.test(code) && (code.match(/--film/g) ?? []).length === 1 && /\n {10}retention-days: 7\n {10}if-no-files-found: error\n/.test(code)
    && perms[0] === "permissions: {}" && JSON.stringify(secrets) === JSON.stringify(["--secret-id xr/staging/SMOKE_STAFF_TOTP"]), JSON.stringify({ perms, secrets }));
}

console.log(bad ? `check_phone_staging_walk: ${bad} check(s) failed` : "check_phone_staging_walk: every check passed");
process.exit(bad ? 1 : 0);
