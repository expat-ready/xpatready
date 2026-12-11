// GJW-1 (R1.80; P-999 (2)): the golden-journey packs (tests/journeys/golden/gj-packs.json) name files that exist, in a
// shape run-gj.mjs can replay on one shared copy, and the nightly walks.yml list is the passing packs' walks (at most 20).
// Each rule a pass and a fail: mutations of the packs (a missing walk, a missing check, a missing acceptance pack, port
// 4400, two kinds in one step, a step twice, two walks wanting different settings, more than 20 nightly walks) must each
// be refused. GJW-2: the GJ15 and GJ11 packs, and a pack step (an acceptance pack run on the shared copy).
// Also: the runner's usage and list modes, and the scorecard's pack column. No server, no copy, US$0.
// Run from prototype/:
//   tsx studio/tests/check_gj_packs.ts
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { loadPacks, packProblems, nightlyIds, copyLine, copySettings, copyOf, copyDb, stepFile, stepCommand, WALKS_CAP } from "./journeys/golden/run-gj.mjs";

const STUDIO = join(import.meta.dirname, "..");
const RUNNER = join(import.meta.dirname, "journeys/golden/run-gj.mjs");
let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 600)}` : ""}`); };
type Step = { walk?: string; check?: string; pack?: string; what?: string; own?: string };
type Packs = { copy: { name: string; portBase: number; ttl: number }; packs: Record<string, { title: string; passing: boolean; passedOn?: string; steps: Step[] }> };
const real = loadPacks() as Packs;
// The scorecard's path comes from the packs file (relative to the problem folder): written out here it would name the
// tests' own qa folder, and select-suites.mjs would read that as a use of every qa suite (a records change would run this).
const SCORECARD = join(STUDIO, "..", "..", (real.packs.GJ4 as unknown as { scorecard: string }).scorecard);
const clone = (): Packs => JSON.parse(JSON.stringify(real));
const refused = (name: string, p: Packs, words: RegExp) => { const pr = packProblems(p); ok(name, pr.some((w: string) => words.test(w)), pr); };

// G1 the real file holds.
const probs = packProblems(real);
ok(`G1 gj-packs.json holds: every step names a file that exists, one shared copy (${Object.keys(real.packs).join(", ")})`, probs.length === 0, probs);
ok("G2 GJ4 and GJ6 have packs, both passing, each naming the commit it passed on", ["GJ4", "GJ6"].every((g) => real.packs[g]?.passing === true && /^[0-9a-f]{9,40}$/.test(real.packs[g].passedOn ?? "")), Object.keys(real.packs));
ok("G3 GJ4's pack is the scorecard's ten walks in order", real.packs.GJ4?.steps.map((s) => s.walk ?? s.check).join(" ") === "j_26 j_29 j_106 j_37 j_42 j_53 j_54 j_56 j_61 j_72", real.packs.GJ4?.steps);
ok("G4 GJ6's pack is the scorecard's six steps in order", real.packs.GJ6?.steps.map((s) => s.walk ?? s.check).join(" ") === "check_fo7b_invoices j_58 j_96 j_111 check_fo7m_monthly_check check_fo7c2b_card_event", real.packs.GJ6?.steps);

