# FO-12s review, round 1 (R1.36 "Simple automation, message many with consent"; screens)

Head reviewed: `23491a95b922226348ed3e275e2b42ae639df25c` on `claude/eager-cannon-yddn5n`, diff against origin/main `5b02ea8fa7`. Fresh reviewer (did not build or challenge it). Read: root `REVIEW.md`, `rules/review-judgement-rules.md`, concept r2, challenge, PR body, every file in the diff, and the server routes they call.

**Summary: 2 Important, 3 Nit, 1 Pre-existing.** Verdict: **Ship after fixes** (Changes). Not a risky PR (no money, permission, schema, CI or merge-rule change), so REVIEW.md §5 does not apply.

## What I ran (own isolated copies, :4681 and :4682; never :4400, 4436 or 4673)
* `tests/journeys/j_36.ts rev12s 4681`: **27/27, twice** (two fresh copies).
* `tests/check_fo12s_automation_browser.ts 4681 xr_studio_rev12s` with `JOURNEY_STRICT=1`: **45/45**.
* My own Playwright probe (scratchpad, not committed): stale preview across Cancel, a saved view the page cannot apply, 200 % zoom, keyboard-only Message many, prospect page, wrong role by URL, hostile subject. Results are quoted in the findings and in `journey-test-reviewer-2026-12-05.md`.

## Findings
**1. Important: Message many sends to a list wider than the one on screen when a saved view shows nothing** (bug class: wrong audience / filter not applied). `web/src/modules/front-office/sales/leads-page.tsx:73`. `mmBlocked` checks only the search box and `saved.qs`. It does not check `saved.nothing` (the page shows "no leads are shown", line 118), `blocked` (sources could not be loaded) or `!ready`. Repro (probe): a personal view `{view: mine, owner: <someone else>}` opened from the address. The list reads "This view filters by the owner in a way you cannot use here, so no leads are shown". Message many is still on, and its preview reads "Will send to 1, skipped 1: no consent 1." with two names, because `mmFilter` drops the owner. This breaks BR-5 and AG-2-90 rule 1 (the list as the sender sees it), and it is the case challenge M1 was written to close. *Fix:* add `saved.nothing || blocked || !ready` to `mmBlocked`, each with its own words ("Message many uses the list shown here. Choose No view, or let the list load."). Add a fail line in `check_fo12s_automation_browser.ts` (a view that shows nothing means the button is off).

**2. Important: after Cancel and reopen, the old preview still counts as fresh, and Send goes to a different number than it says** (bug class: dead reset branch / stale state). `automation/message-many-dialog.tsx:37` resets only on `onOpenChange(true)`. The Dialog (Radix, `components/ui/controls.tsx:84-86`) only ever calls it with `false`, and the page opens the dialog with `setMessaging(true)` (`leads-page.tsx:86`). So subject, body, preview and requestId all survive a Cancel. `preview.words === wordsKey` still holds, so Send stays on, under the old label. Repro (probe): preview reads "Will send to 2", then Cancel; a new consenting lead arrives; reopen shows the same preview with **"Send to 2"** enabled; Send creates `recipientCount: 3` underneath. The server reads the list again at send time (see P1), so a preview from any time earlier sends to whoever is on the list now. This breaks BR-6 ("Send needs a fresh one"). *Fix:* clear the state whenever `open` becomes true (a `useEffect` on `open`, or a `key` bumped on each open, as `AddLeadPanel` does with `addKey`). Add a test: preview, Cancel, reopen means no preview is shown and Send is off.

**N1. Nit: raw permission key on a direct visit** (plain words, rule 99). `automation/message-many-results-page.tsx:17,76`. A Case Officer opening `/front-office/message-many` reads "Your roles do not include the permission this needs (agent/communication:bulk-send)." with a Try again that cannot help. *Fix:* on 403 say "Message many is for roles that send to many leads." and drop the retry (the same on `:id`, line 35).

**N2. Nit: the prospect page's Follow-ups section has no test** (untested mount). `sales/prospect-page.tsx:156`. Neither suite opens a prospect. My probe found it works: shown, Add to follow-up offered, and an off follow-up refused in the server's words. *Fix:* one pass line in `check_fo12s_automation_browser.ts`.

