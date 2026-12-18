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
Patch note, not applied here (the case page belongs to other lanes tonight). With `import { clientDisplayName } from "../lib/display-name";`:
* `runtime/cases.tsx:551` `const clientName = … clientOf(c.people)?.label ?? client?.name ?? null;` → `const clientName = clientDisplayName(c, client?.name);`
* `runtime/cases.tsx:558` `client: client?.name ?? clientName` → `client: clientName` (today the persona "Client A" wins over the case's name in the next step: QA-1114).
* `runtime/cases.tsx:613-618` (the client card: "Where the case stands for {client.name}…", "Nothing more is asked of {client.name}…", "{client.name} answers on their phone, for everyone travelling" twice, "{client.name} has answered every part…") → `{clientName}`; `client` stays only as the hand-off's simulated person (`handToClient.to`).
* The HandOff button's "Hand to Client A (simulated)" names the simulated person by design (P-484); keep it, or name the case's client there too: question below.
* QA-1114's "CLIENTA" passport given name comes from the sample answers on the client's questionnaire, not from a screen's naming; it needs its own row (sample data).
When the case page is wired, add to `tests/check_cluster_l_display_name.ts`: on C-2026-00001 the Overview's client card and next step read "Priya Raman", never "Client A".

## Done when
`studio/tests/check_cluster_l_display_name.ts` exits 0 twice on a fresh isolated copy built from the branch (configured checkpoint), at 1440 and 390 px, with axe 0 on Prepare application and Submission to IRCC; it fails on main (the helper does not exist there: the import stops the run, exit 1, and the WIRED lines fail on main's sources). One line per row: QA-412 (FIX, main, WIRED, QA-412a and QA-412b at both widths), QA-1114 (FIX, main, the forms and submission parts at both widths).
US$0, live AI off. Stop after 3 tries on the same failing test, then "Question for the tech lead" here.

Mutation: run on main's code: exit 1 (results below).

## Checks and results
* Pending: filled in as each step runs.

Fixes QA-412 (the words were already right on main since MINOR-BATCH-B; this PR removes the fallbacks behind it).
Part of QA-1114: the forms and submission parts; the case page's lines wait for UI-9 (patch above), so QA-1114 stays Open.

## On the demo
:4400 › Cases › C-2026-00001 › Forms and Submission and fees: every filing is named by the person's Sample name. A Spouse or common-law partner case with an added sponsor: "Add a form to <sponsor>'s filing" and "Opens once every filing is Ready to file: …, <sponsor> (Not started)".

Cost: US$0. Context share: about 30%.

## Questions
* Question for the tech lead: the case page's HandOff button reads "Hand to Client A (simulated)", the simulated person who will act. Recommendation: keep it (it says who you become, P-484) and fix only the card's and the next step's sentences; reversible.
