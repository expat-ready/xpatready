Entry points: PF-5s-p3 hold banner: `modules/platform/trial-banner.tsx` (HoldBanner, mounted in `modules/platform/frame.tsx` for every signed-in staff member; query key `["pf", "billing-hold", token]`; `isHoldError` lets Home's "Needs you" and "My Tasks" say paused on 402 PAYMENT_HOLD)
Tests: `tests/check_pf5sp3_hold_banner_browser.ts`
