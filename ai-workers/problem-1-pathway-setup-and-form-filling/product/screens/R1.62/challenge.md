# PF-4ps (R1.62, client login portal): independent challenge of `concept.md`

Independent challenger, 6 Dec 2026, did not draft the concept; read on d4ee33f323

Read: `concept.md`, `shape.md`, BACKLOG rows PF-4ps, PF-4pw, PF-4pa, `EXPERIENCE.md` §3-§7, `STANDARDS.md` §2-§6, and the code named below on this branch. I did not run the app. Paths below are relative to `prototype/studio/`. The team's client app (`code/`) is not in this clone, so the retrofit side is **Unverified**, as the concept already says.

## Verdict
**Build after these changes.** The rules, states, copy and contract match the merged API almost line for line. But as written, the walk cannot open the invitation (B1). The stream route's placement would break five existing suites and the FO-14 suite (M1). And (b) is about twice the size of one PR (M2).

## Objections
**B1. Blocker. The J-62 walk cannot open the portal invitation in the demo inbox.** *Needed for the proof.*
* **What breaks.** W1 ("the email lands in the demo inbox (`/inbox`)"), W2 (the client opens the email's link) and the BACKLOG row's own walk ("the client opens the email in the demo inbox"). On the demo, nobody can activate a portal account by hand at all.
* **Evidence (fact, high confidence).** The `/inbox` page reads only `/api/demo/inbox` (`web/src/runtime/link-page.tsx:236`), which lists the case side's `demo_message` rows (`api/src/person-link.ts:477-486`). The invitation goes through `MessagePort` (`client-identity/staff/service.ts:179`). The local adapter "never writes demo_message" (`platform/messages/channels/email/local.ts:1-3`). Platform mail is listed only by `GET /api/demo/platform-inbox` (`platform/messages/demo-inbox.ts:53-57`), and no web page calls that route (a grep of `web/src` finds nothing). j_19 and j_100 read it by API.
* **Fix.** In (c), `DemoInbox` also lists `/api/demo/platform-inbox` for the address and draws "Open your link" for a `/portal/<key>/activate/<token>` link. That is about 40 lines in `link-page.tsx`, a runtime file, under the same owner's OK as Q3. W1 then checks the page, and W2 clicks the link like a person. The weaker alternative: j_62 reads the link by API and the PR says "Works-equivalent".

**M1. Major. The stream route as placed breaks existing suites, and the touch list misses them.** *Needed for the proof.*
* **What breaks.** Put on `PortalController` with a new injected port, the route breaks five suites. Each mounts `PortalController` with its own providers, so Nest cannot resolve the port: `tests/check_pf4p_client_identity.ts:78`, `check_pf4pa_activation.ts:63`, `check_pf4pw_portal_access.ts`, `check_pf113_maintenance.ts:106`, `check_pf114_banner.ts:83`. Providing the port in `features/front-office-activity.ts` instead fails `check_fo14_activity.ts:167` (`controllers.length === 1 && providers.length === 3`).
* **Fix.** Give the route its own `PortalStreamController` (`@PortalClient`) in the new `client-identity/stream.ts`. This follows the comment at `routes.ts:44-46`: activation and sign-in each have their own controller "so a module that mounts only PortalController needs no password port". Register it in a new feature file `features/platform-client-portal-stream.ts`, together with `{ provide: PORTAL_STREAM, useExisting: Engagement }`. Then `routes.ts` and `front-office-activity.ts` stay untouched.
* **Module boundary (judgment, high confidence).** The front-office service is reached only through the token, so this breaks no boundary. It is cleaner than the precedent, where `activation.ts:23` imports the front-office adapter directly.

**M2. Major. PR (b) is about 1,300 to 1,600 changed lines, not under 800.** *Needed for the proof.*
* **Evidence.** The booking pages are the comparable public frame with states: 803 lines (`web/src/modules/front-office/booking-public/`). Their browser tests run 318 and 302 lines, and `j_19.ts` is 167. (b) adds 10 web files, an API route, two tests and a journey.
* **Fact apart from judgment.** The CI size check was removed on 3 Dec (`.github/workflows/pr-rules.yml:2`), so (b) would still merge. The 800-line cut is `shape.md`'s own, and it buys reviewer depth on a public door.
* **Fix.** Split (b) into three PRs:
  * **(b1)** the stream controller, its feature file and a new `tests/check_pf4ps_stream.ts` (pass and fail: only the client's own updates; `activity` absent; `caseNumber` only for the client's own case, else null; a staff token gets 401; firm-zone date at 23:30), about 250 lines.
  * **(b2)** `session.ts`, the frame, Activate, Sign in, Forgot password and the states, with their browser checks.
  * **(b3)** Home, the Case page, `j_62.ts`, `qa/built/R1.62.md` and the `Completes:` line.

**m1. Minor. W5's "Restore → Home again" cannot pass.** *Needed for the proof.* Restore keeps earlier sessions ended (`staff/service.ts:117`, `:221`), so the old token gets 401 `SESSION_ENDED` (`client-identity/service.ts:121`). Fix: W5 and BR-6's test read "Restore → Please sign in again → sign in → Home".

**m2. Minor. The Sign in page never draws the brand.** *Needed for the proof.* `useDrawnBrand` decides only once it has the firm's name (`booking-public/brand.tsx:40-51`), and nothing gives the name before sign-in. Activate has it from the link check and Home from `/me`. Fix: Sign in uses `usePublicBrand(firmKey)` directly. The key comes from the page's own address, so the booking pages' cross-firm worry does not apply. Test BR-8 on Sign in too.

**m3. Minor. The panel and the header promise things the API does not give.** *Not built.*
* The API lists 20 invitations and sets `moreInvitations` only past 20 (`staff/service.ts:40`, `:254`). Showing 5 hides the 6th to 20th with no hint.
* `sentBy` is `staff:<uuid>` (`identity/audit.ts:41`), so a "by" column puts an id on the main path (EXPERIENCE §5).
* `/me` gives one `name`, not a first name (`client-identity/service.ts:183`).
* Fix: list the API's 20 and fold after 5; drop "by" (the audit trail has it); the header shows `name`.

**m4. Minor. Module cards are missing from both touch lists.** *Needed for the proof.*
* `module-cards.py` fails a PR that changes `web/src/modules/**` (web-shell card), `web/src/runtime/**` (web-runtime card) or `api/src/features/**` (features card) without a card change or a `Card unchanged:` line.
* BR-2 cites a "web card invariant" that does not exist yet: `web/src/MODULE.md` names only the staff and system sessions.
* Fix: (b2) adds the portal plane's invariant to `web/src/MODULE.md`. Each PR uses its own fragment name (`PF-4ps-c.md`, `PF-4ps-b1.md` and so on), so the two never create the same file.

**m5. Minor. The activate page carries a token in its address.** *Needed for the proof.* Set `<meta name="referrer" content="no-referrer">` on that page, as the link pages send `Referrer-Policy: no-referrer` (`api/src/person-link.ts:494`). After success, go to Home with `replace` so the token leaves the browser history. This follows the OWASP cheat sheets the concept cites in §4b.

**m6. Minor. The J-62 fixture is not named.** *Needed for the proof.* W1-W4 need Client A and Client B in one firm, each a principal with an email and a case. Invite refuses anyone else with `NOT_PRINCIPAL` (`staff/service.ts:163-164`). Fix: say how they are made, either through the app's own client conversion or with PF-4pw's SQL fixture (`tests/check_pf4pw_portal_access.ts:108`).

## What is sound
* **Contract.** Every route, code and word in §6 matches the code: the link check (`staff/routes.ts:46`), activation's one 404 and 422 `fields.password` (`activation.ts`), sign-in, `/me`, the cases view's fields (`client-identity/service.ts:219`), and the access state and its actions (`staff/service.ts:244-256`).
* **BR-9 matches the server.** Each state's buttons match the server's `from` lists. The key seeds match too: Billing has `agent/case:show` but not `agent/portal:list`, so it reaches `/clients/:id` and sees no panel (pf3 migration, lines 593-598 and 891-895). The embed goes after `IdentityCheckPanel` at `runtime/clients.tsx:186`, behind `fo_person_id`.
* **Routing.** `/portal/*` is no `APP_ROUTES` entry. Module routes mount bare, outside `KnownPerson` and any staff shell (`App.tsx:47`, `modules.tsx:91`). No registry needs changing, and `check_pf1_module_routes.ts` keeps no module list. The booking pages' own frame (no Studio `Frame`) is the precedent for a public page.
* **W3 works on a local isolated copy.** `tell` waits for the dispatch (`front-office/activity/service.ts:79`). On local the email adapter is the local one (`messages/send/channels.ts:20`), which marks the row SENT (`local.ts:1-3`). `delivered` counts SENT and DELIVERED (`service.ts:91-94`). The Case Manager holds `agent/portal:message` (pf3 migration, line 901). The invitation link points at the copy, not :4400 (`tools/isolated.sh:90` sets `STUDIO_PORT`; `branding/image-setting.ts:39`).
* **Order.** (c) before the last (b) part is right, since W1 needs the panel. The two PRs' code files are disjoint; only the card fragments could collide (m4).
* **Scope.** The concept adds nothing beyond the row. Everything it leaves out is named as Not built.
* **The three questions to the tech lead.** Each recommendation is sound:
  * Q1 (token in sessionStorage now, an HttpOnly cookie later): give the follow-up row its ID before (b2) merges, because CP-1-91 names the client portal.
  * Q2 (one "Last update" per person, as FO-14 is merged): right.
  * Q3 (the embed goes on the runtime's `/clients/:id`): right.

## Back-end plan
| Element | Record | API | Rule | Test |
|---|---|---|---|---|
| Activate | `platform_client_invitation`, `platform_client_credential` | `GET` and `POST /api/portal/invitations/:firmKey/:token[/activate]` (merged) | BR-4, BR-5 | (b2) browser |
| Sign in, Sign out | `platform_client_account` | `POST /api/portal/session/sign-in`, `/session/end` (merged) | BR-3, BR-6 | (b2) browser |
| Home and Case: cases | `runtime_case` through `case_client.fo_person_id` | `GET /api/portal/cases[/:id]` (merged) | BR-1 | (b3) browser, j_62 W4 |
| Stream, "Last update" | `fo_client_update` joined to `msg_outbox` | **new** `GET /api/portal/stream` (`PortalStreamController`, port bound to `Engagement.streamFor`) | BR-7 | (b1) `check_pf4ps_stream.ts`; (b3) browser |
| Brand | `platform_firm` branding | `GET /api/public/firms/:key/branding` (merged) | BR-8 | (b2) and (b3) browser |
| Portal access panel | account and invitations | `/api/platform/clients/:personId/portal/*` (merged) | BR-9 to BR-11 | (c) browser |
| Invitation in the demo inbox | `msg_outbox`, local provider | `GET /api/demo/platform-inbox` (merged) | B1 | (c) browser, j_62 W1-W2 |

## Questions for the founder
None. The concept's three questions are the tech lead's to decide, and the recommendations above hold. B1's choice (fix the inbox in (c), or a Works-equivalent journey) is also the tech lead's; I recommend the fix in (c).

## Lead response
Builder's answers (screens lane, 6 Dec), for the tech lead to accept; each is taken into `concept.md` on this branch.
* **B1 taken (fix in (c)).** (c) teaches `DemoInbox` (`web/src/runtime/link-page.tsx`) to list `GET /api/demo/platform-inbox` mail with "Open your link"; concept §1 W1, §6 (c)'s test, §8 (c)'s touch list. Not the Works-equivalent option: a person must be able to activate by hand on the demo.
* **M1 taken.** Own `PortalStreamController` in new `client-identity/stream.ts`, its own feature file `features/platform-client-portal-stream.ts`, reached through a port token; `PortalController` and `front-office-activity.ts` unchanged (concept §6, §8 (b1)).
* **M2 taken.** (b) split into (b1) stream read, (b2) sign-in shell, (b3) Home, Case and j_62 (concept §8): four PRs in all. The BACKLOG row's "size: 2 PRs" becomes 4: the tech lead's edit.
* **m1 taken.** W5 and BR-6's test: Restore → "Please sign in again" → sign in → Home.
* **m2 taken.** Sign in draws the brand with `usePublicBrand(firmKey)`; BR-8 tested on Sign in, Set up and Home.
* **m3 taken.** History lists the API's 20, folded after 5; no "by" column; the header shows `/me`'s `name`.
* **m4 taken.** Each PR names its card fragment with its own suffix (`PF-4ps-c`, `-b1` …) or a `Card unchanged:` line; (b2) adds the portal plane's invariant to `web/src/MODULE.md`; BR-2 now cites that.
* **m5 taken.** No-referrer meta on the activate page; Home with `replace` after success.
* **m6 taken.** j_62 makes Client A and Client B through the app's own path (won prospect → client → open a case); browser checks reuse PF-4pw's SQL fixture pattern.
* **Questions:** concept §7 Q1-Q3 stand for the tech lead; on Q1, the cookie follow-up row gets its ID before (b2) merges, as the challenger asks.

## Agreement

## Build discoveries
