// GJW-1 (R1.80; P-999 (2), P-974): replay one golden journey's pack (gj-packs.json) in order, on ONE isolated copy
// (own database, own port, never :4400) reset by tools/demo-golden.sh, recording every step as walk.mjs does (record.ts:
// video, trace, a screenshot per step). A walk step runs tests/journeys/<id>.ts against the shared copy; a check step
// runs tests/<id>.ts, which makes and drops its own scratch database, recorded as a step board; a pack step (GJW-2) runs
// an acceptance pack, acceptance/<id>.test.ts, against the shared copy (its port and database), as the walks do. A walk marked "own"
// (its data cannot follow the shared copy's earlier steps; the pack says why) runs through walk.mjs on its own header
// copy instead. One line per step:
//   PASS|FAIL  GJ4 3/10 j_106  (11 PASS 0 FAIL 0 HELD, exit 0, 41 s)  assessment with its reasons
// then a total line; exit 0 only when the reset and every step pass (1 a step failed, 2 usage, 3 the copy or reset).
// Live AI off (AI_LIVE=off on the copy), no key, US$0.
// Usage, from anywhere:
//   node studio/tests/journeys/golden/run-gj.mjs GJ4 [out-dir]     out-dir defaults to studio/var/gj/GJ4
//   node studio/tests/journeys/golden/run-gj.mjs --list            each pack, its steps, passing or not
//   node studio/tests/journeys/golden/run-gj.mjs --nightly-ids     the walk ids of passing packs, for walks.yml
// Test: tests/check_gj_packs.ts. How to replay a recording: README.md beside this file.
import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = import.meta.dirname, JOURNEYS = dirname(HERE), TESTS = dirname(JOURNEYS), STUDIO = dirname(TESTS), PROTO = dirname(STUDIO);
export const PACKS_FILE = join(HERE, "gj-packs.json");
export const WALKS_CAP = 20;   // walks.yml refuses a dispatch of more than 20 journeys

export const loadPacks = (file = PACKS_FILE) => JSON.parse(readFileSync(file, "utf8"));
export const stepId = (s) => s.walk ?? s.check ?? s.pack;
export const KINDS = ["walk", "check", "pack"];
// A pack is an acceptance pack beside tests/ (studio/acceptance/<id>.test.ts), run on the shared copy like a walk.
export const stepFile = (s, tests = TESTS) => (s.walk ? join(tests, "journeys", `${s.walk}.ts`) : s.pack ? join(dirname(tests), "acceptance", `${s.pack}.test.ts`) : join(tests, `${s.check}.ts`));
/** The shared copy's database, as isolated.sh names it (xr_studio_<name>); a pack step is given it with the port. */
export const copyDb = (name) => `xr_studio_${name}`;

/** The header's copy line of a walk, as walk.mjs reads it: name, port and the KEY=VALUE settings. */
export function copyLine(text) {
  const head = text.split(/\r?\n/).filter((l) => l.startsWith("//")).join("\n");
  const m = head.match(/isolated\.sh\s+([a-z0-9_]+)\s+(\d+)\s+start((?:\s+(?:--ttl\s+\d+|[A-Z][A-Z0-9_]*=\S+))*)\s*&&/);
  if (!m) return null;
  const settings = m[3].trim().split(/\s+/).filter((w) => /^[A-Z][A-Z0-9_]*=/.test(w));
  return { name: m[1], port: m[2], settings };
}

