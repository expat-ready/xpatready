# Fresh review: R1.34 (one person's data as an export, logged), PF-26 part 3b-1: the platform's messages sections

This is a fresh review of the whole change (REVIEW.md §6: both rounds have been used). Branch `claude/runtime-pf26`, head
`dfaa0560924084189fbb1785ca91ab9bff2ce6b6`. Compared with origin/main `1bf66ab66` (`git diff 1bf66ab66...dfaa05609`).
There is no PR number yet.

Files are under `ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/`:
* `api/src/platform/person-export/messages.ts` (new)
* `api/src/features/platform-person-export.ts`
* `api/src/platform/MODULE.rows/PF-26.md`
* `tests/check_pf26_person_export.ts`

This is not a risky PR under REVIEW.md §5. It changes no schema, migration, permission, money or CI. It does carry the
personal-data breaker flag.

**1 Important, 0 Nit, 0 Pre-existing**

I did not add P1 from round 1 (the eraser counts too narrowly) again. It is still open as round 1's P1.

## What I read
* The shape row (task-spec PF-26): AG-2-93 rules 3, 4, 5 and 11, and SA-11-40 rules 1 and 2.
* `ports/person-export.ts`: exporter rules 3-5.
* `ports/contracts/person-export-port.contract.ts`: `exporterCases`, which checks markers anywhere in the package and
  family and other-firm markers on no item.
* `prisma/schema/platform-messages.prisma`: MsgConsent, MsgConsentWithdrawal, MsgOutbox, MsgEvent, MsgEmail,
  MsgUnmatched, MsgAddressLink and MsgSuppression. The `MsgChannel` enum has only EMAIL and WHATSAPP.
* The writers of corporate primary contacts: `front-office/sales/corporate/service.ts:128, 285, 352` and
  `sales/prospects.ts:177`.
* The PR body draft and the earlier review and break reports. I read the reports only so that I would not raise settled
  points again.

## What I ran
* From the studio folder: `node_modules/.bin/tsx --tsconfig api/tsconfig.json tests/check_pf26_person_export.ts`.
  Result: **42 passed, 0 failed**, exit 0. This matches the body.
* My own mutations, each reverted with `git checkout`. Afterwards `git status` for `messages.ts` was clean.

| # | Mutation in `messages.ts` | Result |
|---|---|---|
| M1 | `:61`: on a shared company prospect, keep only `fromAddress: mine` and drop the `toAddresses` and `ccAddresses` `hasSome` branches | **42 passed, 0 failed: survives** |
| M2 | `:63`: `sharedLinks` always empty (no link of the person's own address on a shared company prospect) | **42 passed, 0 failed: survives** |

## Checked and fine
* **Nothing about another person comes in (rule 3, SA-11-40).**
  * Consents, withdrawals and outbox rows are read by `subjectKind: FO_PERSON` and `subjectId in s.records` (`:36-42`).
    The STAFF row with the same id stays out, and the test seeds one.
  * Emails and address links come in unfiltered only when filed to the person's record, a lead whose `personId` is
    theirs, or a prospect whose subject they are (`:49-52`).
  * Rows on a CORPORATE prospect must carry one of the person's own addresses (`:57-63`). The family member's mail and
    link on the shared prospect stay out, which proves this. The breaker's B1 mutation also fails the check (round 2,
    mutation D).
  * Every read goes through `firmScope`.
* **Matched by id, not by kind word.** This is round 1's I2, and it is fixed at the root cause.
  * `filedId` and `recordId` are random uuids, so no other record's id can match.
  * The test deliberately files rows under different kind words.
* **The person's own addresses.**
  * `fo_person.email` is lower case by check, as are link and email addresses, so exact matching is safe.
  * The phone is the trigger-kept `phone_e164`.
  * Linked addresses are proved by round 2's R2-I1 fix: the suppression on `alt1` and the company mail from `alt1`.
* **Rule 4.** All six declared sections are answered, even when empty (the "nobody" case).
* **Rule 5.**
  * Whole rows are exported. Dates are ISO strings.
  * Consents carry their wording text, and messages carry their delivery events. Both are tested.
  * Only the rendered hash is held, and the body names this.
* **Rule 11.** Nothing in these tables is soft-deleted:
  * consents and wordings are insert-only by trigger;
  * an email is purged only while unfiled.

  So `deletedMarker: null` is right.
* **Excluded rows are named.** In-app notifications are named in the header. Unfiled mail and the R2, R3 and R6 limits
  are named in the body for the Lead.
* **Registration.** Provider 3 registers `platform.messages` once. The setup check calls its factory on a fresh
  registry. The 503 gate still waits for the remaining modules.
* **Merged records.** These are proved per section by the counts (2 consents, 2 withdrawals and 2 messages: own plus
  merged), not only by the marker.

## Findings

**I1. Important: claim not proved by a test.**
* **Where:** `tests/check_pf26_person_export.ts:418-421` (the B1 seed block); the code is `messages.ts:61` and `:63`.
* **The claim:** the body, the code comment (`messages.ts:9-10, 44-47`) and the module row say that, on a shared company
  prospect, emails "carrying one of the person's own addresses" (from, to or cc) and "a link of the person's own address"
  are part of the person's export.
* **What the seed covers:** the three company-prospect emails it writes all match through `from_address`, and its only
  link on that prospect is the family member's.
* **What that leaves unproved:** the inclusion of to/cc mail (M1) and of the person's own link (M2). Both mutations leave
  the check at 42/0.
* **Why it matters:** mail from the firm *to* a company contact is the usual mail on a company prospect. A
  conversion from INDIVIDUAL to CORPORATE (`corporate/service.ts:352`) also turns the person's earlier prospect into a
  shared one, so their earlier inbound and outbound mail on it then counts only through this filter.
* **The risk:** a regression that drops to/cc would silently remove the person's correspondence from a package that says
  it is complete (AG-2-93 rule 5).

**Fix:** in the B1 block, add rows to the company prospect and raise the counts at `:436` (emails 10, address links 7):
* one OUTBOUND email from `info@pf26-firm.example` with `to_addresses = array['own${k}@client.example']`;
* one email with the person's address in `cc_addresses` only;
* one `msg_address_link` of `own${k}@client.example` (or `own${k}.alt1@…`) to `${corp}`.

After the fix, M1 and M2 must each fail the check.

## Questions (left-out work to place, REVIEW.md §1, P-582)
The body already asks both of these:
1. Unfiled email from the person's own address, and `msg_unmatched` suggestions that name the person.
2. The split into 3b-1, 3b-2 and 3b-3.

I add nothing new.

## Journey test
* **Journey score:** not applicable.
  * This part is API only and changes no screen or route.
  * The export routes still answer 503 until 3b-2 and part 4 register, so no journey can reach it.
  * j_34 belongs to part 6 (PF-26s).
* I did not start any app and did not use :4400.

## Verdict
There is one open Important (I1): the test proves nothing for to/cc and own-link inclusion on a shared company prospect.
It needs three seed rows and new counts. M1 and M2 must then fail the check. The approach is sound, and nothing about
another person gets in.

Fresh reviewer: Changes dfaa0560924084189fbb1785ca91ab9bff2ce6b6
