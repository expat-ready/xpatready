Title: migration: runtime: CP1-ACTIVITY — every client act at our client doors leaves an activity event and a case-history line (R1.62)

Migration: `20261214190000_front-office-activity__cp1_activity_view_document` adds one enum value, `FoPortalActivityKind.VIEW_DOCUMENT`. Additive: no table, row, check, trigger or function changes; the new value is not used in the migration's transaction. It ships a `rollback.sql` (stops in words if a VIEW_DOCUMENT event is kept, else puts back the seven-kind enum). Schema baton: re-dated 14 Dec to 20261214190000 on the tech lead's answer (comment 7709967602): after main's newest (20261214094800) and after the stamps in flight ahead (20261214101500, 20261214170000, 20261214180000). Shared contract touched: `ports/portal-activity.ts` (`PORTAL_ACTIVITY_KINDS` gains `VIEW_DOCUMENT`, additive), so the Lead reads the diff before merge (P-423).

## Explainer
What changed: when a client does something at one of our client doors, the firm now sees it twice. It is an entry on the client's activity stream (FO-14's stream, which staff read on the person's engagement) and a line in the case's history. The acts covered are: opening their case on the portal, saving questionnaire answers, opening their documents list, uploading a document, and paying an invoice by card through the pay link. Each act gives exactly one of each, written after the act has succeeded. The write is "fire-and-forget": it never slows down or fails the client's act, and if it fails, the server logs one warning.
Why: backlog row CP1-ACTIVITY (CR-647, CP-1-89), in the reduced scope Lead 7 set on 13 Dec: portal case view = VIEW; the principal's link: questionnaire save = QUESTIONNAIRE_PROGRESS, upload after it finishes = UPLOAD, documents list = VIEW_DOCUMENT; pay-link webhook = PAID. Only the principal's link logs events; other people on the case get the history line only. The migration adds VIEW_DOCUMENT only.
What could break: nothing a person does today. A refused act writes nothing. Staff using the same case routes write nothing new. A failed write is a warning, never an error the client sees.

## What and why
* `front-office/activity/client-acts.ts` (new): `logClientAct(db, act)` writes one event, through FO-14's `recordPortalActivity`, and one audit line in a transaction of their own. The line has action `client.<act>`, entity `fo_portal_activity_event`, the case named, and actor `person:<id>`. It runs in the act's firm and starts after the act's own work has committed. A door passes either the act itself or a lookup, which runs inside the deferred write. Helpers:
  * `familyAct`: the family link's client login (only an actor whose duty is to answer, only on their own case; the event names the case's client record).
  * `linkAct`: a person link (the client record only for the principal; history line only otherwise).
  * `noteFinishedUpload` / `takeFinishedUploads`: the CLIENT_LINK door's onComplete notes a finished upload; its route logs it once the rail has answered, so only after the rail's transaction committed.
