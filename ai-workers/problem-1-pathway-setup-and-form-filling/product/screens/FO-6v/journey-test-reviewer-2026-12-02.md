# FO-6v journey test, reviewer role, 2 Dec 2026: PR #4584 at 7b0b0391d

**What can be walked:** FO-6v adds an unbound BoldSign adapter behind SigningPort. It has no screen and no route, and a running
copy still uses the stand-in signer. So no person can walk it in a browser, and no copy was started on a builder port (there is
nothing new to open). The journeys below run through the port on the test's stand-in vendor and on my own break script
(scratchpad, imports only repo code). No network, no database, no vendor call.

## Journeys (persona, goal, steps, result)
1. **Main path.** A representative sends a retainer; Client A and the firm signer sign; the firm keeps the sealed file. The steps
   are send, link for each signer, Signed webhooks, Completed, then fetchFiles. **Held:** contract cases 1, 3, 7 and the webhook case
   (test run: 35/35).
2. **Alternate.** A clients-only document (FO-6d, sending any document). **Held:** contract case 3.
3. **Error, bad input.** A send that asks for vendor emails or carries an address is refused before any call. **Held:** test `:134` and
   contract case 2.
4. **Error, vendor down or 500.** The send fails with `BoldSignFailed` naming the call and status, with no key or address in the
   message. **Held:** test `:155-161`.
5. **Wrong role (another firm).** Firm B asks for firm A's link, cancel or files. **Held:** each reads as not found (contract
   cases 4, 6, 7; test `:144-153`).
6. **Recovery, lost answer then a retry.** **Partly held:** refused, with one envelope, only while the vendor applies the
   `Labels` filter as the adapter assumes. With the filter ignored, my run **sent again** (review Important 3). The request is also
   stuck afterwards with no vendor id (review Pre-existing 5).
7. **Webhook, hostile or replayed.** **Held:** another key, another timestamp, more than 300 s old, malformed headers, an array
   header and a non-UTF-8 body all return null, and none throws.
8. **Across the boundary (to the signing page).** The link is asked for the made-up address with a 10-minute validity. **Held** (test
   `:185-190`). Owed: the frame policy and the vendor page (the Mac sandbox run).
9. **Word document.** The consultation agreement (DOCX) is sent. **Not held:** it is uploaded as `document.pdf` (review Important 1).

## Break pass
| Try | Result | Severity |
|---|---|---|
| DOCX upload | named `document.pdf`, with the DOCX media type | Major (Important 1) |
| Vendor ignores the `Labels` filter, same request sent twice | second envelope | Major (Important 3) |
| Client uses the vendor's Reassign (default on) | not blocked by the adapter; the envelope's signer leaves our records | Major (Important 2) |
| A cancel racing a completion | `BoldSignFailed`, not `SigningEnded` | Minor (Nit 4) |
| Repeated or array signature header, `__proto__`, commas, a huge `t` | null, no throw | none |

## Score (each 0, ½ or 1)
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | the main path completes on the stand-in (contract 10/10) |
| Next step obvious | ½ | typed errors, but a lost answer leaves the caller no way forward (journey 6) |
| Plain words | 1 | errors such as "BoldSign list failed (500)", with no vendor body |
| Feedback and state | ½ | the vendor's Reassigned and Expired events read as "other"; the set-up ping reads as null |
| Correct data | ½ | DOCX named `.pdf` (journey 9) |
| Error recovery | ½ | the lost-answer protection fails open (journey 6) |
| Accessibility and screen sizes | ½ | N/A: no screen in this PR, so not shown either way |
| Speed | ½ | N/A: no budgeted path; one vendor call has a 30 s limit (Sample) |
| Visual quality | ½ | N/A: no screen |
| Trust and sources | 1 | vendor facts cited to the SDK's files; Sample and "Unconfirmed: no counsel" marked |

**6.5 / 10: not a pass (pass is 8+ with no 0).** 1.5 points are N/A rows with no screen. The most valuable fixes are review Importants
1, 3 and 2; they raise correct data, error recovery and feedback to 1 (8/10).

## Could not test
The live vendor and its signing page (no key, docs host unreachable), the frame policy, a real screen reader, and an intended
user's unaided walk (D17 and D20 stay with the founder).
