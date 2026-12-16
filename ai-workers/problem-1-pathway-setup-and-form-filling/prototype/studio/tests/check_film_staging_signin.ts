// FILM-STAGING-SIGNIN (Lead 2, 16 Dec; decision P-1039: Film 1 opens on a real staff sign-in on staging): the staging
// walk's film mode (tests/check_r15_staging_walk.ts <url> --film), run here against a stubbed sign-in page, never
// staging. The stub is one small page served from this process on 127.0.0.1 with the hooks the walk reads (the heading
// "Sign in to your firm", Email, Password, Next, [data-step="code"], [data-code-field], [data-home], Sign out) and
// IR-1's switch as web/src/lib/demo-chrome.ts keeps it (?recording=on → localStorage, the word leaves the address); it
// tells this test what was typed and when. The secret is a Sample one made here (an example.com email, a random
// password and key), handed to the walk on stdin as the workflow does.
//   F1  the walk exits 0 and every film line is a PASS;
//   F2  one video, film-signin.webm, and nothing else in the folder; its track says 1440 x 900;
//   F3  nothing printed (stdout or stderr) holds the email, the password, the key, a code or any 6-digit number, and no
//       file name does;
//   F4  the order: sign-in page with recording mode on → the email and the password as given, in a password field →
//       a code of the key for the current 30-second step → Home → at least 3 seconds → Sign out → the sign-in card;
//   F5  no passkey step: the passkey button never pressed, no passkey or decoy call reached the server;
//   F6  the first address asked for is /home?recording=on;
//   F7  a page that never leaves the code step: exit 1, a FAIL line naming the step, still no value printed;
//   U1  an unknown option, or --film without a URL, is the usage line and exit 2 (nothing opened);
//   W1-W4  the workflow's shape: the input film (boolean, default false) on workflow_dispatch only, --film only under
//       it, the artifact film-signin-<run> kept 7 days, and its triggers, permissions and secret read as before.
// The film cases need Playwright's own ffmpeg (acceptance/lib/launch-options.cjs videoGap): CI installs it; a machine
// without it prints SKIP for F1-F7 and fails in CI (a missing recorder must never pass there unseen).
// Starts no studio server and no database; US$0, never calls a model. Run from prototype/:
//   tsx studio/tests/check_film_staging_signin.ts
import { spawn } from "node:child_process";
import { createHmac, randomBytes } from "node:crypto";
import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import launchLib from "../acceptance/lib/launch-options.cjs";

const STUDIO = join(import.meta.dirname, ".."), ROOT = join(STUDIO, "..", "..", "..", "..");
const WALK = join(STUDIO, "tests", "check_r15_staging_walk.ts"), TSX = join(STUDIO, "node_modules", ".bin", "tsx");
let bad = 0;
const ok = (name: string, cond: boolean, got = "") => { if (!cond) bad++; console.log(`${cond ? "PASS" : "FAIL"}  ${name}${cond || !got ? "" : `: ${got}`}`); };

// ------------------------------------------------------------------ the Sample secret
const B32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
const keyBytes = randomBytes(20);
const totpKey = (() => { let bits = "", out = ""; for (const b of keyBytes) bits += b.toString(2).padStart(8, "0"); for (let i = 0; i < bits.length; i += 5) out += B32[parseInt(bits.slice(i, i + 5).padEnd(5, "0"), 2)]; return out; })();
const EMAIL = `film-walk-sample-${randomBytes(3).toString("hex")}@example.com`, PASSWORD = `Sample-${randomBytes(9).toString("base64url")}-pw`;
const SECRET = JSON.stringify({ email: EMAIL, password: PASSWORD, totpKey });
function totp(step: number) {
  const c = Buffer.alloc(8); c.writeBigUInt64BE(BigInt(step));
  const h = createHmac("sha1", keyBytes).update(c).digest(), o = h[h.length - 1] & 15;
  return String((h.readUInt32BE(o) & 0x7fffffff) % 1_000_000).padStart(6, "0");
}

