# AS-2cs fresh review: the "Share with client" dialog (R1.107, the client copy of an assessment)

Fresh reviewer (REVIEW.md §6: no earlier round on this PR, whole head read), 6 Dec. Head `b580a3714b676392652b51edfbc295eab990e054`,
AS-2cs code = `git diff b631c448ca..b580a3714b -- …/prototype` (8 files; FO-15s, #5263, not reviewed). Own view formed before reading `review.md`.
Copy: `isolated.sh fresh_as2cs 4579 --ttl 45` (PLATFORM_IDENTITY=local, live AI off, US$0), stopped after use (database and files removed). Never :4400.

**Summary: 2 Important, 0 Nit, 0 Pre-existing.** Verdict: Ship after fixes (two small screen fixes, each with a fail step).

## Evidence run
* `check_as2cs_share_browser.ts 4579 xr_studio_fresh_as2cs` (JOURNEY_STRICT=1): **47/47, exit 0** (S1-S7, breaker M1/M2, review I1, round 3 I1,
  AG02-D9(3) (the result is never shown to a lead or prospect), keyboard at 1024/1440, 375/1024/1440 no sideways scroll, axe-core (accessibility checker) on 8 states).
* My own Playwright probe (scratch file in the tests folder, deleted after the run) on a person with a stored copy: (a) `GET …/assessment/shares` answering 500;
  (b) the stored file request cut off (network); (c) the preview request cut off. Results under the findings.
* Timing (curl, Owner token): preview 38-55 ms, `GET shares` 22 ms (STANDARDS §9 budgets not at risk).
* `graph.mjs --check`: G1 0, G2 0, G4 0, G5 0 (G3/G6 counts are repository-wide, none named for AS-2cs).

## Findings
1. **Important: the Share button, the engage line and the person's Documents list vanish without a word when the copies read fails**
   (bug class: missing error state). `web/.../assessment/assessment-panel.tsx:47` reads `GET …/shares` with `retry: false`; l.68, l.77, l.78 and l.83
   draw only `if (standing.data)`. Probe (a): the panel shows the result card with no Share with client, no "Documents: client copies", no engage line, no
   notice, no Try again; only a console 500. A consultant concludes no copy exists, or that the person may not be given one. Nothing is drawn while
   the read loads either. Breaks EXPERIENCE §4 [M] (every screen draws loading and error) and BIC-18 (states drawn). Concept §"The person's documents"
   and the Done-when's "see the file on the person's documents" rest on this read. **Fix:** when `standing.isError` (and the reader has `:view`), draw one
   Notice in the panel ("Could not load the client copies." with the server's words and **Try again** → `standing.refetch()`), as the history read
   above it does (l.72); a one-row skeleton while pending. Fail step: route `**/assessment/shares` to 500 → the notice shows; Try again → button and list.
2. **Important: a network failure on Open leaves a blank tab, says nothing and throws an unhandled error** (bug class: unhandled promise rejection).
   `web/.../assessment/share/contract.ts:19`: `fileOf` handles a non-OK answer but not a rejected `fetch`; `share/documents.tsx:18-23` has `try/finally`
   with no `catch`, and the call is `void open(it)`. Probe (b): a new `about:blank` tab stays open, no Notice in Documents, page error
   "TypeError: Failed to fetch" (the kind JOURNEY_STRICT fails on). Probe (c), same cause in the preview: the dialog shows the browser's raw words
   "Failed to fetch" (not plain words, EXPERIENCE §5); Share stays held and Try again works, so that half is wording only. Breaks EXPERIENCE §4 [M] error
   state and BIC-13 (what happened and how to fix). **Fix (root cause):** wrap the `fetch` in `fileOf` in try/catch and return
   `{ problem: "Could not reach the server. Check the connection and try again." }`; Documents then closes `w` and shows the notice as for an HTTP error.
   Fail step: abort `**/shares/*/file` → no page error, the tab closed, the notice shown.

## Earlier findings (review.md rounds 1-3, break-report.md), checked on this head
| Finding | State | Evidence |
|---|---|---|
| Round 1 I1 = breaker M3 (preview not the stored copy) | Closed | `share.ts:159-160,200`; check step "review I1" passes here |
| Round 3 I1 (dialog's outcome word differs from the copy's) | Closed, root cause | `share-dialog.tsx:105-107` names no outcome word; the word is read only in the PDF; step "round 3 I1" passes |
| Breaker M1, M2; m4, m6, m7, m8; round 1 Nit 3 | Closed | steps "breaker M1/M2", 375 px frame step; code at `share-dialog.tsx:41,70-77,84,110`, `assessment-panel.tsx:131` |
| Round 2 Nit 1 (two notices together, "no longer current") | Open, Nit, does not block | `share-dialog.tsx:89-90` unchanged |
| Round 1 Nit 2 (B1 cross-firm and hidden-lead test steps) | Open, with the follow-up rows (PR body Q6) | code right: all three reads go through `Assessments.person` (`share.ts:94,111,148`) |
| Round 1 Pre-existing 4 (template "Reviewed by not reviewed") | Open, AS-2c's template | not this row |
| Challenge M5, M6; breaker m3, m9, m10 | Settled by the tech lead (PR body: AG02-D9(3); Touch list additions; follow-up rows AS-2cs-f1, AS-2s-f2) | out of scope |

## Concept fit and code (screen-review checks 1-5)
Every element in "What gets built" is present: button on each live card (outline), neutral-lead line (Share key only), dialog title and description,
three review states with Mark reviewed and its note, PDF preview with loading/error/Try again and a new-tab link, Word as a download, Share with the
toast and focus back, server refusals in the dialog, Documents list newest first with Open, "Send by email" rightly undrawn (waits on PF-19s).
Server: keys on each route (Case Officer 403 on preview, 401 without sign-in), person scope through the merge chain, file `sid` joined to the chain,
the share's behaviour unchanged (body moved into `make()`), preview audited with ids only (AG-3-41: sensitive actions audited). No migration, no per-row request.
Mutation (builder's, re-read): the engage rule removed → S7 fails. Each Done-when line has a pass and a fail step that ran here.

## D1–D20 (one line each; D17 and D20 simulated only)
D1 job: review, preview, share, find again: met. D2 elements: all drawn. D3 states: dialog met; panel copies read has no loading/error (I1).
D4 words: plain except raw "Failed to fetch" (I2). D5 data: preview = stored copy (both settings). D6 audit: share and preview. D7 authorisation: server keys + person scope.
D8 duplicates: double click → 1. D9 concurrency: basis re-read; residual server race is AS-2s-f2. D10 keyboard: open, review, share, focus back.
D11 axe: clean on 8 states. D12 widths: no sideways scroll 375/1024/1440. D13 focus: back to the card's button; Escape too (probe).
D14 feedback: toast "Nothing was sent.". D15 speed: reads 22-55 ms. D16 visual: right panel as Override. D17 simulated only. D18 no new library.
D19 scope: Touch list additions recorded by the tech lead. D20 simulated only.

## BIC scorecard (EXPERIENCE §6; evidence: the check's screenshots at 1440/1024/375 and my probe)
| Check | Result | Evidence |
|---|---|---|
| BIC-11 one primary per panel | Met | Share is the dialog's only filled button; card buttons outline |
| BIC-13 errors say what and how | Partly | refusals and preview errors in the server's words; network failure raw or silent (I2) |
| BIC-18 states drawn | Partly | dialog skeleton/error/held/moved met; copies read silent on error and loading (I1) |
| BIC-20 accessible, keyboard | Met | keyboard steps at 1024/1440, axe clean, 375 px no scroll |
| Others | N/A | no case-side scope in this dialog |

## Journey score (reviewer role): **8.5 / 10**, no 0, pass. Report: `journey-test-reviewer-fresh-2026-12-06.md`.

## Questions for the tech lead (left-out work, REVIEW §1)
* The preview's basis is the newest override and review, not the firm setting: if "Review before sharing" is switched off while a dialog is open and
  the panel's settings read refreshes (window focus), Share enables while the preview still prints "not reviewed yet" and the stored copy prints the
  setting-off line. Same race class as AS-2s-f2 (expected-basis check on the server); add the setting there.

## Could not check
A real screen reader; a real phone's PDF handling; the Word path (no converter-off copy); an intended user's unaided walk (D17/D20 stay with the founder).

**Verdict: Block** (REVIEW.md: Changes): 2 open Important with clear fixes; then a diff-only round on those fixes.

Fresh reviewer: Changes b580a3714b676392652b51edfbc295eab990e054

## Round 4 (diff only): head `884afe34698afbdacd989b11d7ddee03b9d415a0`

Allowed by the tech lead on #5282 ("Lead allows round 4: diff-only on the fresh reviewer's two fixes in 22436dc85a", Lead 35). Read only
`git diff b580a3714b..22436dc85a -- …/prototype` (4 files) and `git diff 22436dc85a..884afe3469 --stat` (the pr-body only, two commits: records).
Copy: `isolated.sh fresh_as2cs 4579 --ttl 30` (PLATFORM_IDENTITY=local, live AI off, US$0), stopped after use. Never :4400.
`check_as2cs_share_browser.ts` (JOURNEY_STRICT=1): **50/50, exit 0**, including the three new steps.

**Summary: 0 Important, 0 Nit, 0 Pre-existing.**

| Finding | State | Evidence |
|---|---|---|
| I1 (client copies read: no loading or error state) | **Fixed, root cause** | `assessment-panel.tsx:78-80`: a one-row skeleton while the read loads (when there are cards), and on error a Notice with the server's words and **Try again** (`standing.refetch()`), the same pattern as the history read. Fail step "fresh review I1 fail" (read answers 500 → the server's words + Try again) and pass step (Try again → Share with client and Documents back). The builder reports the old web files fail at this step. |
| I2 (network failure: blank tab, page error, raw "Failed to fetch") | **Fixed, root cause** | `share/contract.ts:19-22`: a failed `fetch` returns the plain problem "Could not reach the server. Check the connection and try again."; this covers Open and the preview both. `share/documents.tsx:23` adds a `catch` that closes the tab as a second guard. Fail step "fresh review I2 fail": network cut on Open → no page error, the blank tab closed, the notice shown (`{"errors":[],"closed":true}` here). On the old `fileOf` the rejection is a page error, so the step's `errors` count would fail. |

Nothing new inside the diff. The round 2 Nit 1 (two notices) and the earlier items in the table above are unchanged and outside this diff.
Journey score: 8.5 → **9.5 / 10**. Feedback and state ½ → 1; error recovery ½ → 1; plain words stays ½ (AS-2c's template line, Pre-existing).

**Verdict: Approve**: no open Important.

Reviewer: Approve 884afe34698afbdacd989b11d7ddee03b9d415a0

## Merge re-review (main at 83509c996c)

0 Important, 0 Nit, 0 Pre-existing. Diff-only (P-277, P-293); merge of origin/main allowed by Lead 38 for QA-887 (P-933).

* `git diff --stat 884afe3469 83509c996c^1`: records only (handover, pr-comments, this file).
* AS-2cs and FO-15s code is byte-identical between 884afe3469 and 83509c996c: `api/src/front-office/assessment/*`, `web/src/modules/front-office/assessment/**`, `api/src/front-office/sales/prospects.ts`, `tests/check_as2cs_share_browser.ts`, `tests/check_fo15s_assessment_browser.ts`, the MODULE rows (empty diff).
* `git diff 83509c996c^2 83509c996c`: only this branch's own AS-2cs + FO-15s work (41 files: records, assessment api/web, sales hooks, the two checks). Main and the branch both touched four files, `web/src/modules/front-office/sales/{contract.ts,lead-page.tsx,pipeline-page.tsx,prospect-page.tsx}`; the branch's changed lines vs main in each match its own changes vs the merge base 954cd93aa0 line for line, so the resolution dropped or changed nothing.
* What AS-2cs imports that main changed: `controls.tsx` `Dialog` (`children` optional, body div skipped when empty; AS-2cs uses `Panel`/`Button`/`Field`/`Notice`/`Textarea`, so no effect); `sales/contract.ts` (adds `offers` to `Problem` and FO-4c's contact shapes, additive); `platform/files/uploads/rail.ts` (QA-877 usage line after a stored upload; share.ts uses `FilesPort`, not the rail). These are unchanged on main: `assessment/service.ts`, `client-copy-template.ts`, `ports/files.ts`, `ports/render.ts`, `platform/session.ts`, `sales/common.ts`, `prospect-actions`, `settings.ts`, `identity/keys.ts`, `http/input.ts`, `firm-scope.ts`.
* Builder's evidence on 83509c996c (check_as2cs_share_browser 50/50, check_fo15s 56/56, check_as2c_client_copy 39/39, check_fo15b 40/40, typecheck PASS) fits the above. I did not rerun it.

**Verdict: Approve**: the merge brings in only main's changes, leaves every AS-2cs line unchanged, and nothing from main breaks AS-2cs.

Reviewer: Approve 83509c996cad127fd7be356312163126cbdf194d

## Merge re-review (main at b65e067b8f)

0 Important, 0 Nit, 0 Pre-existing. Diff-only (P-277, P-293); merge of origin/main 4021e1d77c (now with #5263 FO-15s and QA-887 #5389), allowed by the Lead.

* `git diff --stat 83509c996c b65e067b8f^1`: records only (handover, pr-comments, this file; commits a85ca41a47, 319586d736).
* AS-2cs and FO-15s code is byte-identical between 83509c996c and b65e067b8f: `api/src/front-office/assessment/*`, `web/src/modules/front-office/assessment/**`, `api/src/front-office/sales/prospects.ts`, `tests/check_as2cs_share_browser.ts`, `tests/check_fo15s_assessment_browser.ts` (empty diff). The only MODULE.rows change is main's new `FO-12s.md` and `PF-116.md`; the AS-2cs and FO-15s rows are unchanged.
* `b65e067b8f^2` = origin/main = 4021e1d77c, and `git diff origin/main b65e067b8f` is only AS-2cs (19 files: records, `share.ts`, the AS-2cs MODULE rows, `assessment-panel.tsx` Share hook, `share/{contract.ts,documents.tsx,share-dialog.tsx}`, `check_as2cs_share_browser.ts`). FO-15s now comes from main and matches the branch's copy exactly.
* What main changed beside AS-2cs: `sales/lead-page.tsx` and `prospect-page.tsx` add FO-12s `FollowUpsSection` as a sibling section (its own query and props; it does not wrap, reorder or replace `AssessmentPanel`); `routes.tsx` adds three FO-12s routes, none on an assessment path; `sales-frame.tsx` adds two menu links behind their own keys; `sales/contract.ts` adds an optional `assessmentBadge` (FO-15s, already on the branch). The one migration, `20261206050000_shared__pf118_analytics_view`, has no `fo_assessment` reference. None of the share dialog's imports changed on main: `components/ui/controls`, `lib/api`, `platform/session`, `sales/prospect-actions`, `assessment/contract.ts`, and on the api side `assessment/service.ts` (identical to the branch).
* The builder's evidence on b65e067b8f (check_as2cs_share_browser 50/50, check_fo15s 56/56, check_as2c_client_copy 39/39, check_fo15b 40/40, j_107 23/23, typecheck PASS with the 15 known) fits the above. I did not rerun it.

**Verdict: Approve**: the merge brings in only main's changes, leaves every AS-2cs line unchanged, and nothing from main breaks AS-2cs.

Reviewer: Approve b65e067b8fc26f61363ca5e831b3023d21fe2c0c

## Round Lead 40 (diff 0c7ac43799..9c6d70beba)

0 Important, 1 Nit, 0 Pre-existing. Diff only (P-277, P-293): `share/share-dialog.tsx` (+3/-1) and `tests/check_as2cs_share_browser.ts` (+11/-4), a fix PR for the two CI failures in `check_as2cs_share_browser.ts` (job parts (9)). Read only; no browser could start in this sandbox, so I did not run the suite.

**Failure 1, axe color-contrast on `button[data-share-confirm]` in "the dialog, reviewed" (1st try only): fixed at the root.**
* Cause: the shared `buttonVariants` (`web/src/components/ui/controls.tsx:12`) has `transition-all`. The default variant turns Share from `bg-surface`/`text-text-muted` while disabled to `bg-primary`/`text-primary-foreground` once the preview loads (`controls.tsx:21`). For about 150 ms the colours blend, giving white-ish text on a pale blue. axe ran inside that window on one try and not on the other, which matches a timing flake, not a wrong colour pair. The test context's `reducedMotion: "reduce"` (`check_as2cs_share_browser.ts:88`) does not help, because the button has no `motion-reduce:` rule.
* Fix (`share-dialog.tsx:89`): `className="transition-none"`. `Button` passes `className` through `cva` and then `cn` = `twMerge(clsx(...))` (`controls.tsx:37`, `web/src/lib/utils.ts:5`). In tailwind-merge 3.6.0, `transition-all` and `transition-none` share the `transition` group (`bundle-mjs.mjs:2694`), so the later class wins. I ran it: `twMerge('transition-all shrink-0 bg-primary transition-none')` gives `shrink-0 bg-primary transition-none`. With no blend, Share is always at one of its two end states, and earlier rounds already checked both (the grey disabled pair; the primary pair). The check still runs axe in the same state and is not weaker. The comment's claim ("always at WCAG 2.2 AA, before and after") is true.
* Scope: the fix is local to Share; other primary buttons that turn on in the same way can still blend. That is outside this diff, so not raised.

**Failure 2, S3 "Open shows the stored copy" got `about:blank` (both tries): fixed at the root, and the check proves the same thing.**
* Cause: Open (`share/documents.tsx:16-21`) opens `window.open("", "_blank")`, then sets `w.location.href` to the blob URL of the fetched stored file. Chrome Headless Shell (CI's `playwright install chromium`) has no PDF viewer, so it downloads the PDF and the tab stays on `about:blank`. The old check only waited for a `blob:` URL, so it could never pass on CI. This was a test-environment gap, not a product bug.
* Fix (`check_as2cs_share_browser.ts:166-173`): a race between the popup reaching `blob:` (a browser with a viewer) and a `download` event on the popup or on the opener. On a download it reads `d.path()` and runs the same `textPdfLines(...)` and whitespace flattening that `blobText` uses (`:103`). The test's default context accepts downloads, so `path()` works.
* Proof kept: the four assertions are unchanged (`WORDS.LIKELY_ELIGIBLE`, "Reviewed by", the disclaimer's first 60 characters, an `https://` rule page). The bytes still come only from Open's own fetch of `/shares/:id/file`, the stored copy. No fallback re-fetches from the test: if both paths time out, the `.catch` returns `popup.url()` with no file, `stored` is `""` and the check fails. So the check still fails when Open delivers nothing or the wrong bytes. The detail now includes `download: true|false`, which shows which path ran. `popup.close().catch(...)` is harmless.
* What "shows" means on CI: the check now proves that Open delivers the stored copy's bytes, not that a viewer drew them. The new comment says this honestly; Headless Shell cannot show more.

**Nit 1, `check_as2cs_share_browser.ts:167-169`, flaky-test class (timing):** the `download` listeners are attached only after `popup` resolves, and `Promise.race` settles on the first rejection. If the `download` event arrived before the listener (unlikely, because Open waits for an API round trip first), or if the popup closed early, the check would fail falsely after 15 s. It can never pass falsely. Fix if it ever flakes: start `r.waitForEvent("download")` in the same `Promise.all` as the click, and use `Promise.any` over the success paths so one early rejection does not decide the race.

**Verdict: Approve**. Both CI failures are fixed at their cause; the className override survives `twMerge`; S3 still proves that Open delivers the stored copy's verdict, reviewer, rule pages and disclaimer, and fails when it does not. The suite still has to go green on CI for this head; I did not run it.

Reviewer: Approve 9c6d70bebaebe45dba509405ea62dccef23c85c0

## Round Lead 40b (diff 9c6d70beba..dc88f9c1dc)

0 Important, 0 Nit, 0 Pre-existing. Diff only: `tests/check_as2cs_share_browser.ts` (+8/-3), test only.

* **Nit 1 (Round Lead 40) is closed.** `Promise.race` is now `Promise.any`, so an early rejection (a timeout, or the tab closing after its download) no longer ends the wait. Only the first success counts, and the `.catch` runs only when every path has failed (AggregateError). The opener's `download` wait (`onOpener`) now starts before the click. The popup's own `blob:` and `download` waits can only begin once the popup exists, which is the earliest possible point, and Open's API round trip still comes before any download. So the comment's "every listener is set before the click" is true for the opener and as early as possible for the popup. `onOpener.catch(() => undefined)` silences its late rejection when another path wins.
* **No false pass path.** Each success path still yields only bytes that Open delivered: the popup's `blob:` URL read by `blobText`, or a real `Download`'s `path()`, which rejects if the download failed so that path drops out. If every path fails, `url` is `"closed"` or `about:blank`, `file` is null, `stored` is `""` and S3 fails. The four assertions are unchanged.

**Verdict: Approve**. The suite still has to go green on CI for this head; I did not run it.

Reviewer: Approve dc88f9c1dcfadbad4f67fd2ed1fc24ae60642702
