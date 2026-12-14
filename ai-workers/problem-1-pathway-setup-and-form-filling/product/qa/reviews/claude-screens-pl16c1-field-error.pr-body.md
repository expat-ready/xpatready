**PL16C1-FIELD-ERROR (screens lane; row in records PR #6823, from qa's QA-1124 in #6817, `qa/ui-proven-2026-12-13-lane2.md` §PL-16c-1).** One screen part: the client wording panel on Shared library › Fields › a field. No migration, no shared contract, no schema, no money or permission change.

## Explainer
What changed: when the server refuses a client wording (over 20 words, or a `{slot}` it does not know), the reason now shows under the box "The question as the client reads it", the box is marked invalid (`aria-invalid`, described by the reason), and focus moves to the box. The typed words stay. Typing again clears the message and the hint comes back. The reason is no longer a toast in the bottom-right corner, where it covered the box's hint.
Why: EXPERIENCE §2.10 [M] "errors … on the field" (BIC-13). qa scored PL-16c-1 at 8.5 with this as its feedback half-point and a failed Must (QA-1124, Gap · Major).
What could break: the panel's Accept only. A successful accept still shows the same "Client wording accepted…" toast and refreshes the same queries; the maintenance page still suppresses errors (`isMaintenanceError`, as `useAction` did).

## What and why
* `web/src/pages/client-words-panel.tsx`: `useAction` → `useMutation` directly (the pattern `library-forms.tsx:272` uses), because `useAction` always toasts errors. `onError` puts `e.message` (the server's own words) into local `error` state and focuses the box; `onSuccess` keeps the toast and the invalidation. `Field`'s existing `error` prop does the rest: `aria-invalid`, `aria-describedby` to a `role="alert"` note under the box. Typing, or the stored wording changing, clears it.
* `tests/check_pl16c1_field_error.ts` (new, browser): as Configuration author on `person.birth_country` (configured checkpoint).

## Plan
1. Duplicate check. 2. The panel: error on the field. 3. Browser check with a pass and a fail per rule, axe at 3 widths. 4. Fail on main, mutation. 5. The panel's own suites on a fresh copy. 6. Reviewer; no breaker (no screens-with-money, permission or schema change).

## Done when; stop after 3 tries
From the row (PL16C1-FIELD-ERROR, #6823): after a refused Accept, the reason's words are under the box, the box has `aria-invalid="true"` and is described by the message, focus is on the box (pass); the same step FAILS on main (toast only); a valid wording still saves; axe 0 violations at 1440, 1024 and 375; qa re-scores PL-16c-1. Stop after 3 tries.
* `check_pl16c1_field_error.ts` on 2536f067a8, isolated copy: **10/10, exit 0** — too long: reason under the box, in the panel, `aria-invalid="true"`, described by it, focus on the box, words kept, no toast with it; typing clears it; unknown `{him}`: the same; axe 0 violations of any impact at 1440, 1024, 375 with the error showing; a valid wording saves (ACCEPTED on screen and in `section_question`).
* **Fail on main** (main's panel, rebuilt, same copy): exit 1, `TimeoutError: waiting for locator('[data-client-words]').locator('[role="alert"]') to be visible` — no reason at the field.
* qa re-score of PL-16c-1: owed after merge (P-1012).

Mutation: `onError`'s `box.current?.focus()` removed → "PL16C1 too long: focus is on the box…" and "PL16C1 unknown {slot}: … focused …" FAIL (8/10, exit 1); restored.

## Checks and results
* `run-suites.sh --changed origin/main..HEAD`: selects ALL (a shared web file); timed out here (exit 124). Per the skill, ran the panel's own suites on a fresh isolated copy (screens_pl16c1b, :4463, started and stopped in the same command): `check_pl16c1_field_error.ts` exit 0 (10/10), `check_pl16c_release_words.ts` exit 0 (40/40); `check_pl16_client_words.ts` on its own fresh copy (screens_pl16br, :4465) exit 0 (60/60). (Run third on the shared copy it gave 43/46: my check had just accepted a wording on `person.birth_country`, which PL-16-RELAND reads; on its own copy, branch and main both 60/60. Each check starts its own copy.)
* `graph.mjs --check` exit 0; `count-any` 413 = 413; `tsc --noEmit` (web) exit 0; eslint on the panel exit 0.
* Walk at 1440: Shared library › Fields › Birth country › type 23 words › Accept: the reason sits under the box, focus in the box; fix the words › Accept: Accepted. Screens `var/pl16c1-field-error-{long,slot}-1440.png` (git-ignored, on this copy).
* Reviews: round 1 on 2536f067a8 **Changes**. Important 1: the no-toast lines could not see the Toaster (`[data-toaster]`); putting `toast.push` back still gave 10/10. Fixed in b64470105a: the lines read `[data-toaster] > *`, the same mutation now fails 8/10, clean 10/10. Nit 1 (header) fixed there. Round 2 (diff only) on b64470105a: **Approve**, 0 findings. Reviewer journey score 9.5/10 (`screens/pl16c1-field-error/`). Breaker: not run (no money, permission or schema change).
* After merging main (255938bdf4): `check_pl16c1_field_error.ts` on a fresh copy (screens_pl16c1f, :4467) exit 0 (10/10); `graph.mjs --check` exit 0. Since b64470105a: only the round-2 review text and main's merge.

Duplicate check: searched BACKLOG.md and history/BACKLOG-done-*.md (PL-16c merged as #6513; no field-error row on main), open PRs (#6823 shapes this row; #6817 logs QA-1124; QA1126-WHERE-USED touches `components/lifecycle/index.tsx`, PL-22-K5 the case page: no shared file), qa/BUGS.md (QA-1124 only), main's code (`client-words-panel.tsx` uses `useAction`, toast only); none.
Docs read: none (no new library API; `useMutation` and `useQueryClient` as already used in `library-forms.tsx`)
Card unchanged: no module card line touched.

On the demo: Shared library › Fields › Birth country › Client wording: type a 25-word question or "Where were {him} born?" and press Accept this wording: the reason shows under the box.
Cost: US$0 (live AI off, no paid call).

## Questions for the tech lead
1. qa's PL-16c-1 also fails BIC-19 (11 px chips, QA-1123) and UXL-09 (36 px "Save placement as draft" at 375, QA-1122), outside this row's Touch. Recommendation: they go with the PL-22 tokens ruling (qa's question 1 in #6817), not here.
2. The reviewer found 31 files in `web/src` still on `useAction` (errors as a toast only); any that take typed input and get a 400 may have the same §2.10 gap. Recommendation: a qa sweep row.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKowqFTVkZRUy6PMePYN