**N3. Nit: due times are in the browser's time zone, not the firm's** (concept mismatch, BR-4). `automation/follow-ups.tsx:129` (`Intl.DateTimeFormat` with no `timeZone`). The Tasks panel on the same page says "Times in Toronto time"; Follow-ups names no zone. *Fix:* format with the firm's zone, as the Tasks panel does, or name the zone.

**P1. Pre-existing: the preview key does not bind the people** (FO-12c; bug class: check-then-act gap). `api/src/front-office/automation/bulk/service.ts:93-95,136-137` hashes only the words and the filter. A lead who arrives between preview and Send is sent to without having been named in the preview. Log it for a later FO-12c row (for example, include the eligible person ids, or a count bound, in the key). Finding 2 makes this gap reachable for an unbounded time.

## Concept fit (§3 BRs; only "What gets built")
BR-3 met (three follow-ups, server words, no On/Off; closed lead says why). BR-4 met except N3. BR-5 not met (finding 1). BR-6 not met across a reopen (finding 2), met within one opening (j_36 C2). BR-7 met. BR-8 met (totals, each person, 5 s re-read, Cancel confirms). BR-9 met (catch-all read-only first row, the dialog never offers any+any, round robin needs a tick, Switch off). BR-10 met (menu follows keys, stacked cards below 640 px, status in words). Recipe on/off and step modes live on PF-20s's page (#5118), as settled by Q1: no second switch. Deviations are named in the PR (Add to follow-up is the section's button; no service picker).

## D1-D20 (one line each)
D1 job fit: yes, three clauses walked · D2 concept fit: Partly (1, 2) · D3 data correctness: Partly (2: "Send to 2" sent 3) · D4 rules: Partly (BR-5, BR-6) · D5 permissions: met (403 and hidden entries, CO checked) · D6 errors: server words shown at the field/dialog · D7 states: loading skeletons, empty, error with retry, stale notice · D8 words: plain except N1 · D9 layout: team patterns, one primary per panel · D10 menu: Sales › Message many, Settings › Lead assignment · D11 keyboard: Message many and Add to follow-up done by keys, focus returns · D12 a11y: axe clean at 375/1024/1440 (suite) · D13 sizes: 0 px sideways at 200 % zoom (512 px) on the lead, the Message many list and dialog, and assignment · D14 speed: list 438 ms, preview 153 ms · D15 tests: strong, but neither important bug is covered · D16 code: no per-row requests, idempotent requestId, double click guarded · D17 founder walk: simulated only · D18 AI: none, AI off identical · D19 Sample labels: yes · D20 intended user: simulated only.

## BIC scorecard (EXPERIENCE §6; sales screens, so the case-only checks are N/A)
BIC-11 Met (one primary per panel: Send to N, Save rule, Add) · BIC-13 Met (field errors in server words; typed words kept) · BIC-14 Partly (no chip needs a tooltip; the status pills are words) · BIC-18 Partly (states drawn; the stale preview after a reopen is shown as fresh, finding 2) · BIC-19 Met (1440 and 1024 screenshots in `screenshots/`) · BIC-20 Met (keyboard and 200 % zoom above). BIC-01 to 10, 12, 15, 16 and 17: N/A (no case facts, forms, filing or review step).

## Graph and scaffolding
`graph.mjs --check`: G1 0 · G2 0 · G5 0 (G3/G6 are repo-wide counts, not this PR's). Every element serves a capability of the row. No demo step relies on scaffolding: test setup (consent, leads) is said in the log, and the product path is screens.

## Questions (left-out work, REVIEW §1)
Named in the PR, for the Lead to row: a staff route listing services (rule by service); the AG-12 "Message many" template use; bulk Add to follow-up (AG-2-22); clients-list Message many; plus P1 above.

## Could not check
A real screen reader; an intended user's unaided walk (D17/D20 stay with the founder); the 5 s SENDING refresh and Cancel under a long send (the local adapter finishes at once).

Reviewer: Changes 23491a95b922226348ed3e275e2b42ae639df25c
