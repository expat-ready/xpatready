Shared contract changed: `ports/mailbox.ts` (MailboxIo, three new refusal codes, the cursor also takes `<UIDVALIDITY>:<UID>`); new library `imapflow` 2.12.2 (STANDARDS §1 gate row 18). No migration (`msg_mailbox.provider` already holds IMAP).

## What and why
**PF-19mx "Other provider (IMAP/SMTP)"** (R1.52, map row 52; AG-10-4: "Gmail or Microsoft 365 via OAuth, or Other provider (IMAP/SMTP) for any other provider — all three in Release 1 … An IMAP connection SHALL feed the same sync, matching and Sorter path as an OAuth connection"). Assigned by Lead 47 via Founder desk 3 (L-52x), which takes the row out of R1.52-later's deferral.

* **MailboxIo** (`ports/mailbox.ts`): the read-and-send half of MailboxPort (probe, listChanges, fetchMessage, send), generic over the credential. MailboxPort now extends it (OAuth consent around it, unchanged for Gmail). Shared contract `ports/contracts/mailbox-io.contract.ts`, run by `fakeMailbox` and by the new `ImapMailbox`.
* **IMAP adapter** (`mailbox/adapters/imap.ts`, `imapflow`): TLS required both ways. `ImapSettings` offers only `TLS` (implicit) or `STARTTLS`. A STARTTLS upgrade must work (`doSTARTTLS: true`) before the password is sent. Certificates are checked. A host that resolves to a private, loopback or link-local address, or a port other than 993/143 (IMAP) and 465/587 (SMTP), is refused before connecting (HOST_REFUSED: a person's input never reaches our own network). The cursor is the INBOX's `<UIDVALIDITY>:<last UID>`. When UIDVALIDITY changes, the INBOX is listed again from the start. A message's id is `m.<base64url of its Message-ID>`, so the re-listed messages hit the sync's existing duplicate check and no row is added twice (fallback `u.<UIDVALIDITY>.<UID>` when there is no Message-ID). fetchMessage reads the envelope and the first text/plain part, decoded (base64 or quoted-printable, then the charset).
* **SMTP** (`mailbox/adapters/smtp.ts`, the existing `nodemailer`: no second library): `secure` or `requireTLS`, with the certificate checked. The message is built once with our own Message-ID and sent. The same bytes are then appended to the mailbox's Sent folder (the \Sent special use, else "Sent"). That copy is best effort: the message has gone, so a failed copy returns `keptInSent: false` and does not throw (an outbox retry would send it twice).
* **One opener** (`mailbox/open.ts`): a stored mailbox's provider picks its adapter, and its sealed credential is opened for one call. The sync (PF-19mi part 1), the mailbox channel (PF-19mi part 2's `withMailbox`) and the check now read and send through it, so none of them branch on the provider.
* **Connect** (`MailboxConnections.connectImap`, `POST /api/platform/mailboxes/connect-imap`): FIRM needs `agent/integration-mail-receive:manage` and PERSONAL is open to anyone, as for OAuth. The probe signs in to both servers before anything is stored. A refusal stores one `mailbox.connect_refused` audit line (reason code only) and answers 422 with specific words, e.g. "The incoming (IMAP) server refused the user name or app password. Nothing was saved." On success the settings, password included, are kept only sealed (SecretBoxPort, purpose "mailbox"). The address is shown masked. The firm's first live mailbox becomes main, and an address can be connected only once (one role).
* **Check / disconnect** for an IMAP mailbox: a changed app password → FAILED `auth_failed` and one notification, as a revoked OAuth grant does. Disconnect drops the sealed settings (an app password has nothing to revoke at the provider) and purges unfiled email.
* **Wiring** (`features/platform-mailbox.ts` `imapFor(cfg)`, `features/platform-messages.ts`): the IMAP adapter is bound whenever the server has a sealing key. No new setting.

