# PF-19ms (R1.52) — fresh challenge of concept.md and design/board.html

Challenger: a fresh cloud session that did not draft the concept, 6 Dec 2026. Read: concept.md, board.html, `task-spec.py PF-19ms`, origin/main (`connections.ts`, `routes.ts`, `features/platform-mailbox.ts`, `ports/mailbox.ts`, the PF-19m migration, `account-sections.ts`, platform and front-office `routes.tsx`, `messages-panel.tsx`, `lead-page.tsx`, `prospect-page.tsx`, the role-key seed) and #5432 at f425bf95cd (`sync.ts`, `unmatched.ts`, `mail-match.ts`, `matcher.ts`, PR body). `freshness.sh` cannot run in this clone (no `code/`): the team's screens stay **Unverified**, as the concept says.

## Verdict
**Build after these changes.** The shape is right and the data supports it. One Blocker: the walk cannot run on the fake provider as the app is wired. Seven Majors are gaps in the contract (keys, visibility, labels, where the panel is mounted, the reply's source mailbox, the Failed card, the 200-row cap). None needs a rethink.

## Objections

### Blocker
**B1. The walk W1–W5 cannot run on the fake provider in a running copy.** *Needed for the proof.*
Fact (high): `fakeMailbox` says "Never used by the running app" (`ports/mailbox.ts` ~l.168). `features/platform-mailbox.ts:17-21` binds Gmail or `null` ("not set up"). The fake's consent URL is `https://fake-provider.invalid/consent…` (`mailbox.ts:202`), which no browser can open. Messages enter only through `fake.deliver()` (in-process), and a sync runs only from the 5-minute job, which nothing queues yet (#5432 Q1). So W1 "fake consent", W2 "the fake provider holds an email … a sync run" and W4 have no browser path. A Playwright walk against an isolated copy cannot reach the fake that lives inside the server process.
Fix (PR 1): use the precedent in `features/client-money-card.ts:9-10`. On `PLATFORM_ENVIRONMENT=local` only, bind `fakeMailbox`. Serve the copy's own fake consent page (an "Allow as [address]" button that calls `fake.consent` and redirects to the callback). Add one demo-only door, refused off local, that delivers a Sample email and runs `syncFirm` now. Add tests that show each part is refused off local.

### Major
**M1. The record's thread read sits in PR 2, but W4 needs only the read.** *Needed for the proof.* Fact (high): everything the read needs is on main or in #5432. `msg_email` holds `from_address`, `to_addresses`, `cc_addresses`, `subject`, `sent_at`, `thread_key`, `direction`, `body_file_key`, and the index `(firm_id, filed_kind, filed_id, sent_at)` (migration 20261125060000). `FilesPort.get(firmId, key)` exists (`ports/files.ts:46`). Only `SyncDeps.files` is optional ("none → no body kept", `sync.ts:68`). Fix: move `GET …/emails` and the read-only thread panel into PR 1, wire the sync with `files` set, and leave only Reply waiting on PF-19mi part 2. PR 1 then proves W1–W4.

**M2. The panel goes on the wrong page.** *Needed for the proof.* Fact (high): `MessagesPanel` is mounted only on `lead-page.tsx:211`. The prospect page (`prospect-page.tsx`) has no `MessagesPanel`; its timeline is `ProspectActivity` (l.163). The matcher files to `fo-prospect` and `fo-lead` (`matcher.ts:17`), and it never matches an ENGAGED lead, so the prospect is the record in W3–W5. Fix: one embed line in `prospect-page.tsx` (next to `ProspectActivity`), plus one in `lead-page.tsx` for `fo-lead`, each with the front office owner's OK. State that the Email section is the "timeline" the Done-when names. Folding email into `ProspectActivity`'s feed is FO-2's read and is **Not built** here.

**M3. Record visibility and record names have no source.** *Needed for the proof.* Facts (high):
- A prospect is read under `@OwnOrAll("agent/prospect")` (`front-office/sales/routes.ts:115`). The concept's read checks only "the owning module's `exists`", and `link` also checks only `exists` (`unmatched.ts:58`). A role limited to its own prospects (`view.own`) could therefore read or file to anyone's prospect. This is #5432 Q12.
- `UnmatchedView.suggestions` are bare `{kind, id}` (`unmatched.ts:27`), but the board shows "Prospect · Client A".
- "Search other records…" names no API.

Fix: add one call to `MailMatcher`, `visible(ctx, records) → {record, label}[]`. The owning module applies its own show and own/all rule. Use it for the Unmatched labels (hide suggestions the person cannot see), refuse a link to a record the person cannot see, and filter the thread read. For search, use the front office's existing prospect and lead lists, filtered by the same rule. Search across modules is **Not built**.

**M4. Keys are not named, and the server and the screen disagree on role limits.** *Needed for the proof.* Facts (high):
- `link` lets the owner of a personal mailbox file their own entry without any key (`unmatched.ts:34-35, 53`). BR-9 greys filing for Read-only, and AG-10-68 r7 says "File to client … follow the role's normal permissions".
- Seed: `communication:view` is held by every role except Billing / Finance. `communication:send-email` is held by Owner, Admin, Case manager and Case officer, not Read-only.

Fix:
- Link needs `agent/communication:resolve-unmatched` for both kinds. One's own personal entries still list without it, with Link greyed.
- The read needs `communication:view` and the record's visibility (M3).
- Reply needs `communication:send-email`.
- Copy: the board's greyed Reply says "can't file emails". Use "Your role can't send emails — ask a colleague." Keep "file" for Link.

**M5. Reply can send as a colleague's personal mailbox, and the sent message may not land in the thread.** *Needed for the proof.* Fact (high): BR-8 sends "as the mailbox the thread arrived at". A thread filed from a Case officer's personal Gmail would let any colleague with the send key send as that person. Also, `MailboxOutgoing` has no thread id (`mailbox.ts:87-92`), and the fake's `send` calls `deliver` without a `thread_key`, so a reply becomes a new thread (`mailbox.ts:241-245`). The reply reaches `msg_email` only on the next sync. Fix:
- Offer Reply only when the thread's mailbox is a firm mailbox or the replier's own. Otherwise grey it with "Arrived in a colleague's own mailbox — they can reply". This is Question 1 below.
- Write PF-19mi part 2's contract into the concept: at send, store the OUTBOUND `msg_email` row filed to the record, with the original's `thread_key`.
- The panel groups messages by `(mailbox, thread_key)`.

**M6. The Failed card's "Connect it again" leads nowhere.** *Needed for the proof* (Failed is a state the concept draws). Fact (high): connecting an address that is FAILED in the firm returns `address-in-use` (`connections.ts:177-178`; the partial unique index allows only `status <> 'DISCONNECTED'`). Fix: copy "Disconnect it, then connect it again", with Disconnect as the card's action. A one-step reconnect is a PF-19mc follow-up and is **Not built** (Question 2).

**M7. Unmatched can hide email, and "via" has no data.** *Needed for the proof.* Fact (high): `list` stops at `take: 200` with no count and no cursor (`unmatched.ts:41`). AG-10-12 says "never silently dropped", and the concept's test uses exactly 200 rows. `UnmatchedView` has no mailbox address, so BR-6's "via ••••@…" cannot be drawn. Fix (PR 1, in `unmatched.ts`): add the masked `via` address of the mailbox, plus a cursor and a total. Test with 201 rows.

### Minor
- **m1** The hint "Is info@ a Google Group? Add it as a group address." points to a list the concept itself marks Not built: a hint that leads nowhere (P-33). Drop it until the Group addresses row. *Not built.*
- **m2** AG-10-68 r2: in a one-user firm, or when no firm mailbox exists yet, the Owner's first connect becomes the firm mailbox. BR-1 makes My account → Email always PERSONAL. List this as a deviation in §6b instead of leaving it unsaid. *Not built.*
- **m3** Landing: `CallbackOutcome.kind` can be null (`connections.ts:79,133`) → send it to `/account/email`. Read the query once and then replace the history entry. Make the status line a `role="status"` region. `tests/check_pf19mc_connect.ts:312` asserts `/account?` and changes with it. *Needed.*
- **m4** No role is called "Agent": the six roles are Owner, Admin, Case manager, Case officer, Read-only and Billing / Finance. W5 uses a Case officer. *Needed.*
- **m5** "via info@" in the thread: #5432's sync never writes `msg_email.via_address`, so take it from the mailbox. The board masks firm addresses on cards but shows "via info@" in full; pick one rule (masked everywhere, as BR-3). *Needed.*
- **m6** The Unmatched page has no path or menu entry. Recommendation: My account → "Unmatched" at `/platform/unmatched`, key null (everyone may own personal entries), with empty-state words for people who have no mailbox. *Needed.*
- **m7** Keyboard and axe: the Link panel uses the app's `Panel` (focus held, Esc closes, focus returns to the row's Link button). Suggestions are a radio group. Threads are disclosure buttons with `aria-expanded`. Disconnect opens with Cancel focused (as BR-4). Each of these gets one test. *Needed.*

