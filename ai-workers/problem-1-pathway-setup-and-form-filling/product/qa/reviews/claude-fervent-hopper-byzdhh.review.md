# Review round 1: PR #6891, CP1-ACTIVITY (claude/fervent-hopper-byzdhh)

Reviewed commit `8678dd32bdd979cedd92f1995e1f06485330e6f1` against merge base `e57e8e959` (diff read in full: `prototype/studio/` and the PR body).
Risky PR (REVIEW.md §5): a migration, and a change to the card-payment hook. Every Important below must be fixed, or resolved with a one-line reason the reviewer accepts, before Approve.

**2 Important, 2 Nit, 0 Pre-existing**

## What I ran
* The row's test on an isolated copy (port 4436, database `xr_studio_rev1`, `AI_LIVE=off PLATFORM_IDENTITY=local`): **22/22 passed**, and the copy stopped itself.
* The rollback on a fresh isolated copy (4436, then stopped): `rollback.sql` ran with exit 0. The enum went back to its seven kinds, FORCE row-level security stayed on, and the `_prisma_migrations` row was deleted. `prisma migrate deploy` then put `VIEW_DOCUMENT` back. Only the superuser path was run, because the local runner is superuser. The rollback's FORCE-lift branch for a runner that is not superuser was read but not run.
* Journey test (skill journey-test): **not run, no score**. This PR has no screen, and the brief said a browser walk was not needed.

## What holds (checked, no finding)
* **No event on a refused act.** Every door calls `logClientAct` only after its act returned. Refusals throw first: the portal's 404, a refused family save, another client's Still needed, the 409 upload, the link's 403 before "Read this first", a declined card, a replayed payment event. The test proves each one.
* **The audit adapter accepts these lines** (`platform/audit/audit-event.ts:63`). The adapter's request context gets an actor only from a staff or our-staff session (`observability/hook.ts:44-57`). Portal, family-link, person-link and hook requests have no such session, so the `person:<id>` actor is accepted. The firm check also holds: `withFirm` uses the act's own firm, and the request's firm is either the same or unset.
* **Ordering against commits.** Portal, family and person-link writes start after the door's own transaction returns. PAID runs in the hook's `after` list, which runs after the commit (`client-money/card/account.ts:155`) and also in the hourly poll (`poll.ts:63`). A replay returns before the push, so one payment gives one PAID.
* **Logs leak nothing.** The warning carries only kind, source and error class (`client-acts.ts:113`). Summaries name the case number and the act, never a person.
* **Migration.** It is additive: `ADD VALUE IF NOT EXISTS`, and the new value is not used in the same transaction. No check, trigger, index or policy reads `kind`, so the rollback's retype of the column is enough.
* **The builder's reading that "the principal's link" is the family link.** I judged this myself. The reading holds for the save and the upload: `POST …/people/<principal>/link` answers 409 (proved in the test), so the principal really does these acts on the family link. It does not hold for the "documents list": see I1. The `role === "principal"` branch in `linkAct` (`client-acts.ts:76`) cannot be reached under this reading. It is harmless and can stay for a later person link.

## Findings

### I1. Important: background refetches are written as "opened their documents" (and as case views), so the case history and the client's stream get acts the client never did
* **Where:** `api/src/still-needed.ts:95-99` (family link) and `api/src/features/case-document-door.ts:57` (person link). The same applies, less sharply, to `api/src/platform/client-identity/routes.ts` (portal VIEW).
* **Bug class:** a background poll counted as a client act (wrong data, double counting).
* **What happens:**
  * **Family link.** The family link's Still needed panel is read under the questionnaire's view key on purpose. Its comments say "every save refreshes it" (`web/src/runtime/cases.tsx:601-616`). So every questionnaire save on the overview writes a QUESTIONNAIRE_PROGRESS event and also a VIEW_DOCUMENT event, plus a line "The client opened their documents". The client opened nothing. The panel also refetches on every window focus. And Still needed is the family's open items (answers and documents), not a documents list.
  * **Person link.** The documents list polls every 4 s for 2 minutes after each upload while the file is checked, then every 30 s (`web/src/runtime/link-page.tsx:182-192`). That is about 30 "opened their documents" lines in the case history for each upload.
  * **Portal.** The case page refetches on window focus (`web/src/modules/portal/case-page.tsx:43`), so each return to the tab is another VIEW.
  * **Why the test misses it.** It calls each GET exactly once.
* **Fix:** count only the read the client asked for, never a refetch, with a test for each case. Two ways:
  * Let the page mark its first load (for example a query flag or header sent on mount, never on an invalidation or poll), and log only marked reads.
  * Or skip the write when the same person, case and kind already has an event (or, on a person link, a line) within a short window, say 10 minutes.

  The test should then show that a family save followed by the Still needed refetch adds no VIEW_DOCUMENT, and that repeated GETs on `/api/link/documents` add one line, not several. Separately, Still needed on the family link standing for the "documents list" needs the tech lead's ruling. Put it in the PR's question 1. The fix above is needed either way.

### I2. Important: finished link uploads are counted in one process-wide map keyed by link, so a parallel request can drop an upload's line, or log it before its transaction commits
* **Where:** `api/src/front-office/activity/client-acts.ts:100-102`, `api/src/documents/client-link-door.ts:60`, `api/src/features/case-document-door.ts:37-40`.
* **Bug class:** state shared across requests (a race), and a write ordered before its commit.
* **What happens:** `noteFinishedUpload` runs inside the rail's transaction (`rail.ts:202-205`), before that transaction commits. Take two uploads on one link (the link page has an upload button on each line):
  * Request B's `onComplete` notes its upload. Before B's transaction commits, request A's handler returns and `takeFinishedUploads` takes B's count.
  * If A's status is under 400, B's line is written before B commits. If B then rolls back, the history line describes an upload that was never stored.
  * If A was refused (status 400 or more), A deletes B's count and logs nothing. B then takes 0, so B's stored upload gets no line at all.
  * If `rail.handle` throws, the count is never taken. The next request on that link inherits it.

  The PR's question 2 says each upload "is still logged once". The refused-A case shows it is not. The row requires exactly one line, written after the act succeeded.
