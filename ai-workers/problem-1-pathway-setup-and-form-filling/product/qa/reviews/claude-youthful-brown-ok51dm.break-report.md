# Break report: CP9-1 (seats, roster files and the portal switch; schema only)

Head attacked: ee7ffd5057f085b4d3755796794d053aa37afe2e. The head then moved to 78796a78b6323d7d93cc5d019847a265b804cebe, which only changes tests: the usage line, and PF-4p's rollback check now rolls back CP9-1 first. Neither migration.sql nor the schema changed, so every result below applies to 78796a78.
Setup: a scratch database `xr_studio_cp91_break_2065` (every migration applied in order with `psql -f`; firms A and B seeded the way the row test seeds them). Attacks ran as the superuser and as `xr_data` with `app.firm_id` set. The database was dropped at the end. The row test also ran on an isolated copy (`brk_cp91`, :4793, stopped afterwards): 49 passed, 0 failed, including DW6 (the demo reset).
Paths below are under `ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/`. `M` = `prisma/migrations/20261208160000_platform-client-identity__cp91_seats/migration.sql`.

## Findings

**F1, Major: a revoked seat locks that account out of the company for good, and an ADDITIONAL holder can never become PRIMARY.**
Cause: `M` line 56 makes `UNIQUE (firm_id, fo_company_id, account_id)` cover every row, including REVOKED ones. The trigger at `M` lines 71-73 says REVOKED is final and tells staff to "grant a new one". Seats are never deleted (`M` lines 87-93).
Result: the new grant the error message asks for is refused. Because kind is fixed (`M` lines 64-69), the same unique key also means a contact holding an ADDITIONAL seat can never get the PRIMARY seat.
Real flows this breaks:
* AG-15-13: staff revoke the company's access, then restore it.
* The company's primary contact changes to a person who already holds an ADDITIONAL seat.

Either flow needs a later migration on a table that by then holds data. Suggested fix: make the per-account key partial, `WHERE status <> 'REVOKED'`, the same as the PRIMARY key.
Reproduction (as xr_data, firm A):
```
insert into platform_client_seat (id,firm_id,account_id,fo_company_id,fo_company_contact_id,kind,created_by)
  values (gen_random_uuid(),:A,:UA1,:CA,:KA1,'PRIMARY','s') returning id \gset
update platform_client_seat set status='REVOKED' where id=:'id';
insert ... same account, company, contact, 'PRIMARY'
-> ERROR duplicate key ... "platform_client_seat_firm_id_fo_company_id_account_id_key"
```
Same with an ADDITIONAL seat for UA2: `update ... set kind='PRIMARY'` gives `platform_client_seat_fixed`. Revoking it and inserting a PRIMARY seat gives the same duplicate-key error.

**F2, Minor: a seat is accepted on a contact link that has ended (`valid_to` set).**
`cp91_client_seat_ok` (`M` lines 80-83) never checks `k.valid_to IS NULL`. A company merge ends the merged-away company's links (`api/src/front-office/duplicates/merge/service.ts:141`). Staff end links with `validTo` (`sales/corporate/service.ts:275,291,310`).
Should it be refused? Yes. A person whose link has ended is no longer "this company's contact", which is the rule the trigger claims to enforce, and refusing costs one predicate. Ending a link after the seat exists still has to be handled at runtime (CP9-2).
Reproduction: `update fo_company_contact set valid_to=now() where id=:KA1`, then insert a PRIMARY seat for UA1/CA/KA1 as xr_data. It is accepted.

**F3, Minor: the schema does not tie a PRIMARY seat to the company's PRIMARY contact (contact role PRIMARY).**
A PRIMARY seat on an HR contact is accepted. It then occupies the one PRIMARY place, and with F1 the real primary contact can be locked out. AG-15-10 and CP9-2 say the PRIMARY seat goes to the PRIMARY contact.
Reproduction: as xr_data, insert a seat (FA, UA2, CA, KA2 with role HR, 'PRIMARY'). It is accepted; `select kind, role` gives `PRIMARY|HR`.

