# Fresh review: PR #6932, MINOR-BATCH-S4 (QA-423, QA-424, QA-425)

Fresh reviewer (REVIEW.md §6, after the round limit): the whole head d842c2f19ca8496af4d91d8f12d23d2006a14bb6, diffed against origin/main 9f1516ae9 (`git diff 9f1516ae9...d842c2f19`). I had no earlier round on this PR. I read the diff and the code around it before I opened the PR body; I did not read the earlier review files.

**0 Important, 3 Nit, 1 Pre-existing**

Not a risky PR (REVIEW.md §5): it has no money, permission, schema, migration or CI change. The one shared contract it changes is the wording of one sentence in `contracts/status-words.ts`.

## What I checked
* **Every path through RequirementDialog's save** (`web/src/pages/configuration.tsx:103`), read against `api/src/studio.ts:832` `saveRequirement`:
  * **Add:** the server returns the created row, with its `lineageKey` and `documentTypeKey`. The toast name is looked up by `documentTypeKey`. `onSaved(res)` hands `lineageKey` to `documents.tsx` `saved()`.
  * **Edit, of a draft line or a released line:** `revise` returns the new draft row with the same `lineageKey`. The toast says "saved in the draft for <person>", and the list moves to the new person. My walk confirmed both (J2).
  * **Remove:** `removed` is set from the request (`b?.retire`), not from the echoed row. That is right, because a released line's retire answer reads DRAFT. `saved()` returns before it touches the filters.
  * **A new type name that waits:** the answer is `status: "waiting"`. The toast shows the server's message, `onDone` returns early, and `onSaved` is never called. Once the type lands, the dialog chooses it and the normal save path names it.
  * **A typed name the server matches:** the name comes from `res.documentTypeKey`. The browser check walks this ("Passport information page copy").
  * **A refusal (4xx):** `onError` shows a danger toast and the dialog stays open with its fields. My walk confirmed this (J3).
  * **Stale revision (409):** same path as a refusal.
* **`personShowing` and `saved()`** (`web/src/pages/workspace/documents.tsx:69-77`):
  * Without a `role` parameter, the tab's current person is worked out the same way as the tab itself does it: `sp.get("role")`, otherwise `roles[0]`, as at line 81.
  * A line in nobody's list (the sponsor) clears Find and When, and the list stays where it is.
  * The empty-state dialog at line 90 goes through the same `saved()`.