## What is sound
- The masters are right and nothing new is needed: `msg_mailbox`, `msg_email`, `msg_unmatched` and `msg_address_link` carry every field the screens draw, apart from `via`, labels and paging (M3, M7). The firm walls are `pf12_firm` row-level security on all four tables plus `withFirm` in #5432, and #5432's test I8 covers cross-firm cases. I found no cross-firm leak in the plan.
- Link in one action, the address learned only when the box is ticked, and 409 `RESOLVED` ("Already linked by a colleague") match `unmatched.ts` exactly.
- Masked cards with no token, the Disconnect wording about calendar and other-firm side effects, Gmail only (P-621), AI off (AG-10-39) and a clear Not built list. No gold-plating.
- Keeping Connections hidden from people without the key fits AG-10-68 r7: r7 greys only filing and sending.
- Attachments: `MailboxMessage` carries none (`mailbox.ts:72-83`; #5432 Q2), which supports the concept's Question 3, read + reply only.

## Back-end plan (element → record → API → rule → test)
| Element | Record | API | Rule | Test |
|---|---|---|---|---|
| Cards, connect, check, disconnect | `msg_mailbox` | existing `/api/platform/mailboxes…` | BR-1, BR-3, BR-4; M6 copy | pass and fail per BR |
| Landing | — | `landing()` by kind, null → `/account/email` | BR-5, m3 | `check_pf19mc_connect` updated |
| Local fake provider and its door | — | local-only binding, fake consent page, deliver + sync now | B1 | refused off local |
| Sync wiring | `msg_email` + FilesPort | `features/platform-mailbox-sync.ts`, `queue` at connect | #5432 Q1, M1 | W2 and W4 |
| Unmatched list | `msg_unmatched` + mailbox | `GET /api/platform/unmatched?cursor=` with `via`, labels, total | BR-6, M3, M7 | 201 rows; personal entry hidden from an Admin |
| Link | `msg_email`, `msg_address_link` | `POST …/unmatched/:id/link` | BR-7, M3, M4 | a record the person cannot see is refused; Read-only refused |
| Thread read | `msg_email` + `FilesPort.get` | `GET /api/platform/emails?kind=&id=` | BR-8, M1, M3, `communication:view` | another firm's record → 404; `view.own` limit holds |
| Reply (PR 2) | OUTBOUND `msg_email` | PF-19mi part 2 send | M5, `send-email` | colleague's personal thread greyed; reply in the same thread at once |

## Questions for the founder (≤3, recommendation first)
1. **A thread that arrived in a colleague's own mailbox:** **Reply greyed with "they can reply"** (recommended: no one sends as another person's Gmail), or reply from the firm's main address with a note, or allow it as AG-10-62 r3 reads literally?
2. **A Failed mailbox:** **copy "Disconnect it, then connect it again" now** (recommended: no server change), or a one-click Reconnect as a small PF-19mc follow-up row before launch?
3. **Where email appears on a prospect:** **its own Email section beside the timeline** (recommended: one embed line, no FO-2 change), or merged into the prospect's timeline feed now?

