// STRIPE-PROOF-TEST-MODE: "NOT PROVEN ON STRIPE YET" goes only where a Stripe test-mode run proved the call. Each adapter
// call that tests/journeys/stripe-proof.ts proves (PROOF_CALLS) is either still named on its file's
// "// NOT PROVEN ON STRIPE YET: a, b, …" line, or a committed run record (evidence/stripe-proof/*.json, written by the keyed
// walk with --record) shows that call's step PASS in test mode with the step's own Stripe ids, from a clean run on a commit
// that is an ancestor of HEAD, and the adapter file is unchanged since that commit apart from its marker line (break M1).
// The marker is one `//` line before the file's first import (break m3); a call is a method declaration (break m2). Also: the walk with no key holds every step
// and calls nothing. Every rule has a pass and a fail case. No server, no network, US$0.
//   tsx studio/tests/check_stripe_proof_lines.ts
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { KEPT_UNPROVEN, PROOF_CALLS, STEPS, STEP_IDS, runProof, type ProofRecord, type Step } from "./journeys/stripe-proof.ts";

const STUDIO = join(dirname(fileURLToPath(import.meta.url)), "..");
const RECORDS = join(STUDIO, "evidence", "stripe-proof");
let failed = 0, passed = 0;
const ok = (name: string, cond: boolean, why = "") => { if (cond) { passed++; console.log(`PASS ${name}`); } else { failed++; console.log(`FAIL ${name}${why ? `: ${why}` : ""}`); } };

const MARK_LINE = /^\/\/ NOT PROVEN ON STRIPE YET: (.+)$/;
/** The calls a file still names as not proven ([] when it has no line); null when the marker is malformed: more than one,
 *  or not a `//` line before the first import. */
export function notProven(src: string): string[] | null {
  const lines = src.split("\n"), at = lines.map((l, i) => (l.includes("NOT PROVEN ON STRIPE YET") ? i : -1)).filter((i) => i >= 0);
  if (at.length === 0) return [];
  const firstImport = lines.findIndex((l) => /^import\b/.test(l)), m = MARK_LINE.exec(lines[at[0]]);
  if (at.length > 1 || !m || (firstImport >= 0 && at[0] > firstImport)) return null;
  return m[1].split(",").map((x) => x.trim()).filter(Boolean);
}
const withoutMarker = (src: string) => src.split("\n").filter((l) => !l.includes("NOT PROVEN ON STRIPE YET")).join("\n");
/** What the guard asks of git: is a commit in HEAD's history, and a file's text at a commit (null: none). */
export type History = { isAncestor(commit: string): boolean; fileAt(commit: string, file: string): string | null };
const WALK = "tests/journeys/stripe-proof.ts";
const STEP_OK = (r: ProofRecord, step: Step) => {
  const s = r.steps.find((x) => x.step === step && x.verdict === "PASS");
  if (!s || step === "K") return false;
  return Object.entries(STEP_IDS[step]).every(([k, prefix]) => typeof s.ids[k] === "string" && new RegExp(`^${prefix}[A-Za-z0-9_]{6,}$`).test(s.ids[k]));
};
/** The records that prove a call: test mode, a clean run on an ancestor commit, its step PASS with the step's ids, and the
 *  call's file the same at that commit as now, its marker line aside. */
