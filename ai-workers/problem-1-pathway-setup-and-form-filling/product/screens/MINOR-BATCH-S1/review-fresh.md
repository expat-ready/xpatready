# MINOR-BATCH-S1: fresh reviewer, whole head (root REVIEW.md §6)

Fresh reviewer, no earlier round on this PR. Head `6d296ae16ad24dcfcae59721b98895e61394c265`, base e57e8e959 (the merge base).
Read: the whole diff `git diff e57e8e959..HEAD` (22 files). origin/main has since moved on (#6764, #6813). A two-dot diff
against it also shows those PRs' files as deletions, but none of them are this PR's. No file overlaps, and
`git merge-tree origin/main HEAD` merges clean. Rules: root `REVIEW.md`, `.claude/skills/screen-review`, `.claude/skills/journey-test`.
Not a risky PR (§5): the only contract changes are additions (`OpenableRelease.label/demo`, `draft.waiting_library`). No schema, migration, money,
permission or CI change. I formed my view before reading `review.md` and `break-report.md`.

**0 Important, 2 Nit, 1 Pre-existing.** Journey score **9.5/10** (pass; `journey-test-fresh-reviewer-2026-12-13.md`).

## How I checked
* `cd web && npx vite build`: built. `tsc -p web --noEmit`: clean.
* Isolated copies, live AI off, US$0, never :4400. All are stopped, and their databases were dropped:
  * `check_minor_batch_s1.ts 4445 xr_studio_fr_mb1`: **19/19**.
  * `check_c617_stages_browser.ts 4446 xr_studio_fr_c617` (PLATFORM_IDENTITY=local): **42/42**. This covers the c617 M3 regression that 6d296ae fixes.
  * `check_x2b_dialog_browser.cjs 4447 xr_studio_fr_x2b`: **43/43**.
  * The two suites this PR re-words: `check_v3b1_openable.ts`: **25/25**; `check_s5_slice2_browser.cjs`: **63/63**.
* My own Playwright journey replay on :4445 (a scratch script, deleted afterwards). It covered keyboard only; 1024, 400 and 512 px (200 % zoom);
  axe WCAG 2.2 A/AA in four states; focus checks after each close. Details are in the journey report.
* Not run: `graph.mjs`. It always rewrites the tracked `qa/graph.json`, and this review may write only its own two files. The PR adds no page and
  no route (one response field), and the builder reports `graph.mjs --check` exit 0.

## The shared component: `useOpener` (`web/src/components/ui/controls.tsx:134-148`)
* **Timing is sound.** I read Radix 1.1.19 / focus-scope 1.1.12 in `node_modules`. `onUnmountAutoFocus`, which is `onCloseAutoFocus`, is sent in a
  `setTimeout(0)` after the content unmounts. When the handler runs, a focused node inside the dialog has already left the DOM, so
  `document.activeElement` is `body`. A page that moved focus in its own effect or handler (the c617 Stages heading) has already moved it, so
  `lost` is false and the page's choice stands.
* **What it replaces.** Radix's modal content always calls `preventDefault()` and focuses `triggerRef`, which is null without a Radix Trigger. So
  on main, every trigger-less Panel or Dialog dropped focus to the body (the QA-123 root cause). After this PR, focus goes back to the opener when
  focus was lost and the opener is still on the page. Otherwise the behaviour is unchanged. `returnFocus` still wins. No case got worse than
  main: an opener that left the page (a menu item, a removed row, a page change) falls back to main's behaviour (break m1–m3).
* **Capture.** The opener is read on the closed-to-open render. For Panels that are mounted already open (LineDrawer, FactDrawer), that is the
  first render, before Radix's mount effect moves focus. If that render is thrown away, it is either recaptured (on mount) or kept in the
  ref (on update). FactDrawer is re-keyed while open, so it names its opener with `data-fact-details` (`questionnaires.tsx:366-368`).
* **Proof.** Each path has a check line that fails without it:
  * the opener fallback: "QA-123 (same fix) after the save the focus is back on the line's Change button" (LineDrawer has no `returnFocus`);
  * the narrowing: c617 M3;
  * `returnFocus` through `data-fact-details`: the QA-123 Escape and Cancel lines.
  * A plain Dialog (Open a case, keyboard Escape) also returned focus to "Open a case" in my replay.
* Fix type: root cause for QA-123 and its class (QA-110, QA-437), in the shared Panel and Dialog.

## The other fixes (all root cause)
* **QA-147.** `onlyIfWords` (`api/src/lines-bulk.ts:11-16`) is used by both callers that build "only if". Preview: "only if using an authorized
  representative" and "only if the client appoints…".
* **QA-141.** `draft.waiting_library` (`studio.ts:448-460`) and `approve()` (`studio.ts:1122`) both call `unapprovedOf` on the same
  `buildSnapshot(…, "draft")`. So Approve is off exactly when the server would refuse, and no release that used to work is blocked.
* **QA-136.** The `rejecting` ref is set when the mutation starts, and the bulk path only accepts, so the words are true on both paths.
* **QA-140, QA-158.**
  * `releaseLabel(r)` and `isDemoWorkspace() && isDemoSnapshot(r.snapshot)` are the same derivation as Releases (`studio.ts:456`, `:1269`).
  * The case view reads the pinned release's snapshot.
  * No new request per row: `snapshot` was already loaded, and `packVersion` is one include.
  * `ReleasePill` is shown in the staff case Details only, not on the Client link.
* **QA-118.** It is opt-in: only fields marked `data-enter-saves` save. Keys from portaled children are ignored (`currentTarget.contains`), and
  so are keys while an IME is composing or with a modifier held.
  * The double-Enter case is covered by `saving` (`forms.tsx:301-313`), which is reset in `finally`, early return included.
  * The Save to draft button is disabled only while busy, which is the same guard `onEnter` uses.
* QA-142 is closed with a proof line that also passes on main (stated as such).

## Findings
**N-1 Nit. The notice says "Release waits" twice.** `web/src/pages/review.tsx:281` with `api/src/studio.ts:460`. Bug class: repeated wording.
The title "Release waits for a new library item on To review" is followed by the body "Release waits: it uses "Provincial nomination
certificate"…" (screenshot `j/review-notice-400.png`). Fix: drop the `Release waits: ` prefix in `studio.ts:460`, so the body starts "It uses…".
Or keep the prefix in the API and leave it out when the notice shows it.

**N-2 Nit. The QA-123 record does not match the head.** `product/qa/BUGS.md:217` says "the shared Panel and Dialog return focus to the element that
opened them; check … 17/17". At 6d296ae the check has 19 lines, and the fallback acts only when focus was lost. Bug class: stale record.
Fix: "…when focus was lost (a page that moved focus keeps it); check 19/19".

**P-1 Pre-existing. A non-author role logs a 403 console error on every page.** It comes from `GET /api/demo/status` (`web/src/App.tsx:84`, the
IR-12 probe), seen as approver (user-B) and case officer (user-O). Bug class: noisy probe. A `JOURNEY_STRICT=1` replay (LR-125, strict journey
replay) as those roles fails on it, whatever the PR. Fix: probe with a route every role may read, or treat 403 as "not local". Log for a later row.

Earlier rounds' items, referred to and not repeated:
* Break m1–m3 (focus lost when the opener has left the page) is seen again after Reject on Proposals: focus goes to BODY once the rejected row
  leaves, the same as main.
* The breaker's 409 on reopening a line within 1 s of a save was seen again in my J2 (the Save button has the same race).

## Questions (left-out work, P-582: name what the PR leaves out)
The builder's two Questions stand: QA-118 is opt-in on the line drawer only, and QA-141's SQL stand-in. I agree with both recommendations.
m1–m3 and n1 are named as follow-ups for the tech lead's register.

## D1–D20 (changed areas only; D17 and D20 simulated only)
* D1 fit 4: all eight rows do what they claim.
* D2 data 4: copies 3 stored; the Sources-over-drawer Enter writes no version.
* D3, D4, D6, D7: n/a.
* D5 recovery 3: the fast-reopen 409 (earlier break note).
* D8 orientation 4.
* D9 next step 4: "Open To review".
* D10 words 3: N-1.
* D11 feedback 4.
* D12 visual 4.
* D13 keyboard 4: focus returns from Panel and Dialog.
* D14 team look 4.
* D15 speed 4: Enter save closes in 57 ms; no per-row requests.
* D16 testability 4: every fix line fails on main; c617 guards the narrowing.
* D17 simulated only.
* D18 provenance 4: Demo release marked in three places.
* D19 closure 4.
* D20 simulated only.

## BIC (EXPERIENCE §6), case-side parts only (Open a case, case page)
* BIC-11 one primary action: Met (`j/open-case-1024.png`).
* BIC-14 help in place: Met (the Demo release pill has its title).
* BIC-19 layout: Met, no sideways scroll at 1024 and 512 px.
* BIC-20 keyboard: Met (Escape returns focus to "Open a case").
* The rest: N/A, unchanged in this batch.

## Could not check
A real screen reader; an intended user's unaided walk (D17, D20); `graph.mjs` (see above); QA-110 and QA-437 retests (qa's own).

**Verdict: Approve** (no open Important). Fix list: none required. N-1 and N-2 are optional.

Fresh reviewer: Approve 6d296ae16ad24dcfcae59721b98895e61394c265