// G5-G12 mutations, each refused.
{ const m = clone(); m.packs.GJ4.steps[2] = { walk: "j_9999" }; refused("G5 a pack naming a missing walk (j_9999) is refused", m, /j_9999 names a file that does not exist/); }
{ const m = clone(); m.packs.GJ6.steps[0] = { check: "check_no_such_suite" }; refused("G6 a pack naming a missing check is refused", m, /check_no_such_suite names a file that does not exist/); }
{ const m = clone(); m.copy.portBase = 4396; refused("G7 a pack whose copy lands on :4400 (the demo; GJ4 on 4396 + 4) is refused", m, /GJ4: its copy port is 4400/); }
{ const a = copyOf(real, "GJ4"), b = copyOf(real, "GJ6");
  ok(`G7b each pack has its own copy (GJ4 ${a.name} :${a.port}, GJ6 ${b.name} :${b.port}), never :4400`, a.name !== b.name && a.port !== b.port && a.port !== 4400 && b.port !== 4400, { a, b }); }
{ const m = clone(); m.packs.GJ4.steps[0] = { walk: "j_26", check: "check_fo7b_invoices" }; refused("G8 a step that is both a walk and a check is refused", m, /exactly one of walk, check or pack/); }
{ const m = clone(); m.packs.GJ11.steps[0] = { walk: "j_26", pack: "C7.6" }; refused("G8b a step that is both a walk and a pack is refused", m, /GJ11 step 1: exactly one of walk, check or pack/); }
{ const m = clone(); m.packs.GJ4.steps.push({ walk: "j_26" }); refused("G9 the same walk twice in one pack is refused", m, /j_26 twice/); }
{ const m = clone(); m.packs.GJ4.passing = true; delete m.packs.GJ4.passedOn; refused("G10 a passing pack without passedOn is refused", m, /passedOn/); }
{ const m = clone(); m.packs.GJ99 = { title: "x", passing: true, passedOn: "abcdef1234", steps: Array.from({ length: 30 }, (_, i) => ({ walk: `j_${[3, 4, 10, 13, 15, 19, 20, 21, 22, 23, 24, 27, 28, 30, 31, 32, 33, 34, 35, 36, 38, 39, 41, 43, 5, 6, 7, 8, 9, 11][i]}` })) };
  refused(`G11 a nightly list over ${WALKS_CAP} walks is refused`, m, /takes at most 20/); }
{ const m = clone(); m.packs.GJx = { title: "x", passing: false, steps: [{ walk: "j_26" }] }; refused("G12 a pack id that is not GJ<n> is refused", m, /GJ<n>/); }
{ const m = clone(); m.packs.GJ6.steps[0] = { check: "check_fo7b_invoices", own: "a check has its own scratch database already" } as Step; refused("G12b \"own\" on a check is refused", m, /for a walk only/); }
{ const m = clone(); (m.packs.GJ4.steps[9] as Step).own = ""; refused("G12c \"own\" without a reason is refused", m, /with the reason in words/); }
{ const own = Object.values(real.packs).flatMap((p) => p.steps).filter((s) => (s as Step).own);
  ok(`G12d each "own" walk says why it needs a fresh copy (${own.map((s) => s.walk).join(", ")})`, own.length > 0 && own.every((s) => s.walk && ((s as Step).own ?? "").length >= 10), own); }
// G20-G23 GJW-2: the GJ15 and GJ11 packs, and the pack kind (an acceptance pack on the shared copy).
ok("G20 GJ15's pack is j_22 (the hold, cancel and the data download, the zip opened) then j_97 (the audit chain verifies)", real.packs.GJ15?.steps.map((s) => s.walk ?? s.check ?? s.pack).join(" ") === "j_22 j_97", real.packs.GJ15?.steps);
ok("G21 GJ11's pack is acceptance packs only, the form filled, validated copy read, reviewed, Ready to file by screens", real.packs.GJ11?.steps.map((s) => s.pack).join(" ") === "C7.1-application-type C7.2 C7.6 C8.3 C7.10-screen", real.packs.GJ11?.steps);
{ const m = clone(); m.packs.GJ11.steps[1] = { pack: "C7.99" }; refused("G22 a pack naming a missing acceptance pack (C7.99) is refused, with its acceptance/ path", m, /C7\.99 names a file that does not exist \(acceptance\/C7\.99\.test\.ts\)/); }
{ const m = clone(); m.packs.GJ11.steps[1] = { pack: "../tests/check_fill_duty" }; const pr = packProblems(m);
  ok("G22b a pack id that is not C<n.n>[-part] is refused, with that one problem only (no file looked up for it)", pr.length === 1 && /is not C<n\.n>/.test(pr[0]), pr); }
{ const m = clone(); m.packs.GJ11.steps[1] = { pack: "C7.2", own: "a pack never gets its own copy here" } as Step; refused("G22c \"own\" on a pack is refused", m, /for a walk only/); }
{ const c = copyOf(real, "GJ11"), p = stepCommand({ pack: "C7.6" }, c, "", "/x"), w = stepCommand({ walk: "j_22" }, c, "", "/x"), k = stepCommand({ check: "check_fill_duty" }, c, "", "/x");
  ok(`G23 a pack step runs studio/acceptance/<id>.test.ts on the shared copy (its environment) with the copy's port then database (GJ11: ${c.name} :${c.port}, ${copyDb(c.name)}); a walk gets name then port; a check neither, nor the shared environment`,
    p.shared === true && p.args.at(-4)?.endsWith("journeys/golden/pack-run.ts") && p.args.at(-3)?.endsWith("studio/acceptance/C7.6.test.ts") && p.args.slice(-2).join(" ") === "4911 xr_studio_gj11"
    && w.shared === true && w.args.slice(-2).join(" ") === "gj11 4911" && k.shared === false && k.args.at(-1)?.endsWith("tests/check_fill_duty.ts"), { p, w, k }); }