export function proves(records: ProofRecord[], call: { file: string; step: Step }, src: string, h: History): boolean {
  return records.some((r) => r.mode === "test" && r.dirty === false && typeof r.commit === "string" && /^[0-9a-f]{40}$/.test(r.commit) && STEP_OK(r, call.step)
    && h.isAncestor(r.commit) && (() => { const then = h.fileAt(r.commit!, call.file); return then !== null && withoutMarker(then) === withoutMarker(src); })()
    // Review round 2 Nit 1: the walk that made the record is the walk on this branch (a weakened walk proves nothing).
    && (() => { const then = h.fileAt(r.commit!, WALK); return then !== null && then === read(WALK); })());
}
/** Each call removed from its line with no proving record; each name on a line that is no call of that file. */
export function problems(read: (file: string) => string, records: ProofRecord[], h: History): string[] {
  const out: string[] = [];
  for (const f of new Set(PROOF_CALLS.map((c) => c.file))) {
    const src = read(f), listed = notProven(src);
    if (listed === null) { out.push(`${f}: the NOT PROVEN line is malformed (one \`//\` line before the first import)`); continue; }
    for (const n of listed) if (!PROOF_CALLS.some((c) => c.file === f && c.call === n) && !KEPT_UNPROVEN.some((c) => c.file === f && c.call === n)) out.push(`${f}: ${n} on the NOT PROVEN line is no call the walk proves`);
    for (const k of KEPT_UNPROVEN.filter((x) => x.file === f)) if (!listed.includes(k.call)) out.push(`${f}: ${k.call} left the NOT PROVEN line, but the walk cannot prove it (${k.why})`);
    for (const c of PROOF_CALLS.filter((x) => x.file === f)) {
      if (!new RegExp(`^[ \\t]+(async[ \\t]+)?${c.call}[ \\t]*\\(`, "m").test(src)) out.push(`${f}: no call ${c.call}`);
      if (!listed.includes(c.call) && !proves(records, c, src, h)) out.push(`${f}: ${c.call} left the NOT PROVEN line with no PASS record for ${c.step}`);
    }
  }
  return out;
}

