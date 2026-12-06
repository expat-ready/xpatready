# Review: R1.62 PF-4ps part (c), the staff Portal access panel and the demo inbox (round 1)

Reviewer, 6 Dec 2026. I did not build this. Branch `claude/great-maxwell-gbowjn`, **head e72e34a34fbb3e97a7ded3ff333678fcf1f7bf15**, base origin/main 0a84675873.
Scope: concept §1 W1/W5, §3 BR-9..BR-11, §4 (c), §5, §6 (c), §8 row (c); challenge B1 and m3. PF-4pw's server routes are only the contract here. "Open your link" leading to a portal page that (b2) has not built yet is by design and is not a finding.
Copy: `isolated.sh review_pf4ps 4591 start --ttl 30 PLATFORM_IDENTITY=local`, started and stopped in the same command with a trap, fresh database on each run. Never :4400. Live AI off, US$0.

**Summary: 1 Important, 3 Nit, 1 Pre-existing.** Verdict: **Ship after fixes (Changes)**. The panel matches the concept closely: every state's buttons, the key gating, server words on refusals, the reason panel, both confirm dialogs, the history fold and the inbox link all work. One double-submit bug (I1) sends a client two invitation emails.

## What I ran (evidence)
| Run | Result |
|---|---|
| `npx tsx --tsconfig S/api/tsconfig.json S/tests/check_pf4ps_access_panel_browser.ts 4591 xr_studio_review_pf4ps` | 36/36, exit 0, on 4 fresh copies (5 runs in all; two back to back on one copy). No flakes |
| My walk (`scratchpad/walk.mts`, Playwright, same copy after the check) as Owner, Case Officer and Read only at 1440; Owner at 1024 and 200 % zoom | 17 pass, **1 fail (I1)**. Details in `journey-test-reviewer-pf4ps-c-2026-12-06.md` |
| `node P/tools/graph.mjs` | Ran clean. The 7 POST routes show as "no page uses it", because the panel builds each path with `portalPath(personId, action)` (`contract.ts:41`) and the graph cannot follow that. All 7 are called by the panel and covered by the browser check. A tool gap, not a finding |
| Case-side inbox regression (my own `demo_message` row with a `/link#t=` link) | Still listed, with "Open your link" to `/link#t=…`; the token is hidden as "(link below)". `tests/check_c616_privacy_browser.cjs` also covers this on CI |

## Findings
**I1. Important. Double submit sends duplicate invitations (bug class: duplicate on double submit; STANDARDS §2 [M] "Idempotent creates").** `panel.tsx:60-61`, `:46-48`: the button is held only by `disabled={act.isPending}`, and TanStack Query sets `isPending` on a later render, after the click. A double click therefore sends two POSTs. Measured on :4591 as a Case Officer, double click on **Resend invitation**: POSTs `["resend","resend"]`, invitations went from 1 to 3, the client got two emails (the first fresh link was stopped at once), and the panel said "A fresh invitation is sent" only once. On **Invite**, the second POST answers 409 (`PORTAL_STATE`), and depending on which answer lands last the panel can show a red refusal right after a successful invite. Confirm buttons (`:85`, `:90`) and Suspend's Enter submit (`:83`) use the same path. **Fix:** add a synchronous in-flight guard in `start` and in the confirm handlers, e.g. a `useRef<boolean>` set before `act.mutate` and cleared in `onSettled`. Then add a fail/pass to the check: a double click on Resend adds exactly one invitation.

**N1. Nit. Copy differs from concept §5 (bug class: copy drift).** In `copy.ts:16-17`, the concept says "Invitation sent to <email>. It works for 7 days."; the panel says "Invitation sent. It works once, for 7 days.", so staff never see which address was used. In `copy.ts:28`, the concept's "Voided" is "Stopped" (a plainer word, but not the concept's). In `copy.ts:22`, the error state is "Portal access could not be loaded." where the concept says "We couldn't load this. Try again." Either align the copy or record the change in the PR. The email would need the address passed in from `clients.tsx`.

