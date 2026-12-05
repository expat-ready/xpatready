# R1.60 part b: journey test (reviewer, 1 Dec 2026)

Head: `056f173273dd4c8c061ebdab40cc050232eadcb9` (PR #4559). This part is API only and adds no screen, so there was nothing to walk in a browser.

I walked the journeys three ways:
- through the product's own paths: Signed offline (FO-5) and the Owner's `PUT …/trust/answer`;
- on the isolated copy `rvb` at :4471, never :4400, as `xr_app` behind PF-12's walls;
- in the builder's check, on its own scratch database.

I read the data underneath with psql. Live AI was off and nothing was spent (US$0).

## Journeys (persona · goal · result)
1. **The Owner turns trust on after signing.** Goal: "the retainer my colleague signed on Friday gets its deposit request when I answer Yes." Main path. Result: one PREPARED request, CAD 1,000.00 + 130.00, no DR- number. The audit line names the Owner, comes after the answer's own line, and is in the same transaction. One Needs you item goes to the representative. **Held** (check case 13, and j_60 W11 at :4471).
2. **The Owner answers Yes again** (a double click, or recovery). Result: no request, no audit line, no item, and no `depositRequestsPrepared` in the answer. **Held.**
3. **Don't send, then No, then Yes again.** Result: the cancelled request keeps its version, so 0 are prepared (B4). **Held.**
4. **The deposit row was billed while trust was off** (alternate). Result: no request (the declared reading of "unpaid"). **Held.**
5. **Not owed** (empty cases): a first row that is not On signing, or a retainer sent and never signed. Result: none. **Held.**
6. **One retainer cannot be prepared** (error). Result: that retainer is held, with one `trust_money.request_held` line. The next retainer is still prepared, and the answer stands. **Held.** No person is told: the screen does not show `depositRequestsHeld`, and there is no hand path keyed to the version.
7. **Wrong role and wrong firm.** A Case Manager's Yes gets 403. Firm B's Yes prepares nothing at firm A, and the reverse. **Held.**
8. **A signing and a Yes at the same moment** (break it). Result: the signing waits for the answer's lock, then prepares the request, so it is never missed by both. **Held.** The "other order" case is only a lock-wait test (review Nit 2).
9. **A large firm turns trust on** (break it, by scale). Result: 1000 signed retainers took 4,839 ms of Prisma's 5 s transaction limit, and they are scanned again on every move to Yes. **At risk** (review Important 1).
10. **Across the screen boundary.** Result: the request is sent (DR-0001) and the deposit is recorded, so it reads Paid (j_60 W8, W12). `depositReceived` then answers true, and false again after the deposit is reversed. **Held.**

## Automated replay
- `check_r160_deposit_catch_up.ts`: 48/0, run once by me (the builder also got 48/0).
- `j_60.ts` with `JOURNEY_STRICT=1`: 21/23. The two red steps are W3b (the Needs you label for `trust-request`, FO-NY-TR) and W4 (the PREPARED list, FO-7s3a part 2). Both are named, and neither belongs to part b.
- Axe and the 400/1024/1440 px widths: not applicable, because this part adds no screen.

## Score
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | W11 both halves; cases 12-14 |
| Next step obvious | ½ | The Owner's screen ignores `depositRequestsPrepared`. The Needs you label is missing (W3b, another row's) |
| Plain words | 1 | The audit summaries and the answer's field names are plain |
| Feedback and state | ½ | A held retainer is told to no one on screen (journey 6) |
| Correct data | 1 | Figures, version keys, B4, the actor and walls all checked underneath |
| Error recovery | 1 | A savepoint per retainer, the answer is never undone, and Yes again is harmless |
| Accessibility and screen sizes | ½ | No screen in this part, so I could not test it |
| Speed | ½ | 230 ms for 40 retainers, 4.8 s for 1000 (N+1, Important 1) |
| Visual quality | ½ | No screen in this part |
| Trust and sources | 1 | Sample figures, "Unconfirmed: no counsel", the Owner recorded as actor |
| **Total** | **7.5 / 10** | Below 8, no 0 |

**Fixes that would raise it, most valuable first:**
1. Batch the catch-up's reads (Important 1). That brings speed to 1.
2. Show "N deposit requests prepared, M held" on the trust question screen, or give a held retainer a Needs you item. That brings feedback and next step to 1.
3. FO-NY-TR's label, and FO-7s3a part 2's list, for the screen criteria.

**Not tested:** a real screen reader, and an intended user's unaided walk (D17 and D20 stay with the founder).
