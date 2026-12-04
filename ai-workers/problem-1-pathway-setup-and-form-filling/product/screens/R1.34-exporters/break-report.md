# Break report: R1.34 exporters (one person's data export, AG-2-93 rule 3 "One person only"; SA-11-40)

Commit attacked: `747ab7d91112da505f1ef8bae173d23c5998ae05` (`claude/runtime-r134-exporters`). While I worked, the branch moved to
`e8fd5b2035` ("review round 1"). I re-ran every attempt on both commits, each in its own detached worktree.
Scope: the three exporters `front-office.services`, `client-money` and `case-side`, plus their registration. No screen (PF-26s), so the
P-26 list of screen checks (keyboard, 1024 px, zoom, uploads) does not apply. No model call (US$0). Never :4400.

**Harness:** `/tmp/claude-0/s/241310379918/scratchpad/breaker/break_r134.mts`. It is a copy of `tests/check_csx1_export.ts`
with the same scratch database, on 127.0.0.1:54329. It reads the app from `$STUDIO`. Run it from a worktree's `prototype/`:
`STUDIO=$PWD/studio npx --prefix studio tsx --tsconfig studio/api/tsconfig.json <harness>`.
Rows are seeded with triggers off, as the shipped tests do. The one exception is the role swap in finding 1, which ran with triggers ON:
the deferred one-principal trigger and `case_participant_role_known` both accept it.

## Findings

### 1. Blocker: after "Make principal", the client's package holds the spouse's answers, documents and filing, and loses the client's own
- **Where:** `api/src/case-export/exporter.ts:36` (`CLIENT_ROLE = "principal"`) and `:48`. Still present at e8fd5b2.
- **Cause:** the exporter assumes that the participant with role `principal` is the client. C6.13 Make principal (AG-7-45 rule 9) breaks
  that. It rewrites `case_participant.role` in place (`api/src/filing-changes.ts:151`): the spouse becomes `principal` and the client
  becomes `spouse_or_partner`. The runtime itself finds the client through `clientPersonOf` (the `other` of the first `make_principal`
  in `filing_change`; `engine/runtime/filing-changes.ts:27`, `api/src/runtime.ts:228`). The exporter does not.
- **Attempt:** a client with one case and a spouse. Then the swap, with triggers on, and its `filing_change` row.
- **Expected:** the client's answers, passport, filing and decision are in the package, and the spouse's are not.
- **Actual at 747ab7d:** the package holds `answers: ["SpouseA medical answer"]`, `documents: ["SpouseA medical.pdf"]` and
  `filings: ["A-SpouseA"]`. The client's answer, passport and filing are all missing. The family link now runs from the spouse's party.
- **Actual at e8fd5b2:** the same. The new filter also drops the client's own `APPROVED` decision, because `filingIds` are now the
  spouse's (`hasOwnDecision: false`).
- **Why the tests miss it:** neither CS-X1's test nor the review covers a case where roles were swapped. The review's "the principal
  choice" line was checked only against `trg_case_participant_principal`.

### 2. Major: "trust money paid to the person" carries the other person's ledger balance and position
- **Where:** `api/src/client-money/person-export.ts:44`, `:53`. Still present at e8fd5b2.
- **Attempt:** an entry on another person's ledger (`OtherC`) with `payee_person_id` = the person, `balance_after_minor` 987554 and
  `seq` 2.
- **Expected:** the payment facts only (the header: "with the ledger's owner left out (that is another party's ledger: rule 3)").
- **Actual:** the item holds `{"balanceAfterMinor":987554,"seq":2,...}`. That is the other client's running trust balance after the
  payout: money data about another person, which is a value, not just an id. The review's Nit 4 listed only the ids (`caseId`,
  `invoiceId`, `trustRequestId`, `paymentId`, …), which are still there too. `balanceAfterMinor` and `seq` are the part that leaks.
  The shipped test seeds `balance_after_minor` 0, so it cannot see this.

### 3. Major (fixed in e8fd5b2): a decision and a task on the spouse's own filing reach the client's package
- **Where:** `exporter.ts:45` (`decisions`) and `:64` (`caseTask`) at 747ab7d.
- **Actual at 747ab7d:** `[["spouse filing","REFUSED","SpouseB refused: medical inadmissibility"]]` and
  `["SpouseB: re-do the medical exam"]`. At e8fd5b2 both are HELD. Found independently of `review.md` finding 1.
  The e8fd5b2 fix still depends on finding 1 (see there).