**N2. Nit. Times in the browser's zone on a page that says "Times in Toronto time" (bug class: inconsistent time zone).** `panel.tsx:14` formats with `Intl.DateTimeFormat("en-CA")` and no `timeZone`. The Tasks panel on the same record formats in the firm's zone (`modules/platform/tasks/task-panel.tsx:74`). On my copy the panel showed "5:58 a.m." (UTC) under a "Times in Toronto time" note. **Fix:** use the firm's zone as the Tasks panel does, or label the zone.

**N3. Nit. The doc comment no longer sits on `DemoInbox` (bug class: misplaced doc comment).** In `link-page.tsx:231-232`, the new `/** PF-4ps (c) … */` comment and the `PORTAL_LINK` const sit between DemoInbox's JSDoc and the function, so the JSDoc now describes `PORTAL_LINK`. **Fix:** move the new lines above the old comment.

**P1. Pre-existing. Broken grammar in PF-4pw's refusal, which this panel now shows (bug class: string built from an identifier).** `api/src/platform/client-identity/staff/service.ts:217,277` builds the verb from the audit action. The result is "You cannot unsuspended now.", "You cannot suspended now." and "You cannot revoked now." (seen on :4591: `unsuspend` on a revoked client). Staff see this in the panel on a stale page (BR-10 shows server words as-is). This needs a PF-4pw row. Do not fix it in this PR.

## D1-D20 (simulated only where marked)
D1 Requirement fit 9: BR-9..BR-11, B1 and m3 all present and tested; copy drift N1 · D2 Data integrity 7: the server refuses wrong state and wrong role, but a double Resend writes two invitations (I1) · D3 Reuse 9: `Panel`, `Dialog`, `Field`, `Notice` and `staffApi` reused; contract in one table · D4 Rule integrity 10: the state × key table (`contract.ts:31-38`) matches PF-4pw · D5 Stability 6: reload, error and Try again recover; double click fails (I1) · D6 Governance 9: the server writes audit lines; the panel points to the audit trail · D7 AI N/A · D8 Orientation 9: section under Identity check on the record · D9 Flow 9: one filled primary button per state · D10 Language 8: plain words; pre-existing grammar P1 shows through · D11 Feedback 8: result line, busy button, field errors; I1 hides a second send · D12 Visual 9: matches the record's panels (screenshots) · D13 Accessibility 9: axe clean in 8 states, keyboard Invite, 375/1024/1440 and 200 % with no sideways scroll, focus returns to the opener · D14 Team look 9 · D15 Speed 9: one read per panel, panel drew in under 1 s · D16 Testability 8: one pass and one fail per rule; no double-submit check · D17, D20 simulated only (founder's walk) · D18 Provenance 9: server words, not rewritten · D19 Closure: not scored; the client pages are (b2)/(b3).

## BIC (EXPERIENCE §6; staff panel)
BIC-04 Met (one optional field only where the concept allows it) · BIC-08 N/A · BIC-11 Met (one named primary per state; screenshot `owner-invited-1440.png`) · BIC-13 Met (an email in the reason shows the server's words on the field, input kept; `owner-suspend-error-1440.png`) · BIC-14 Met (nothing needed to act is hidden) · BIC-18 Met (loading, error with Try again, normal, read-only, busy, conflict re-read) · BIC-19 Met · BIC-20 Met (keyboard, 1024, 200 %, 375). The rest are N/A, as the concept's §4c says.

## Could not check
A real screen reader (does the dynamically inserted `role=status` get announced?). Focus after a "now" action that swaps the button (Invite → Resend): it leaves the panel; I did not judge it against a written [M]. `JOURNEY_STRICT` LCP/CLS were not run; console errors seen were the expected 409/422/403/500 answers from my break-it. Mutation tests (removing a rule to see the check fail): not run, because each needs a web rebuild. By reading, removing `allowedActions`' key filter fails the Case Officer checks. The team's client app (`code/`) is not in this clone.

Questions (left out, for the Lead's rows): P1 needs a PF-4pw wording row.

Reviewer: Changes e72e34a34fbb3e97a7ded3ff333678fcf1f7bf15
