# PF-117 part 1 (R1.117, our own staff administration: invites): fresh reviewer, whole head

Branch `claude/screens-pf117-invites` at `1f62de7b9b7512a01e678a290521ce28c692cc7a`. This is a fresh reviewer under REVIEW.md §6:
the round limit was reached, so this review reads the **whole head** against the merge base with origin/main
(`8bfbfcf94d`), not a diff since an earlier round. It covers 7 commits and 19 files: `invites.ts`, `staff.ts`, `routes.ts`,
`staff-invite-mail.bypass.ts`, the feature file, the Prisma schema, the migration and its rollback, the module-row page,
the new check and the two touched checks, plus the records. **Risky PR** (a migration, staff permissions, a door that
needs no session, a declared bypass use), so §5 applies.
The tech lead's rulings are taken as given: Q1 (a cancelled invite reads Setup incomplete), Q2 (the stand-in signs an
invited person in by email alone until part 2) and Q3 (an Owner adds the Sample staff domain on PF-115's route).
The earlier rounds' records were read for context only. Every claim below was checked on the head.

**0 Important, 2 Nit, 1 Pre-existing**

## What I ran
* `tests/check_pf117_invites.ts`: **38 passed, 0 failed** (exit 0). Neighbouring checks this PR edits:
  `check_pf4s_system_signin.ts` **104/104**, `check_aud3_access.ts` **67 passed, 0 failed**.
* **Live, on an isolated copy** (`tools/isolated.sh frev_pf117 4447 start --ttl 20 PLATFORM_SYSTEM_IDENTITY=local`, the
  screens lane's port range; stopped afterwards with its database and files removed). Port 4400 was not used. Cost: US$0.
  Signed in as the Sample Platform Owner and walked the API as the screens will (journeys below).

## Done when (part 1), each against the head
| Line | Proved by | Holds? |
|---|---|---|
| `new@expatready.com` sends one link; `new@gmail.com` is 422 naming the email, no mail | "pass (SA-7-5, SA-7-6)", "fail (SA-7-6, SA-12-28)" | Yes; live too (`jo@gmail.com … is not on an approved company domain (expatready.com)`) |
| Only `system/platform-user:manage` invites; an Admin without it gets 403 | "fail (SA-7-4)" x2 | Yes (route `routes.ts` `@SystemKeys(MANAGE)`, step-up) |
| Link works at 71:59, refused at 72:01 and on a second use | clock set to `sent + 71h59m` / `+72h01m`; 410 INVITE_USED | Yes; `open()` uses `now >= expiresAt` |
| Resend voids the earlier link, the new one works; a cancelled link is refused | "pass/fail (SA-7-6)" x2 | Yes; live: the first link 410 INVITE_REPLACED, the cancelled one 410 INVITE_CANCELLED |
| Reactivation sends a fresh invite and refuses a domain no longer approved | "pass (SA-7-23)", "fail (SA-7-23, SA-7-6)" | Yes; old stand-in password and second step deleted (`staff.ts` reactivate) |
| List filters by status, role, country; hides Deactivated unless asked | "pass (SA-7-15)", "pass/fail (SA-7-15)" | Yes; live: the deactivated Support (Sample) hidden by default, shown with `showDeactivated=true` |
| No raw token in the database | "pass/fail: … only each link's SHA-256" | Yes; live: neither a voided nor a fresh token appears in `plat_system_staff_invite` or `plat_system_audit` |

## Code read (whole head), what holds
* **Email and transaction order.** `issue()` voids the open invite, inserts the hash, then writes the outbox row
  (`sendIn`) inside the change's transaction. `change()` runs `dispatch` only after commit, and `MessagesMail`'s dispatch
  catches its own failure (`messages/send/mail.ts:75`), so a failed send never adds a REFUSED line after an ALLOWED one.
  Live: 6 firm-less `platform.bypass` lines for `platform.system.staff-invite-mail` (3 invites, 2 Resends, 1 reactivation).
* **The link's door.** `accept` checks the token before scrypt, takes the staff-changes advisory lock, then rereads the
  link `FOR UPDATE`. The lock order matches `change()`. The token is in the URL fragment and the body, never the path.
  The door is closed unless the local stand-in is on (`standInOn`).
* **Database.** One open invite per person (partial unique index). The CHECK allows at most one of used, voided or
  cancelled. `plat_system_staff_invite_kept` stops a set moment being cleared or moved; the password time may move only
  while the link is open. Delete is revoked from `xr_data`. FORCE row-level security keeps every table off a firm
  session. The rollback drops all of it in one transaction, and the check proves it applies again.
* **Domains.** PF-115's schema keeps domains lower case (`platform-settings/service.ts:26`). The email is lower-cased
  at parse, and the match is exact (a subdomain is refused, tested).
* **Rule 12 (every file belongs to the row):** yes. The two touched checks are updated for the new routes and the
  domain setting.

## Findings
**N1. Nit: reactivation through the real platform account mail is not in the suite. Bug class: the fake hides the real
adapter (the same class as round 1's I1).** `tests/check_pf117_invites.ts:195,209` reactivate only with `fakeMail()`.
The real `MessagesMail` path, on the bypass use, is checked for an invite and a Resend (`:281`, `:292`) but not for a
reactivation, which needs the third route in `staff-invite-mail.bypass.ts:7`. It works live (one bypass line, the
"has been reactivated" email), so this is a Nit. Fix: in the real-mail block, deactivate `RID` and reactivate it, and
expect 200 and a third outbox row.

**N2. Nit: a string written and then rewritten in the same line. Bug class: unclear test code.**
`tests/check_pf4s_system_signin.ts:130` writes `'seed:pf4s-check'` into the SQL and then calls
`.replace("seed:pf4s-check", "staff:pf4s-check")`. Fix: write `'staff:pf4s-check'` directly.

**P1. Pre-existing: an invite with no roles is accepted. Bug class: a missing input rule.** `staff.ts:31`
`ROLES = z.array(ROLE).max(6)` has no `.min(1)`. SA-7-5 says "one or more roles". Live: `roles: []` returned 201
Invited. The same line is on main (`origin/main` `staff.ts:26`), and roles editing shares it. This goes to a later row
(part 3's Invite form will need it), not this PR. Round 1's P1 (the last-Owner floor counts an Owner never set up)
is still open. It is pre-existing and is not repeated here.

## Journey test (reviewer role; API only, because part 1 has no screen)
Persona: the Platform Owner, who invites, follows up and offboards staff. A second persona: the invited person, who
opens the link.
1. **Main path:** the Owner invites `jo.fresh@expatready.com` as Content publisher, and countries are pre-set to `CA`.
   The email reaches the demo inbox with a `#token=` link and "expires at … UTC (72 hours)". `look` returns 200 with
   `next: password`. The person submits the password twice at once (a double click), and both return 200
   `second-step` (0.33 to 0.38 s). The list then reads Setup incomplete with `country=ca`. `secondStep` returns 200
   `done`. Using the link again returns 410 INVITE_USED, in words. A Resend for this person returns 409 ALREADY_SET_UP.
2. **Alternate path (Resend, then Cancel):** each step returns 200. The first link returns 410 INVITE_REPLACED. After
   Cancel, the newest link returns 410 INVITE_CANCELLED. The list reads Setup incomplete (Q1).
3. **Offboard and return:** deactivate returns 200, and the person is hidden from the default list. Reactivate returns
   200, the status is Invited, and the new link's `look` returns `next: password`.
4. **Error cases:** a gmail address returns 422 and names the email. A duplicate returns 409 STAFF_EXISTS. A name of
   5,000 characters returns 422 naming displayName. `status=Bogus` returns 422. A junk token returns 422
   NOTHING_TO_SET, or 404 naming nobody. A non-English name (`Zoë 李 Sample`) is kept.
5. **Demo recovery:** reactivating Support (Sample) on `expatready.example.com` returns 422 until an Owner adds that
   domain (Q3, as ruled).

| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | Journeys 1 and 3 end in `done` or Invited; every step answers |
| Next step obvious | ½ | `look` and `accept` return `next`; there is no page until part 3 |
| Plain words | 1 | Each refusal is a sentence with a next step ("Use the link in the newest email") |
| Feedback and state | 1 | The list status follows each step (Invited, Setup incomplete, Invite expired, Deactivated) |
| Correct data | 1 | One open invite, a hash only, one audit line per change, 6 bypass lines for 6 emails |
| Error recovery | ½ | A Sample staff reactivation needs a settings change first (Q3, as ruled) |
| Accessibility and screen sizes | N/A | No screen in part 1 |
| Speed | 1 | Accept 0.33 to 0.38 s (scrypt); everything else under 0.1 s |
| Visual quality | N/A | No screen in part 1 |
| Trust and sources | 1 | Sample names and Sample limits (`INVITE_TTL_HOURS` 1 to 720) are labelled |

**7 of 8 scorable, about 9/10, no criterion at 0: pass.** This is the one journey score for this check. What I could
not test: a screen (part 3), keyboard use or axe, SES, Cognito, or a screen reader.

## Questions for the tech lead (left-out work, named; not new scope)
* Round 1's open questions still stand: how long the rendered invite email is kept, and the X-row for Cognito's own
  invite (R1.5, held: AWS).
* P1 above (`roles` with at least one entry) for part 3's Invite form row.

**Verdict: Approve.** No open Important. Every round's Important is fixed at the root on this head, the Done-when lines
are each proved by a named case, and the live journeys agree.

Fresh reviewer: Approve 1f62de7b9b7512a01e678a290521ce28c692cc7a
