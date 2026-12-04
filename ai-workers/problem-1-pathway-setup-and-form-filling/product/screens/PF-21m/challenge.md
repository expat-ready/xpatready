# PF-21m — question for the tech lead (review round 1 I1, break round 1 M1)

**What.** The eraser nulls `fo_person.email` on the first run. The person's own addresses (`personMailScope`) come from that
column and from links on their own ids, so on a re-run, or on a new request for the same person, an address that sat only
on their record is gone, and mail on a shared company prospect that carried it was no longer counted: NOTHING, and a new
request could end COMPLETED while that mail is held (SA-11-28).

**What round 2 does (no product change, no new data kept).** When any record of the person's lineage is already
anonymised ("Erased person N", email null), the eraser cannot tell the person's mail on a shared company prospect from
another contact's, so it counts every email and link on those prospects. It leans to HELD: never a false COMPLETED; the
cost is that, after the first run only, another contact's mail on that company prospect also holds this person's request.
Test: `check_pf21d_fo_eraser.ts`, "review I1, break M1" (first run, re-run, new request: each KEPT filed mail 1).

**The other way (needs your ruling).** Keep the person's address while their mail is held: do not null `fo_person.email`
while `mail_not_yet_erasable` > 0, and name it as kept ("address kept while mail about the person is held"). Exact on
re-runs, and the export (pre-existing P1: an export after an erasure misses shared-prospect mail) keeps finding it too, but
it keeps a personal value longer, so it is a kept-class decision (P-819 kind), not a builder's.

**Recommendation.** Keep round 2's conservative rule now (it cannot under-count), and decide the kept-address rule with
the mail eraser row (the "later row" that erases mail), where the same address is needed to find what to clear. PF-26u
(unfiled mail by address) has the same limit on a re-run; its PR names it.

**Also asked by the reviewer.** Phone numbers are not matched on shared-prospect links, by the export or the eraser:
consistent with #4565's rule as moved; no WhatsApp inbound table exists on main (PF-26u limit (d)). Recommendation: as is.
