# Journey test: reviewer, PF-4bs-2s (R1.5, My account two-step line on the Cognito pool), 10 Dec 2026

Head: 75aa9c53d981f40c15da57fae21660e92b2e39ab. Role: the reviewer (the one journey score for this check).

## Journeys (case officer, "is my two-step sign-in on?")
1. Main path: the user set up the authenticator app at their first sign-in, then opens My account › Profile. Expected: "On (authenticator app)".
2. Alternate: the app is also activated by a preference call. Expected: the same words.
3. Empty: the user has no app in the pool. Expected: "Not set up yet."
4. Passkey: the user has the app and a passkey. Expected: "On (Passkey)".
5. Error: the pool is busy (two throttles). Expected: "Could not be read from the sign-in provider. Try again later.", never "Not set up yet."
6. Recovery: the user is reset by an Owner and then reads the line again. Expected: "Not set up yet." (proved on the fake only).

## How it was walked
No browser walk was possible:
* The change runs only against a Cognito pool. :4400 and isolated copies run the local stand-in, which this PR did not change.
* An isolated copy on runtime port 4435 did not start in this worktree (`ERR_MODULE_NOT_FOUND 'ajv'` from `prototype/p2/reconvert.ts`). It was stopped, and its database dropped.

Journeys 1-6 were run through GET me/account's own reader (`StaffReads.myAccount`) on the recorded fake Cognito, and the page's
words came from `twoStepWords`: `tests/check_pf4bs_2s_account_two_step.ts`, 7/7. The data underneath was checked:
* the AdminGetUserAuthFactors call carries the pool id;
* the firm filter holds on the staff row.

Break-it: the 15-minute pass was not run, because no browser was available. Two things were checked instead:
* the mutation (drop the SOFTWARE_TOKEN read) fails journey 1;
* the reset model in the fake is not backed by the SDK docs (review finding 2).

## Score
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | Journey 1 shows "On (authenticator app)" from the pool |
| Next step obvious | ½ | Not walked in a browser; the "required for everyone" line is unchanged |
| Plain words | 1 | The words are the same as before the change (two-step-words.ts) |
| Feedback and state | 1 | Three distinct states: on, not set up, unknown |
| Correct data | 1 | Read from the pool by our `sub`, the firm-scoped row |
| Error recovery | 1 | A busy pool shows unknown, never "Not set up yet." |
| Accessibility and screen sizes | ½ | Not run (no browser); markup only gains a span |
| Speed | 1 | Still one AdminGetUserAuthFactors call per read; no request added |
| Visual quality | ½ | Not walked |
| Trust and sources | 1 | The state comes from the pool, cited to the SDK's API reference |

**8.5 / 10, pass (no 0).** To reach a firm 10:
* the staging walk of My account for the smoke staff user;
* a reset of one test user, read in Team and in Cognito.

Not tested:
* a real screen reader;
* an intended user's unaided walk (D17/D20 stay with the founder);
* the live pool.