**F4, Minor: a seat is accepted at a merged-away company and on a REVOKED portal account.**
The trigger checks only that the company and the account belong to the firm (`M` lines 74-79).
Reproduction:
* `update fo_company set merged_into_id=:CA2, merged_at=now() where id=:CA` (as replica), then insert a PRIMARY seat at CA. Accepted.
* `update platform_client_account set status='REVOKED' where id=:UA1`, then insert a seat for UA1. Accepted.

The PR already raises the merge case as a question for the tech lead. This finding is that the insert-time check could refuse both cases now.

**F5, Minor: references can go stale after insert because they are checked by trigger, not by key.**
Contacts, companies and cases are checked once, on INSERT. Later changes to them are not followed:
* A contact moved to another company, or given another person, leaves the seat pointing at a contact that no longer matches it.
* A deleted contact or case leaves the seat or roster row pointing at a row that is gone.

The PR names the case side and leaves it to CP9-5. No app path deletes contacts or moves them between companies; the app ends them instead.
Reproduction:
* With a seat on KA1, `update fo_company_contact set company_id=:CA2 where id=:KA1` succeeds. The seat still says CA.
* `delete from fo_company_contact where id=:KA1` commits, leaving a seat whose contact does not exist.
* `delete from runtime_case where id=:RA` with a roster row and a switch row on RA leaves one orphan in each.

**F6, Minor: `created_by` / `updated_by` set to whitespace other than spaces passes the check.**
The checks use `btrim()`, which strips spaces only (`M` lines 31, 41, 50).
Reproduction: insert a seat with `created_by = E'\t\n'`. It is accepted.

## What held
* **One live PRIMARY seat per company:**
  * A second ACTIVE or SUSPENDED PRIMARY is refused.
  * Two concurrent sessions each inserting a PRIMARY seat (the first holding its transaction 2 s): one row, the other gets a duplicate-key error.
  * A SUSPENDED seat can go back to ACTIVE. REVOKED to ACTIVE or SUSPENDED is refused, including a seat inserted already REVOKED.
  * ADDITIONAL to PRIMARY by UPDATE is refused.
