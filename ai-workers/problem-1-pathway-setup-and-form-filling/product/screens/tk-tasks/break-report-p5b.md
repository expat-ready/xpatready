# Break report: R1.75 p5b (PF-29f) Deactivate with the task hand-over (BR-13)

Tried by the break role on 4 Dec 2026. Branch `claude/bold-lovelace-cdm5l8`, isolated copy http://localhost:4821 (database `xr_studio_brk8`, PLATFORM_IDENTITY=local, live AI off, US$0). Sample firm and Sample people seeded by SQL as in `tests/check_tk8_deactivate_handover_browser.ts`. Scope: the concept's BR-13 and shape p5's Deactivate row. Scripts and screenshots were kept outside the repository (scratch).

## Findings

**M1 (Major): at 375 px, Cancel is off screen and "Deactivate and leave them unassigned" is cut in half.**
Steps: sign in as an Admin, open a person with open tasks on Team at 375 px wide, then press Deactivate.
Expected: all three footer buttons can be seen and used. They should wrap or stack (STANDARDS: 375/1024/1440; concept §6 "375/1024/1440").
Actual: the footer stays on one line. Cancel sits at x = -181..-110 and a click on it times out. The left half of "Deactivate and leave them unassigned" is at x = -102..154. The page has no sideways scroll because the dialog clips its content, so TK8-5's `scrollWidth` check passes anyway. At 720 px and 200 % zoom, Cancel spills past the dialog's left edge but can still be clicked. Code: `deactivate-dialog.tsx:60-66` (the footer has three buttons, and two have long labels).

**M2 (Major): if "Confirm it's you" sends the request again and the server refuses it, the refusal shows under Roles as "Not saved". The dialog and the choice are gone.**
Steps:
1. Sign in as an Owner and wait until the sign-in is more than 5 minutes old.
2. Open another Owner who has 2 open tasks, press Deactivate, choose receiver B, give a reason, then press "Reassign and deactivate". "Confirm it's you" opens.
3. Suspend B in the database.
4. Press "Sign in again".

Expected: the dialog opens again with the refusal on the picker ("This person is not active: choose someone else."), the cursor in the picker, and a fresh list of receivers. This is how the first send handles a refusal (TK8-4).
Actual: the person stays active and nothing moves, which is correct. But the hand-over dialog is closed. The only message is the panel's notice "Not saved: Choose an active member of your firm.", drawn inside the Roles editor (`person-panel.tsx:51` `setError(failed(e))`, shown at `:86` because Owners hold `role:assign`). Nothing says the deactivation failed, and the person has to start over. Any 422 on the re-send behaves the same way, for example a reason refusal or a receiver who was deactivated.

**M3 (Major): "tasks opened meanwhile included" fails when the person had no open tasks when the dialog opened, so new tasks are left with an inactive person.**
Steps: open Deactivate for a person with 0 open tasks. The dialog is today's plain dialog. Meanwhile someone assigns them a task, or another Admin deactivates a third person and hands tasks to this one. Give a reason and confirm.
Expected (BR-13): open tasks are never left with someone who has left. Either the server moves them, or the dialog warns and reads the tasks again.
Actual: the toast says "Sample zero … was deactivated." The task stays assigned to the deactivated person, and the database shows 1 open task on them. Through the API, deactivating a person whose tasks were just handed to them, without `tasks`, returns `tasksMoved: 0` and leaves 2 tasks stranded. Cause: `deactivate-dialog.tsx:44` sends `{ reason }` with no `tasks` when `count` was 0 at open, and `handover.ts:51` moves nothing when there is no choice.

**m1 (Minor): after a refusal, the picker shows "Choose a colleague…" but keeps the refused id.**
After the receiver refusal (TK8-4 path), the list is read again and the receiver who left is no longer offered, which is correct. But the `to` state still holds that receiver's id. Pressing "Reassign and deactivate" again sends `{"to":"<the same id>"}` and gets the same 422. Expected: the client-side message "Choose who gets …'s open tasks, or leave them unassigned." without a server call. Code: `deactivate-dialog.tsx:48` (no `setTo("")`).

**m2 (Minor): closing the dialog with Escape or Cancel puts focus on `<body>` instead of the Deactivate button (WCAG 2.4.3).**
The same happens with PF-6's "Sign out everywhere" dialog, so the cause is shared. One part is specific to this screen: `DeactivateDialog` unmounts the dialog as soon as it closes (`:21`), so the dialog cannot hand focus back.

**m3 (Minor): the reason box counts UTF-16 units and the server counts characters.**
`maxLength={200}` keeps only 100 of 150 emoji, but the server accepts 150 emoji (200 code points). The label says "1 to 200 characters". Code: `deactivate-dialog.tsx:55` compared with `service.ts:91`.

**m4 (Minor): Escape during a send lets the person open the dialog again while the first request is still going.**
With the first request delayed by 3 s, the person can press Escape, open Deactivate again and send "unassign". That send wins. The first request's 409 is lost without a word (the component is unmounted). The outcome matches the last choice, so this is a Minor.

## What held
- Permissions: a Case Manager without `agent/staff:manage` gets 403 on the open-tasks read (GET) and on the deactivate request (POST), and the Team page shows "Not available" with no Deactivate button. A token from another firm gets 404 on both. A request without a token gets 401. An Admin trying to deactivate an Owner gets 403 OWNER_ONLY.
- Bad receivers are each refused with 422 on `fields.tasks`, and nothing changes: the leaver themself, a deactivated person, a suspended person, another firm's person, a random UUID, a malformed id, `"UNASSIGN"`, `null`, `[]`, `5`, `{}` and `{to, extra}`. An uppercase UUID is accepted. Receivers listed: active staff of this firm only, never the leaver, a suspended person, a deactivated person or another firm's person.
- Races: two deactivations of the same person sent at once give 200 and 409 ALREADY_DEACTIVATED, with exactly 1 audit line. Two people deactivated at the same moment, each handing tasks to the other, give one 200 and one 422 on the field, with no deadlock and no 500. A receiver deactivated after the dialog opened is refused on the picker with the cursor there, and nothing changes.
- Double-click on "Reassign and deactivate" sends 1 request and shows 1 toast.
- Reason: empty or spaces → REASON_REQUIRED with the cursor in the reason. 201 characters are cut to 200 by the box, and the API refuses them (REASON_TOO_LONG). A control character is refused. Arabic is saved. More than 2000 characters through the API gets a plain 422.
- 25 tasks: "has 25 open tasks", the first 10, then "and 15 more". 12 tasks: "and 2 more". A long Unicode or right-to-left title wraps. Toast words: "1 open task moved to …", "2 open tasks moved to Unassigned tasks.", and with 1 task "has 1 open task.".
- Keyboard: Tab goes ✕ → picker → reason → Cancel → unassign → confirm and wraps round inside the dialog. Enter in the reason box does not submit.
- Reloading with the dialog open changes nothing. No page errors in any run.
