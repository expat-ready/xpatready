# IR-13 journey test: fresh reviewer, 7 Dec 2026, head 94b97670ec689bbae90dd9fa3b7f0bc03cf9ce6c

Copy :4616 (`xr_studio_ir13_fresh`, PLATFORM_IDENTITY=local). Live AI off, US$0. I walked the pages in headless Chromium
(Playwright, the project's launch options) like a person, using only clicks, keys and reading, before the scripted check ran.

## Journeys
1. **Main path (a firm's future Owner, "I want to read what I am agreeing to")**: Pricing → Start free trial → Sign up → each of the three terms links (each opens a new tab) → the page.
   **Held.** Each page shows "Version sample-2026-11-15: the version you accept when you sign up", which matches the version Sign up lists. Version line in about 350 ms. axe found no violations on any of the three pages.
2. **Footer round trip**: on `/legal/terms` I clicked Pricing, Privacy Notice, Data Processing Terms and Terms of Service in turn. **Held.** Each landed at the top of its page with the right h1.
3. **Short addresses**: `/terms`, `/privacy` and `/terms/` lead to the `/legal/...` pages, and `/legal/terms/` shows the page. **Held.**
4. **Small screen, 375 px**: Pricing, Sign up and the three legal pages. **Held.** The page is no wider than the viewport (scrollWidth 375). Footer links are 24 px tall.
5. **Keyboard only**: Tab on `/legal/privacy` reaches the four footer links, each with a visible ring, and Enter on a footer link from Sign up lands on the page. **Held**, but the frame has no skip link or header stop (Pre-existing, `Frame`).
6. **New version published while running** (from the scripted check, L1 fail): Sign up names the new version. The Terms page says "its text is not on this page yet" and does not show the old words under the new version's name. **Held.**
7. **Version recorded at another address** (scripted, break F1): the Privacy page names the version and links its address. **Held.**
8. **Wrong place**: `/legal/nothing-here` shows no legal page, and `/home` with no session shows no public footer. **Held.**
9. **Data underneath**: the pages only read data (GET /api/public/plans; that read writes nothing on the server, `firms/signup.ts:133`). The check publishes 2 Sample versions into the insert-only table, and nothing else changes.

Scripted check, run once: `npx tsx tests/check_ir13_legal_browser.ts 4616 xr_studio_ir13_fresh` passed **40/40, exit 0**, with no page error. My own walk logged no console errors.

## Break pass (short)
* Trailing slash and short addresses resolve.
* Long version names wrap (`[overflow-wrap:anywhere]`).
* A non-path url is shown as "at its own address" via `safeUrl`.
* Sentences in the wording fail against the product: "Owner can cancel from Plan and billing" is not proved (R1.91 is Partial), and "Owner decides who has an account" is wrong (Admins hold `agent/staff:manage`). Both are Major, recorded in review-fresh.md as findings 1 and 2.

## Score (QUALITY.md journey score)
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | Journey 1: every link lands on its page with the recorded version |
| Next step obvious | 1 | The footer leads back to Pricing; the new tab keeps the sign-up form |
| Plain words | 1 | Plain sentences; one unclear line (review Nit 4) |
| Feedback and state | 1 | "Reading the current version…", announced; unreadable and not-here states in words |
| Correct data | 1 | The shown version equals the `platform_terms_version` current row (L1) |
| Error recovery | 1 | Plans unreadable → text still shown with a plain line; F1 states |
| Accessibility and screen sizes | ½ | axe clean, keyboard, 375 px; footer not a contentinfo landmark (deferred by the Lead), no skip link |
| Speed | 1 | About 350 ms to the version line; Pricing about 600 ms |
| Visual quality | 1 | Team Frame, warn Notice, readable column, tidy footer |
| Trust and sources | ½ | Sample and no-counsel marks everywhere and the version's origin stated, but two sentences claim more than the product shows |

**Score: 9/10, pass** (8 or more and no 0). To raise it: fix review-fresh findings 1 and 2 (trust); once the footer moves into `Frame` (Lead 46), add the landmark and a skip link (accessibility).

## Not tested
A real screen reader. An unaided walk by an intended user (D17 and D20 stay with the founder). 200 % zoom at 1024 px (I checked a 720 px viewport only). A second run of the check: it needs a fresh database.