* **Fix:** keep the count per request. In the route, run `rail.handle` inside an `AsyncLocalStorage` store the route owns (for example `{ finished: 0 }`), have `noteFinishedUpload` increment the current store, and read it after `handle` returns. `onComplete` runs in the request's own async chain. A second request that waits on `#finishing` runs no `onComplete`, so it correctly counts 0. Add a test: two uploads at the same time on one link, one of them refused, give exactly one line.

### N1. Nit: the warning names the wrong door for lookup acts
* **Where:** `client-acts.ts:112-113`.
* **What:** when `a` is a lookup, `source` falls back to `"link"`, including for `familyAct` (the family link) acts.
* **Fix:** pass the source with the kind, as the kind is passed now. Bug class: wrong log field.

### N2. Nit: the test prints the client's portal session token
* **Where:** `tests/check_cp1_activity.ts:35`.
* **What:** the setup line prints `A.detail`, which includes the stand-in JWT, into the check's output (and CI logs).
* **Fix:** print the status codes only. Bug class: secret in output.

## Questions (left-out work, for the tech lead to add rows)
* MESSAGE, a link SUBMIT and the portal's document open are left out, each waiting on a client door that ADOPT-02C does not allow yet (named in the PR). MESSAGE is also not added to the enum (Lead 7 asked for VIEW_DOCUMENT only).
* People with no client record (spouse, dependants) get history lines only. Their events wait on a client-record door.
* PAID is also written when the hourly poll records a payment the hook missed. Its source still says `pay-link`, which is right for the act, but this is not stated in the PR.
* The rollback branch that lifts FORCE for a runner that is not superuser has not been run on such a runner (RDS shape). Whether a migration-rollback suite should cover it is for the Lead.

Reviewer: Changes 8678dd32bdd979cedd92f1995e1f06485330e6f1

# Review round 2: diff only, `8678dd32bd..f1d520ebed` (code fix ea08143f3; the later commits change only records)

**0 Important, 0 Nit, 0 Pre-existing**

## What I ran
* The row's test at `f1d520ebed83b6322bdac3a7b270b593600ee602` on an isolated copy (port 4436, `xr_studio_rev1`, started and stopped in the same command): **26/26 passed**.

## Each round-1 finding
* **I1 (background refetches written as client acts): fixed at the root cause.** `writeClientAct` (`client-acts.ts`, `READ_KINDS` and `READ_WINDOW_MS`) now writes a VIEW or VIEW_DOCUMENT only when no line with the same actor, case, action and door exists in the last 10 minutes. The check runs inside the act's own transaction, after `pg_advisory_xact_lock(hashtext(key))`. The checks I made:
  * **The lock under xr_app.** An advisory lock needs no privilege, so it works under xr_app. A hash collision only makes two unrelated reads wait for each other.
  * **Two reads at once.** The transaction runs under READ COMMITTED, so the second reader, once it has the lock, sees the first reader's committed line. Two reads at once therefore give one line.
  * **The read under the firm wall.** The `audit_event` read runs under `withFirm(act firm)` and names `firmId`, so the wall admits it. It uses the `(firm_id, at)` index.
  * **The event follows the line.** The event and the line are written in the same transaction, so the event is deduplicated with the line.
  * **Fail tests:** A1 (three re-reads of the case: no event, no line), A3 (Still needed refetched after a save: no event, no line) and A6 (five polls of the link's documents list: no line). All three pass.

  Using Still needed as the family link's documents list is now question 2 for the tech lead. That is the right place for it, and it does not block this PR.
* **I2 (finished uploads counted in a process-wide map): fixed at the root cause.** `countingFinishedUploads` runs `rail.handle` inside an `AsyncLocalStorage` store the route owns, and `noteFinishedUpload()` increments only that store.
  * **The count reaches the route.** `onComplete` runs in the request's own async chain: through the rail's own `#ctx.run`, then `tus.handle`, then `finish`, then Prisma's interactive transaction callback. A6's single upload (1 line) proves the count gets back to the route.
  * **A refused request cannot take another's count.** It now counts only its own store.
  * **The rail throws.** The `await` throws and nothing is logged; no count is left behind.
  * **A second request waiting on the same finish.** It runs no `onComplete` (`#finishing`), so it counts 0, which is correct.
  * **The new test.** Two uploads at once on one link, one stored and one refused, give exactly 1 line (it passes). Timing makes the old race hard to hit in a test, but the fix is structural: no state is shared between requests.
* **N1: fixed.** Each door passes its own source. The event is renamed `client_act_not_logged`, because the logger rejects dotted names. The breaker's m2 is fixed in the same change.
* **N2: fixed.** The setup line prints `A.detail.slice(0, 2)`, the two statuses only. In the run it printed `[200,200]`.

## New in the diff (checked, no finding)
* The case-number lookup for a door that named none (the card hook, breaker n1) reads `case` inside the act's firm. A5 passes, and the line reads "case C-…".
* `logClientAct`'s new `source` argument is only used for the warning. The write still takes its source from the act.

Reviewer: Approve f1d520ebed83b6322bdac3a7b270b593600ee602
