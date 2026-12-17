// RECORDER-ON-STAGING (R1.80; P-1045): the proof that Film 1's staging recorder, tests/demo/capture-staging.ts, never
// acts as a local copy. Exit 0 only when every line passes:
//  1. it refuses localhost, loopback, private addresses and plain HTTP (refusedTarget, and the recorder itself run as a
//     program: exit 2 "refused", before it reads anything or opens a browser);
//  2. it never sends x-actor and never calls /session/local: its source sets no header, makes no request of its own and
//     never writes "xr-actor"; its guard, in a real Chromium against a scratch server here, lets no local-only route
//     and no x-actor without a signed-in session leave the browser (and lets the app's own session-paired case call and a
//     plain request through);
//  3. its scenes are the demo script's 1-12, one step each.
// No staging, no secret, no network beyond 127.0.0.1. Run from studio/:
//   ./node_modules/.bin/tsx --tsconfig api/tsconfig.json tests/check_capture_staging.ts
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { createServer } from "node:http";
import { join } from "node:path";
import { chromium } from "playwright";
import launchLib from "../acceptance/lib/launch-options.cjs";
import { guard, LOCAL_ONLY, refusedTarget, requestFault } from "./demo/capture-staging.ts";
import { scenesOf } from "./demo/scene-screens.ts";

const STUDIO = join(import.meta.dirname, ".."), FILE = join(STUDIO, "tests", "demo", "capture-staging.ts");
let bad = 0;
const check = (ok: boolean, what: string) => { if (!ok) bad++; console.log(`${ok ? "PASS" : "FAIL"}  R1.80 recorder on staging: ${what}`); };

// ---- 1. the target
for (const t of ["http://localhost:4400", "https://localhost", "https://LOCALHOST.:4486", "https://127.0.0.1", "https://[::1]:4400", "https://10.0.0.5", "https://192.168.1.4", "https://172.20.0.1", "https://169.254.169.254", "https://app.localhost", "https://studio", "http://staging.lab.expatready.com", "not a url", undefined])
  check(refusedTarget(t) !== null, `refuses ${t ?? "no address"} (${refusedTarget(t)})`);
check(refusedTarget("https://staging.lab.expatready.com") === null, "takes an HTTPS staging address");
for (const t of ["http://localhost:4400", "https://127.0.0.1:4486", "https://localhost"]) {
  const r = spawnSync(join(STUDIO, "node_modules", ".bin", "tsx"), ["--tsconfig", "api/tsconfig.json", FILE, t], { cwd: STUDIO, input: "{}", encoding: "utf8", timeout: 60_000 });
  check(r.status === 2 && /^refused: /m.test(r.stdout), `run as a program on ${t}: exit ${r.status}, "${r.stdout.trim().split("\n")[0]}"`);
}

