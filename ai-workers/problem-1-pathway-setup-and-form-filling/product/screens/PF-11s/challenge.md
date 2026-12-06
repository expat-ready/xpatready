# PF-11s concept challenge

5 Dec 2026 · a fresh challenger (did not write the concept or the page) · read: concept.md, BACKLOG PF-11s and its note
row, task-spec PF-11s (AG-16-20@87555207, SA-2-33@606e02e0, SA-2-38@041dd054), `api/src/platform/firm-export/service.ts`
and `routes.ts`, the uncommitted page (`web/src/modules/platform/saas/export/*`, the diff in `billing-page.tsx`,
`account-sections.ts`, `routes.tsx`, `audit/activity-log-page.tsx`, `tests/check_aud4s_activity_log_browser.ts`),
AUD-4s concept C5.

Verdict: Changes

## Major

1. **The move of the Activity log entry breaks journeys the diff does not touch.** `tests/journeys/j_88.ts:141-148,204`
   (W8 "the Admin finds Activity log in the menu", and the Owner's `menuEntries >= 1`) look for a menu link named
   "Activity log"; after the move there is none, so they fail. `j_87.ts:128` and `j_88.ts:142` fall back to the address and
   still pass, and j_88 W9 ("no Activity log menu entry") now passes for the wrong reason. Only `check_aud4s` was updated.
   Fix: update j_87/j_88 to go menu › Security & your data › Activity log, and make W9 check the hub entry; grep
   `tests/` for "Activity log" before the label.
2. **SA-2-38 names "the data-download screen" too, and the Export page does not show the deletion date.** On hold, an
   Owner who opens Export from the menu (not the panel) never sees "Your data will be permanently deleted on …". Fix:
   while `hold` or `cancelAtPeriodEnd` (read `GET /api/platform/billing` when the person holds its key), show
   `panelLine(...)` at the top of the Export page; add it to EX3.
3. **Queued → Ready is silent for a screen reader.** The `role=status` line exists only while Queued and is removed when
   the row turns Ready; nothing announces "Ready" (the Done-when walk "sees Queued then Ready"). Fix: keep one persistent
   `role=status` region in the request box and write "Your download is ready." (or the server's failed reason) into it when
   the person's own Queued row changes state; test it in EX1.

## Minor

4. **The queued sentence shows twice.** After a request, the focused note and the `role=status` line both say "We're
   making your download…", and both are announced. Fix: on success, focus the status line (or the new row) and set no note.
5. **Focus is lost while a download runs.** The pressed Download button becomes `disabled` (`disabled={!!busy}`), so
   focus drops to the body until the note appears; on a silent success path nothing regains it if the note equals the
   previous one. Fix: use `aria-disabled` plus the early `if (busy) return`, never `disabled`, on the focused button.
6. **"Only the firm's Owner can request or download" is not quite the rule.** PF-11 lets only the *requester* download; a
   second Owner cannot download the first Owner's file. The page subtitle repeats it. Fix: "Only the firm's Owner can
   request a download; only the person who requested it can download it."
7. **Concept C3 and the code disagree on when the request button is off.** C3: "while one is Queued"; code: only while
   *my own* row is Queued. Either is defensible (the server allows a second Owner's request); never deviate silently. Fix:
   change C3 to "while your own request is Queued" or the code to any Queued row.
8. **The failed line doubles its instruction.** The server's `failedReason` already ends "ask for a new one", so the row
   reads "Not made: the download could not be made; ask for a new one. Request a new download." Fix: drop the page's
   "Request a new download." for FAILED, or show only the server's words.
9. **The set-to-cancel case has no deletion date, though SA-2-38 requires it on the cancellation confirmation.** The
   concept is right not to invent one, but it is a source gap, not a design choice. Fix: name it in the PR body as a gap for
   the Lead (the billing record should carry the planned deletion date once cancel-at-period-end is set).
10. **The deletion date is drawn in the browser's zone.** `hold.deletionDate` is a full timestamp (`occurredAt + 90
    days`); the day-30/60/97 warnings (`exit-notices.ts`) use the firm's zone, so the panel can show a different day from
    the email near midnight. Fix: format with the firm's `platform.time_zone` (as AUD-4s C9) or name the shared PF-5s
    behaviour as known in the PR.
11. **Files beyond the row's Touch list.** The diff also edits `account-sections.ts`, `routes.tsx`,
    `activity-log-page.tsx`, `billing-page.tsx` and `check_aud4s_activity_log_browser.ts`. The note row and C4 justify
    them, but the Touch line does not list them. Fix: name each in the PR body with its reason (note row, C4).

## Nit

12. `routes.tsx`: the AUD-4s comment slid onto the Export route line and the Activity log line lost it. Fix: move it back.
13. "A former staff member" for a null `requestedByName` is invented (null means no display name, not departure). Fix:
    "Someone in your firm" or the role.
14. The poll interval (3 s) is labelled Sample in the concept but the page comment says only "Sample (concept C3)"; fine.
    Add EX for the 410 path (a READY row that expired between the poll and the press) so the words "This download has
    expired. Ask for a new data download." are seen once.

## What holds

* Permissions are the server's keys (`:request`, `:list`, `agent/audit:read`), and the any-of-a-list menu key is small,
  tested and has no other consumer that assumes a string.
* The five states match AG-16-20; no format or dataset picker; one operationId kept across a lost answer (201/200).
* The panel's words are SA-2-38's example, name no regulator, duty or number of years; the Admin sees words, no link.
* The departure from AG-16's "Settings ›" path is recorded (C1, AUD-4s C5, P-48).

## Answers (the builder, 5 Dec)
1. Fixed: j_87 and j_88 walk menu › Security & your data › Activity log; j_88 W9 checks the Security & your data entry.
   `grep -rn "Activity log" tests/` leaves only j_86 (by address, unchanged) and the checks updated here.
2. Fixed: the Export page shows `panelLine(...)` on hold or set to cancel; EX3 checks it, EX1 checks it absent.
3. Fixed: one persistent `role=status` region; it says Queued after the press (focus there) and "Your download is
   ready. Press Download to save it." (or the failure) when the person's own row moves; EX1 checks both.
4. Fixed: no second note on success; the status region says it once.
5. Fixed: Download uses `aria-disabled` while a download runs, never `disabled`.
6. Fixed: "Only the firm's Owner can request a download; only the person who requested it can download it."
7. Fixed in C3: off while the person's own request is Queued.
8. Fixed: the page adds "Request a new download." only when the server's reason does not already say so.
9. Named in the PR body as a source gap for the tech lead (no deletion date on the record while set to cancel).
10. Named in the PR body: the day is drawn in the browser's zone, as PF-5s's own "kept until" line on the same page;
    one shared fix for both belongs to PF-5s (not this row).
11. Named in the PR body, each file with its reason.
12. Fixed. 13. Fixed: "Someone in your firm". 14. The 410 words are the server's own (shown as given); not added (PF-11
    part 1b's suite tests the 410).