* Doors wired:
  * Portal `GET /api/portal/cases/:id` → VIEW. This route only: the portal's Still needed read also checks the case through `ClientIdentity.case`, and it is not a second view.
  * Family link (`/api/runtime`, client login): the eight questionnaire writes (answers, relative answers, rows, none-apply) → QUESTIONNAIRE_PROGRESS. `GET cases/:id/still-needed` (the client's documents list) → VIEW_DOCUMENT. `POST checklist-lines/:id/documents` → UPLOAD.
  * Person link (`/api/link`): questionnaire writes, `GET documents` and finished tus uploads → history line only (no client record).
  * Card hook: a confirmed, newly recorded card payment → PAID, after the commit, with the invoice's person and case. A replayed event, a declined card and a payment that cannot be booked write nothing.
* `ports/portal-activity.ts`, `prisma/schema/front-office-activity.prisma` and the migration: VIEW_DOCUMENT.

## Plan
1. Kind (port, schema, migration and rollback).
2. The helper; wire the five doors (portal, family link ×3, pay hook) and the person link's three.
3. `tests/check_cp1_activity.ts` on an isolated copy: each door, a pass and a fail; cross-firm denial.

## Done when; stop after 3 tries
Done when: `tests/check_cp1_activity.ts` passes (a Sample client does each act once on the portal and once on a link: exactly one event of the right kind and one audit line naming case and act; a failed act gives none; another firm's staff cannot read the events), and the reviewer agent approves. Stop after 3 tries.
* On the portal, a case view: **A1 pass**: one VIEW event and one line naming the case, as `person:<client record>`. **A1 fail**: another client's view (the one 404) gives none, and the portal's Still needed read is no second view.
* On the principal's link, a questionnaire save: **A2 pass**: one QUESTIONNAIRE_PROGRESS event and one line. **A2 fail**: a refused save (a question the case does not ask) gives none, and the case officer's save on the same route gives none.
* Documents list: **A3 pass**: one VIEW_DOCUMENT event and one line. **A3 fail**: another client's login (refused) gives none.
* Upload: **A4 pass**: one UPLOAD event and one line. **A4 fail**: a refused upload (the same seen version again, 409) gives none.
* Pay link: **A5 pass**: a card payment the processor confirmed (the fake rail's "Pay (test card)", posted to the real hook) gives one PAID event and one line. **A5 fail**: a declined card gives none.
* A person link (the spouse; no client record): **A6 pass**: a save, the documents list and a finished upload each give one history line and no event. **A6 fail**: before "Read this first" (403), and a refused upload (another person's line, 404), give nothing.
* Cross-firm: **A7 pass**: Client A's firm reads VIEW, QUESTIONNAIRE_PROGRESS, VIEW_DOCUMENT, UPLOAD and PAID on the engagement. **A7 fail**: the other firm's staff get the one 404, and that firm's wall (`xr_app`, its `app.firm_id`) reads none of the events.

Mutation: platform/client-identity/routes.ts case view without logClientAct -> A1 pass "exactly one VIEW event" fails (exit 1)
Mutation: client-acts.ts familyAct without its two client guards (the answer duty and the case's own client login) -> A2 fail "the case officer's save on the same route is no client act" fails (exit 1)
Mutation: client-acts.ts writeClientAct without the audit line -> A1 to A6 "one line" passes fail (exit 1)
Mutation: client-acts.ts writeClientAct without the read window (READ_KINDS) -> A1, A3 and A6 "re-reads are no new act" fail (exit 1)

## Checks
* On 7f0b09a7a (code; the records commit after it changes only this body), by `run-suites.sh --only` (`--changed` selects ALL: `ports/portal-activity.ts` is a shared contract, so the suites of the touched files and of the activity stream, portal, link doors, Still needed, card hook and walls; the PR's check runs the rest): `check_cp1_activity` 22/22, `check_fo14_activity` 61/0, `check_pf4p_client_identity` 67/0, `check_pf4pa_activation` 82/0, `check_pf4ps_portal_stream` 34/0, `check_pf4pw_portal_access` 74/0, `check_csd1_doors` 36/36, `check_csd1_part3` 22/22, `check_cp1_stillneeded` 39/39, `check_c616_privacy` 48/48, `check_fo7c2b_card_event` 53/0, `check_fo7c2b_fake_pay_page` 25/0, `check_pf12_walls` 111/0; exit 0.
* Round 1 fixes, on ea08143f3, by the same `run-suites.sh --only` list: all 13 PASS, `check_cp1_activity` 26/26 (`check_csd1_doors` 36/36, `check_csd1_part3` 22/22, `check_cp1_stillneeded` 39/39, `check_fo7c2b_card_event` 53/0, `check_pf12_walls` 111/0, the rest as above); exit 0. `typecheck.mjs`: no new type errors.
* After the merge of main (f328fbf7e5, one import conflict in `client-identity/routes.ts`, both sides kept) and the re-date to 20261214190000 (9813143390): `run-suites.sh --only` the same 13 plus `check_cp9_3_employer_roster` (main's side of the conflict), on dff76aee8c: all 14 PASS (`check_cp1_activity` 26/26, `check_csd1_doors` 36/36, `check_csd1_part3` 22/22, `check_cp1_stillneeded` 39/39, `check_pf12_walls` 111/0, `check_cp9_3_employer_roster` 48 passed, the rest as above); exit 0. `typecheck.mjs`: no new type errors (exit 0). `graph.mjs --check` exit 0; any ratchet 413 = base, exit 0; `pr-migration-stamp.sh` PASS (after main's newest 20261214094800). Review round 3, diff since 5a2b9c81a4: Approve 9813143390, 0 findings (`claude-fervent-hopper-byzdhh.review-r3.md`).
* CodeQL alert 116 (js/polynomial-redos, `platform/files/file-type.ts:188`), fixed at the root on the tech lead's answer (comment 7711570984), as on #6805: `cleanBase`'s `/[.\s]+$/` and the same pattern in `correctedName`'s extension loop are now one plain loop, `dropTrailingDots`, linear time, same result. `cleanBase` is exported for the test. Fail test in `check_pff4_file_type.ts` (5 new checks): 50,000 tabs then x and 50,000 spaces then x are cleaned under 100 ms, 50,000 spaces before `.pdf` named under 100 ms, `passport.exe. ` still becomes `passport.exe`, and 10 edge names give the old pattern's result. Mutation: the old pattern put back in `dropTrailingDots` -> `tsx studio/tests/check_pff4_file_type.ts` fails (81 passed, 2 failed: 1011 ms and 2094 ms against 100). The tabs case passes on the old code too (control characters are removed before that step); the spaces cases are the ones that fail. `check_pff4_file_type` 83/0.
* Review round 4, diff-only on 6a3406e3d1..65d4a32909: Approve 65d4a32909, 0 Important, 1 Nit (`claude-fervent-hopper-byzdhh.review-r4.md`). The reviewer found the loop equal to the old pattern on all 65,536 single characters and 300,000 random strings, and kept the second replacement in `correctedName` (its own check fails alone on the old pattern: 82 passed, 1 failed). Nit (the test comment at `check_pff4_file_type.ts:197` says "spaces or tabs"; tabs are removed before that step, so the tabs case is a regression check, not a fail test): answered here, not pushed, so the approved code head stays; it rides with the next code change.
* `gates` red on 7e75287673 (try 1): eslint `no-control-regex` in the new test's copy of the old clean-up (`check_pff4_file_type.ts:207`), not in `file-type.ts`. Fixed in the test only: the copy drops its control-character step (the edge names hold none; the tab in one name became U+2003), and the round 4 Nit is fixed with it (the comment now says spaces; the tabs case is named a regression check). `npx eslint` on both files exit 0; `check_pff4_file_type` 83/0.
* Checks for the CodeQL fix, on 65d4a32909 (the code of the redos fix; 0ee3e0311d changes only the test's reference copy and a comment): `run-suites.sh --only` 6 suites, all PASS: `check_pff4_file_type` 83/0, `check_csd1t_file_type` 59/59, `check_pffw_files_limits` 45/0, `check_pff2_uploads` 52/0, `check_csd1_files_port` 24/24, `check_cp1_activity` 26/26; exit 0. `typecheck.mjs` on 0ee3e0311d: no new type errors. Review round 5, diff-only on 65d4a32909..0ee3e0311d: Approve 0ee3e0311d, 0 findings (`claude-fervent-hopper-byzdhh.review-r5.md`).
* The row's test, tries: 1 (9/17: the principal's person link refused, 409 → question 1), 2 (19/21: the client cannot read the staff checklist; the documents list is Still needed on the family link), 3 (22/22).
* Each mutation above run on its own isolated copy and reverted: 3 caught (exit 1). A first mutation 2 that removed only the duty check survived (exit 0): the case's own client login check stops a staff save too, so the duty check is a second guard; the mutation that removes both is caught.
* `typecheck.mjs`: no new type errors (15 known). `graph.mjs --check`: exit 0. `count-any.mjs --against origin/main`: 413, the same as the base.
* Not run here: the walk at 1440 px (no screen changes).

## Questions for the tech lead
1. **"The principal's link" is the family link.** The case's client cannot have a person link: `POST /runtime/cases/:id/people/<principal>/link` answers 409, "…answers on their own family link (they are the client on this case)". So I wired the principal's acts on the family link (the client login on `/api/runtime`): its questionnaire writes, its Still needed read (the client's documents list there) and its checklist upload. The person link's three doors (`/api/link/…` save, `GET /api/link/documents`, a finished tus upload) are wired for the other adults on the case, history line only, as you set. **Recommendation:** keep this reading. Try 1 found it (the principal's person link was refused); tries 2 and 3 built and proved it.
2. **The family link's "documents list" is its Still needed read** (the reviewer's point under I1). The family link has no other list of the client's documents. Still needed is the open-items panel on the questionnaire's overview, listing the documents still to give. With round 1's window it is logged at most once per 10 minutes, not on every refetch. **Recommendation:** keep it as the family link's VIEW_DOCUMENT until ADOPT-02's Documents tab gives the client a real documents door, then move it there.
3. **The read window is Sample.** VIEW and VIEW_DOCUMENT are logged at most once per person, case and door in 10 minutes; no requirement names a window. **Recommendation:** keep 10 minutes until the founder or the requirements name one.

## Review findings, each answered once (round 1 on 8678dd32bdd979cedd92f1995e1f06485330e6f1: reviewer Changes, 2 Important, 2 Nit; breaker Changes, 1 Major, 2 Minor, 3 Nit)
* **Reviewer I1, breaker M1 and m1** (a page's own refetches and polls were written as client acts): fixed in ea08143f3. VIEW and VIEW_DOCUMENT are written at most once per person, case and door in 10 minutes (Sample), under a per-key transaction lock, so two reads at once still write one. Fail tests:
  * **A1 fail (I1):** three re-reads of the portal case add no event and no line.
  * **A3 fail (I1):** Still needed refetched after a save is no second VIEW_DOCUMENT.
  * **A6 fail (M1):** the link page's five polls of the documents list write no further line.
  Mutation: client-acts.ts without the read window -> those three fail (exit 1).
* **Reviewer I2, breaker n2** (finished link uploads counted in a shared map keyed by link): fixed in ea08143f3. Each upload route counts its own request's finished uploads in an AsyncLocalStorage store it owns, and logs them only when the rail answered below 400. A rail that throws loses its count; it never passes it on. **A6 pass (I2):** two uploads at once on one link, one stored and one refused (404), give exactly one line.
* **Reviewer N1, breaker m2** (the warning's door said "link" for family-link acts, and its dotted name was logged as "message"): fixed in ea08143f3. The name is `client_act_not_logged`, and each door passes its own source.
* **Reviewer N2** (the test printed the portal session token): fixed in ea08143f3; the setup line prints the statuses only.
* **Breaker n1** (the PAID line named the case by its id): fixed in ea08143f3; the write reads the case's number when the door did not name it.
* **Breaker n3** (saving the same value again with the current version writes one QUESTIONNAIRE_PROGRESS): kept. The save succeeded (200) and is the client's act. Recommendation: no change.
* **Reviewer's note, PAID from the hourly poll:** the poll records a payment the hook missed through the same `paid()`, so its PAID is written there too, with source `pay-link`. One payment still gives one PAID: a replay returns before it, and the breaker forced the poll twice.
* **Reviewer's note, the rollback:** run on a superuser copy by both agents. It stops in words while a VIEW_DOCUMENT event exists, otherwise rolls back cleanly, keeping the triggers, row-level security and the policy. The branch for a runner that is not superuser was read, not run.

## Round 2 (diff only, 8678dd32bd..f1d520ebed): reviewer Approve, 0 findings; breaker Approve, 1 Nit
* Breaker's Nit: the 10-minute read window compares the app's clock with the database's time on `audit_event.at`; a drift between the two shifts the window by that much (none on one host). Recommendation: no change now; if the API and the database move to separate hosts, read the window's start from the database (`now()`).
* Both re-ran `check_cp1_activity` 26/26 on their own isolated copies. The breaker re-attacked each fix: polling, parallel reads, races of a good and a refused upload, a rail error provoked after the finish, a refused history line, and the PAID words. All held.

## Left out: follow-up notes
Each waits on a client door that ADOPT-02C does not allow yet:
* **MESSAGE**: no client-to-firm message door exists on the portal or a link.
* **A link SUBMIT**: neither the family link nor a person link has a submit route; a save is the only questionnaire act.
* **The portal's document open**: the portal has no document door (Still needed is a list; ADOPT-02's Documents tab will be the door).
* **The people with no client record** (a spouse, a dependant, a relative): their link acts write the case's history line only. An activity event needs a firm client record (`fo_person`), which they do not have until a client-record door for them exists.

Duplicate check: searched BACKLOG*.md (CP1-ACTIVITY only as its own row and as named overlaps in ADOPT-02C and the S4 batch 4 shaping record), open PRs (GitHub search "CP1-ACTIVITY": only #6780, AG17-OFFER, a loose match touching other files), main's code at e57e8e959 (`ports/portal-activity.ts` with seven kinds; only sign-in and activation write events) and qa/BUGS.md (none); none.
Docs read: none (no new library API: Prisma and NestJS calls as already used in these files).
Cost: US$0 (no model call; live AI off; the fake card rail).
On the demo: no screen shows it yet (no page reads the engagement; ADOPT-02 will). After a client opens their case on the portal (:4400 › portal), answers, opens Still needed, uploads and pays on the pay link, the API read `GET /api/front-office/people/<their id>/engagement` lists VIEW, QUESTIONNAIRE_PROGRESS, VIEW_DOCUMENT, UPLOAD and PAID, and the firm's activity log has one "The client … (case C-…)" line each.
qa/built: none (R1.62 is not finished by this row).
Card unchanged: api-platform, api-client-money, api-features (no entry point, invariant, table or test of theirs changes beyond the wired calls); front-office's row list `MODULE.rows/CP1-ACTIVITY.md` added.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKown5huwZ7t9bUWZ6Lc
