# PF-19ms: Connect your email, the Unmatched inbox, the email thread on a record (concept, DRAFT for the Lead)

Row: BACKLOG **PF-19ms** (R1.52, connected mailbox; map row 52). Design only: no app code. Written in a cloud screens lane from `origin/main` **b8eb29a4120bc0b51158e4cbf965be10000cc3ac** at **6 Dec 21:57 IST**, from brief (a) of `design/ready-ahead-briefs-2026-12-06.md`, PR #5432 (PF-19mi part 1, open, Lead 41's read posted on f425bf95cd) and merged #5300 (PF-19mc). Board: `design/board.html` (self-contained). Challenge: `challenge.md`. Requirements only from `task-spec.py PF-19ms`: AG-10-12, AG-10-14, AG-10-62, AG-10-68 (AG-16 §3.4 has no team id: "not known" beyond what AG-10-62 §3 and AG-10-68 §3 quote).

## 1. Job and journey
**Job:** a firm's staff connect a mailbox in one click, see every email the app could not file, file it to the right record in one action, and read and answer a record's emails on that record.
**Personas:** Owner or Admin (firm mailboxes, Unmatched for firm mail); any staff member (own mailbox, own personal Unmatched entries); Agent (reads and replies on a prospect).
**The row's walk (Done when), on the fake provider, isolated copy (challenge B1: the running app binds Gmail only, so PR 1 adds a local-only fake binding, its own fake consent page on the copy, and a demo-only "deliver + sync now" door, never in production):** W1 Admin → My account → **Connections** → Connect your email → Gmail → (fake consent) → back on Connections: card "Connected · main · ••••@firm.example · checked just now". W2 the fake provider holds an email from an unknown sender → a sync run → **Unmatched** shows it, "via ••••@firm.example". W3 Admin → **Link** → picks the prospect → ticks "Add this address to [prospect]'s record?" → Link: the row leaves the list. W4 a second email from that sender → sync → the prospect's page shows it in **Email** without anyone acting. W5 a Case officer (the row's "Agent"; no role has that name, challenge minor) opens the prospect → Email → **Reply** → Send: the reply is in the thread, "Sent from ••••@firm.example".

