Tests: tests/check_stripe_proof_lines.ts
Entry points: `tests/journeys/stripe-proof.ts` steps P1, T1, T2 (keyed, Stripe test mode only): `StripePlanChange` calls and `StripeBilling.useCardAndResume`/`subscription` on test clocks; `SUB_OF` exported from billing/webhook.ts.
