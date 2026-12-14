Title: runtime: IJ-5 — the Studio's second-person rules on our staff ids (shared contract: core.ts actorKey, sameActor, actorNameOf)

**A changed shared contract** (`core.ts` gains `actorKey`, `sameActor`, `actorNameOf`, `ourStaffLineWords`; `studio.ts` `peopleNames` takes an optional names map). Permissions path. Runtime lane. No migration. Live AI off, US$0.

**IJ-5** (BACKLOG, front door rows; P-841; P-65, P-266; `design/front-door-concept-2026-11-25.md` §5). Waits on IJ-4: merged (https://github.com/expat-ready/xpatready/pull/6888).

Item: none (no Release 1 row: `task-spec.py IJ-5` answers "no Release 1 row IJ-5"; TRK-8D-30)

## What and why
Since IJ-4, a Studio step runs as one of our own content staff, stored as `ourstaff:<id>`. This PR makes the second-person rules compare those ids, and makes readers name our staff without leaking them:

* **One key per person** (`core.ts` `actorKey`, `sameActor`): `ourstaff:<id>` and `staff:<id>` compare their id in lower case; a simulated id (`user-A`) compares as written; empty is nobody, never anybody; never a name (two staff members with one display name stay two people).
* **The rules that use it**:
  * Release (`studio.ts` `approve`, `releaseRows`; `programs.ts` shared-draft release): the author and the submitter never release. `draftAuthors` returns one key per person; `canRelease` gets keys.
  * Sign-off (`studio.ts` `signoff`): the submitter never signs their own submission.
  * Merges (`forms.ts`): a different person approves or decides a merge (P-15, P-65).
  * Library changes and renames decided on To review (`library-changes.ts` `decide`): neither the proposer nor the person who applied the draft decides. `review-queue.ts` and `review-proposals.ts` read "mine" the same way.
  * An uploaded file's source (`intake.ts`): checked by a different person.
* **Names** (Lead 8's ruling on #6888, Question 9: "a staff name shows only to staff of the same firm and never reaches a log or the client side; otherwise the role shows"):
  * Older history keeps its simulated names: `user-A` still reads "Configuration author" (`actorNameOf`, `peopleNames`, QA-74).
  * The Studio's own readers (only our staff reach them) name our staff: the combination's releases ("approved by"), who changed the people list, the 409 "Changed by …" messages (`studio.ts`, `document-sets.ts`), the AI work views (`ai.ts` `personName`), and the activity feed read by a configuration person. Read with `content-staff.ts` `ourStaffNames`: one query.
  * `/api/releases` is a case-side read firm staff reach too: our staff show by role ("Content author", "Content approver"), never by name.
  * `/api/activity` read by a firm's staff member: the database wall hides our staff from a firm's request (`plat_system_*` policies, "no firm"), so `who` reads "ExpatReady staff member". The line's words, which begin with the staff member's name (Audit.log's convention since IJ-4), are rebuilt without it (`ourStaffLineWords`: "ExpatReady staff member submitted the configuration "wp.family""), and their detail is dropped.
  * A staff member no longer here reads "ExpatReady staff member", never the raw `ourstaff:<uuid>`.

Not done here: the web still names people from the simulated list (`session.actors`) and sends `x-actor`. IJ-6 moves the pages onto the session. Other "A person" fallbacks in Studio name helpers (`library-items.ts`, `form-uses.ts`, `structure.ts`, `eligibility.ts`, …) are left: they never show a raw id.

Duplicate check: searched `BACKLOG*.md` and `history/BACKLOG-done-*.md` (IJ-5 only in its own row and in STAGING-RESET-STREAMS, which waits on it), open PRs (titles and branches: none for IJ-5 or second-person rules), `main`'s code (`sameActor`, `actorKey`: none), `qa/BUGS.md` (no IJ-5); none.

## Done when
Done when: `tests/check_ij5_second_person_staff.ts` shows the same staff member cannot submit and approve one release; two different content staff can; an old line written as `user-A` still reads "Configuration author"; and the reviewer approves. Stop after 3 tries (1 used).

`tests/check_ij5_second_person_staff.ts` on an isolated copy (`isolated.sh rt_ij5 4595 start AI_LIVE=off PLATFORM_IDENTITY=local PLATFORM_SYSTEM_IDENTITY=local`): **29 passed, 0 failed, exit 0**. On the Sample's work-permit combination, through the API with the three Sample content staff's sessions:
* `PASS  IJ-5 fail (a): they cannot sign their own submission (403)`
* `PASS  IJ-5 fail (a): the same staff member cannot submit and approve one release (409, a different person releases it)` (an author who also holds the approver role), and nothing released
* `PASS  IJ-5 fail (b): the submitter cannot approve what they submitted (409, 'you submitted it')` (an approver who also holds the author role submits another staff member's change), and nothing released
* `PASS  IJ-5 pass (c): two different content staff release it (201)`; the release row names them by `ourstaff:<id>`; the combination says who approved by name; `/api/releases` by role
* `PASS  IJ-5 pass (d): an old line written as user-A still reads 'Configuration author'`; our staff's line reads their name; a firm's staff member reads "ExpatReady staff member" and the line's words without the name
* Without a server: one key however a staff id is spelt; two staff are two people; nobody is never anybody; `canRelease` on staff keys.

Mutation: in `api/src/studio.ts` `approve`, `submitter: { user_id: actorKey(sub.submittedBy) … }` → `user_id: "nobody"` → part (b) releases (201): **21 passed, 7 failed** (`FAIL IJ-5 fail (b): the submitter cannot approve what they submitted` … status 201), restored after.

Explainer: not applicable (no screen change; API only, the web is IJ-6).

## Checks
* (filled in below as they run)

Docs read: none (no new library API).

## Review
* (rounds below)

## Questions
1. Question for the tech lead: `/api/activity` for a firm's staff member cannot show our staff's role, because the wall hides `plat_system_*` from a firm's request. I show "ExpatReady staff member" and rebuild the line's words without the name. Recommendation: keep (the wall stays whole; no new bypass use); a role there would need a definer lookup of its own.
2. Question for the tech lead: IJ-4's configuration lines carry the staff member's name in their words (`${actor.name} submitted …`), and the audit trail keeps them. Firm readers no longer see them (above). Recommendation: keep the words in the trail (our own console and the Studio read them); no change to Audit.log.

Context share: about 35%. Cost: US$0.
