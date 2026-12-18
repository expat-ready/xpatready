Title: screens: CL-L (R1.80) — one display-name helper for a case's client, person and filing; forms and submission use it (QA-412, QA-1114 part)

No migration, no shared contract, no schema, money or permission change. Bug cluster L (brief CL-L, Lead 21 refresh 18 Dec 21:04 IST).

## Explainer
What changed: there is now one place that decides how a screen names a case's client, a person and a filing: `web/src/lib/display-name.ts`. A person is named by the name the case holds for them (on a demo case, their Sample name, e.g. Priya Raman); the simulated persona's name ("Client A") belongs only to the person picker; when there is no name anywhere, the plain words "the unnamed person".
1. Prepare application (forms.tsx): "Add a form to <name>'s filing" names each filing through the helper. Before, its last fallback was "this" ("Add a form to this's filing", QA-412).
2. Record the submission (submission.tsx): the "Opens once every filing is Ready to file" line, each filing's legend in the Record dialog, the fee-receipt upload label, its toast and the correction dialog name the filing through the helper. Before, the fallback was "A person" (QA-412). A name at the start of a sentence or a legend reads "The unnamed person's filing" when there is no name.
3. `clientDisplayName` is ready for the case page (QA-1114's own lines); the case page is not edited in this PR (see "Waits for the case page" below).

Why: bug cluster L's root cause is that there was no single display-name helper; each page had its own fallback. QA-412's visible words were already fixed on main by MINOR-BATCH-B (`filingWho` in `runtime/minor-batch-b.ts`, which still read "this" / "A person" as fallbacks); this PR moves both screens to the shared helper and removes those fallbacks.

What could break: a screen that still imports `filingWho` (none on main besides forms and submission; `check_minor_batch_b.ts` still tests `filingWho` itself, which is kept unchanged). The WIRED line of `check_minor_batch_b.ts` that grepped for `filingWho(f, "A person")` now looks for `filingDisplayName(f)` (one line, needed by this change).

## What and why
Duplicate check: searched open PRs (title, branch and body for CL-L, cluster-l, QA-412, QA-1114, display-name), branches `claude/bug-cluster-l*`, `BACKLOG*.md`, `qa/BUGS.md` and main's code (`filingWho`, `whoOf`, `PEOPLE.find`) at origin/main ec1e19bec36a, 18 Dec ~22:20 IST: no branch and no open PR for this cluster; other PRs only mention QA-1114. UI-9's draft (`claude/ui-shell-c-ui9-wiring-draft`) also edits `submission.tsx`: this PR changes its name lines only.

Re-check on main ec1e19bec36a first (isolated copy, configured checkpoint):
* QA-412: `tests/qa/check_qa412_cofiled_sponsor_name.cjs` 6/6 pass on main (fixed by MINOR-BATCH-B); the fallbacks "this" and "A person" were still in the code.
* QA-1114: Prepare application and Submission to IRCC on C-2026-00001 already name Priya Raman, Meera Raman, Kiran Raman and Arjun Nair. The remaining wrong names are on the case page only (`runtime/cases.tsx`, the client card and the next step: "Client A answers on their phone…", "Hand to Client A (simulated)") and in the client's passport given name "CLIENTA" (sample answers, not a screen's naming).

Plan, as built: `web/src/lib/display-name.ts` (`NO_NAME`, `personDisplayName`, `clientDisplayName`, `filingDisplayName`, `atStart`); `web/src/runtime/forms.tsx` and `web/src/runtime/submission.tsx` import it (name lines only); `tests/check_cluster_l_display_name.ts` (new); `tests/check_minor_batch_b.ts` WIRED line; `web/src/MODULE.rows/CL-L.md`.

Docs read: none (no new library API; Playwright and @axe-core/playwright used as in `check_minor_batch_r2_browser.ts`).

