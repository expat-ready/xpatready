# PL16C1-FIELD-ERROR (QA-1124) — screen review, round 1

Reviewed: branch `claude/screens-pl16c1-field-error` at `2536f067a88855cdb886b5b94c911990277d37dc` (diff `origin/main...2536f067a8`: the panel plus a new check, 2 files). Reviewer context did not build it. Own isolated copy `rv_pl16c1` on :4447 (screens range), web built from the commit in a scratch worktree, stopped after use.

**1 Important, 1 Nit, 0 Pre-existing**

Fix PR: **root cause.** `useAction` (`web/src/lib/api.ts:113`) always sends the error to a toast; the panel now uses its own `useMutation` whose `onError` keeps the reason in local state and passes it to `Field`'s existing `error` prop (aria-invalid, aria-describedby, `role="alert"`), then focuses the box.

## Findings

1. **Important — test proves nothing (unreachable selector).** `prototype/studio/tests/check_pl16c1_field_error.ts:30` looks for toasts with `[data-toast], [role=status], [role=alert]`, but the Toaster (`web/src/components/frame.tsx:173-176`) renders `<div data-toaster aria-live="polite">` with plain child `div`/`p`, no role and no `data-toast`. So lines 51 and 60 ("no toast carries the reason") can never fail. I checked by mutation: I added `toast.push({ tone: "danger", text: e.message })` back into `onError` (`client-words-panel.tsx:32`), rebuilt and reran. The check still passed 10/10 with the reason in both the toast and the field. The Done-when claim "no toast for it" is therefore unproved. (The code itself is right: `onError` pushes no toast. My own walk read `[data-toaster]` as empty after both a 400 and a 409.) **Fix:** read the toasts as `document.querySelectorAll("[data-toaster] p")` (or `[data-toaster] > div`), then show that the assertion now fails with the mutation above. Line 60's `t === b.note` should use the same `includes`/regex form as line 51.
2. **Nit — wording in the check header.** The header (`check_pl16c1_field_error.ts:3-4`) says "no toast carries it (pass; FAILS on main …)". On main the check fails at the `role="alert"` wait (line 49), not at the toast line. Say that, so a later reader does not count the toast line as the fail case.

## What held (evidence)
* Builder's check run by me on :4447: 10/10 (too long → "Keep it to 20 words at most (it has 23) …" under the box, `aria-invalid="true"`, described by it, focus on the box, words kept; unknown `{him}` → its reason; typing clears it and the hint comes back; axe 0 violations at 1440/1024/375; a valid wording is saved as ACCEPTED in `section_question`).
* My own journey (journey-test report beside this file): keyboard only at 720 px (200 % zoom of 1440) works: Tab reaches Accept, Enter, focus returns to the box, and there is no sideways scroll. A refusal leaves the rows unchanged (count and max version the same). A stale second tab (409) shows "The client wording changed since you opened this page: reload it …" under the box, keeps the typed words and shows no toast. As the approver (`user-B`), the box is disabled and the panel shows "Read only".
* Invalidation is unchanged in effect: the keys `inv` (`library.tsx:132`) carry no id, so `useAction`'s combination-summary branch never ran for this panel. Maintenance (503) is still silent, as before.
* Scope: only the panel and its check changed. `graph.mjs` ran clean and changed no files.

## D1–D20 (this change only)
D1 Requirement fit 1 (§2.10 [M] met) · D2 Data integrity 1 (a refusal writes nothing) · D3 n/a · D4 n/a · D5 Stability 1 (409 kept words, typing clears) · D6 n/a · D7 n/a · D8 Orientation 1 (unchanged) · D9 Flow 1 (the fix is in the message) · D10 Language 1 (server words are plain: what and how) · D11 Feedback 1 (error at the field, success toast kept) · D12 Visual 1 (red border and text, screenshot at 720) · D13 Accessibility 1 (axe 0 ×3, keyboard, alert role) · D14 Team look 1 (shared `Field`) · D15 Speed ½ (not timed against §9 budgets) · D16 Testability ½ (finding 1) · D17 and D20 simulated only · D18 n/a · D19 1.

## BIC (EXPERIENCE §6 scorecard)
This is a set-up (Configurator) screen, outside the case-side scope of §6, so I scored only the BIC that matches the row. **BIC-13 (errors say what and how to fix, on the field):** Met. The message is inline at the field with one reason and its fix, the typed words are kept and focus goes to the box. A top summary is not needed for a one-field panel. All other BIC: N/A for this diff.

## Questions (left-out work, P-582)
* 31 files in `web/src` still use `useAction`, whose errors are toast-only. Any of those that take typed input and get a 400 back have the same EXPERIENCE §2.10 gap. Recommend a qa sweep row (out of scope here).

## Could not check
A real screen reader (the `role="alert"` announcement is inferred from the markup); an intended user's unaided walk (D17/D20 stay with the founder).

**Verdict: Block.** Fix finding 1 (a toast selector that can fail, proven by the mutation), then round 2 is diff only.

Reviewer: Changes 2536f067a88855cdb886b5b94c911990277d37dc

## Round 2 (diff only: `git diff 2536f067a8..b64470105a`)
**0 Important, 0 Nit, 0 Pre-existing.** I raise nothing new: the diff is the check file plus these review files.
* **Finding 1: fixed.** `check_pl16c1_field_error.ts:30` now reads `[data-toaster] > *`, the Toaster's own children (`frame.tsx:173-176`), and each toast's `innerText` carries its message. Line 51 (`/20 words/`) and line 60 (`/in braces/`, part of the server's slot reason "… may be in braces …") can now fail. The builder reports that my mutation (a toast back in `onError`) fails 8/10 and that a clean build passes 10/10 on a fresh copy (:4466). The selector and the regexes agree with that result; I did not rerun it.
* **Finding 2 (Nit): fixed.** The header now says main fails at the wait for the reason at the field.

**Verdict: Approve.**

Reviewer: Approve b64470105afc25bf97ebd08b4271d244a3849dc9
