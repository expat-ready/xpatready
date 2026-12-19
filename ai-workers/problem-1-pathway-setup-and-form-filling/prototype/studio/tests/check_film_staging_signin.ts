// FILM-STAGING-SIGNIN (Lead 2, 16 Dec; decision P-1039: Film 1 opens on a real staff sign-in on staging): the staging
// walk's film mode (tests/check_r15_staging_walk.ts <url> --film), run here against a stubbed sign-in page, never
// staging. The stub is one small page served from this process on 127.0.0.1 with the hooks the walk reads (the heading
// "Sign in to your firm", Email, Password, Next, [data-step="code"], [data-code-field], [data-home], Sign out) and
// IR-1's switch as web/src/lib/demo-chrome.ts keeps it (?recording=on → localStorage, the word leaves the address); it
// tells this test what was typed and when. Its password field writes what is typed into its own value attribute, as
// the real page's React field does (review r2 finding 4: the film must pass on such a page). The secret is a Sample one made here (an example.com email, a random
// password and key), handed to the walk on stdin as the workflow does.
//   F1  the walk exits 0 and every film line is a PASS;
//   F2  one video, film-signin.webm, and nothing else in the folder; its track says 1440 x 900;
//   F3  nothing printed (stdout or stderr) holds the email, the password, the key, a code or any 6-digit number, and no
//       file name does;
//   F4  the order: sign-in page with recording mode on → the email and the password as given, in a password field →
//       a code of the key for the current 30-second step → Home → at least 3 seconds → Sign out → the sign-in card;
//   F5  no passkey step: the passkey button never pressed, no passkey or decoy call reached the server;
//   F6  the first address asked for is /home?recording=on;
//   F7  a page that never leaves the code step: exit 1, a FAIL line naming the step, still no value printed, and the
//       failed film deleted (break M1: a film that failed is never kept);
//   F8  a page that asks to set up an authenticator after the password (it would show the key): exit 1, the recording
//       ended and deleted, the key the page showed never printed;
//   F9  a password field that turns into a text field while typed: exit 1 before Next, no film kept (break m1);
//   F11 the film is watched for its whole length (break r2 n1, n2): a set-up key shown for 40 ms before the code step,
//       the password written on Home 1.5 s after it shows (in capitals, letters spaced), the password field turned to
//       text only when Next is pressed, the password as another field's placeholder: each exit 1, no film kept;
//   F12 a password made of the film's own words: its line is withheld whole, exit 1 (break r2 n3);
//   F13 a Sign out that opens the front door at / (SIGNIN-LANDING, R1.80): the film passes and ends on the door;
//   F10 a secret of the wrong shape, a password under 6 characters, or SMOKE_INSECURE=1: FAIL and exit 1, nothing
//       opened (review r1 finding 1: a film run with no film is never green);
//   U1  an unknown option, or --film without a URL, is the usage line and exit 2 (nothing opened);
//   W0-W4  the workflow's shape: the input film (boolean, default false) on workflow_dispatch only, --film only under
//       it, the artifact film-signin-<run> kept 7 days (uploaded only after a green step, an error when there is no
//       video), and its triggers, permissions and secret read as before. A runtime lane may not change a workflow
//       (P-314), so the change is proposed as product/qa/reviews/claude-runtime-film-staging-signin.workflow.patch:
//       while .github/workflows/staging-walk.yml has no film input, W1-W4 read the workflow with that patch applied
//       (in a temporary folder; W0: it applies cleanly); once the workflow has the input, they read the workflow itself.
// The film cases need Playwright's own ffmpeg (acceptance/lib/launch-options.cjs videoGap): CI installs it; a machine
// without it prints SKIP for F1-F12 and fails in CI (a missing recorder must never pass there unseen).
// Starts no studio server and no database; US$0, never calls a model. Run from prototype/:
//   tsx studio/tests/check_film_staging_signin.ts
import { spawn, spawnSync } from "node:child_process";
import { createHmac, randomBytes } from "node:crypto";
import { cpSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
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
type Mode = "ok" | "door" | "stuck" | "set-up" | "flip" | "set-up-blink" | "home-late" | "flip-next" | "placeholder";
const SETUP_KEY = "SAMPLEKEYSHOWNBYTHESTUB234567";
const page = (mode: Mode) => `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Stub sign-in (Sample)</title></head><body><main id="app"></main><script>
const app = document.getElementById("app");
const ev = (n, d) => fetch("/ev", { method: "POST", body: JSON.stringify(Object.assign({ n }, d || {})) });
// IR-1's switch, as web/src/lib/demo-chrome.ts takes it from the address
const u = new URL(location.href), r = u.searchParams.get("recording");
if (r === "on" || r === "off") { if (r === "on") localStorage.setItem("xr-demo-recording", "on"); else localStorage.removeItem("xr-demo-recording"); u.searchParams.delete("recording"); history.replaceState(null, "", u.pathname + u.search + u.hash); }
function card() {
  app.innerHTML = '<h1>Sign in to your firm</h1><form id="f"><label>Email <input id="e" type="text"></label> <label>Password <input id="pw" type="password"></label> <button>Next</button></form><button type="button" id="pk">Sign in with a passkey</button>';
  ev("card", { rec: localStorage.getItem("xr-demo-recording"), search: location.search });
  document.getElementById("pk").onclick = () => ev("passkey");
  document.getElementById("pw").addEventListener("input", (x) => x.target.setAttribute("value", x.target.value));   // as React's controlled field
  ${mode === "flip" ? 'document.getElementById("pw").oninput = (x) => { x.target.type = "text"; };' : ""}
  document.getElementById("f").onsubmit = (x) => { x.preventDefault(); const e = document.getElementById("e").value, pw = document.getElementById("pw"); ev("password", { email: e, password: pw.value, type: pw.type, attr: pw.getAttribute("value") }); window.typedPw = pw.value;
    ${mode === "set-up" ? "setUp();" : mode === "set-up-blink" ? "setUp(); setTimeout(() => code(e), 40);" : mode === "flip-next" ? 'pw.type = "text"; setTimeout(() => code(e), 1500);' : "code(e);"} };
}
function setUp() { app.innerHTML = '<div data-step="set-up"><h2>Set up your authenticator app</h2><code data-set-up-key>${SETUP_KEY}</code></div>'; ev("set-up"); }
function code(who) {
  app.innerHTML = '<div data-step="code"><form id="c"><label>6-digit code <input data-code-field inputmode="numeric"></label><p id="who"></p><button>Verify</button></form></div>';
  document.getElementById("who").textContent = "For " + who;
  ${mode === "placeholder" ? 'document.querySelector("[data-code-field]").placeholder = window.typedPw;' : ""}
  document.getElementById("c").onsubmit = (x) => { x.preventDefault(); ev("code", { code: document.querySelector("[data-code-field]").value }); ${mode === "stuck" ? "" : "home();"} };
}
function home() {
  app.innerHTML = '<header data-account><button type="button" id="o">Sign out</button></header><div data-home><h1>Home</h1><p>Sample firm (stub)</p></div>';
  ev("home");
  ${mode === "home-late" ? 'setTimeout(() => { const p = document.createElement("p"); p.textContent = window.typedPw.toUpperCase().split("").join(" "); document.querySelector("[data-home]").append(p); }, 1500);' : ""}
  document.getElementById("o").onclick = () => { ev("out"); ${mode === "door" ? "door();" : "card();"} };
}
// SIGNIN-LANDING (R1.80): the app's Sign out opens the front door at / (its Sign in opens the card)
function door() {
  history.replaceState(null, "", "/");
  app.innerHTML = '<main data-front-door><h1>Sample firm (stub)</h1><a href="/home" data-door-sign-in>Sign in</a></main>';
  ev("door");
}
card();
</script></body></html>`;

async function stub(mode: Mode) {
  const events: Ev[] = [], asked: string[] = [];
  const server = createServer((req, res) => {
    asked.push(`${req.method} ${req.url}`);
    if (req.method === "POST" && req.url === "/ev") {
      const c: Buffer[] = []; req.on("data", (d) => c.push(d));
      req.on("end", () => { try { events.push({ ...JSON.parse(Buffer.concat(c).toString("utf8")), at: Date.now() }); } catch { /* not ours */ } res.writeHead(204).end(); });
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
function walk(args: string[], env: Record<string, string>, stdin = SECRET, limitMs = 150_000) {
  const base = { ...process.env }; delete base.SMOKE_INSECURE; delete base.WALK_SHOTS; delete base.WALK_FILM;
  return new Promise<{ code: number | null; out: string; firstStep: number; lastStep: number }>((resolve) => {
    const firstStep = Math.floor(Date.now() / 30_000);
    const clean = { ...base, ...env };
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
  ok("U1 an unknown option, --film without a URL, or a third argument: the usage line and exit 2", [a, b, c].every((r) => r.code === 2 && /usage: check_r15_staging_walk\.ts <url> \[--film( \| --phone)?\]/.test(r.out)), [a, b, c].map((r) => r.code).join(", "));
}

// ------------------------------------------------------------------ F10: no film, never green (nothing opened)
{
  const shortPw = JSON.stringify({ email: EMAIL, password: "abc", totpKey });
  const all = await Promise.all([walk(["http://127.0.0.1:9", "--film"], {}, "{}"), walk(["http://127.0.0.1:9", "--film"], {}, SECRET.slice(0, -1)), walk(["http://127.0.0.1:9", "--film"], {}, shortPw), walk(["http://127.0.0.1:9", "--film"], { SMOKE_INSECURE: "1" })]);
  ok("F10 a secret of the wrong shape, a cut secret, a password under 6 characters, SMOKE_INSECURE=1: a FAIL line and exit 1, no value printed", all.every((r) => r.code === 1 && /^FAIL {2}film: /m.test(r.out) && leaks(r.out, r, []).length === 0), all.map((r) => r.code).join(", "));
}

// ------------------------------------------------------------------ F: the film against the stub
const gap = launchLib.videoGap();
if (gap) {
  if (process.env.CI) ok(`F1-F12 the film cases need Playwright's ffmpeg in CI`, false, gap);
  else console.log(`SKIP  F1-F12 the film cases: ${gap} (CI installs it and runs them)`);
} else {
  const dir = mkdtempSync(join(tmpdir(), "film-signin-"));
  try {
    const s = await stub("ok"), out = join(dir, "film");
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
    ok("F4c the email and the password as the secret gives them, the password in a password field (dots) whose value attribute holds it, as React's does (the film still passes: F1)", pw?.email === EMAIL && pw?.password === PASSWORD && pw?.type === "password" && pw?.attr === PASSWORD);
    ok("F4d the code typed is the key's code for the current 30-second step", typeof code?.code === "string" && codes.has(code.code));
    ok("F4e Home is held at least 3 seconds before Sign out", !!home && !!gone && gone.at - home.at >= 3_000, home && gone ? `${gone.at - home.at} ms` : "no Home or no Sign out");
    ok("F5 no passkey step: the button never pressed, no passkey or decoy call asked", !s.events.some((e) => e.n === "passkey") && !s.asked.some((a) => /passkey|\/api\//.test(a)), s.asked.filter((a) => /passkey|\/api\//.test(a)).join(", "));
    ok("F6 the first address asked for is /home?recording=on", s.asked[0] === "GET /home?recording=on", s.asked[0]);
    // F13 (SIGNIN-LANDING, R1.80): the app's Sign out opens the front door at /, not the card in place: the film passes
    // there too, and ends on the door.
    const sd = await stub("door"), outD = join(dir, "film-13");
    const rd = await walk([sd.url, "--film"], { WALK_FILM: outD });
    await sd.close();
    const seqD = sd.events.map((e) => e.n).join(" > "), keptD = (() => { try { return readdirSync(outD); } catch { return []; } })();
    ok("F13 Sign out opens the front door (SIGNIN-LANDING): the film exits 0, every line a PASS, the order ends Sign out > the front door, one film kept, no value printed",
      rd.code === 0 && !/^(FAIL|WARN)/m.test(rd.out) && seqD === "card > password > code > home > out > door" && keptD.length === 1 && leaks(rd.out, rd, sd.events).length === 0,
      `exit ${rd.code}; ${seqD}; ${keptD.join(", ") || "no file"}; ${rd.out.split("\n").filter((l) => /^(FAIL|WARN)/.test(l)).join(" | ").slice(0, 300)}`);

    // F7-F9: three films that must fail, each on its own stub, together
    const kept = (d: string) => { try { return readdirSync(d); } catch { return []; } };
    const fails = (o: string) => o.split("\n").filter((l) => l.startsWith("FAIL")).join(" | ").slice(0, 300);
    const [s2, s3, s4] = [await stub("stuck"), await stub("set-up"), await stub("flip")];
    const [r2, r3, r4] = await Promise.all([s2, s3, s4].map((x, i) => walk([x.url, "--film"], { WALK_FILM: join(dir, `film-${i + 2}`) }, SECRET, 240_000)));
    await Promise.all([s2, s3, s4].map((x) => x.close()));
    const leaked2 = leaks(r2.out, r2, s2.events);
    ok("F7 a page stuck at the code step: exit 1, a FAIL naming the step and a known state, no value printed, the failed film deleted", r2.code === 1 && /^FAIL {2}film: reaching Home after the code: stopped \(the page shows the code step\)$/m.test(r2.out) && /^FAIL {2}film: the recording was deleted/m.test(r2.out) && /no film to use/.test(r2.out) && leaked2.length === 0 && kept(join(dir, "film-2")).length === 0, `exit ${r2.code}; kept ${kept(join(dir, "film-2")).join(", ") || "nothing"}; ${leaked2.join(", ") || fails(r2.out)}`);
    const leaked3 = [...leaks(r3.out, r3, s3.events), ...(r3.out.includes(SETUP_KEY) ? ["the set-up key the page showed"] : [])];
    ok("F8 a page that asks to set up an authenticator: exit 1, the recording ended and deleted, no value and no key printed", r3.code === 1 && /^FAIL {2}film: keeping the film to a sign-in \(stopped while pressing Next\): the page showed an authenticator set-up step or key; the recording was ended at once$/m.test(r3.out) && leaked3.length === 0 && kept(join(dir, "film-3")).length === 0 && s3.events.some((e) => e.n === "set-up"), `exit ${r3.code}; kept ${kept(join(dir, "film-3")).join(", ") || "nothing"}; ${leaked3.join(", ") || fails(r3.out)}`);
    // F11: four pages that show, for a moment or late, what no film may; F12: a password of the film's own words
    const modes = ["set-up-blink", "home-late", "flip-next", "placeholder"] as const, stubs: Awaited<ReturnType<typeof stub>>[] = [];
    for (const m of modes) stubs.push(await stub(m));
    const s12 = await stub("stuck"), odd = JSON.stringify({ email: EMAIL, password: "reaching", totpKey });
    const [runs, r12] = await Promise.all([Promise.all(stubs.map((x, i) => walk([x.url, "--film"], { WALK_FILM: join(dir, `film-w${i}`) }, SECRET, 240_000))), walk([s12.url, "--film"], { WALK_FILM: join(dir, "film-12") }, odd, 240_000)]);
    await Promise.all([...stubs, s12].map((x) => x.close()));
    const want = [/an authenticator set-up step or key/, /the password in clear/, /the password in clear/, /the password in clear/];
    const wrong = modes.filter((_, i) => !(runs[i].code === 1 && new RegExp(`^FAIL {2}film: keeping the film to a sign-in \\(stopped while [^)]+\\): [^\\n]*${want[i].source}`, "m").test(runs[i].out) && kept(join(dir, `film-w${i}`)).length === 0 && leaks(runs[i].out, runs[i], stubs[i].events).length === 0 && !runs[i].out.includes(SETUP_KEY)));
    ok("F11 watched for its whole length: a set-up key for 40 ms, the password late on Home in spaced capitals, the field turned to text at Next, the password as a placeholder: each exit 1, no film kept, no value printed", wrong.length === 0, wrong.map((m) => `${m}: exit ${runs[modes.indexOf(m)].code}; ${fails(runs[modes.indexOf(m)].out)}`).join(" || ").slice(0, 400));
    ok("F12 a password made of the film's own words: the line is withheld whole, exit 1, no film kept", r12.code === 1 && /^FAIL {2}film: a line was withheld \(it held a secret value\)$/m.test(r12.out) && !/<hidden>/.test(r12.out) && !/^FAIL {2}film: [^\n]*Home after the code/m.test(r12.out) && kept(join(dir, "film-12")).length === 0, `exit ${r12.code}; ${fails(r12.out)}`);
    const leaked4 = leaks(r4.out, r4, s4.events);
    ok("F9 a password field that turns into a text field while typed: exit 1 before Next, no film kept, no value printed", r4.code === 1 && /^FAIL {2}film: keeping the film to a sign-in \(stopped while typing the password\): the page showed the password in clear, or a password field stopped being one$/m.test(r4.out) && !s4.events.some((e) => e.n === "password") && leaked4.length === 0 && kept(join(dir, "film-4")).length === 0, `exit ${r4.code}; kept ${kept(join(dir, "film-4")).join(", ") || "nothing"}; ${leaked4.join(", ") || fails(r4.out)}`);
  } finally { rmSync(dir, { recursive: true, force: true }); }
}

// ------------------------------------------------------------------ W: the workflow's shape
{
  const LIVE = join(ROOT, ".github", "workflows", "staging-walk.yml"), PATCH_NAME = "claude-runtime-film-staging-signin.workflow.patch";
  // Found by its name, not by a path spelled folder by folder: this file lists folders (the film's), so select-suites.mjs
  // would read a folder word here as "reads every file of that folder" (tests/qa, from the reviews folder's parent).
  const PATCH = join(ROOT, spawnSync("git", ["ls-files", "--", `*${PATCH_NAME}`], { cwd: ROOT, encoding: "utf8" }).stdout.trim().split("\n")[0] || PATCH_NAME);
  let wf = readFileSync(LIVE, "utf8");
  if (/^ {6}film:$/m.test(wf)) ok("W0 the workflow has the film input (the proposed patch was applied): W1-W4 read the workflow itself", true);
  else {
    const tmp = mkdtempSync(join(tmpdir(), "film-wf-"));
    try {
      mkdirSync(join(tmp, ".github", "workflows"), { recursive: true }); cpSync(LIVE, join(tmp, ".github", "workflows", "staging-walk.yml"));
      const ap = spawnSync("git", ["apply", "--verbose", PATCH], { cwd: tmp, encoding: "utf8", env: { ...process.env, GIT_DIR: join(tmp, "no-repository"), GIT_CEILING_DIRECTORIES: tmp } });
      ok("W0 the proposed workflow patch applies cleanly to the workflow as it is (P-314: proposed, not changed by this lane): W1-W4 read the result", ap.status === 0, `${ap.stderr}`.trim().split("\n")[0]?.slice(0, 200));
      wf = readFileSync(join(tmp, ".github", "workflows", "staging-walk.yml"), "utf8");
    } finally { rmSync(tmp, { recursive: true, force: true }); }
  }
  const code = wf.replace(/^\s*#.*$/gm, "");
  ok("W1 workflow_dispatch has the input film: boolean, default false; the triggers are workflow_run (deploy, completed, main) and workflow_dispatch only",
    /\n {2}workflow_dispatch:\n {4}inputs:\n {6}film:\n {8}description: [^\n]+\n {8}type: boolean\n {8}default: false\n/.test(code)
    && /^on:\n {2}workflow_run:\n {4}workflows: \[deploy\]\n {4}types: \[completed\]\n {4}branches: \[main\]\n {2}workflow_dispatch:\n/m.test(code) && !/pull_request|\bpush:|schedule:/.test(code));
  ok("W2 --film is passed only when the input is true, read from the environment (never pasted into the script)", /\n {10}FILM: \$\{\{ inputs\.film \}\}\n/.test(code) && (code.match(/--film/g) ?? []).length === 1 && /if \[ "\$FILM" = true \]; then\n[^\n]*check_r15_staging_walk\.ts "\$URL" --film \|/.test(code) && !/\$\{\{ *inputs\.film *\}\}[^\n]*\n(?! )/.test(code) && (code.match(/inputs\.film\b/g) ?? []).length === 3);
  ok("W3 the video is uploaded as film-signin-<run>, kept 7 days, only after a green film step (a failed film is never uploaded), an error when no video is there; the masked screenshots only on a run that is not a film", /\n {10}retention-days: 7\n {10}if-no-files-found: error\n/.test(code) && /\n {8}if: \$\{\{ always\(\) && !inputs\.film && !inputs\.scenes && !inputs\.gmail_filing && !inputs\.film_billing \}\}\n {8}uses: actions\/upload-artifact@[0-9a-f]{40}[^\n]*\n {8}with:\n {10}name: staging-walk-/.test(code) && /\n {6}- name: [^\n]*\n {8}if: \$\{\{ success\(\) && inputs\.film \}\}\n {8}uses: actions\/upload-artifact@ea165f8d65b6e75b540449e92b4886f43607fa02[^\n]*\n {8}with:\n {10}name: film-signin-\$\{\{ github\.run_id \}\}\n {10}path: \$\{\{ runner\.temp \}\}\/film-signin\n {10}retention-days: 7\n/.test(code));
  const perms = code.match(/permissions: [^\n]+/g) ?? [], secrets = code.match(/secrets\.[A-Za-z_]+|--secret-id \S+/g) ?? [];
  ok("W4 permissions and the secret read as before: none at the top, contents: read for the gate, contents/id-token/actions for the walk; one secret id, no repository secret", JSON.stringify(perms) === JSON.stringify(["permissions: {}", "permissions: { contents: read }", "permissions: { contents: read, id-token: write, actions: read }"]) && JSON.stringify(secrets) === JSON.stringify(["--secret-id xr/staging/SMOKE_STAFF_TOTP"]), `${perms.join(" | ")}; ${secrets.join(" | ")}`);
}

console.log(bad ? `check_film_staging_signin: ${bad} check(s) failed` : "check_film_staging_signin: every check passed");
process.exit(bad ? 1 : 0);
