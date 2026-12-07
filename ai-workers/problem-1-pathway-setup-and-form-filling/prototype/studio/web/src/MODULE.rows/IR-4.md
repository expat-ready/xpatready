Entry points: IR-4: Home's "Get your firm ready" (`modules/platform/home/firm-ready.tsx`, above "Needs you"): reads `GET /api/platform/me/firm-ready`, shows "n of N done" and each of my items linking to its own page; gone once all my items are done. Hooks: `data-firm-ready`, `-item`, `-done`, `-count`.
Tests: tests/check_ir4_firm_ready_browser.ts