## 2. Ten layers (STANDARDS §2)
| Layer | On main / in #5432 | New here |
|---|---|---|
| Masters, links | `msg_mailbox` (#5300); `msg_email`, `msg_unmatched`, `msg_address_link` (PF-19m tables; filled by #5432's sync) | none |
| Rules | connect, check, disconnect, main, one role per address (`connections.ts`); match and link (`unmatched.ts`, #5432) | none server-side except the reads in §6 |
| Contract | `GET/POST /api/platform/mailboxes…` (#5300) | §6: Unmatched list and link routes, one record-thread read, reply (PF-19mi part 2's send) |
| Screen | `/account` callback landing (Sample, `routes.ts` `LANDING_PATH`); My account menu (`account-sections.ts`); `MessagesPanel` on the lead page | `web/src/modules/platform/mailbox/*`: connections page, Unmatched page, thread panel |
| AI assist | none | none (AG-10-39: deterministic matching, AI off) |
| Governance | `mailbox.connect*`, `mail.refiled` audit lines exist | none |
There is no "Settings → Connections" page on main: the app's Settings is the My account menu (`account-sections.ts`). The team's screens (`code/ERv2-frontend@<newest>`) are not in this cloud clone: **Unverified**.

## 3. Business rules (each a pass and a fail in `tests/check_pf19ms_browser.ts`)
* **BR-1 One button (AG-10-68 r1, r2, r4).** One "Connect your email" button on both pages. On **Connections** (key `agent/integration-mail-receive:manage`) it connects a FIRM mailbox; on **My account → Email** (everyone) a PERSONAL one. The first firm mailbox is main (server, #5300). A person without the key never sees Connections (menu entry hidden, route answers the API's 403 words).
* **BR-2 Provider buttons (AG-10-68 r1; P-621; Lead 35 per brief (a)).** Only providers the server can connect are drawn: Gmail today. No dead Microsoft 365 or "Other provider" button (Question 1).
* **BR-3 Masked and honest cards (AG-10-62 r2, §6).** Each card: provider, masked address, status as a word (Connected, Checking, Failed with the reason in words and "Disconnect it, then connect it again." — the same address while Failed answers `address-in-use`, `connections.ts:177`, challenge M6), "Main · Automatic messages send from this address", last checked. Never the full address, never a token.
* **BR-4 Disconnect says what else it ends (Lead 34 (b) on #5300; PF-19gg).** The confirmation names the mailbox and, until PF-19gg lands, says: "Disconnecting may also end this Google account's calendar connection and its connection in another firm." Cancel is the default focus.
* **BR-5 Landing (#5300 question 3).** After the provider, the browser lands on the page it left: FIRM → `/platform/connections`, PERSONAL → `/account/email`, a missing kind lands on `/account/email` and the query is read once and then dropped from the address (challenge m3), with the outcome as one status line ("Connected", or the reason in words: cancelled, link not valid, other browser, address in use, check failed).
* **BR-6 Unmatched shows only what the person may see (AG-10-12; AG-10-69; #5432 `UnmatchedInbox.list`).** Firm entries with `agent/communication:resolve-unmatched`; personal entries to their owner only. Each row: sender, subject, received, "via ••••@…" (the view gains the mailbox's masked address, challenge M7), suggested records with labels. Nothing hidden: at most 20 suggestions then "and N more" (#5432 question 6); the list shows its total and pages past 200 (#5432's `take: 200`, challenge M7).
* **BR-7 Link in one action (AG-10-12).** Link needs `agent/communication:resolve-unmatched`, for personal entries too (challenge M4: #5432 lets an owner link without it). Link → one picker (suggestions first, then search) → Link; suggestions, search and the link pass the owning module's own read rule through one `MailMatcher.visible(ctx, records)` that returns labels (challenge M3; prospects are `@OwnOrAll`). "Add this address to [record]'s record?" is a checkbox, off by default; the address is learned only when ticked. A row already linked by someone else → "Already linked by a colleague" and the list refreshes (409 `RESOLVED`).
* **BR-8 Thread on the record (AG-10-14: "inbox and per-entity timeline SHALL be views of the same Communication data").** The record's Email panel lists its threads, newest first; a thread shows each message (from, to, time, body text, "via info@" for firm mail) and Reply. Reading needs `agent/communication:view` and the record's own read rule (M3). A reply sends as the mailbox the thread arrived at (AG-10-62 r3) through PF-19mi part 2, needs `agent/communication:send-email`, and is offered only on a firm mailbox's or the person's own mailbox's thread, never as a colleague's personal Gmail (challenge M5; Question 2). The From line is shown before Send; PF-19mi part 2 stores the sent row with the original's thread at send time, so it joins the thread at once (M5).
* **BR-9 Role limits shown, not hidden (AG-10-68 r7).** A person whose role cannot file or send sees the action greyed with "Your role can't file emails — ask a colleague." (filing) or "Your role can't send emails — ask a colleague." (Reply, challenge M4)

## 4. Layout (EXPERIENCE §3: settings list-with-cards; inbox list-and-action; record side panel)
* **Connections / Email:** title, one line of purpose, the cards, then **Connect your email** (primary) → Gmail. The Group-address hint (AG-10-62 r5) waits with the Group addresses list (**Not built**: a hint to a list that does not exist is scaffolding, challenge minor). Solo firm (AG-10-68 r2): the server makes the first firm mailbox main; a one-person firm's Owner connecting from My account → Email gets a personal one, a stated deviation for the Lead (challenge minor). Connect-time line (AG-10-68 §10): "Emails with your clients are visible to colleagues on that client's file. Nothing else is shared."
* **Unmatched:** My account → "Unmatched" at `/platform/unmatched`, no key (everyone may own personal entries; the server filters, challenge m6); a list (sender, subject, received, via, suggestions as chips), one **Link** per row, opening a side panel with the picker and the checkbox. Empty: "Nothing to file. Every email has found its record."
* **Thread panel:** an "Email" section on the prospect page beside `ProspectActivity` (the walk's page, challenge M2) and one line on the lead page beside `MessagesPanel`; threads collapsed to subject + last message + count.
* Sample data only (Client A, Client B, info@firm.example). States per page: loading, empty, error with retry, no permission, Failed mailbox banner.

## 4b. Best in class (from the row and the requirement text only; no new browsing tonight)
Copy: one-click connect with the role decided for the person (AG-10-68 r2, solo firms); a single unmatched queue across mailboxes with the "via" marker (AG-10-62 r4); one-action link that learns the address only on consent. Beat: the link picker opens on the ranked suggestions, so the common case is two clicks, and nothing is typed twice.

## 4c. Scorecard
Front-office and platform screen: BIC-01–BIC-20 (§6 scope is case-side) **N/A**; D1–D20 by the reviewer at build.

## 5. Copy
Buttons: "Connect your email", "Gmail", "Check now", "Disconnect", "Link", "Reply", "Send". Errors use the API's own words (#5300's `forbidden` text: "Only an Owner or Admin can connect a firm mailbox. You can connect your own email in My account.").

## 6. Contract and tests
* On main: `GET /api/platform/mailboxes`, `POST …/connect {kind}`, `POST …/:id/check`, `POST …/:id/disconnect`.
* New, PR 1 (challenge B1, M1, M3, M7): the feature file binding #5432's sync with `files` set, the local-only fake binding and its "deliver + sync now" door; `GET /api/platform/unmatched` (total + page) → `UnmatchedView[]`; `POST /api/platform/unmatched/:id/link {record, learnAddress}` (#5432's service, bound in a feature file with the sync: #5432 question 1); `LANDING_PATH` by kind (BR-5).
  and `GET /api/platform/emails?kind=&id=` (threads of one record from `msg_email` and `FilesPort`, firm-scoped, `visible` checked; challenge M1 moves the read here).
* New, PR 2: Reply only, through PF-19mi part 2's send route.
* Tests: one pass + one fail per BR-1…BR-9; keyboard only through every page; axe-core clean at 1024 and 1440; 200 Unmatched rows and a 50-message thread at 1440 with no sideways scroll; the walk W1–W5.

## 6b. Capability or scaffolding
Needed for the proof: Connections and Email pages, cards, connect, disconnect confirm, Unmatched list and link, thread read and reply. **Not built** (later rows): Group addresses list (AG-10-62 r5), change main (AG-10-62 r2; one click, a later row unless the Lead adds it), "Create lead" in Unmatched (AG-10-12, AG-10-65), second-user notice (AG-10-68 r6), forward and attachments (Question 3), the full agent inbox with folders, snooze and labels (AG-10-14).

## 7. Questions (at most three, recommendation first)
Changes after the fresh challenge (`challenge.md`, "Build after these changes"): B1 and M1-M7 taken as marked above; the challenger's three questions are folded into these three (its Failed-copy and Email-section questions are settled by M6 and M2).
1. **Provider buttons:** draw **Gmail only** (recommended: P-621 defers Microsoft, PF-19mx's IMAP is not built, and a dead button is scaffolding, P-33), or draw Microsoft 365 and "Other provider" disabled with "Later"?
2. **Reply on a thread from a colleague's own mailbox:** **grey Reply** with "This email came to a colleague's own mailbox." (recommended: AG-10-69 keeps personal mail personal, challenge M5), or send it from the firm's main address?
3. **Thread scope for R1.52:** **read + reply only** (recommended: P-916's launch Done when is "sends from the staff address, replies filed"), forward and attachments as a follow-up row, or all four now as the row text says?

**Answers (Lead 42 on #5482, 6 Dec 23:3x IST): 1 yes, 2 yes, 3 yes (forward and attachments go to a follow-up X-row added in PR 1, P-582); the one-person-firm deviation and the two-PR split approved. Concept approved once `challenge.md`'s Lead response is pushed.**

## 8. Definition of ready
Acceptance test: `tests/check_pf19ms_browser.ts` (walk W1–W5, BR-1…BR-9). Row text: BACKLOG PF-19ms. Decisions: Questions 1–3 answered by the Lead; two PRs (PR 1: Connections, Email, Unmatched, the thread read; PR 2: Reply); the challenge's Blockers and Majors answered in `challenge.md`; #5432 merged; R1.52 on `focus-list.md`.
