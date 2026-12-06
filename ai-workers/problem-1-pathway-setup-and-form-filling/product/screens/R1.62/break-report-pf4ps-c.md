# Break report: PF-4ps part (c), the staff Portal access panel and the demo inbox (R1.62)

Commit e72e34a34fbb3e97a7ded3ff333678fcf1f7bf15 (branch claude/great-maxwell-gbowjn, base 0a84675873). Breaker, 6 Dec. Isolated copy `break_pf4ps` on :4593 (`isolated.sh … start --ttl 45 PLATFORM_IDENTITY=local`, stopped by a trap in the same command each run; never :4400). Live AI off, US$0. Three Playwright and API runs, seeded as `tests/check_pf4ps_access_panel_browser.ts` does (SQL fixture clients and staff, local staff sign-in). Scope: concept §3 BR-9..BR-11, §4 (c), §5, challenge B1 and m3. The client portal pages are not built yet, so the dead `/portal` page is not a finding.

**Verdict: Changes.** One Major: a reason the panel allows makes Suspend and Revoke fail on the server. No Blocker.

## Major

**M1. A reason of 201 to 300 characters breaks Suspend, Revoke, Restore and End sessions with a server error, and the typed reason is lost.**
* **Steps:** Owner, Active client → Suspend → a reason of 240 ordinary characters (the field allows 300, `panel.tsx:86` `maxLength={300}`) → Suspend.
* **Expected (BR-11, "1-300, server rules"):** the client is Paused, or the field shows the server's words with the panel still open.
* **Actual:** 500. The panel closes and shows "Something went wrong on the server. Refresh to see the current state, then try again." The client stays Active. Reopening Suspend gives an empty field (`start()` clears `reason`), so the typed text is lost (EXPERIENCE BIC-13: "what was typed is kept").
* **Evidence:** by API, `suspend` with a reason of 200 characters → 200; 201 → 500; 250 → 500; `revoke` with 201 → 500. The API log shows `audit_write_error ZodError` at `staff/service.ts:224` → `line()`.
* **Cause:** the reason rule allows 300 (`staff/service.ts:45`), but the audit detail caps every string at 200 (`ports/audit.ts:18`, `DetailScalar … max(200)`). The cause is in PF-4pw's merged code. (c) is the first screen to offer 300, and its test never tries more than 200.

## Minor

* **m1. Focus drops to the page body after every action.** Invite, Resend, Restore, Suspend confirmed and Revoke confirmed all leave `document.activeElement` = BODY. After a dialog or the side panel, it takes 9 Tabs from the top of the page to get back to the panel. The task still works by keyboard (BIC-20 holds), but the place is lost. Causes:
  * the clicked button is disabled while busy (`panel.tsx:67` `disabled={act.isPending}`), so it loses focus;
  * `returnFocus` (`panel.tsx:82`, `:91`) points at a button the new state no longer draws.

  Escape and Cancel do return focus to the opener (held).
* **m2. Three clicks in one task send three invitations.** A script calls `button.click()` three times on Resend in one task: 3 new invitations and 3 emails. A real double click (Playwright `dblclick`) sends 1 (held). Only one link stays live, so this costs emails only.
* **m3. Some refusal words are ungrammatical, and the panel shows them verbatim.** A stale tab gets "You cannot unsuspended now. …" and "You cannot suspended now. …". The verb comes from the audit action's name (`staff/service.ts:217`). The cause is server-side, but these words appear on (c)'s screen.
* **m4. The reason field's words are generic.** A reason of only spaces → "This is required."; "!!!???" → "This is not in the expected format.". The server's own words ("Give a reason.", "Give a reason in words.", `service.ts:45`) are lost in `platform/http/input.ts:42-44`. BIC-13 says "no 'required' alone".
* **m5. The reason field is a multi-line Textarea, but a line break is refused.** The field has `rows=3` (`panel.tsx:86`, `:94`), so Enter adds a new line. Sending it gives "Remove control and invisible characters.", although the person typed nothing invisible.
* **m6. Losing a key mid-session shows a raw key code, and the buttons stay drawn.** Case Manager's page is open; their role is changed to Read only; they click End sessions and confirm. The panel shows "Your roles do not include the permission this needs (agent/portal:manage)." The server refusing and its words being shown is BR-9 and holds. But the code is on screen, and Suspend, End sessions and Revoke are still drawn, because the keys are not re-read.
* **m7. The inbox treats any platform mail that contains an activation-shaped URL as an invitation** (`link-page.tsx:233`, `:245`).
  * A "Tell the client" update reading `https://evil.example/portal/sample-firm/activate/AAAA…` (43 characters) is listed with **Open your link** → `/portal/sample-firm/activate/AAAA…`.
  * The host is dropped, so the link stays on this copy (held), but staff-typed text becomes an invitation button.
  * Only the first match is used.
  * Restricting the match to the invitation mail's subject or sender would close this.