### 4. Major (fixed in e8fd5b2): the spouse's assessment answers (`fo_assessment_fact.role = SPOUSE`) reach the principal's package
- **Where:** `services.ts:40` at 747ab7d.
- **Actual:** `[["SPOUSE","SpouseD PhD"],["PRINCIPAL","OwnD 34"]]`. At e8fd5b2 only the PRINCIPAL row remains (HELD). This is latent,
  because no writer is on main yet. It is the same as `review.md` finding 2.

### 5. Minor: a company's retainer, with the company's fees, goes into the package of the contact who signed it
- **Where:** `services.ts:41` (`signerPersonId` only, no `subject` filter). Still present at e8fd5b2.
- **Attempt:** `fo_retainer` with `subject = COMPANY`, `company_id` set, and the person as signer.
- **Actual:** `[["COMPANY",{"fees.total":"$90,000.00","company.name":"AcmeF Corp"}]]`.
- **Why it matters:** this does not match client money's own rule in the same PR ("A company's money is the company's … each contact is
  exported through their own person record", `person-export.ts:12-14`). It needs a stated choice. One option keeps the signature fact
  and drops the company's fee rows.

### 6. Minor: a booking's live join link is exported in full
- **Where:** `services.ts:37` (`video: true`, which brings `meetingLink`).
- **Why it matters:** for an upcoming booking, the package carries a working meeting link (with any passcode the provider embeds). The
  PR's own rule says "a credential is not data about the person". The header names the video link on purpose, so this needs a ruling,
  not a silent pass. Read from code; no run.

### 7. Minor: a heavy answer history makes the whole export fail
- **Where:** `exporter.ts:52` (every answer with its full history), against `FILE_MAX_BYTES` (25 MB, `service.ts:270`).
- **Measured:** 20 000 answers took 19.2 MB of pretty JSON (962 B each, about 0.5 s). The 25 MB cap is reached at about 27 000 answer
  rows across the person's cases, before any other module adds anything.
- **Effect:** above that, the export is FAILED, with no package. That fails safe (no partial file), but nothing says so or degrades
  gracefully. Worth a named limit.

## What held
- **Firm wall:** every money and services read goes through `firmScope`. On the case side, every nullable-firm table is reached only
  through firm-scoped case, client or subject ids.
- **Merged lineage:** passed through as `in: s.records` (at most 200).
- **Co-signer:** only the person's own `fo_signer` rows are read; the request carries no other signer. `fo_booking_token` is never read.
- **Credentials:** the signer's link, code and session hashes are dropped, and so are the invoice and trust-request pay-link hashes
  (the shipped tests prove both).
- **Bytes, Decimal and BigInt:** none of the read tables has a Bytes or Decimal column. A BigInt would become text. `blockRange`
  (Unsupported) is not returned by Prisma.
- **A `__proto__` key in JSON:** the port refuses it (whole export fails). No app writer of the JSON columns read here takes
  user-chosen keys (`retainers/service.ts:388`, fixed keys).
- **Two cases, a removed row, an infected file, an empty person, firm B:** the existing CS-X1 lines are green on both commits.
- **Answers on the case's `case` subject:** left out on purpose (PR Q3). Per P-26, not a finding.

