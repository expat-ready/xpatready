# FO-7c part 2a: break report, round 9 (money, diff only)

**Head:** `456ef5d2131d1503ae1f18cbdbd400f2ba8f0f4c` (PR #3633). **Diff:** `git diff a68a19553..456ef5d21`: `card/pay.ts` (`payAllowed` allows only ACTIVE or TRIAL; `offline()` hides the transfer details while payment is refused) and `tests/check_fo7c_pay_link.ts` (five refused statuses, TRIAL pays, a link stored on a deposit invoice opens nothing).
**Method:** scratch harness `atk9.mts` (from round 8's `atk8b.mts`, same setup as `tests/check_fo7c_pay_link.ts`). It uses a scratch database on 127.0.0.1:54329, PF-4's guard, PF-12's walls and Nest on an ephemeral port, never :4400. It uses the fake rail only, with an optional delay in the rail call, and no key. `mut9.py` makes 8 mutations of `pay.ts`, runs the suite on each and then restores the file (scratchpad, not in the repo; `pay.ts` is unchanged afterwards).
**Not reported again (carried to part 2b by the tech lead):** "Refunded" on a part refund, the miss limiter, the 25 h window, and the accepted "page paid seconds before an offline payment" residual.

## Verdict: **Approve** (no Blocker, no Major, 4 Minor)

## Minor

**m1. Under a lock, the contact line now shows the billing email and phone, which an intruder may have changed. Round 8 M2 hid bank details for the same reason.** pay.ts:121-123 and 140-141.
* Steps (atk9 §2):
  1. Set `billing_email` to `attacker@evil.example` and the business phone to `+1 900 555 0666`. An Owner can change the billing email (profile/service.ts:168-176, audited).
  2. Set `SECURITY_LOCK`, then GET the link.
* Actual: 200 `details: null`, `contact: "Please contact Sample immigration firm, +1 900 555 0666, attacker@evil.example to arrange payment."`
* While the card was on, this line was never shown, so the lock is what puts the changed contact in front of every client with a link.
* PF-27's `PAY` words (lead-b-briefs/PF-27.md:32) are "<firm name> can't take this right now. Please contact them.", with no address.
* This is the tech lead's stated design ("neutral words + contact line"), so it is Minor and up to the lead. If changed, the lock gets the firm name only.

**m2. A click queued while the firm was ACTIVE still makes a new hosted page after the firm is closed.** `payAllowed` is read once at pay.ts:170. Then the click waits in `oneAtATime` (174), and the snapshot (175-178) and the rail call (184) do not read the status again.
* Steps (atk9 §4b; the rail is delayed 800 ms):
  1. Click 1 reaches the rail.
  2. Click 2 passes line 170 and waits in the queue.
  3. 100.00 is recorded offline, so click 2's key differs, and the firm is set to `DELETED`.
* Actual:
  * Click 2 → 200 and a new page `cs_fake_4` for 900.00, made after the closure.
  * The fake rail then takes the card on it (`succeeded`, 90,000 CAD).
* Without the amount change (§4), click 2 gets the same page as click 1 (same key), so nothing new is made.
* The window is about one rail latency per waiting click, at most 3 waiting. Should: read `payAllowed` again inside the snapshot transaction.

**m3. A page made before a lock or closure still takes the card for up to 41 minutes afterwards.** Nothing expires open pages when the status changes.
* Steps (atk9 §5): a page made while ACTIVE, then `DELETED`, then the fake rail's `succeed` → `succeeded`.
* This is the same class as the accepted residual. It is bounded by the 31-41 min expiry (Sample). Part 2b's payment event should refuse or flag a payment on a firm that is not ACTIVE or TRIAL. Record it with part 2b's residuals.

**m4. Test gaps (mutations of pay.ts that the suite does not catch):**
* **The makeLink gate is untested** (pay.ts:97 removed → 52/52 PASS).
  * Line 121 tests only `SECURITY_LOCK`, where PF-27's guard answers 401 `FIRM_LOCKED` before the gate runs.
  * For `PAYMENT_HOLD`, `ABANDONED` and `PROVISIONING`, staff are still signed in, and only line 97 refuses: atk9 §1 shows 409 `NOT_AVAILABLE` for each.
  * The client's session is still refused at 170, so no money is at risk today. But a regression at 97 would hand out links silently.
* **The refused words are not pinned** (message → `CARD_DOWN` → 52/52 PASS). Round 8 M2's side note (refused "not available for this firm right now" vs down "temporarily unavailable") still holds: atk9 §3 shows the two words with empty details. Whether they should differ is the lead's call.
* **The no-reason regex** (`/lock|hold/`) does not cover "closed", "deleted", "abandoned", "provisioning" or "suspended". The answers contain none of them today (atk9 §1).

## What held
* **Fail closed, every status (atk9 §1):**
  * `SECURITY_LOCK`, `PAYMENT_HOLD`, `DELETED`, `ABANDONED` and `PROVISIONING`: GET 200 with `card.offered: false`, `details: null`, the neutral message and the contact line. POST /session → 409 `NOT_AVAILABLE` with no `offline` block and no rail call.
  * ACTIVE and TRIAL: card offered, page made.
  * No 500 on any status.
* **No reason in any client answer:** no lock, hold, closed, deleted, abandoned, provisioning, security or fraud. The only reason words are in the staff sign-in 401s (`FIRM_LOCKED`, `FIRM_CLOSED`), which go to the firm's own staff.
* **Staff makeLink:** 409 `NOT_AVAILABLE` for `PAYMENT_HOLD`, `ABANDONED` and `PROVISIONING`, and 401 from the guard for `SECURITY_LOCK` and `DELETED`. No link is stored in either case.
* **Transfer details:** never read while refused (pay.ts:138). If the status flips between line 170 and the card-down offline answer, `offline()` reads `payAllowed` again and still hides them.
* **Race §4 (same amount):** the lock lands while click 1 is at the rail. Both clicks get the one page made before the lock, and no second page is made.
* **Deposit link test:** catches removing the deposit refusal (2 FAIL).
* **Mutations caught:**
  * `payAllowed` back to lock-only: 6 FAIL.
  * `PAYMENT_HOLD` allowed: 3 FAIL.
  * Details always shown: 5 FAIL.
  * Session gate at line 170 removed: 5 FAIL.
  * TRIAL refused: 3 FAIL.
* **Baseline:** 52 PASS, 0 FAIL.

**Not checked:** real Stripe test mode, several API instances, a browser (part 2a has no page).

Breaker: Approve 456ef5d2131d1503ae1f18cbdbd400f2ba8f0f4c
Blocker: none. Major: none.