* **m8. A merged-away person gets a dead-end error.** The panel reads "Portal access is not available for this record." with **Try again**, which can never succeed (404). In that state `data-portal-access` stays `"loading"` (`panel.tsx:53`), and the error is drawn as a danger alert on a normal record.
* **m9. The copy differs from concept §5 in two places.**
  * After Invite the panel says "Invitation sent. It works once, for 7 days.", not "Invitation sent to <email>. It works for 7 days." Leaving the email out may be deliberate (no email on the panel); if so, the concept or the PR should say so.
  * History rows for a Used or Stopped invitation read "Sent … · until <expiry> Stopped". "until" names the expiry, not when the link stopped.
* **m10. Unverified (judgment).** The result line is a `Notice role="status"` that is mounted only when a result exists (`panel.tsx:63`). A live region inserted with its text is often not announced. Not checked with a screen reader.
* **m11. The panel's buttons are 32 px high at 375 px** (Suspend 75×32, End sessions 101×32, Revoke 66×32). Concept §4c UXL-09 asks for 44 px at 375. That line may be meant for client pages only; the tech lead decides.

## What held (tried, as expected)
* **Keys (BR-9):**
  * Billing and finance: no panel; the state read and every action answer 403 `MISSING_PERMISSION`.
  * Read only: state shown, no buttons; every POST answers 403.
  * Case Officer: Suspend, Revoke, End sessions and Re-invite answer 403; Invite and Resend only.
  * Case Manager and Owner: all actions.
* **Ids:** another firm's person id → 404 "No such person." for both read and invite. `abc` → 404. An upper-case UUID reads the same person.
* **Stale tabs and concurrency:**
  * Double-clicking Invite makes 1 invitation.
  * A second tab still showing Not invited gets the PORTAL_STATE words and re-reads to Invited.
  * 4 concurrent Resends by API: all 200, 1 live link.
  * Suspend in tab A, then Revoke in a stale tab B: Revoked (a legal move).
  * Stale Restore after Revoke: refused, re-read, only Re-invite drawn. Stale Re-invite: refused, re-read.
  * Stale Suspend panel confirmed after the other tab revoked: the panel closes, the server's words show, the state re-reads.
* **Reason (BR-11):** an email, a control character and a zero-width space are each refused on the field, with the panel or dialog still open and the client unchanged. Revoke with an email in the reason keeps the dialog open. End sessions with only spaces sends no reason and works. A reason in French, Japanese and with an emoji is stored as typed. A 301-character paste is cut to 300 by the field (then M1).
* **Keyboard:** the dialog opens with focus on its field; Escape returns focus to the opener; Tab reaches the confirm button; Enter in the reason field does not send.
* **Layout:** no sideways scroll at 375, 1024 and 640 px (200 % of 1280), Revoke dialog open included.
* **Leaks:** the panel shows no UUID, email, `staff:` id or token. The page HTML holds no 43-character token. The inbox body shows "(link below)" instead of the URL. 22 invitations: 5 shown, "Show all 20", "Older invitations are in the audit trail" (m3 of the challenge).
* **Inbox (B1):**
  * An invitation is listed with **Open your link** to its own activation path.
  * A plain platform update has no link.
  * An address with only case-side mail lists it, with its `/link#t=` link.
  * An upper-case address padded with spaces finds the mail.
  * An invalid address shows one notice.
  * Acting as Client A, Client B or the `client` persona shows the refusal once and no mail. The platform inbox by API answers 403 to `x-actor: client`.
  * The non-demo 404 is checked by reading the code only (`link-page.tsx:243`: the platform 404 lists nothing). It was not run, because isolated copies are demo workspaces.