## Plan (as built)
1. Library and adapter against a local stand-in. 2. MailboxIo and the opener; sync, channel and check through it. 3. Connect route and service. 4. `tests/check_pf19mx_imap.ts` with the stand-in (`tests/lib/mail-server-stand-in.ts`: IMAP4rev1 subset and SMTP with AUTH, over TLS with a throw-away openssl certificate, plus a plain-text IMAP listener used only to prove the refusal). 5. Gate row 18.

## Checks and results
* Done when (row PF-19mx; L-52x "connect, sync one message to the right record and send pass on the fake"): `tests/check_pf19mx_imap.ts` **44/44** (exit 0). Each line has a pass and a fail:
  * **Wrong password** → 422 AUTH_FAILED in specific words. Nothing is stored but one audit line (reason `auth_failed`, no address or password); same through the route.
  * **Plain-text IMAP refused:** a body with `imap_tls: "NONE"` → 422 naming the field. Implicit TLS or STARTTLS against a plain-text server → TLS_REFUSED, and the stand-in saw **no LOGIN** there. The same account over TLS signs in. Production options refuse loopback, private, localhost and non-mail ports.
  * **Changed UIDVALIDITY** → full resync: the 2 known messages are duplicates (no new row) and the one that arrived meanwhile is filed to Client A. The fail line shows the old UID alone would list nothing.
  * **Sent message in the Sent folder on the test server:** SMTP gets it once with In-Reply-To, References and the Cc, and the Sent folder holds the same Message-ID. With no Sent folder it still sends once, with no throw and no second send. A wrong SMTP password → AUTH_FAILED and nothing is sent.
  * **Sync to the right record:** Client A's email files to their record (fake front-office matcher); an unknown sender goes to Unmatched; the same messages again add no row.
  * **Connect / check / disconnect:** CONNECTED with sealed settings; an Agent cannot connect a firm mailbox (403); the same address again → 409. A changed password → FAILED `auth_failed` with one notification (not two). Disconnect drops the credential and purges unfiled mail. Firm B cannot check firm A's mailbox (404).
  * **Secrets:** no app password and no message words in any table outside the sealed credential, in an answer, in the audit trail or in the output. The fail line proves the search finds a planted password.
  * **Contract:** MailboxIo holds on `fakeMailbox` and `ImapMailbox` (4/4 each); an adapter whose cursor never moves fails it.