// ---- 2a. the source: no header, no request, no simulated person, nothing local
const code = readFileSync(FILE, "utf8").split("\n").filter((l) => !l.trimStart().startsWith("//")).join("\n");
const forbidden: [RegExp, string][] = [
  [/xr-actor/, "writes or reads the simulated person (xr-actor)"],
  [/extraHTTPHeaders|setExtraHTTPHeaders|route\.continue\(\s*\{/, "adds or changes a header"],
  [/\bfetch\s*\(/, "makes a request of its own (fetch)"],
  [/\.request\s*\.|request\.newContext|APIRequestContext/, "makes a request of its own (Playwright's request API)"],
  [/["'`]\/api\/platform\/session\/local|["'`]\/api\/demo\//, "names a local-only route outside its guard"],
  [/isolated\.sh|demo-golden|platform-inbox|demo\/inbox|asActor/, "uses a local copy's tool or inbox"],
];
for (const [re, what] of forbidden) check(!re.test(code), `its source never ${what.replace(/^(\w+)/, (w) => w)}`);
const actorLines = code.split("\n").filter((l) => /x-actor/i.test(l));
check(actorLines.length === 1 && /h\["x-actor"\] !== undefined/.test(actorLines[0]), `its code names x-actor only to refuse it (${actorLines.length} line(s))`);

// ---- 2b. the guard's rule
const rule: [string, Record<string, string>, boolean][] = [
  ["https://s.example/api/platform/session/local", {}, true],
  ["https://s.example/api/platform/session/local?x=1", { "x-staff-session": "t" }, true],
  ["https://s.example/api/demo/platform-inbox?address=a", {}, true],
  ["https://s.example/api/demo", {}, true],
  ["https://s.example/api/public/fake-mailbox/consent", {}, true],
  ["https://s.example/api/runtime/cases", { "x-actor": "user-A" }, true],
  ["https://s.example/api/programs", { "X-Actor": "user-R" }, true],
  ["https://s.example/api/runtime/cases", { "x-actor": "staff-1", "x-staff-session": "t" }, false],
  ["https://s.example/api/platform/me", { authorization: "Bearer t" }, false],
  ["https://s.example/home", {}, false],
];
for (const [u, h, refused] of rule) check((requestFault(u, h) !== null) === refused, `${refused ? "blocks" : "lets through"} ${new URL(u).pathname}${Object.keys(h).length ? ` with ${Object.keys(h).join(", ")}` : ""}`);
check(LOCAL_ONLY.test("/api/platform/session/local") && !LOCAL_ONLY.test("/api/platform/session"), "the local-only list names /session/local and not the real session route");

// ---- 2c. the guard in a real Chromium: what reaches a server
const seen: string[] = [];
const server = createServer((req, res) => { seen.push(`${req.url} ${req.headers["x-actor"] ? "x-actor" : "-"}`); res.writeHead(200, { "content-type": "text/html" }); res.end("<!doctype html><title>scratch</title><p>scratch</p>"); });
await new Promise<void>((r) => server.listen(0, "127.0.0.1", () => r()));
const port = (server.address() as { port: number }).port;
const browser = await chromium.launch(launchLib.chromiumOptions({ headless: true }));
try {
  const ctx = await browser.newContext(), faults: string[] = [];
  await guard(ctx, faults);
  const p = await ctx.newPage();
  await p.goto(`http://127.0.0.1:${port}/start`);
  // script text, not a function: tsx's compiler adds a helper (__name) the page does not have
  const tried = await p.evaluate<number[]>(`(async () => {
    const go = (u, h = {}, method = "GET") => fetch(u, { method, headers: h }).then((r) => r.status, () => 0);
    return [
      await go("/api/platform/session/local", { "content-type": "application/json" }, "POST"),
      await go("/api/demo/platform-inbox?address=a"),
      await go("/api/public/fake-pay/x"),
      await go("/api/programs", { "x-actor": "user-A" }),
      await go("/api/runtime/cases", { "x-actor": "staff-1", "x-staff-session": "t" }),
      await go("/plain"),
    ];
  })()`);
  check(tried.slice(0, 4).every((s) => s === 0), `the browser's local-only and simulated-person requests were stopped (statuses ${tried.slice(0, 4).join(", ")})`);
  check(tried[4] === 200 && tried[5] === 200, "the app's session-paired case call and a plain request went through");
  check(!seen.some((s) => /session\/local|\/api\/demo|fake-pay/.test(s)), `the server never saw /session/local, /api/demo or a fake page (it saw: ${seen.map((s) => s.split(" ")[0]).join(", ")})`);
  check(!seen.some((s) => s.endsWith(" x-actor") && !s.startsWith("/api/runtime/")), "the server saw x-actor only on the session-paired case call");
  check(faults.length === 4, `the guard remembered 4 faults (${faults.length})`);
  await ctx.close();
} finally { await browser.close(); server.close(); }

// ---- 3. the scenes
const script = scenesOf(readFileSync(join(STUDIO, "..", "..", "product", "design", "demo-script-2026-12.md"), "utf8")).map((s) => s.n);
const steps = [...readFileSync(FILE, "utf8").matchAll(/^ {4}(\d+): async \(\) => \{/gm)].map((m) => Number(m[1]));
check(script.join(",") === "1,2,3,4,5,6,7,8,9,10,11,12" && steps.join(",") === script.join(","), `one step per scene of the script (script ${script.join(",")}; steps ${steps.join(",")})`);

console.log(bad ? `FAIL  check_capture_staging: ${bad} line(s)` : "PASS  check_capture_staging: every line");
process.exit(bad ? 1 : 0);