## Waits for the case page (runtime/cases.tsx, after UI-9 merges)
Patch note, not applied here (the case page belongs to other lanes tonight). Corrected after review round 1 (I-1): the case page's readers need `null` for "no name" (`caseTitle` shows "Client not named yet", `nextStepOf` "The client"), so the helper's `NO_NAME` is turned back into `null` there. With `import { NO_NAME, clientDisplayName } from "../lib/display-name";`:
* `runtime/cases.tsx:551` `const clientName = … clientOf(c.people)?.label ?? client?.name ?? null;` → `const named = clientDisplayName(c, client?.name); const clientName = named === NO_NAME ? null : named;`
* `runtime/cases.tsx:558` `client: client?.name ?? clientName` → `client: clientName` (today the persona "Client A" wins over the case's name in the next step: QA-1114).
* `runtime/cases.tsx:582` the Details client line `{clientOf(c.people)?.label ?? client?.name ?? "not named yet"}` → `{clientName ?? "not named yet"}` (one chain, not a second one).
* `runtime/cases.tsx:613-618` the client card: the sentences that start with the name ("{client.name} answers on their phone, for everyone travelling" twice, "{client.name} has answered every part…") → `{clientName ?? "The client"}`; the ones with the name inside ("Where the case stands for {client.name}…", "Nothing more is asked of {client.name}…") → `{clientName ?? "the client"}`. `client` (the persona) stays only as the hand-off's simulated person (`handToClient.to`) and the card's `!client` test.
* `runtime/cases.tsx:583` the link "{client.name}'s cases" opens the simulated client's own case list (`/cases/clients/<persona>`), so it names the persona whose list it is; left as is, question below.
* The HandOff button's "Hand to Client A (simulated)" names the simulated person by design (P-484); keep it: question below.
* QA-1114's "CLIENTA" passport given name comes from the sample answers on the client's questionnaire, not from a screen's naming; it needs its own row (sample data).
When the case page is wired, add to `tests/check_cluster_l_display_name.ts`: on C-2026-00001 the Overview's client card, the next step and the Details client line read "Priya Raman", never "Client A"; a case with no person reads "Client not named yet" in the title.

## Done when
`studio/tests/check_cluster_l_display_name.ts` exits 0 twice on a fresh isolated copy built from the branch (configured checkpoint), at 1440 and 390 px, with axe 0 on Prepare application and Submission to IRCC; it fails on main (the helper does not exist there: the import stops the run, exit 1, and the WIRED lines fail on main's sources). One line per row: QA-412 (FIX, main, WIRED, QA-412a and QA-412b at both widths), QA-1114 (FIX, main, the forms and submission parts at both widths).
US$0, live AI off. Stop after 3 tries on the same failing test, then "Question for the tech lead" here.

Mutation: the check run on main's code fails: main's forms and submission fail the two WIRED lines (exit 1), and without the helper the import stops the run (exit 1).

## Checks and results
* `tests/check_cluster_l_display_name.ts` on head 984037fee1 (fresh isolated copy cll_b, configured checkpoint, rebuilt web): 34/34 exit 0, then 34/34 exit 0 again; at 1440 and 390 px, axe 0 on Prepare application and Submission to IRCC at both widths (round 1 head 455a655b3: 33/33 twice on copy cll_a).
* On main's code: with main's `forms.tsx` and `submission.tsx` the WIRED lines fail (exit 1); without the helper the run stops at the import (`ERR_MODULE_NOT_FOUND`, exit 1).
* `tests/qa/check_qa412_cofiled_sponsor_name.cjs`: 6/6 on main and on the branch (QA-412's words were already right).
* `tests/check_minor_batch_b.ts`: 42/42 (its WIRED line now names the helper). Web `tsc --noEmit` exit 0. `graph.mjs --check` exit 0. `count-any.mjs --against origin/main` exit 0 (413 = base).
* `run-suites.sh --changed` chose 450 suites (the new `lib/` file counts as shared by every page), so the suites of the touched files were run with `--only`, exit 0 for these: `check_a24_record_reference_browser.ts` 5/5, `check_bulk_minor_l.ts` 23/23, `check_c612_fees_browser.ts` 58/58, `check_c76_ready_browser.ts` 53/53, `check_c82_record_browser.ts` 41/41, `check_minor_batch_b.ts` 42/42. The PR's own check runs the rest.
* That run found the new check's own usage line in a form the runner cannot read (exit 2: it needed a curl step before it). Fixed after 984037fee1: the check now loads the configured checkpoint itself when the copy has none (as `check_a24_2_case_list_browser.ts` does) and has a one-line usage. `run-suites.sh --only check_cluster_l_display_name.ts` twice, each a fresh isolated copy: 34/34 exit 0 (200 s), 34/34 exit 0 (197 s).
* Review round 1 (455a655b3): Changes, I-1 (the case-page patch note lost the null sentinel) and N2-N4 (check labels, WhoOf wiring untested, broad selector); all fixed in 984037fee1. Round 2 (984037fee1, diff only): Approve, 0 Important, 0 Nit; Pre-existing: two 403 console errors on `/api/demo/status` for the case officer, and `submission.tsx:142, 148, 155, 268` read raw labels. Journey 9/10. Review: `product/screens/CL-L/review.md`.
* Fresh reviewer (REVIEW.md §6), whole head da4fb63696: Approve, 0 Important, 1 Nit (a stale sentence in the comments file, fixed), 3 Pre-existing (the two above, and the case page's "Client A answers on their phone…", waiting by the brief). Review: `product/screens/CL-L/fresh-review.md`.
* Gate lines for the Lead: `product/qa/reviews/claude-bug-cluster-l-display-name.pr-comments.md` (P-911).

Fixes QA-412 (the words were already right on main since MINOR-BATCH-B; this PR removes the fallbacks behind it).
Part of QA-1114: the forms and submission parts; the case page's lines wait for UI-9 (patch above), so QA-1114 stays Open.

## On the demo
:4400 › Cases › C-2026-00001 › Forms and Submission and fees: every filing is named by the person's Sample name. A Spouse or common-law partner case with an added sponsor: "Add a form to <sponsor>'s filing" and "Opens once every filing is Ready to file: …, <sponsor> (Not started)".

Cost: US$0. Context share: about 30%.

## Questions
* Question for the tech lead: the case page's HandOff button reads "Hand to Client A (simulated)", the simulated person who will act, and the Details link "Client A's cases" opens that simulated client's list. Recommendation: keep both (they name who you become and whose list opens, P-484) and fix only the card's, the next step's and the Details line's sentences; reversible.
* Question for the tech lead (reviewer's): `filingWho` stays exported from `runtime/minor-batch-b.ts`, used now only by its own check. Recommendation: remove it with the case-page patch (one PR touching `check_minor_batch_b.ts` again), not here, to keep this PR to the files the brief names.