* Mutation: (1) UIDVALIDITY check removed (`after = Number(m[2])`) → X5 fails, 43/44. (2) `doSTARTTLS` removed → both X3 lines fail, 42/44: the password is sent in cleartext to the plain server (`LOGIN plain@… ***` in its log). Both restored.
* Neighbours (the refactor of sync, channel and connections): `check_pf19mc_connect` 83/83 and `check_pf19mi_inbound` 90/90, exit 0. `run-suites.sh --changed origin/main..HEAD` selects ALL (`package.json`, a shared port), so per the skill only the touched files' suites ran here: `check_pf19r_every_sender` 23/23 (the IMAP mailbox's SMTP send classified: reached only through MessagePort's EMAIL channel), `check_pf19r_senders`, `check_pf19b2_ses`, `check_pf21w_routes` and `check_features_registry`, exit 0 each. `check_pf28_inputs` 51/51 on isolated copy :4487 built from this branch (the app starts with the new wiring). The PR's GitHub check runs the rest.
* tsc (`api/tsconfig.check.json`): no new type errors (only the known errors in other tests). `graph.mjs --check` exit 0. `count-any.mjs --against origin/main`: 413 at base, 413 now. eslint on every changed file: no new finding (`sync.ts`'s `no-control-regex` is on main already).
* Stop after 3 tries on any one failing check (brief rule).
* Live AI off; no outside network (the stand-in listens on 127.0.0.1); **cost US$0**.

## Walk
No screen in this row (PF-19ms collapses "Other provider" on Settings → Connections and My account → Email). Walked by the API: connect (wrong password 422 → right 201) → the sync files Client A's email → a reply goes by SMTP and its copy is in Sent → check after a password change → FAILED → disconnect. Every step is in `check_pf19mx_imap.ts` above.

## On the demo
Nothing visible until PF-19ms's screens. `POST /api/platform/mailboxes/connect-imap` answers on the demo server, which has a sealing key.

## Review
Reviewer and breaker (secrets) to run on this head; verdict lines follow as PR comments.

Duplicate check: searched BACKLOG*.md and history/BACKLOG-done-*.md (PF-19mx is the only IMAP row; R1.52-later names it), open and closed PRs ("IMAP", "PF-19mx": only #5300, PF-19mc's Gmail connect), `main` 7f07ae66f (no imap, no ImapFlow, no connect-imap; `nodemailer` only for SES and the local adapter) and `qa/BUGS.md`; none.

Docs read: imapflow@2.12.2 ImapFlowOptions (doSTARTTLS, secure, tls, logger, timeouts), mailboxOpen, search, fetch/fetchOne (envelope, bodyStructure, bodyParts), append, list, AuthenticationFailure (package's own types, `node_modules/imapflow/dist/cjs/imap-flow.d.ts` and `types.d.ts`; no Context7 in this lane)
Docs read: nodemailer@10.3.1 SMTP transport (secure, requireTLS, tls, verify, sendMail with envelope and raw), MailComposer compile().build() (package's own types, `dist/esm/smtp-connection/index.d.ts`, `mail-composer/index.d.ts`, `mime-node/index.d.ts`)

STANDARDS §1: imapflow 2.12.2 (MIT, 20 Nov 2026, 17 days old). The gap: AG-10-4's IMAP mailboxes need an IMAP client. The options: imapflow, the unmaintained node-imap (last release 2020), our own client over node:tls (RFC 3501 literals, STARTTLS and charsets would be security code we own), or a hosted mail API (another processor holding every firm's mailbox credentials). Why imapflow: it is the only maintained, typed IMAP client, it comes from nodemailer's author, and `doSTARTTLS` enforces TLS before sign-in. SMTP reuses nodemailer (gate row 12). Gate row 18: `product/design/tech-gate-platform-front-office-2026-11-14.md` §18.

Card: `api/src/platform/MODULE.rows/PF-19mx.md` (Tests, Entry points).

Size: 18 files, about 1,340 lines added, of which 237 are the lockfile and about 550 the test and its stand-in server. One row, one PR, as the row's "size: 1 PR".

## Questions for the tech lead
1. **Decision question 9** ("IMAP in Release 1, as the team asks, or after") is still open in the row; R1.52-later deferred it under P-916. Lead 47's L-52x assigned it now. Recommendation: record it as answered "in Release 1" by L-52x, and drop PF-19mx from R1.52-later (WhatsApp stays there).
2. **Sent mail sent from other mail apps is not filed.** The sync reads the INBOX only. Gmail's history includes sent mail, but an IMAP server keeps it in the Sent folder, so replies a person sends from Outlook or a phone are not filed for IMAP mailboxes (our own sends are kept in Sent but not filed either). Recommendation: a follow-up row adds the Sent folder as a second cursor (`<INBOX cursor>|<Sent cursor>`).
3. **One IMAP sign-in per call.** Each probe, list or fetch opens its own TLS session, so a run of 100 new messages signs in about 100 times. That is fine for the Sample 5-minute run, but some providers limit logins. Recommendation: a follow-up keeps one session per mailbox per sync run (an `OpenMailbox` that holds the connection), measured first.
4. **DNS rebinding:** the private-network check resolves the name once, and imapflow and nodemailer resolve it again. Recommendation: accept for Release 1 (only mail ports are reachable), or pin the checked address in a follow-up.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKotQ2Kr5ehzTYfea315