// G23d pack-run.ts leaves with the exit code a pack's main() set, even when something keeps the loop alive (record.ts's
// board browser did, and GJ11 try 1 hung); a stand-in pack in a scratch acceptance/ folder, no server.
{ const t = mkdtempSync(join(tmpdir(), "gjpackrun-")); mkdirSync(join(t, "acceptance")); writeFileSync(join(t, "package.json"), '{"type":"module"}\n');   // an ES module, as studio's own packs are
  writeFileSync(join(t, "acceptance", "C9.9.test.ts"), "console.log(`PASS  argv ${process.argv[2]} ${process.argv[3]}`);\nawait 0; process.exitCode = 3; setInterval(() => {}, 1e9);\n");
  const x = spawnSync(join(STUDIO, "node_modules", ".bin", "tsx"), [join(import.meta.dirname, "journeys/golden/pack-run.ts"), join(t, "acceptance", "C9.9.test.ts"), "4911", "xr_studio_gj11"], { encoding: "utf8", timeout: 60_000 });
  rmSync(t, { recursive: true, force: true });
  ok("G23d pack-run.ts runs the pack with its port and database and leaves with the exit code it set (3), though a timer keeps the loop alive", x.status === 3 && /PASS {2}argv 4911 xr_studio_gj11/.test(x.stdout), { status: x.status, signal: x.signal, out: (x.stdout + x.stderr).slice(0, 300) }); }
{ const m = clone(); m.packs.GJ11.passing = true; m.packs.GJ11.passedOn = "abcdef1234"; const n = nightlyIds(m);
  ok("G23b a passing pack's acceptance packs never join the nightly walks list (walks only)", n.length > 0 && !n.some((i: string) => /^C/.test(i)), n); }
{ const a = stepCommand({ pack: "C7.10-screen" }, copyOf(real, "GJ11"), `import { walker } from "./lib/browser.ts";`, "/x").board, b = stepCommand({ pack: "C7.6" }, copyOf(real, "GJ11"), `import { call } from "./lib/m3.ts";`, "/x").board;
  ok("G23c a pack that opens screens through acceptance/lib/browser.ts is recorded as screens (WALK_BOARD 0), an API pack as a step board (1)", a === "0" && b === "1", { a, b }); }
{ const m = clone(); m.packs.GJ11.steps[1] = { pack: "C7.1--x" }; refused("G22d a pack id with a doubled hyphen (C7.1--x) is refused", m, /is not C<n\.n>/); }

// G13 two walks whose headers want different settings on the one copy: read from a made-up header.
{ const a = copyLine("// zsh studio/tools/isolated.sh a 4999 start --ttl 30 PLATFORM_IDENTITY=local X_POLL=5 && trap"), b = copyLine("// no copy here");
  ok("G13 copyLine reads name, port and settings from a header, and null when there is no isolated.sh line", a?.name === "a" && a.port === "4999" && a.settings.join(" ") === "PLATFORM_IDENTITY=local X_POLL=5" && b === null, { a, b }); }