* **QA-425:** `usedBy.combinations` already comes from `GET /library/document-types` (`api/src/studio.ts`, C3.13, the shared library's "used by" count). No new request is made.
* **QA-423:** `GET /draft?summary=1` counts only APPROVED library changes (`api/src/programs.ts`, `status: summary ? ["APPROVED"] …`), so "approved" in the new sentence is true. A combination's own release publishes only the library items its snapshot uses (`studio.ts:1139`, `publishLibraryChanges(... { items: itemsOf(snapshot) })`). That is the bug the row reports.
* **Tests:**
  * `check_uxa3_words_rules.ts`: 6/6.
  * `check_qa424_425_document_lines.ts`: 12/12.
  * `check_qa424_425_documents_browser.cjs 4440 xr_studio_screens_s4f`: 12 passed, 0 failed (run by me on the isolated copy).
* **Mutation claim:** on main, the QA-423 line fails, because it compares against main's sentence. The browser check's "1 passed, 3 failed" on main's two files fits the script: setup passes, both QA-425 checks fail, then the toast wait throws into "the walk finished". I did not rebuild main to rerun it.
* **The twelve `qa/BUGS.md` rows:** QA-423 and QA-424 are Fixed, and QA-425 is Fixed for the hint only, with the merge named. Nine stay Open, each with its reason. On main I spot-checked the code lines the rows cite: `pages/review.tsx:144-147`, `runtime/filing-changes.tsx:74`, `runtime/cases.tsx:592-596` and `runtime/employer.tsx:43-46`. Each says what the row says. I could not confirm the other-PR file overlaps (`gh pr view` was refused in this session).
* **Rule 12 (every file in the diff belongs to the row):** every file belongs to this row. Besides the code and tests, the diff has the row's review and break records and the `MODULE.rows/MINOR-BATCH-S4.md` card rows.

## Findings
1. **Nit, wording: "Review and release" can mean two places.** `contracts/status-words.ts:16`.
   * The new sentence sends the reader to "a release on Review and release". A combination also has a tab named "Review and release" (`web/src/pages/combination.tsx:175`). That tab's Approve and release is the one that leaves these changes out, as QA-423 itself reports.
   * The bar's link beside the sentence ("Review and release (73)", `App.tsx:205`) makes it clear enough in practice.
   * Fix: "… wait for a release on the shared Review and release page".
2. **Nit, test proves less than the explainer says (When filter, Edit).** `web/src/pages/workspace/documents.tsx:71` (`setWhen("all")`) and the Edit-moves-the-list path.
   * No check fails if either is removed. The browser check covers only Find and an Add.
   * My walk confirmed both by hand (J1, J2 below), so the explainer's claim holds.
   * Fix: in `check_qa424_425_documents_browser.cjs`, press the "Only if" chip before the first Save, and add one Edit that changes Whose document.
3. **Nit, stale read after an await.** `web/src/pages/workspace/documents.tsx:75`.
   * `new URLSearchParams(sp)` uses the `sp` from before `await v.refetch()`. A URL parameter changed during that refetch (about 0.5 s) would be put back.
   * Fix: the functional form, `setSp((prev) => { const n = new URLSearchParams(prev); n.set("role", to); return n; }, { replace: true })`.

**Pre-existing**
* **P1, duplicate submit.** A double click on "Save to draft" in RequirementDialog adds the line twice. The `busy` flag disables the button only after a re-render, and the server makes a second lineage with a time suffix (`studio.ts`, `key = ${key}:${Date.now().toString(36)}`).
  * Seen on :4440: two DRAFT rows, `copy_of_the_minor_s_birth_certificate:each_dependent_child` and `…:each_dependent_child:mxm9ple4`. Each got its own toast.
  * This diff did not cause it; the button is unchanged. It belongs on a later row: disable the button on the first click (a ref), or have the server refuse an identical line.

## Journey test (reviewer role): 9/10, pass
Walked as the Configuration author (`xr-actor` user-A), on Visitor visa › Documents, on the isolated copy :4440. Playwright, headless Chromium. The full report is in `claude-peaceful-franklin-7cghov.journey-test-fresh-2026-12-13.md`.

| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | J1: added a line for the spouse; it is in sight on the spouse's list |
| Next step obvious | 1 | The list moves to the line's person; the When and Find filters reset |
| Plain words | ½ | Toasts are clear; Nit 1 on the bar sentence |
| Feedback and state | 1 | Add, Edit and Remove each say what happened, to whom |
| Correct data | 1 | DB rows match what was entered (person, type, DRAFT) |
| Error recovery | 1 | J3: a refusal keeps the dialog and its fields; the words say what to do |
| Accessibility and screen sizes | ½ | axe WCAG 2.2 A/AA on the dialog: 0 violations; 400 and 1024 px: no sideways scroll; keyboard-only and a screen reader not walked |
| Speed | 1 | Save to toast in 511 ms |
| Visual quality | 1 | Screenshots at 1440 and 400 px |
| Trust and sources | 1 | The count is the server's C3.13 number, not worked out in the browser |

## Could not check
* Keyboard-only use of the whole dialog, and 200 % zoom.
* A real screen reader.
* The draft bar's library-only state in the browser: the copy always had combination changes. It is covered by the unit check only.
* The other-PR overlaps named in the nine Open rows.

**Verdict: Approve.** No Important finding is open.

Fresh reviewer: Approve d842c2f19ca8496af4d91d8f12d23d2006a14bb6