* **Another firm's data**, as xr_data with firm A set: refused on INSERT for another firm's account, company or contact; a contact belonging to another company of the same firm; a roster row on another firm's case or company; a switch row on another firm's case. The error names the rule and does not reveal whether the other firm's row exists.
* **Updates that move a row:** changing firm, company, case or contact by UPDATE is refused (`*_fixed`).
* **Wrong-firm sessions:** writing a firm B row from a firm A session, or writing with no firm set, is refused by `0_pf12_firm_first` and RLS. Firm B sees 0 of firm A's seats and its UPDATE changes 0 rows.
* **Deletes:** DELETE on a seat is refused. TRUNCATE has no grant for xr_data. Only the superuser in replica mode can get past the delete rule.
* **Nulls and defaults:** NULL `employer_items_on` is refused and the switch defaults to false. Every key column is NOT NULL. 100,000 non-English characters are accepted.
* **Trigger functions:** SECURITY DEFINER, owned by xr_wall_reader, `search_path = pg_catalog, public, pg_temp`, EXECUTE revoked from PUBLIC.
  * Side note, not caused by this row: xr_wall_reader inherits xr_studio (`GRANT ... WITH INHERIT TRUE`, from PF-12's migration 20261116013000), so it still has CREATE on public after this migration's `REVOKE CREATE`. That REVOKE has no effect locally. PF-8b covers this pattern.
* **Rollback:** run in one transaction with rows present, `rollback.sql` removes every table, index, function, trigger, policy, type and the `_prisma_migrations` row. The migration then applies again to an identical catalog. Applying it twice is refused.
* **Prisma drift:** `prisma migrate diff --from-config-datasource --to-schema prisma/schema` gives an empty migration.
* **Other suites:** the merge, eraser and person-export column lists classify both new `fo_company_id` columns. At ee7ffd50, PF-4p's rollback check would fail, because its rollback drops `platform_client_account` while the seat's foreign key still references it. 78796a78 fixes that by rolling CP9-1 back first; I did not re-run that suite.
* **Firm purge (PF-11c):** the new tables are not covered by any purger yet. Purge already blocks every firm until part 2b, so nothing changes today. Part 2b will need a way past the seat's no-delete rule.
* **Demo reset:** DW6 passes on the isolated copy. The reset does not touch these tables.

Verdict: Changes 78796a78b6323d7d93cc5d019847a265b804cebe

## Round 2: head 2d5ce8df9e9fca0f5ce12ceb2ad12cbfd078e170 (read: `git diff 78796a78..2d5ce8df`)
Setup: a scratch database `xr_studio_cp91_break2_722` (every migration applied in order, CP9-1's taken from 2d5ce8df; the round 1 seed). It was dropped at the end.

Round 1 reproductions:
* **F1, fixed.** Revoking a seat and then granting the same account a seat again passes.
* **F2, fixed.** A seat on an ended link is refused with `platform_client_seat_contact_fkey ... live contact`.
* **F3, fixed.** A PRIMARY seat on an HR contact is refused with `platform_client_seat_primary_contact`. An ADDITIONAL seat on the same contact still passes.
* **F4, fixed.** A merged-away company is refused with `platform_client_seat_company_merged`. A REVOKED account is refused with `platform_client_seat_account_revoked`.
* **F6, fixed.** `E'\t\n'` is refused by `*_created_by_ok`.
* **F5:** listed in the migration header, not fixed. Accepted as listed.

**G1, Minor: the new checks run only on INSERT, so a SUSPENDED seat can be made ACTIVE again when the same checks would now refuse it.**
The UPDATE branch of `cp91_client_seat_ok` (`M` lines 64-74) checks only the fixed columns and the rule that REVOKED is final. This is the same cause as F5, but SUSPENDED to ACTIVE is a write to this row's own table, so the trigger could repeat the F2-F4 checks there at little cost.
Reproduction:
1. As xr_data, insert a PRIMARY seat for UA1/CA/KA1, then set it to SUSPENDED.
2. As the owner, set account UA1 to REVOKED, end link KA1 (`valid_to=now()`) and merge CA into CA2.
3. As xr_data, `update platform_client_seat set status='ACTIVE'`. It is accepted.

**G2, Minor: a seat insert that races a company merge or a link ending commits a seat that the F2/F4 checks were meant to refuse.**
The trigger reads the company and the contact without locking them. Under READ COMMITTED it does not wait for a merge or a link ending that is still in progress. FO-9b's merge locks `fo_company` `FOR UPDATE NOWAIT` (`merge/service.ts:87`). A `FOR KEY SHARE` on the company and contact rows in the trigger would make the two serialise, or fail fast.
Reproduction, two sessions:
* Session 1: `begin; select ... from fo_company where id=:CA for update`, then set `merged_into_id=:CA2`, `pg_sleep(2)`, commit.
* Session 2, 0.7 s later: insert a PRIMARY seat at CA as xr_data, and commit. It succeeds at once.
* Afterwards, the committed seat's company has `merged_into_id` set.

The same happens with session 1 running `update fo_company_contact set valid_to=now() where id=:KA1`: the committed seat's link has ended.

**G3, Minor: an author made only of non-breaking or zero-width spaces is accepted.**
`created_by = U&'\00A0\200B\FEFF'` passes `~ '[^[:space:]]'`. PF-4p's email check already lists these characters.

Held in round 2:
* **Race between two live seats for one account:** an ADDITIONAL insert held open for 2 s and a PRIMARY insert for the same account. One row is committed; the other gets a duplicate-key error on `platform_client_seat_one_live_per_account_key`.
* **No way back to two live seats for an account:** with one seat REVOKED and a new ADDITIONAL seat live, setting the revoked seat back to ACTIVE is refused (`platform_client_seat_revoked`).
* **Merged-company bypass through UPDATE:** company and kind are still fixed. The only way left is G1.
* **Rollback:** in one transaction it leaves 0 of the CP9-1 relations, and the migration then re-applies with both partial indexes in place.
* **Prisma drift:** with 2d5ce8df's schema folder, `prisma migrate diff` gives an empty migration.
* **Not run:** the row test at 2d5ce8df (needs a checkout with installed packages); CI runs it.

G1-G3 are Minor. Each is the same insert-only kind of gap as F5, which is already listed, or a rare edge case, and nothing writes seats until CP9-2. CP9-2 should repeat the live checks when it grants or resumes a seat.

Verdict: Approve 2d5ce8df9e9fca0f5ce12ceb2ad12cbfd078e170