// G13b two shared walks of one pack wanting different settings are refused; the same in two packs (two copies), or on
// an own walk, is not. A scratch tests folder with made-up headers.
{ const t = mkdtempSync(join(tmpdir(), "gjpacks-")); mkdirSync(join(t, "journeys"));
  const hdr = (n: number, kv: string) => `// zsh studio/tools/isolated.sh j${n} 49${n} start --ttl 30 ${kv} && trap 'x' EXIT\n`;
  writeFileSync(join(t, "journeys", "j_91.ts"), hdr(91, "X_MODE=a")); writeFileSync(join(t, "journeys", "j_92.ts"), hdr(92, "X_MODE=b"));
  const mk = (packsObj: Packs["packs"]): Packs => ({ copy: real.copy, packs: packsObj });
  const one = packProblems(mk({ GJ1: { title: "x", passing: false, steps: [{ walk: "j_91" }, { walk: "j_92" }] } }), t);
  const two = packProblems(mk({ GJ1: { title: "x", passing: false, steps: [{ walk: "j_91" }] }, GJ2: { title: "y", passing: false, steps: [{ walk: "j_92" }] } }), t);
  const own = packProblems(mk({ GJ1: { title: "x", passing: false, steps: [{ walk: "j_91" }, { walk: "j_92", own: "wants its own setting here" } as Step] } }), t);
  rmSync(t, { recursive: true, force: true });
  ok("G13b two shared walks of one pack wanting X_MODE=a and X_MODE=b are refused; in two packs, or with one own, they are not", one.some((w: string) => /sets X_MODE=b but j_91 sets X_MODE=a/.test(w)) && two.length === 0 && own.length === 0, { one, two, own }); }
// G14 nightly ids: passing packs only, walks only, each once.
{ const n = nightlyIds(real), m = clone(); m.packs.GJ6.passing = false;
  ok(`G14 nightly ids are the passing packs' walks, no checks (${n.length}: ${n.join(" ")}), and a pack set to not passing leaves the list`,
    n.length > 0 && n.length <= WALKS_CAP && n.every((i: string) => /^j_\d+$/.test(i)) && new Set(n).size === n.length && !nightlyIds(m).includes("j_58") && nightlyIds(m).includes("j_26"), n); }
// G15 the shared copy keeps live AI off and every walk's settings.
{ const s = copySettings(real.packs.GJ4) as string[];
  ok("G15 GJ4's shared copy starts with AI_LIVE=off and the shared walks' settings (PLATFORM_IDENTITY=local, PLATFORM_SAMPLE_SEED=on), not an own-copy walk's (j_72's PROSPECT_WON_POLL_MS)", s.includes("AI_LIVE=off") && s.includes("PLATFORM_IDENTITY=local") && s.includes("PLATFORM_SAMPLE_SEED=on") && !s.some((kv) => kv.startsWith("PROSPECT_WON_POLL_MS=")), s); }

// G16-G18 the runner's modes (no copy started).
const r = (args: string[]) => spawnSync("node", [RUNNER, ...args], { encoding: "utf8" });
{ const x = r(["--nightly-ids"]); ok("G16 run-gj.mjs --nightly-ids prints the nightly list", x.status === 0 && x.stdout.trim() === nightlyIds(real).join(" "), x.stdout + x.stderr); }
{ const x = r(["GJ404"]); ok("G17 run-gj.mjs on a journey with no pack exits 2 and starts nothing", x.status === 2 && /no pack GJ404/.test(x.stderr), x.stdout + x.stderr); }
{ const x = r(["rm -rf"]); ok("G18 run-gj.mjs refuses an argument that is not GJ<n> (exit 2)", x.status === 2 && /usage/.test(x.stderr), x.stderr); }

// G19 the scorecard has a pack column naming the pack of each passing journey.
{ const sc = readFileSync(SCORECARD, "utf8");
  const head = sc.split("\n").find((l) => l.startsWith("| # |")) ?? "";
  const rows = Object.entries(real.packs).filter(([, p]) => p.passing).map(([g]) => sc.split("\n").find((l) => l.startsWith(`| ${g} |`)) ?? "");
  ok("G19 the scorecard's table has a Pack column and each passing journey's row names gj-packs.json", /\| Pack \|/.test(head) && rows.every((l) => /gj-packs\.json/.test(l)), { head, rows }); }

console.log(`\n${pass} PASS, ${fail} FAIL`);
process.exit(fail ? 1 : 0);