Not repeated here: `review.md` Q-a (case-wide notes), Q-c (a spouse on another client's case is never linked, so never exported) and
Q-d (filing artefacts).

Breaker: Block 747ab7d91112da505f1ef8bae173d23c5998ae05 (findings 1 and 2 remain at e8fd5b2035)

## Round 2 (870d462edb06fc2461835d00011e9c672daad424)
Detached worktree in the scratchpad, scratch database on 127.0.0.1:54329, never :4400. Harness: round 1's blocks A-D plus new blocks G
(client rule) and H (join link): `/tmp/claude-0/s/241310379918/scratchpad/breaker/break_r134_r2.mts`. The shipped `check_csx1_export`
(11/11) and `check_pf26_services_money_export` (19/19) are green at 870d462.

**Round-1 re-runs:** A (finding 1, Make principal) HELD: the client's own answer, passport, filing and APPROVED decision, none of the
spouse's. B (finding 3) HELD. C (finding 2) HELD: the payout holds only its own fields, no `balanceAfterMinor`/`seq`. D (finding 4) HELD.
H (finding 6) HELD: an upcoming VIDEO booking's link with `?pwd=` is gone; only provider and ids remain.

### R2-1. Minor: one client pick shared across all the person's cases lets a stray `filing_change` row pull in another case's spouse
- **Where:** `api/src/case-export/exporter.ts:54-57`. `clientOf` is one `Set` of subject ids built per case, then matched against the people
  of *every* case (`people.filter((p) => clientOf.has(p.subjectId))`), not per case.
- **Attempt (G5b):** the person has cases X and Y. A `make_principal` row on case X whose `other_subject_id` is the spouse on case Y.
- **Expected:** no spouse data. At worst case X's own rows are missing.
- **Actual:** `answers: ["SpouseG5y medical answer", "OwnG5y answer"]`, `filings: ["A-OwnG5y", "A-SpouseG5y"]`: the spouse on case Y is
  exported as the client. Case X's own answer is also gone (same as G5c below).
- **Reach:** the app's only writer (`api/src/filing-changes.ts` `change`, via `applyChange`) always takes `other` from the same case's
  principal. The database does not hold it: `filing_change.subject_id`/`other_subject_id` have no foreign key and no check that they
  belong to `case_id` (migration `20261108020000_c613_filing_change`). So this needs a bad row (import, manual fix, future writer).
  Severity is Minor because of that, but the result is a rule 3 leak, not a missing row. Matching on (case, subject) would contain it.
- **G5c (same cause, fails safe):** a `make_principal` row on the stranger's case Z naming another client's subjects. Z's own client loses
  their answers on Z (`hasOwn: false`), and nothing foreign comes in. The runtime would also name the wrong client there.

### R2-2. Minor: the exporter's "first Make principal" is not the runtime's when two swaps share a millisecond
- **Where:** `engine/runtime/filing-changes.ts:28` sorts by the ISO string (millisecond precision), and the read at `exporter.ts:53` has
  no `orderBy`. The runtime reads `orderBy: [{ changedAt: "asc" }, { id: "asc" }], take: 1` (`api/src/runtime.ts:97`): microseconds, then id.
- **Attempt (G2b):** two `make_principal` rows with the same `changed_at`: the lower id names the client as the former principal, and the
  higher id (inserted first) names the spouse.
- **Expected:** the same client as the runtime (the client).
- **Actual:** `answers: ["SpouseG2b medical answer"]`, `filings: ["A-SpouseG2b"]`, while the runtime's pick is the client. G2 (0.8 ms
  apart, the same millisecond) HELD, but only because the planner used the `(case_id, changed_at)` index. That depends on the plan, not
  on the code.
- **Reach:** not through the app today. `changed_at` is the transaction's `now()`, and a second swap on the same case waits on
  `FOR NO KEY UPDATE`, then gets 409 (roles changed). So two rows cannot tie. Minor: two readers of one rule with different tie-breaks.

### What held in round 2
- **G1 swap, then swap back** and **G1b three swaps** (spouse ends as principal): the client's own data only, and it matches the runtime's pick.
- **G3 swap, then the former principal's filing removed** (Remove filing: `applies` false plus a `remove_filing` row): the client's data is
  still exported. The removal row has no `other`, so it is ignored.
- **G3b swap, then the new principal's participant row gone:** the client's own data. **G3c the client's own row gone:** the case is
  listed with no subject data, and the spouse does not take the client's place.
- **G4 a case with no principal and no swap:** the case is in the package, with no answers and no spouse data. It still builds.
- **G4b two principals** (triggers off; the deferred one-principal trigger refuses it live): the client's data, not the spouse's.
- **G5a a `make_principal` row on another client's case naming this case's people:** ignored. The read is scoped to the person's cases.

Findings 5 (company retainer) and 7 (size limit) are with the Lead as questions, so they are not re-judged here.

While I worked the branch moved to `703f42f991`. It is type-only (`"PRINCIPAL" as const`, services.ts:41) plus the PR body,
so the results above stand.

Breaker round 2: no Blocker or Major left. R2-1 and R2-2 are Minor: both need a `filing_change` row the app cannot write today.
Verdict: Approve