/** Every problem with a packs object, as words; [] when it holds. Files are looked up under `tests`. */
export function packProblems(packs, tests = TESTS) {
  const out = [];
  if (!packs || typeof packs !== "object" || !packs.packs || typeof packs.packs !== "object") return ["no \"packs\" object"];
  const c = packs.copy ?? {};
  if (!/^[a-z0-9_]+$/.test(String(c.name ?? "")) || c.name === "demo") out.push(`copy.name "${c.name}": lower case letters, digits, _ (never demo)`);
  if (!Number.isInteger(c.portBase) || c.portBase < 1024 || c.portBase > 65000) out.push(`copy.portBase ${c.portBase}: a whole number, 1024-65000`);
  if (!Number.isInteger(c.ttl) || c.ttl < 1 || c.ttl > 480) out.push(`copy.ttl ${c.ttl}: whole minutes 1-480 (isolated.sh)`);
  for (const [gj, p] of Object.entries(packs.packs)) {
    const settingSeen = new Map();   // per pack: each pack has its own copy
    if (!/^GJ[1-9]\d*$/.test(gj)) out.push(`${gj}: a pack id is GJ<n>`);
    else if (copyOf(packs, gj).port === 4400) out.push(`${gj}: its copy port is 4400 (the demo); never walked there`);
    if (typeof p.passing !== "boolean") out.push(`${gj}: passing must be true or false`);
    if (p.passing && !/^[0-9a-f]{9,40}$/.test(String(p.passedOn ?? ""))) out.push(`${gj}: a passing pack names the commit it passed on (passedOn)`);
    if (!Array.isArray(p.steps) || !p.steps.length) { out.push(`${gj}: no steps`); continue; }
    const seen = new Set();
    p.steps.forEach((s, i) => {
      const where = `${gj} step ${i + 1}`;
      if (KINDS.filter((k) => s[k] !== undefined).length !== 1) { out.push(`${where}: exactly one of walk, check or pack`); return; }
      const id = stepId(s);
      if (s.walk && !/^j_[1-9]\d*$/.test(id)) out.push(`${where}: walk "${id}" is not j_<n>`);
      if (s.check && !/^check_[a-z0-9_]+$/.test(id)) out.push(`${where}: check "${id}" is not check_<name>`);
      if (s.pack !== undefined && !/^C\d+\.\d+(?:-[a-z0-9]+)*$/.test(String(id))) { out.push(`${where}: pack "${id}" is not C<n.n> or C<n.n>-<part> (acceptance/<id>.test.ts)`); return; }
      if (seen.has(id)) out.push(`${where}: ${id} twice in one pack`);
      seen.add(id);
      const f = stepFile(s, tests);
      if (!existsSync(f)) { const k = f.lastIndexOf(s.pack !== undefined ? "acceptance/" : "tests/"); out.push(`${where}: ${id} names a file that does not exist (${k < 0 ? f : f.slice(k)})`); return; }
      if (s.own !== undefined && (!s.walk || typeof s.own !== "string" || s.own.trim().length < 10)) out.push(`${where}: "own" (its own fresh copy) is for a walk only, with the reason in words`);
      if (s.walk) {
        const cl = copyLine(readFileSync(f, "utf8"));
        if (!cl) out.push(`${where}: ${id} has no isolated.sh start line in its header`);
        else if (cl.port === "4400") out.push(`${where}: ${id}'s own copy is on 4400 (the demo)`);
        else if (!s.own) for (const kv of cl.settings) {
          const [k, v] = [kv.slice(0, kv.indexOf("=")), kv.slice(kv.indexOf("=") + 1)];
          if (settingSeen.has(k) && settingSeen.get(k).v !== v) out.push(`${where}: ${id} sets ${k}=${v} but ${settingSeen.get(k).id} sets ${k}=${settingSeen.get(k).v} (one shared copy)`);
          else settingSeen.set(k, { v, id });
        }
      }
    });
  }
  const n = nightlyIds(packs).length;
  if (n > WALKS_CAP) out.push(`the nightly list has ${n} walks; walks.yml takes at most ${WALKS_CAP} a dispatch`);
  return out;
}

/** The copy a pack runs on: gj<n> on portBase + n (GJ4 → gj4 :4904), so two packs never share one. */
export const copyOf = (packs, gj) => { const n = Number(gj.slice(2)); return { name: `${packs.copy.name}${n}`, port: packs.copy.portBase + n, ttl: packs.copy.ttl }; };

/** The walk ids of every passing pack, in pack order, each once (checks run in ci, never in walks.yml). */
export const nightlyIds = (packs) => [...new Set(Object.values(packs.packs).filter((p) => p.passing === true).flatMap((p) => (p.steps ?? []).filter((s) => s.walk).map((s) => s.walk)))];

/** How one step runs (GJW-2): the arguments after the program, whether it gets the shared copy's environment, and
 *  WALK_BOARD ("1": record a step board, the file opens no browser). An "own" walk needs a fresh copy (the pack says why):
 *  walk.mjs starts and stops the walk's own header copy and records it the same way. A walk runs on the shared copy
 *  given its name and port; a pack on its port and database (acceptance/lib/m3.ts: argv[2] port, argv[3] database); a
 *  check on its own scratch database, with the caller's environment. A pack that opens screens through
 *  acceptance/lib/browser.ts never says "chromium" itself, so that import counts as a browser too. */