const git = (...a: string[]) => execFileSync("git", a, { cwd: STUDIO, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
const gitHistory: History = {
  isAncestor: (c) => { try { git("merge-base", "--is-ancestor", c, "HEAD"); return true; } catch { return false; } },
  fileAt: (c, f) => { try { return git("show", `${c}:./${f}`); } catch { return null; } },
};
const read = (f: string) => readFileSync(join(STUDIO, f), "utf8");
const records: ProofRecord[] = existsSync(RECORDS) ? readdirSync(RECORDS).filter((f) => f.endsWith(".json")).map((f) => JSON.parse(readFileSync(join(RECORDS, f), "utf8"))) : [];

// L1: the shipped files and records.
// L0 (review round 1, Nit 2): the walk's call list cannot shrink unseen: every Stripe call of the three adapters is pinned here.
const PINNED = ["stripe-rail.ts:createAccount", "stripe-rail.ts:accountLink", "stripe-rail.ts:readAccount", "stripe-rail.ts:createHostedPayment",
  "stripe-rail.ts:expireOtherHostedPayments", "stripe-rail.ts:readPaymentIntent", "stripe-rail.ts:listSucceededIntents", "stripe-rail.ts:refund", "stripe-rail.ts:readDispute", "stripe-rail.ts:readRefund", "stripe-rail.ts:verifyEvent",
  "stripe-plan-change.ts:current", "stripe-plan-change.ts:preview", "stripe-plan-change.ts:changeNow", "stripe-plan-change.ts:scheduleAtRenewal", "stripe-plan-change.ts:releaseSchedule",
  "stripe.ts:useCardAndResume", "stripe.ts:subscription"];
const have = [...PROOF_CALLS, ...KEPT_UNPROVEN].map((c) => `${c.file.replace(/^.*\//, "")}:${c.call}`).sort();
ok("L0 pass: the walk proves or keeps exactly the 18 pinned calls", JSON.stringify(have) === JSON.stringify([...PINNED].sort()), have.join(", "));

const now = problems(read, records, gitHistory);
ok(`L1 pass: every proved call is named on its NOT PROVEN line or has a PASS record (${records.length} records)`, now.length === 0, now.join("; "));

// L2: removing a call needs a clean test-mode PASS record of its step, with its ids, on an ancestor commit, the file
// unchanged since but for the marker; each missing piece is no proof (break M1). A planted history: commit H is HEAD's.
const rail = "api/src/client-money/card/stripe-rail.ts", H = "a".repeat(40), OLD = "b".repeat(40);
const without = (call: string) => (f: string) => (f === rail ? read(f).replace(new RegExp(`(NOT PROVEN ON STRIPE YET: .*?)\\b${call}\\b,? ?`), "$1") : read(f));
const hist = (fileAt: (c: string, f: string) => string | null = (_c, f) => read(f)): History => ({ isAncestor: (c) => c === H || c === OLD, fileAt });
type StepRec = ProofRecord["steps"][number];
const rec = (o: Partial<ProofRecord> = {}, st: Partial<StepRec> = {}): ProofRecord =>
  ({ mode: "test", ranAt: "2026-12-14T00:00:00Z", commit: H, dirty: false, steps: [{ step: "C4", verdict: "PASS", ids: { refund: "re_3Q0abcdefXYZ" }, lines: [], ...st }], ...o });
const left = (call: string, recs: ProofRecord[], h = hist()) => problems(without(call), recs, h).some((p) => p.includes(`${call} left`));
ok("L2 fail: refund removed from the line, no record", left("refund", []));
ok("L2 pass: refund removed, a clean test-mode PASS record for C4 with its re_ id on HEAD", !left("refund", [rec()]));
ok("L2 fail: a FAIL record is no proof", left("refund", [rec({}, { verdict: "FAIL" })]));
ok("L2 fail: a HELD record is no proof", left("refund", [rec({}, { verdict: "HELD" })]));
ok("L2 fail: a record not in test mode is no proof", left("refund", [rec({ mode: "live" as "test" })]));
ok("L2 fail: a forged id (not re_) is no proof (break M1)", left("refund", [rec({}, { ids: { a: "my_forged_proof_abcdef" } })]));
ok("L2 fail: no commit is no proof (break M1)", left("refund", [rec({ commit: null })]));
ok("L2 fail: a commit not in HEAD's history is no proof (break M1)", left("refund", [rec({ commit: "c".repeat(40) })]));
ok("L2 fail: a dirty run is no proof", left("refund", [rec({ dirty: true })]));
ok("L2 fail: the adapter changed since the record's commit (break M1)", left("refund", [rec({ commit: OLD })], hist((c, f) => (c === OLD ? read(f).replace("async refund(", "async refund (") : read(f)))));
ok("L2 pass: only the marker line changed since the record's commit", !left("refund", [rec({ commit: OLD })], hist((c, f) => (c === OLD ? read(f) : without("refund")(f)))));
ok("L2 fail: the walk changed since the record's commit (review round 2 Nit 1)", left("refund", [rec()], hist((_c, f) => (f === WALK ? read(f).replace("must(again.id === r.id", "must(true") : read(f)))));
ok("L2 fail: a C4 record does not prove C1's createAccount", left("createAccount", [rec()]));

// L3: a name on the line that is no call of the file, and a call the file lost, are both caught.
const planted = (edit: (s: string) => string) => problems((f) => (f === rail ? edit(read(f)) : read(f)), [], hist());
ok("L3 fail: an unknown name on the line", planted((s) => s.replace("NOT PROVEN ON STRIPE YET: ", "NOT PROVEN ON STRIPE YET: payOut, ")).some((p) => p.includes("payOut")));
ok("L3 fail: a call the file no longer has, a comment naming it aside (break m2)", planted((s) => s.replace(/async refund\(/, "// refund(\n  async refundIt(")).some((p) => p.includes("no call refund")));
ok("L3 fail: a second marker line (break m3)", planted((s) => s + "\n// NOT PROVEN ON STRIPE YET: payOut\n").some((p) => p.includes("malformed")));
ok("L3 fail: the marker moved into a string after the imports (break m3)", planted((s) => { const l = s.split("\n"), i = l.findIndex((x) => x.includes("NOT PROVEN ON STRIPE YET")); const [m] = l.splice(i, 1); return l.join("\n") + `\nconst x = \`\n${m}\n\`;\n`; }).some((p) => p.includes("malformed")));
ok("L3 fail: verifyEvent removed even with a PASS record for C5 (review round 1, I-1)", problems((f) => (f === rail ? read(f).replace(", verifyEvent", "") : read(f)), [rec({}, { step: "C5", ids: { paid_event: "evt_1abcdefg", refund_event: "evt_2abcdefg" } })], hist()).some((p) => p.includes("verifyEvent left")));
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