// ------------------------------------------------------------------ the stubbed sign-in page
type Ev = { n: string; at: number; [k: string]: unknown };
const page = (stuck: boolean) => `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Stub sign-in (Sample)</title></head><body><main id="app"></main><script>
const app = document.getElementById("app");
const ev = (n, d) => fetch("/ev", { method: "POST", body: JSON.stringify(Object.assign({ n }, d || {})) });
// IR-1's switch, as web/src/lib/demo-chrome.ts takes it from the address
const u = new URL(location.href), r = u.searchParams.get("recording");
if (r === "on" || r === "off") { if (r === "on") localStorage.setItem("xr-demo-recording", "on"); else localStorage.removeItem("xr-demo-recording"); u.searchParams.delete("recording"); history.replaceState(null, "", u.pathname + u.search + u.hash); }
function card() {
  app.innerHTML = '<h1>Sign in to your firm</h1><form id="f"><label>Email <input id="e" type="text"></label> <label>Password <input id="pw" type="password"></label> <button>Next</button></form><button type="button" id="pk">Sign in with a passkey</button>';
  ev("card", { rec: localStorage.getItem("xr-demo-recording"), search: location.search });
  document.getElementById("pk").onclick = () => ev("passkey");
  document.getElementById("f").onsubmit = (x) => { x.preventDefault(); const e = document.getElementById("e").value, pw = document.getElementById("pw"); ev("password", { email: e, password: pw.value, type: pw.type }); code(e); };
}
function code(who) {
  app.innerHTML = '<div data-step="code"><form id="c"><label>6-digit code <input data-code-field inputmode="numeric"></label><p id="who"></p><button>Verify</button></form></div>';
  document.getElementById("who").textContent = "For " + who;
  document.getElementById("c").onsubmit = (x) => { x.preventDefault(); ev("code", { code: document.querySelector("[data-code-field]").value }); ${stuck ? "" : "home();"} };
}
function home() {
  app.innerHTML = '<header data-account><button type="button" id="o">Sign out</button></header><div data-home><h1>Home</h1><p>Sample firm (stub)</p></div>';
  ev("home");
  document.getElementById("o").onclick = () => { ev("out"); card(); };
}
card();
</script></body></html>`;