## Lead response
Written by the screens lane at Lead 42's instruction on #5482 (6 Dec 23:3x IST: "Fill it with one line for the Blocker … and one for each of the seven Majors"). Lead 42's four answers there are all yes: the Gmail button only; Reply greyed out on a colleague's own mailbox; read and reply only for R1.52; the one-person-firm deviation and the two-PR split approved.
* **B1 taken:** concept §1 (walk preamble) and §6 PR 1 cover it: a local-only fake mailbox binding, its fake consent page on the isolated copy, and a demo-only "deliver + sync now" door, never in production. Ready brief PR 1 touch list.
* **M1 taken:** concept §6: the record-thread read (`GET /api/platform/emails`, from `msg_email` and `FilesPort`) moves to PR 1 with the sync bound with `files` set; PR 2 is Reply only.
* **M2 taken:** concept §4 (Thread panel): an Email section on `prospect-page.tsx` beside `ProspectActivity`, plus one line on `lead-page.tsx` beside `MessagesPanel`.
* **M3 taken:** concept §3 BR-7 and BR-8, §6: one `MailMatcher.visible(ctx, records)` returns labels and applies the owning module's read rule to suggestions, search, link and the thread read.
* **M4 taken:** concept §3 BR-7 (link needs `agent/communication:resolve-unmatched`, personal entries too), BR-8 (read: `agent/communication:view`; Reply: `agent/communication:send-email`), BR-9 (the "can't send" wording for Reply).
* **M5 taken:** concept §3 BR-8 and §7 Question 2 (Lead 42: yes): Reply only on a firm mailbox's thread or the person's own; greyed out with "This email came to a colleague's own mailbox."; PF-19mi part 2 stores the sent row with the original's thread at send time.
* **M6 taken:** concept §3 BR-3 and the board: the Failed card says "Disconnect it, then connect it again." (`connections.ts:177` answers `address-in-use` while Failed).
* **M7 taken:** concept §3 BR-6 and §6: the Unmatched list shows its total and pages past 200; the view gains the mailbox's masked address for "via".
* Minors: m1, m2, m4, m5 taken in concept §1, §3 BR-6 and §4; m3 (a null kind lands on `/account/email`) and m6 (My account → "Unmatched" at `/platform/unmatched`) added to concept §3 BR-5 and §4; m7 is for the build (the Link panel uses the app's `Panel`).
* The challenger's three founder questions: Question 1 is concept Question 2 (yes); Questions 2 and 3 are settled by M6 and M2.

## Agreement

## Build discoveries
