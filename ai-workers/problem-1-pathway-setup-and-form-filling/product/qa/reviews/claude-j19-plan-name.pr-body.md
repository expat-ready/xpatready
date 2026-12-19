Title: tests: j_19 reads the plan's name, not its code, on the Sign up plan line (nightly walks batch 1 red)

Test only. One check in `prototype/studio/tests/journeys/j_19.ts`; no product code. Asked by Lead 21 (19 Dec 05:48 IST). Live AI off, US$0.

## Why
Nightly run 50412764114 (main 31b19f3b83), job "walks batch 1" (155543367612): j_19 had 23 PASS and 1 FAIL. The failing line was "R1.19 W1: Start free trial opens Sign up with that plan carried", and the page showed "up to 4 users, yearly". The check looked for the plan's code ("team") in the line. https://github.com/expat-ready/xpatready/pull/7610 (PRICING-APPLY, P-1044, migration `20261217130100_shared__pricing_apply_bands`) renamed that plan to "Up to 4 users" on purpose. So the product is as decided and the test was out of date.

## What
* The check reads `platform_plan.name` for the chosen code, as `check_pf5s1_signup_browser.ts:124` does. It requires that name to be non-empty (an empty name would match any line) and to be in the plan line. It stays as strict as before. The printed value now shows both the name and the line.
* I searched `tests/` for other checks that compare a plan code with shown words. j_90 compares code with code; j_89 and check_pf5s1 already use the name. No other test has this mistake.

## Proof (isolated copies, PLATFORM_IDENTITY=local, JOURNEY_STRICT=1, never :4400)
| Run | Tree | Exit | Result |
|---|---|---|---|
| 1-3 | origin/main 79ca422458, without the fix | 1, 1, 1 | 23/24; FAIL on the plan-carried line only, "up to 4 users, yearly" |
| 4-5 | this branch, with the fix | 0, 0 | 24/24; {"planName":"up to 4 users","planLine":"up to 4 users, yearly"} |

Each run used a fresh copy (`isolated.sh qaj19 4473 start --ttl 30`, stopped after the run).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiSu3g5hfrZziKtUv5j
