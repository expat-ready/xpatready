# PF-4bs part 3a: head check 2 (diff only)

Scope: `git diff 3a81c96a3 c9797da94` (PR #4660, branch claude/dazzling-davinci-m5j9me). Two test files, 5 lines. No app copies started; port 4400 not used.

**Summary: 0 Important, 0 Nit, 0 Pre-existing**

## Checks

1. **Selectors match frame.tsx.** `web/src/modules/platform/frame.tsx:49` puts `data-stand-in-sign-in` on the div that wraps only the stand-in form (`frame.tsx:52-57`). The password form (`PasswordSignIn`, `frame.tsx:48`) is a sibling outside it. Inside the stand-in div:
   - the first `input` is Firm key (`frame.tsx:53`), so `.first().fill("sample-firm")` at `tests/check_pf31_multitab_browser.ts:324` is correct;
   - there is exactly one `input[type="email"]`, Work email (`frame.tsx:54`), used at `:325`;
   - there is exactly one `button[type="submit"]`, Sign in (`frame.tsx:56`), used at `:326`.
   Playwright strict mode will not hit more than one element.
2. **No other ambiguous selectors.** A search of `tests/` turns up no other `[data-sign-in-card] input` or `[data-sign-in-card] button[type="submit"]`. Every other `[data-sign-in-card]` use only counts, waits for or checks the visibility of the card, which the password form does not change. `check_aud4s_activity_log_browser.ts:472` signs in with `getByLabel("Firm key")`, `getByLabel("Work email")` and `getByRole("button", { name: "Sign in" })`. That file is outside this diff and the suite ran green, so it is not raised here.
3. **randomInt ranges.** `crypto.randomInt(min, max)` leaves out `max`. `randomInt(0, 256)` gives 0–255 and `randomInt(1, 255)` gives 1–254 (`tests/check_pf4bs_signin_page_browser.ts:26`). These are the same ranges as before (`randomBytes(1)[0]` and `1 + b % 254`), now without modulo bias, which clears CodeQL alert 162. `randomBytes` is still imported and is still used (`:59`).

Verdict: Approve c9797da941d9706c9e6ad73b85607f01e7d39b40
