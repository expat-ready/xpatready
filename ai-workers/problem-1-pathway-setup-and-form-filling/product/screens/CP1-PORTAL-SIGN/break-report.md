# CP1-PORTAL-SIGN: break report

## Breaker, head dc2c47f10aa8e3b6589d86f8985b5b651030abd8 (16 Dec 2026)

Scope: the row's portal agreement to-dos ("To sign") and portal signing links (R1.62, R1.55). Earlier rounds (heads
cd1bb884ed, 739553f5cb) are in git history.

Setup: an isolated copy `brk_sign` on :4438 (AI_LIVE=off, PLATFORM_IDENTITY=local), seeded with
`tests/check_cp1_portal_sign.ts` (28/28 passed). The copy was stopped afterwards. Scratch scripts were kept outside the
repo: an API probe, a firm-export section probe and Playwright probes at 1440 and 375 px. No code was edited.

**Count: 1 Important, 1 Nit, 0 Pre-existing.**

### Broke

**I1 (Important; bug class: "new secret column not held back"). The firm's full data download contains the portal link's sha256.**
- Steps:
  1. Issue a portal link (`POST /api/portal/cases/:id/agreements/:req/link`, 200).
  2. Build the signers section of the firm export with the real code: `tableSection(tx, firm, FO_TABLES["signers"])`
     inside `withFirm`.
- Expected: no link hash in the zip. The emailed link's `link_token_sha256` is held back because its name matches
  `SECRET_FIELD` (`ports/audit.ts:38`). The code and session sha256s are held back explicitly; PF-11 review Major 2 set
  that rule. The package tells the firm "A sign-in secret (… a link's token) is never in this download"
  (`platform/firm-export/platform-sections.ts:99`).
- Actual: `signers.csv` has the columns `…,session_expires_at,portal_link_sha256,portal_link_issued_at`. 8 rows carry a
  live portal link's hash, and the value equals sha256 of the token the client is using.
- Cause: the new column's name, `portal_link_sha256`, does not match `SECRET_FIELD`: it has no "token" and no "hash".
  The signers entry at `api/src/front-office/export/sections.ts:38` holds back only `code_sha256` and `session_sha256`.
- For comparison, CP1-PORTAL-PAY named its column `portal_pay_token_hash`, which the same filter drops.
- No check catches this: `check_pf11_firm_export.ts:276-277` tests only for code and session.
- The personal-data export (`person-export/services.ts:58`) does drop it. Only the firm export leaks it.

**N1 (Nit; bug class: "stale page restored by Back"). After signing from the portal, browser Back shows the signed agreement as still to sign.**
- Steps (1440 px):
  1. On Home, press Sign, agree and sign in the frame. The page returns to Home by itself, and the to-do is gone
     (as it should be).
  2. Press the browser's Back button.
- Expected: the signing page reads "signed", or it moves on by itself.
- Actual: the page shows step "2. Sign" with a dead stand-in frame ("This test link does not work") and an active
  "Decline to sign" button.
  - The page never refreshes. In 25 s there is no door call (`data-sign-state=waiting` at +1 s, +5 s and +25 s); the
    only one is the session renewal's 401.
  - A client may think they still have to sign.
- Cause: `navigate(back)` at `web/src/modules/front-office/public-sign/sign-page.tsx:293` pushes a new history entry.
  Back then returns to the stopped frame view, whose polling has already stopped.
- The emailed link's flow never leaves the page, so this is new with this row.

### Held (attempt, then result)
- **Staff token on GET and POST:** 401 and 401. **No sign-in:** 401 and 401. **A forged bearer token:** 401.
- **Client B's session on Client A's case and request:** 404 and 404. The suite also covers Bea's request on the same
  prospect, a declined, replaced or expired request, unknown and malformed ids, and portal off: each gives the one 404
  and writes nothing.
- **Another firm:**
  - Every query is scoped by the token's `firmId`.
  - A portal token with its firm prefix altered gets 404 at the door.
  - The door derives the firm from the token, so a token for one firm can never find a row in another
    (`door.ts:89-93`).
- **Closed case** (CLOSED or COMPLETED by SQL): the list gives 404, issue gives 404, and there are 0 sign to-dos.
  Observation: a link issued before the case closed still opens the door (WAITING), just as the emailed link for the
  same request does. Each link stays valid until its request's expiry. This is not a finding.
- **Consultation kind:** suite S8 shows it on a real retainer record. The `KINDS` filter is at `portal.ts:38`.
- **Replaced retainer** (real Edit and resend): the old version gives 404 (S7).
- **Reuse and replay:**
  - A signed portal link replayed in a fresh browser with no session reads "signed".
  - A re-issue makes the earlier portal link 404 (S2).
  - The emailed link keeps working (S4).
  - A portal link never reaches a pay step (`door.ts:180`; S3: 409).
- **Concurrent issues:** 8 parallel POSTs gave 8×200 and 8 audit lines, with no 500. The unique index and the row lock
  hold.
- **Rate limit:** 10×200 then 429, and the 429s write no audit line (S6).
- **Double Enter on Sign** at 375 px sends 1 issue request.
- **Migration:**
  - It is additive: two nullable columns, one check and one unique index.
  - Its check refuses a non-hex hash and a hash without `issued_at`.
  - The existing signer and request triggers refuse a change on a signed request.
  - `rollback.sql`, run inside a transaction, drops the index, the check and both columns and deletes the
    `_prisma_migrations` row. A second run is a no-op, and `migration.sql` then re-applies cleanly. The transaction was
    rolled back, and the database was intact afterwards.
- **Personal-data export:** `portalLinkSha256` is dropped (`person-export/services.ts:58`).
- **UI, Home:**
  - Horizontal overflow is 0 at 1440 and 375 px, including a mixed French, Japanese and Arabic title with 60 `x`
    characters.
  - Sign buttons at 375 px measure 309×80 and 161×44; at 1440 px, 252×36 and 574×48. None is clipped.
  - axe (WCAG 2.2 AA) finds no violations at either width.
  - Tab reaches the first Sign button in 11 presses at both widths.
- **UI, sign page at 375 px:**
  - No horizontal overflow.
  - A reload keeps `?back=/portal/sample-firm`.
  - Back before signing returns to Home, where the to-do is still listed.
- **UI, after signing at 1440 px:** the page returns to Home by itself and the to-do is gone.

Breaker: Changes dc2c47f10aa8e3b6589d86f8985b5b651030abd8