async function stub(stuck: boolean) {
  const events: Ev[] = [], asked: string[] = [];
  const server = createServer((req, res) => {
    asked.push(`${req.method} ${req.url}`);
    if (req.method === "POST" && req.url === "/ev") {
      const c: Buffer[] = []; req.on("data", (d) => c.push(d));
      req.on("end", () => { try { events.push({ ...JSON.parse(Buffer.concat(c).toString("utf8")), at: Date.now() }); } catch { /* not ours */ } res.writeHead(204).end(); });
      return;
    }
    if (req.method === "GET" && !req.url!.startsWith("/api/")) { res.writeHead(200, { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" }).end(page(stuck)); return; }
    res.writeHead(404).end();
  });
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  const { port } = server.address() as { port: number };
  return { url: `http://127.0.0.1:${port}`, events, asked, close: () => new Promise<void>((r) => { server.closeAllConnections(); server.close(() => r()); }) };
}

/** The walk as the workflow starts it: the secret on stdin, the URL and the options as arguments. */
function walk(args: string[], env: Record<string, string>, stdin = SECRET, limitMs = 150_000) {
  return new Promise<{ code: number | null; out: string; firstStep: number; lastStep: number }>((resolve) => {
    const firstStep = Math.floor(Date.now() / 30_000);
    const clean = { ...process.env, ...env }; delete clean.SMOKE_INSECURE; delete clean.WALK_SHOTS;
    const ch = spawn(TSX, ["--tsconfig", join(STUDIO, "api", "tsconfig.json"), WALK, ...args], { cwd: STUDIO, env: clean, stdio: ["pipe", "pipe", "pipe"] });
    let out = "";
    ch.stdout.on("data", (d) => { out += d; }); ch.stderr.on("data", (d) => { out += d; });
    const t = setTimeout(() => ch.kill("SIGKILL"), limitMs);
    ch.on("close", (code) => { clearTimeout(t); resolve({ code, out, firstStep, lastStep: Math.floor(Date.now() / 30_000) }); });
    ch.stdin.on("error", () => undefined); ch.stdin.end(stdin);
  });
}
/** Every value the walk held: none may be printed or name a file. */
function leaks(text: string, r: { firstStep: number; lastStep: number }, events: Ev[]): string[] {
  const found: string[] = [];
  if (text.includes(EMAIL)) found.push("the email");
  if (text.includes(EMAIL.split("@")[0])) found.push("the email's name part");
  if (text.includes(PASSWORD)) found.push("the password");
  if (text.includes(totpKey)) found.push("the key");
  for (let s = r.firstStep - 2; s <= r.lastStep + 2; s++) if (text.includes(totp(s))) found.push("a code of the key");
  for (const e of events) if (e.n === "code" && typeof e.code === "string" && e.code && text.includes(e.code)) found.push("the code typed");
  if (/(?<![0-9])[0-9]{6}(?![0-9])/.test(text)) found.push("a 6-digit number");
  return [...new Set(found)];
}
/** A WebM video track's PixelWidth (0xB0) and PixelHeight (0xBA), each a 2-byte unsigned value here. */
function webmSize(file: string): { width: number; height: number } | null {
  const b = readFileSync(file).subarray(0, 65_536);
  if (b.length < 4 || b.readUInt32BE(0) !== 0x1a45dfa3) return null;   // EBML
  const video = b.indexOf(Buffer.from([0xe0]), b.indexOf(Buffer.from([0x16, 0x54, 0xae, 0x6b])));   // Tracks, then Video
  if (video < 0) return null;
  const read = (id: number) => { for (let i = video; i < Math.min(b.length - 3, video + 64); i++) if (b[i] === id && b[i + 1] === 0x82) return b.readUInt16BE(i + 2); return 0; };
  const width = read(0xb0), height = read(0xba);
  return width && height ? { width, height } : null;
}

// ------------------------------------------------------------------ U: the arguments (nothing opened)
{
  const a = await walk(["http://127.0.0.1:9", "--bogus"], {}), b = await walk(["--film"], {}), c = await walk(["http://127.0.0.1:9", "--film", "more"], {});
  ok("U1 an unknown option, --film without a URL, or a third argument: the usage line and exit 2", [a, b, c].every((r) => r.code === 2 && /usage: check_r15_staging_walk\.ts <url> \[--film\]/.test(r.out)), [a, b, c].map((r) => r.code).join(", "));
}

// ------------------------------------------------------------------ F: the film against the stub
const gap = launchLib.videoGap();
if (gap) {
  if (process.env.CI) ok(`F1-F7 the film cases need Playwright's ffmpeg in CI`, false, gap);
  else console.log(`SKIP  F1-F7 the film cases: ${gap} (CI installs it and runs them)`);
} else {
  const dir = mkdtempSync(join(tmpdir(), "film-signin-"));
  try {
    const s = await stub(false), out = join(dir, "film");
    const r = await walk([s.url, "--film"], { WALK_FILM: out });
    await s.close();
    const lines = r.out.split("\n").filter((l) => l.trim());
    ok("F1 the walk's film mode exits 0, every line a PASS and the closing line", r.code === 0 && lines.filter((l) => l.startsWith("PASS  film: ")).length >= 5 && !/^(FAIL|WARN)/m.test(r.out) && lines.at(-1)!.startsWith("staging film: recorded against "), `exit ${r.code}; ${lines.filter((l) => !l.startsWith("PASS")).join(" | ").slice(0, 300)}`);
    const files = (() => { try { return readdirSync(out); } catch { return []; } })();
    const size = files.includes("film-signin.webm") ? webmSize(join(out, "film-signin.webm")) : null;
    ok("F2 one video, film-signin.webm, alone in its folder, 1440 x 900", files.length === 1 && files[0] === "film-signin.webm" && size?.width === 1440 && size.height === 900, `${files.join(", ") || "no file"}; ${size ? `${size.width} x ${size.height}` : "no size read"}`);
    const leaked = [...leaks(r.out, r, s.events), ...leaks(files.join("\n"), r, s.events).map((l) => `${l} (in a file name)`)];
    ok("F3 nothing printed and no file name holds the email, the password, the key, a code or a 6-digit number", leaked.length === 0, leaked.join(", "));
    const seq = s.events.map((e) => e.n).join(" > ");
    const pw = s.events.find((e) => e.n === "password"), code = s.events.find((e) => e.n === "code"), home = s.events.find((e) => e.n === "home"), gone = s.events.find((e) => e.n === "out");
    const codes = new Set<string>(); for (let st = r.firstStep - 1; st <= r.lastStep + 1; st++) codes.add(totp(st));
    ok("F4a the order: sign-in page > password > code > Home > Sign out > sign-in page", seq === "card > password > code > home > out > card", seq);
    ok("F4b recording mode is on at the sign-in page (IR-1) and the address no longer says so", s.events[0]?.rec === "on" && s.events[0]?.search === "", JSON.stringify({ rec: s.events[0]?.rec, search: s.events[0]?.search }));
    ok("F4c the email and the password as the secret gives them, the password in a password field (dots)", pw?.email === EMAIL && pw?.password === PASSWORD && pw?.type === "password");
    ok("F4d the code typed is the key's code for the current 30-second step", typeof code?.code === "string" && codes.has(code.code));
    ok("F4e Home is held at least 3 seconds before Sign out", !!home && !!gone && gone.at - home.at >= 3_000, home && gone ? `${gone.at - home.at} ms` : "no Home or no Sign out");
    ok("F5 no passkey step: the button never pressed, no passkey or decoy call asked", !s.events.some((e) => e.n === "passkey") && !s.asked.some((a) => /passkey|\/api\//.test(a)), s.asked.filter((a) => /passkey|\/api\//.test(a)).join(", "));
    ok("F6 the first address asked for is /home?recording=on", s.asked[0] === "GET /home?recording=on", s.asked[0]);

    // F7: the page never leaves the code step (two codes typed, each waited for): a FAIL, exit 1, and still no value
    const s2 = await stub(true), out2 = join(dir, "film-stuck");
    const r2 = await walk([s2.url, "--film"], { WALK_FILM: out2 }, SECRET, 240_000);
    await s2.close();
    const leaked2 = leaks(r2.out, r2, s2.events);
    ok("F7 a page stuck at the code step: exit 1, a FAIL naming the step, no value printed", r2.code === 1 && /^FAIL {2}film: reaching Home after the code: /m.test(r2.out) && /no film to use/.test(r2.out) && leaked2.length === 0, `exit ${r2.code}; ${leaked2.join(", ") || r2.out.split("\n").filter((l) => l.startsWith("FAIL")).join(" | ").slice(0, 300)}`);
  } finally { rmSync(dir, { recursive: true, force: true }); }
}

// ------------------------------------------------------------------ W: the workflow's shape
{
  const wf = readFileSync(join(ROOT, ".github", "workflows", "staging-walk.yml"), "utf8"), code = wf.replace(/^\s*#.*$/gm, "");
  ok("W1 workflow_dispatch has the input film: boolean, default false; the triggers are workflow_run (deploy, completed, main) and workflow_dispatch only",
    /\n {2}workflow_dispatch:\n {4}inputs:\n {6}film:\n {8}description: [^\n]+\n {8}type: boolean\n {8}default: false\n/.test(code)
    && /^on:\n {2}workflow_run:\n {4}workflows: \[deploy\]\n {4}types: \[completed\]\n {4}branches: \[main\]\n {2}workflow_dispatch:\n/m.test(code) && !/pull_request|\bpush:|schedule:/.test(code));
  ok("W2 --film is passed only when the input is true, read from the environment (never pasted into the script)", /\n {10}FILM: \$\{\{ inputs\.film \}\}\n/.test(code) && (code.match(/--film/g) ?? []).length === 1 && /if \[ "\$FILM" = true \]; then\n[^\n]*check_r15_staging_walk\.ts "\$URL" --film \|/.test(code) && !/\$\{\{ *inputs\.film *\}\}[^\n]*\n(?! )/.test(code) && (code.match(/inputs\.film/g) ?? []).length === 2);
  ok("W3 the video is uploaded as film-signin-<run>, kept 7 days, only on a film run", /\n {6}- name: [^\n]*\n {8}if: \$\{\{ always\(\) && inputs\.film \}\}\n {8}uses: actions\/upload-artifact@ea165f8d65b6e75b540449e92b4886f43607fa02[^\n]*\n {8}with:\n {10}name: film-signin-\$\{\{ github\.run_id \}\}\n {10}path: \$\{\{ runner\.temp \}\}\/film-signin\n {10}retention-days: 7\n/.test(code));
  const perms = code.match(/permissions: [^\n]+/g) ?? [], secrets = code.match(/secrets\.[A-Za-z_]+|--secret-id \S+/g) ?? [];
  ok("W4 permissions and the secret read as before: none at the top, contents: read for the gate, contents/id-token/actions for the walk; one secret id, no repository secret", JSON.stringify(perms) === JSON.stringify(["permissions: {}", "permissions: { contents: read }", "permissions: { contents: read, id-token: write, actions: read }"]) && JSON.stringify(secrets) === JSON.stringify(["--secret-id xr/staging/SMOKE_STAFF_TOTP"]), `${perms.join(" | ")}; ${secrets.join(" | ")}`);
}

console.log(bad ? `check_film_staging_signin: ${bad} check(s) failed` : "check_film_staging_signin: every check passed");
process.exit(bad ? 1 : 0);