export function stepCommand(s, copy, text, dir) {
  const board = /\bchromium\b|lib\/browser(\.ts)?["']/.test(text) ? "0" : "1";
  if (s.own) return { args: [join(JOURNEYS, "walk.mjs"), stepFile(s), dir], shared: false, board };
  // A pack goes through pack-run.ts, which leaves once the pack's main() has set its exit code (see that file).
  const target = s.pack ? [join(HERE, "pack-run.ts"), stepFile(s), String(copy.port), copyDb(copy.name)] : [stepFile(s), ...(s.walk ? [copy.name, String(copy.port)] : [])];
  return { args: ["--tsconfig", join(STUDIO, "api", "tsconfig.json"), "--import", join(JOURNEYS, "record.ts"), ...target], shared: !!(s.walk || s.pack), board };
}

/** The settings the shared copy starts with: every walk's header settings, plus live AI off. */
export function copySettings(pack) {
  const all = new Map([["AI_LIVE", "off"]]);
  for (const s of pack.steps) if (s.walk && !s.own) for (const kv of copyLine(readFileSync(stepFile(s), "utf8"))?.settings ?? []) all.set(kv.slice(0, kv.indexOf("=")), kv.slice(kv.indexOf("=") + 1));
  return [...all].map(([k, v]) => `${k}=${v}`);
}

const countOf = (text, w) => text.split("\n").filter((l) => l.startsWith(`${w} `)).length;

async function run(gj, outArg) {
  const packs = loadPacks(), pack = packs.packs[gj];
  if (!pack) { console.error(`run-gj: no pack ${gj} (packs: ${Object.keys(packs.packs).join(", ")})`); return 2; }
  const problems = packProblems(packs);
  if (problems.length) { console.error(`run-gj: gj-packs.json does not hold:\n  ${problems.join("\n  ")}`); return 2; }
  const OUT = resolve(outArg ?? join(STUDIO, "var", "gj", gj));
  if (existsSync(OUT) && readdirSync(OUT).length && !existsSync(join(OUT, "gj.json"))) { console.error(`run-gj: ${OUT} is not empty and holds no earlier run (gj.json); give a new or empty folder`); return 2; }
  const sha = process.env.WALK_SHA || (spawnSync("git", ["rev-parse", "HEAD"], { cwd: STUDIO, encoding: "utf8" }).stdout ?? "").trim() || "unknown";
  rmSync(OUT, { recursive: true, force: true }); mkdirSync(OUT, { recursive: true });
  const { name, port, ttl } = copyOf(packs, gj), settings = copySettings(pack);
  // base: the caller's environment, for an own walk (fresh: only its header's settings) and a check (as ci runs it).
  const base = { ...process.env, PATH: `${join(STUDIO, "node_modules", ".bin")}:${process.env.PATH}` }, env = { ...base };
  // The settings also go into the environment: a walk that restarts its copy (j_37) keeps them (isolated.sh passes its
  // caller's environment to the server).
  for (const kv of settings) env[kv.slice(0, kv.indexOf("="))] = kv.slice(kv.indexOf("=") + 1);
  const log = [], say = (s) => { console.log(s); log.push(s); };
  const iso = (what, extra = []) => spawnSync("zsh", [join(STUDIO, "tools", "isolated.sh"), name, String(port), what, ...extra], { cwd: STUDIO, env, encoding: "utf8", timeout: 300_000 });
  const t0 = Date.now(), steps = [];
  let exit = 0, started = false, reset = null, child = null;
  // A Ctrl-C or kill still stops the copy (else it stays up for the pack's ttl and counts against the copy cap). The current
  // step is sent SIGTERM and not waited for: its recording may be cut short; only the copy's stop is sure.
  const onSignal = (sig) => { if (child) child.kill("SIGTERM"); if (started) iso("stop"); console.log(`run-gj: ${sig}; copy ${name} stopped`); process.exit(130); };
  process.once("SIGINT", onSignal); process.once("SIGTERM", onSignal);
  say(`${gj} ${pack.title}: ${pack.steps.length} steps on copy ${name} :${port} (${settings.join(" ")}) at ${sha.slice(0, 9)}`);
  try {
    const up = iso("start", ["--ttl", String(ttl), ...settings]);
    started = true;
    if (up.status !== 0) { say(`FAIL  ${gj} copy ${name} :${port} did not start (exit ${up.status})\n${(up.stdout + up.stderr).trim().split("\n").slice(-6).join("\n")}`); exit = 3; return exit; }
    const r = spawnSync("bash", [join(STUDIO, "tools", "demo-golden.sh"), String(port)], { cwd: STUDIO, env, encoding: "utf8", timeout: 20 * 60_000 });
    writeFileSync(join(OUT, "reset.log"), (r.stdout ?? "") + (r.stderr ?? ""));
    reset = { exit: r.status };
    say(`${r.status === 0 ? "PASS" : "FAIL"}  ${gj} 0/${pack.steps.length} reset  (demo-golden.sh ${port}, exit ${r.status})`);
    if (r.status !== 0) { say((r.stdout + r.stderr).trim().split("\n").slice(-4).join("\n")); exit = 3; return exit; }
    for (const [i, s] of pack.steps.entries()) {
      const id = stepId(s), file = stepFile(s), dir = join(OUT, `${String(i + 1).padStart(2, "0")}-${id}`), st = Date.now();
      mkdirSync(dir, { recursive: true });
      const text = readFileSync(file, "utf8");
      const { args, shared, board } = stepCommand(s, { name, port }, text, dir);
      const senv = { ...(shared ? env : base), WALK_OUT: dir, WALK_BOARD: board, WALK_SHA: sha };
      const out = [];
      const code = await new Promise((res) => {
        const c = spawn(s.own ? process.execPath : join(STUDIO, "node_modules", ".bin", "tsx"), args, { cwd: PROTO, env: senv, stdio: ["ignore", "pipe", "pipe"] });
        child = c;   // a Ctrl-C or kill of the runner stops the step too (GJW-2: a pack was left running after its copy stopped)
        let late = null;
        // An own walk gets 50 min, so walk.mjs's own 40-min limit (which stops its copy and saves the recording) acts first.
        const limit = s.own ? 50 : 40;
        const term = setTimeout(() => { out.push(`run-gj: ${limit} min limit; stopping the step\n`); /* Flaky-reason: a hard limit on a hung step, not a wait in a test */ c.kill("SIGTERM"); late = setTimeout(() => c.kill("SIGKILL"), 120_000); }, limit * 60_000);
        c.stdout.on("data", (d) => out.push(String(d)));
        c.stderr.on("data", (d) => out.push(String(d)));
        c.on("error", (e) => { clearTimeout(term); out.push(String(e)); res(127); });
        c.on("close", (cd, sig) => { child = null; clearTimeout(term); clearTimeout(late); res(cd ?? (sig === "SIGKILL" ? 137 : 124)); });
      });
      const text2 = out.join("");
      writeFileSync(join(dir, "step.log"), text2);
      const v = { n: i + 1, kind: s.walk ? "walk" : s.pack ? "pack" : "check", id, exit: code, pass: countOf(text2, "PASS"), fail: countOf(text2, "FAIL"), held: countOf(text2, "HELD"), seconds: Math.round((Date.now() - st) / 1000),
        failed: text2.split("\n").filter((l) => l.startsWith("FAIL ")).map((l) => l.slice(0, 400)),
        video: existsSync(join(dir, "video")) ? readdirSync(join(dir, "video")).length : 0 };
      // A step passes on exit 0 with no FAIL line and at least one PASS (a step that checked nothing is not a pass).
      v.ok = code === 0 && v.fail === 0 && v.pass > 0;
      steps.push(v);
      if (!v.ok) exit = 1;
      v.copy = s.own ? "own" : "shared";
      say(`${v.ok ? "PASS" : "FAIL"}  ${gj} ${i + 1}/${pack.steps.length} ${id}${s.own ? " [own copy]" : ""}  (${v.pass} PASS ${v.fail} FAIL ${v.held} HELD, exit ${code}, ${v.seconds} s, ${v.video} video)  ${s.what ?? ""}`);
      for (const l of v.failed.slice(0, 5)) say(`      ${l}`);
    }
    return exit;
  } catch (e) {
    say(`FAIL  ${gj}: ${e.message}`); exit = exit || 3; return exit;
  } finally {
    if (started) { const st = iso("stop"); say(`copy ${name} stop: ${st.status === null ? `no answer (${st.error?.message ?? st.signal})` : `exit ${st.status}`}`); }
    process.removeListener("SIGINT", onSignal); process.removeListener("SIGTERM", onSignal);
    const okSteps = steps.filter((s) => s.ok).length;
    say(`${exit === 0 ? "PASS" : "FAIL"}  ${gj} total: ${okSteps}/${pack.steps.length} steps pass, ${steps.reduce((a, s) => a + s.pass, 0)} PASS ${steps.reduce((a, s) => a + s.fail, 0)} FAIL, exit ${exit}, ${Math.round((Date.now() - t0) / 1000)} s → ${OUT}`);
    writeFileSync(join(OUT, "gj.json"), JSON.stringify({ journey: gj, title: pack.title, sha, copy: { name, port, settings }, reset, exit, steps, seconds: Math.round((Date.now() - t0) / 1000) }, null, 2) + "\n");
    writeFileSync(join(OUT, "gj.log"), log.join("\n") + "\n");
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const a = process.argv[2];
  if (a === "--nightly-ids") { console.log(nightlyIds(loadPacks()).join(" ")); process.exit(0); }
  if (a === "--list") {
    for (const [gj, p] of Object.entries(loadPacks().packs)) console.log(`${gj} ${p.passing ? "passing" : "not passing"}: ${p.steps.map(stepId).join(" ")}`);
    process.exit(0);
  }
  if (!a || !/^GJ[1-9]\d*$/.test(a)) { console.error("usage: node run-gj.mjs <GJ4> [out-dir] | --list | --nightly-ids"); process.exit(2); }
  process.exit(await run(a, process.argv[3]));
}
