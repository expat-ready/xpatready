// STRIPE-PROOF-TEST-MODE: "NOT PROVEN ON STRIPE YET" goes only where a Stripe test-mode run proved the call. Each adapter
// call that tests/journeys/stripe-proof.ts proves (PROOF_CALLS) is either still named on its file's
// "// NOT PROVEN ON STRIPE YET: a, b, …" line, or a committed run record (evidence/stripe-proof/*.json, written by the keyed
// walk with --record) shows that call's step PASS in test mode with Stripe ids. Also: the walk with no key holds every step
// and calls nothing. Every rule has a pass and a fail case. No server, no network, US$0.
//   tsx studio/tests/check_stripe_proof_lines.ts
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { PROOF_CALLS, STEPS, runProof, type ProofRecord, type Step } from "./journeys/stripe-proof.ts";

const STUDIO = join(dirname(fileURLToPath(import.meta.url)), "..");
const RECORDS = join(STUDIO, "evidence", "stripe-proof");
let failed = 0, passed = 0;
const ok = (name: string, cond: boolean, why = "") => { if (cond) { passed++; console.log(`PASS ${name}`); } else { failed++; console.log(`FAIL ${name}${why ? `: ${why}` : ""}`); } };

const MARK = /^\s*\/\/ NOT PROVEN ON STRIPE YET: (.+)$/m;
/** The calls a file still names as not proven ([] when it has no line). */
export const notProven = (src: string) => (MARK.exec(src)?.[1] ?? "").split(",").map((s) => s.trim()).filter(Boolean);
/** The steps a run record proves: test mode, PASS, with at least one Stripe id (acct_, pi_, sub_ …). */
export function provenSteps(records: ProofRecord[]): Set<Step> {
  const out = new Set<Step>();
  for (const r of records) if (r.mode === "test") for (const s of r.steps) if (s.verdict === "PASS" && Object.values(s.ids).some((v) => /^[a-z_]+_[A-Za-z0-9]{6,}$/.test(v))) out.add(s.step);
  return out;
}
/** Each call removed from its line with no proving record; and each name on a line that is no call of that file. */
export function problems(read: (file: string) => string, records: ProofRecord[]): string[] {
  const proven = provenSteps(records), out: string[] = [];
  for (const c of PROOF_CALLS) {
    const src = read(c.file);
    if (!new RegExp(`\\b(async\\s+)?${c.call}\\s*\\(`).test(src)) out.push(`${c.file}: no call ${c.call}`);
    if (!notProven(src).includes(c.call) && !proven.has(c.step)) out.push(`${c.file}: ${c.call} left the NOT PROVEN line with no PASS record for ${c.step}`);
  }
  for (const f of new Set(PROOF_CALLS.map((c) => c.file))) for (const n of notProven(read(f))) if (!PROOF_CALLS.some((c) => c.file === f && c.call === n)) out.push(`${f}: ${n} on the NOT PROVEN line is no call the walk proves`);
  return out;
}

const read = (f: string) => readFileSync(join(STUDIO, f), "utf8");
const records: ProofRecord[] = existsSync(RECORDS) ? readdirSync(RECORDS).filter((f) => f.endsWith(".json")).map((f) => JSON.parse(readFileSync(join(RECORDS, f), "utf8"))) : [];

// L1: the shipped files and records.
const now = problems(read, records);
ok(`L1 pass: every proved call is named on its NOT PROVEN line or has a PASS record (${records.length} records)`, now.length === 0, now.join("; "));

// L2: removing a call with no record fails; with a PASS record it passes; a FAIL, HELD or live record is no proof.
const rail = "api/src/client-money/card/stripe-rail.ts";
const without = (call: string) => (f: string) => (f === rail ? read(f).replace(new RegExp(`(NOT PROVEN ON STRIPE YET: .*?)\\b${call}\\b,? ?`), "$1") : read(f));
const rec = (verdict: "PASS" | "FAIL" | "HELD", mode = "test", ids: Record<string, string> = { payment_intent: "pi_3Q0abcdefXYZ" }): ProofRecord =>
  ({ mode: mode as "test", ranAt: "2026-12-14T00:00:00Z", commit: null, steps: [{ step: "C4", verdict, ids, lines: [] }] });
ok("L2 fail: refund removed from the line, no record", problems(without("refund"), []).some((p) => p.includes("refund left")));
ok("L2 pass: refund removed, a test-mode PASS record for C4", !problems(without("refund"), [rec("PASS")]).some((p) => p.includes("refund left")));
ok("L2 fail: a FAIL record is no proof", problems(without("refund"), [rec("FAIL")]).some((p) => p.includes("refund left")));
ok("L2 fail: a HELD record is no proof", problems(without("refund"), [rec("HELD")]).some((p) => p.includes("refund left")));
ok("L2 fail: a record not in test mode is no proof", problems(without("refund"), [rec("PASS", "live")]).some((p) => p.includes("refund left")));
ok("L2 fail: a PASS with no Stripe id is no proof", problems(without("refund"), [rec("PASS", "test", {})]).some((p) => p.includes("refund left")));
ok("L2 fail: a C4 record does not prove C1's createAccount", problems(without("createAccount"), [rec("PASS")]).some((p) => p.includes("createAccount left")));

// L3: a name on the line that is no call of the file, and a call the file lost, are both caught.
ok("L3 fail: an unknown name on the line", problems((f) => (f === rail ? read(f).replace("NOT PROVEN ON STRIPE YET: ", "NOT PROVEN ON STRIPE YET: payOut, ") : read(f)), []).some((p) => p.includes("payOut")));
ok("L3 fail: a call the file no longer has", problems((f) => (f === rail ? read(f).replace(/async refund\(/, "async refundIt(") : read(f)), []).some((p) => p.includes("no call refund")));
ok("L3 pass: every step of the walk is a known step", PROOF_CALLS.every((c) => (STEPS as readonly string[]).includes(c.step)));

// L4: no key → every step HELD, nothing called (fetch would throw).
const realFetch = globalThis.fetch; let called = 0;
globalThis.fetch = (() => { called++; throw new Error("no network in this check"); }) as typeof fetch;
const quiet = () => undefined;
const held = await runProof({}, quiet);
const notTest = await runProof({ STRIPE_PROOF_KEYED: "1", PLATFORM_STRIPE_SECRET_KEY: "sk_live_abcdefgh12345678", J57_STRIPE_ACCOUNT: "acct_1Test" }, quiet);
const noAcct = await runProof({ STRIPE_PROOF_KEYED: "1", PLATFORM_STRIPE_SECRET_KEY: "sk_test_abcdefgh12345678" }, quiet);
globalThis.fetch = realFetch;
ok("L4 pass: no key → every step HELD", held.steps.length === STEPS.length && held.steps.every((s) => s.verdict === "HELD"));
ok("L4 fail: a live key → every step HELD, refused in words", notTest.steps.every((s) => s.verdict === "HELD" && /live key is refused/.test(s.lines[0])));
ok("L4 fail: no connected account → every step HELD", noAcct.steps.every((s) => s.verdict === "HELD" && /J57_STRIPE_ACCOUNT/.test(s.lines[0])));
ok("L4 pass: nothing reached the network", called === 0);

console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
