// Scaffolding for the C9.1 checks: a saved "Draft with AI" run (draft and blind checker rounds) of exactly the IMM 5476
// 11-2025 over 2021 comparison, written into p2/runs as the guarded launcher would record it, and removed after. It is
// made for tests only (never a real answer, never committed); its three proposals: two quote their box's own caption, the
// third quotes words not on the form (P-170: Decide).
// The C9.1 result PR (3 Nov) committed the Mac paid runner's real saved run of this comparison; the checks prove the
// replay rules with their own runs (the saved result itself is acceptance/C9.1.test.ts), so they set the real ones aside
// in the copy's var folder while they run (setAsideReal) and put them back after (putBackReal); a folder a killed check
// of the same copy left is put back first. As tests/check_forms_c34_ai.ts. A check stopped while it waits on a child
// process (a stub pass, a copy restart) cannot run its exit handler, so the runs stay in var/c91-real-runs-<tag> until the
// next check of that copy starts, or `c91-saved-run.ts back <tag>` puts them back.
//   tsx --tsconfig studio/api/tsconfig.json studio/tests/fixtures/c91-saved-run.ts write|remove|aside|back [tag]
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { RUNS } from "../../api/src/rounds.ts";
import { impactContext, impactStep } from "../../api/src/impact-ai.ts";
import { C91, c91Jobs } from "../../tools/c91-impact-job.ts";
import { repoPath } from "../../engine/repo-paths.ts"; // clean-up stage 5: paths outside the studio through packages/repo-paths

const STUDIO = join(import.meta.dirname, "..", "..");
const { changed, part, rows } = c91Jobs();
export const step = impactStep(C91.printed, changed), ctx = impactContext(C91.printed, part);
const tSha = (t: string) => createHash("sha256").update(readFileSync(repoPath("prototype", "p2", "prompts", t))).digest("hex");
const caption = (dp: string) => rows.find((r) => r.dataPath === dp)!.caption;
/** Three changed boxes that have a printed caption (a box with none shows its data path, which is not on the form). */
const boxes = changed.filter((dp) => caption(dp) !== dp).slice(0, 3);
export const answer = { form_edition: C91.printed, canonical_fields: [{ id: "representative.family_name", meaning: "The representative's family name", value_type: "text" }, { id: "representative.email", meaning: "The representative's email address", value_type: "email" }, { id: "representative.membership_id", meaning: "The representative's membership ID", value_type: "text" }],
  entries: [[boxes[0], "representative.family_name", caption(boxes[0])], [boxes[1], "representative.email", caption(boxes[1])], [boxes[2], "representative.membership_id", "Words that are not on this form"]].map(([dp, fact, quote]) => ({ data_path: dp, outcome: "mapped", person: "representative", row: null, fact, transform: null, condition: null, confidence: "high", unresolved_reason: null, evidence_quote: quote })) };
export const runRecord = (isCheck: boolean, inputs: { file: string; sha256: string }[], out: unknown, cost = 0.2) => ({ caller: "live", contract_valid: true, raw_output: JSON.stringify(out),
  drafting_run: { status: "completed", usage: { cost_usd: cost }, attempts: [{ outcome: "completed" }], inputs: { official_files: inputs, combination: ctx.contextKey } }, launch_evidence: { template_sha256: tSha(isCheck ? step.check : step.template) } });
/** Named per check copy (its database name), so checks running side by side never remove each other's files. */
const TAG = (process.env.C91_FIXTURE_TAG ?? process.argv[3] ?? "c91").replace(/[^a-z0-9]/g, "").slice(0, 20) || "c91";
export const SAVED = [`${step.jobBase}-c91fixture-${TAG}-live-20261103t100100000z-c91fix.json`, `${step.jobBase}-check-c91fixture-${TAG}-live-20261103t100200000z-c91fix.json`];
export const writeSaved = () => { writeFileSync(join(RUNS, SAVED[0]), JSON.stringify(runRecord(false, ctx.inputs, answer))); writeFileSync(join(RUNS, SAVED[1]), JSON.stringify(runRecord(true, ctx.inputs, answer))); };
export const removeSaved = () => { for (const f of SAVED) rmSync(join(RUNS, f), { force: true }); };
/** A real live run of a C9.1 comparison, not one a check wrote (theirs are named c91fixture, c91check or c91api). */
const REAL = /^studio-fieldmap-impact-.+-live-\d{8}t\d{9}z-[a-z0-9]+\.json$/, MINE = /-c91(fixture|check|api)-|-c91(fix|chk|api)\.json$/;
const ASIDE = join(STUDIO, "var", `c91-real-runs-${TAG}`);
export const putBackReal = () => { if (!existsSync(ASIDE)) return; for (const f of readdirSync(ASIDE)) renameSync(join(ASIDE, f), join(RUNS, f)); rmSync(ASIDE, { recursive: true, force: true }); };
export const setAsideReal = () => { putBackReal(); mkdirSync(ASIDE, { recursive: true }); for (const f of readdirSync(RUNS).filter((x) => REAL.test(x) && !MINE.test(x))) renameSync(join(RUNS, f), join(ASIDE, f)); };

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const how: Record<string, () => void> = { write: writeSaved, remove: removeSaved, aside: setAsideReal, back: putBackReal };
  if (how[process.argv[2]]) how[process.argv[2]](); else { console.error("write | remove | aside | back"); process.exit(2); }
}
