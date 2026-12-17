<!-- PL-11b part 1: tests/check_pl11_a11y.ts run on two isolated copies (live AI off, US$0, never :4400), 17 Dec 2026. -->
# PL-11b: the accessibility journey, main and this branch (17 Dec 2026)

| Run | Code | Result | Minor or moderate notes | Serious or critical |
|---|---|---|---|---|
| main | 55b80eefb (PL-22c part 4 merged) | 250/250 passed, exit 0 | 0 | 0 |
| this branch | 4acfa756b | 250/250 passed, exit 0 | 0 | 0 |

The journey prints a `note … (minor/moderate, listed, not failing)` line for every minor or moderate axe finding on a page at a
width in the light theme; its dark-theme pass fails on serious or critical only and prints nothing below that
(`tests/check_pl11_a11y.ts:146-147` against `:154-155`). Neither run printed a note, and neither failed: on every page the journey
opens (25 pages, each at 1440 and 375 px) the light theme has 0 axe findings of any impact and the dark theme 0 serious or critical.
For the dark theme's minor and moderate findings the evidence is the round 1 reviewer's own run with a temporary copy of the
journey that prints them too: 0 (`journey-test-reviewer-2026-12-17.md`). PL-11a's run (12 Dec, `journey-test-reviewer-2026-12-12.md`)
is the comparison.

## Source mutation (A6, by hand)
The portal sign-in's email `<label>` removed from `web/src/modules/portal/sign-in-page.tsx`, the copy rebuilt, the journey run with
`ONLY="Portal: Sign in"`: **exit 4, 30/34 passed**; the four fails, then the file restored:
```
FAIL  PL-11 A1: Portal: Sign in (/portal/:firm/sign-in) at 1440 px: axe finds no serious or critical WCAG 2.2 A/AA violation — "critical label (1): #_r_3_"
FAIL  PL-11 A1: Portal: Sign in (/portal/:firm/sign-in) at 1440 px, dark theme: axe finds no serious or critical WCAG 2.2 A/AA violation — "critical label (1): #_r_3_"
FAIL  PL-11 A1: Portal: Sign in (/portal/:firm/sign-in) at 375 px: axe finds no serious or critical WCAG 2.2 A/AA violation — "critical label (1): #_r_3_"
FAIL  PL-11 A1: Portal: Sign in (/portal/:firm/sign-in) at 375 px, dark theme: axe finds no serious or critical WCAG 2.2 A/AA violation — "critical label (1): #_r_3_"
```

## This branch's run, every line
```
PASS  PL-11 setup: the Sample firm and its front office are seeded — []
PASS  PL-11 setup: a Sample prospect — "ac23b5a5-fac4-434d-bc51-02b14c535deb"
PASS  PL-11 setup: a Sample case, prepared — "3cc7761f-8a30-4f28-a9a9-cba6277fea19"
PASS  PL-11 setup: a won client for the portal (engaged, checked, converted) — {"pprospect":"66603dad-fa51-4b55-a07e-0f456ec506ee","portalClient":"5825e9b7-d5e2-40d7-8045-31b674307530"}
PASS  PL-11 setup: Pricing (/pricing) shows its own content, not Not found or an error
PASS  PL-11 A1: Pricing (/pricing) at 1440 px: axe finds no serious or critical WCAG 2.2 A/AA violation
PASS  PL-11 A1: Pricing (/pricing) at 1440 px, dark theme: axe finds no serious or critical WCAG 2.2 A/AA violation
PASS  PL-11 A2: Pricing (/pricing) at 1440 px: no focused element is entirely hidden under a fixed or sticky element (2.4.11), 16 tab stops
PASS  PL-11 A3: Pricing (/pricing) at 1440 px: every tab stop is a visible element
PASS  PL-11 A1: Pricing (/pricing) at 375 px: axe finds no serious or critical WCAG 2.2 A/AA violation
PASS  PL-11 A1: Pricing (/pricing) at 375 px, dark theme: axe finds no serious or critical WCAG 2.2 A/AA violation
PASS  PL-11 A2: Pricing (/pricing) at 375 px: no focused element is entirely hidden under a fixed or sticky element (2.4.11), 16 tab stops
PASS  PL-11 A3: Pricing (/pricing) at 375 px: every tab stop is a visible element
PASS  PL-11 setup: Sign up (/sign-up) shows its own content, not Not found or an error
PASS  PL-11 A1: Sign up (/sign-up) at 1440 px: axe finds no serious or critical WCAG 2.2 A/AA violation
PASS  PL-11 A1: Sign up (/sign-up) at 1440 px, dark theme: axe finds no serious or critical WCAG 2.2 A/AA violation
PASS  PL-11 A2: Sign up (/sign-up) at 1440 px: no focused element is entirely hidden under a fixed or sticky element (2.4.11), 18 tab stops
PASS  PL-11 A3: Sign up (/sign-up) at 1440 px: every tab stop is a visible element
PASS  PL-11 A1: Sign up (/sign-up) at 375 px: axe finds no serious or critical WCAG 2.2 A/AA violation
PASS  PL-11 A1: Sign up (/sign-up) at 375 px, dark theme: axe finds no serious or critical WCAG 2.2 A/AA violation
PASS  PL-11 A2: Sign up (/sign-up) at 375 px: no focused element is entirely hidden under a fixed or sticky element (2.4.11), 18 tab stops
PASS  PL-11 A3: Sign up (/sign-up) at 375 px: every tab stop is a visible element
PASS  PL-11 setup: Trust, public (/trust) shows its own content, not Not found or an error
PASS  PL-11 A1: Trust, public (/trust) at 1440 px: axe finds no serious or critical WCAG 2.2 A/AA violation
PASS  PL-11 A1: Trust, public (/trust) at 1440 px, dark theme: axe finds no serious or critical WCAG 2.2 A/AA violation
PASS  PL-11 A2: Trust, public (/trust) at 1440 px: no focused element is entirely hidden under a fixed or sticky element (2.4.11), 7 tab stops
PASS  PL-11 A3: Trust, public (/trust) at 1440 px: every tab stop is a visible element
PASS  PL-11 A1: Trust, public (/trust) at 375 px: axe finds no serious or critical WCAG 2.2 A/AA violation
PASS  PL-11 A1: Trust, public (/trust) at 375 px, dark theme: axe finds no serious or critical WCAG 2.2 A/AA violation
PASS  PL-11 A2: Trust, public (/trust) at 375 px: no focused element is entirely hidden under a fixed or sticky element (2.4.11), 7 tab stops
PASS  PL-11 A3: Trust, public (/trust) at 375 px: every tab stop is a visible element
PASS  PL-11 A5: /accessibility is public: its h1 "Accessibility statement", its "As of" date and at least one known exception — {"asOf":"As of 17 December 2026","exceptions":3}
PASS  PL-11 setup: Accessibility statement (/accessibility) shows its own content, not Not found or an error
PASS  PL-11 A1: Accessibility statement (/accessibility) at 1440 px: axe finds no serious or critical WCAG 2.2 A/AA violation
PASS  PL-11 A1: Accessibility statement (/accessibility) at 1440 px, dark theme: axe finds no serious or critical WCAG 2.2 A/AA violation
PASS  PL-11 A2: Accessibility statement (/accessibility) at 1440 px: no focused element is entirely hidden under a fixed or sticky element (2.4.11), 8 tab stops
PASS  PL-11 A3: Accessibility statement (/accessibility) at 1440 px: every tab stop is a visible element
PASS  PL-11 A1: Accessibility statement (/accessibility) at 375 px: axe finds no serious or critical WCAG 2.2 A/AA violation
PASS  PL-11 A1: Accessibility statement (/accessibility) at 375 px, dark theme: axe finds no serious or critical WCAG 2.2 A/AA violation
PASS  PL-11 A2: Accessibility statement (/accessibility) at 375 px: no focused element is entirely hidden under a fixed or sticky element (2.4.11), 8 tab stops
PASS  PL-11 A3: Accessibility statement (/accessibility) at 375 px: every tab stop is a visible element
PASS  PL-11 A5: the public footer links to /accessibility, in the same tab
PASS  PL-11 A5: at 375 px, the footer's link opens the statement at its top, its heading on screen — [0,170]
PASS  PL-11 A5: /accessibility#a11y-known opens at its Known exceptions — 72
PASS  PL-11 A5: GET /accessibility answers 200 — 200
PASS  PL-11 setup: Home (/home) shows its own content, not Not found or an error
PASS  PL-11 A1: Home (/home) at 1440 px: axe finds no serious or critical WCAG 2.2 A/AA violation
PASS  PL-11 A1: Home (/home) at 1440 px, dark theme: axe finds no serious or critical WCAG 2.2 A/AA violation
PASS  PL-11 A2: Home (/home) at 1440 px: no focused element is entirely hidden under a fixed or sticky element (2.4.11), 39 tab stops
PASS  PL-11 A3: Home (/home) at 1440 px: every tab stop is a visible element
PASS  PL-11 A1: Home (/home) at 375 px: axe finds no serious or critical WCAG 2.2 A/AA violation
PASS  PL-11 A1: Home (/home) at 375 px, dark theme: axe finds no serious or critical WCAG 2.2 A/AA violation
PASS  PL-11 A2: Home (/home) at 375 px: no focused element is entirely hidden under a fixed or sticky element (2.4.11), 39 tab stops
PASS  PL-11 A3: Home (/home) at 375 px: every tab stop is a visible element
PASS  PL-11 setup: Pipeline (/front-office/pipeline) shows its own content, not Not found or an error
PASS  PL-11 A1: Pipeline (/front-office/pipeline) at 1440 px: axe finds no serious or critical WCAG 2.2 A/AA violation
PASS  PL-11 A1: Pipeline (/front-office/pipeline) at 1440 px, dark theme: axe finds no serious or critical WCAG 2.2 A/AA violation
PASS  PL-11 A2: Pipeline (/front-office/pipeline) at 1440 px: no focused element is entirely hidden under a fixed or sticky element (2.4.11), 37 tab stops
PASS  PL-11 A3: Pipeline (/front-office/pipeline) at 1440 px: every tab stop is a visible element
PASS  PL-11 A1: Pipeline (/front-office/pipeline) at 375 px: axe finds no serious or critical WCAG 2.2 A/AA violation
PASS  PL-11 A1: Pipeline (/front-office/pipeline) at 375 px, dark theme: axe finds no serious or critical WCAG 2.2 A/AA violation
PASS  PL-11 A2: Pipeline (/front-office/pipeline) at 375 px: no focused element is entirely hidden under a fixed or sticky element (2.4.11), 37 tab stops
PASS  PL-11 A3: Pipeline (/front-office/pipeline) at 375 px: every tab stop is a visible element
PASS  PL-11 setup: My account › Trust (/platform/trust) shows its own content, not Not found or an error
PASS  PL-11 A1: My account › Trust (/platform/trust) at 1440 px: axe finds no serious or critical WCAG 2.2 A/AA violation
PASS  PL-11 A1: My account › Trust (/platform/trust) at 1440 px, dark theme: axe finds no serious or critical WCAG 2.2 A/AA violation
PASS  PL-11 A2: My account › Trust (/platform/trust) at 1440 px: no focused element is entirely hidden under a fixed or sticky element (2.4.11), 51 tab stops
PASS  PL-11 A3: My account › Trust (/platform/trust) at 1440 px: every tab stop is a visible element
PASS  PL-11 A1: My account › Trust (/platform/trust) at 375 px: axe finds no serious or critical WCAG 2.2 A/AA violation
PASS  PL-11 A1: My account › Trust (/platform/trust) at 375 px, dark theme: axe finds no serious or critical WCAG 2.2 A/AA violation
PASS  PL-11 A2: My account › Trust (/platform/trust) at 375 px: no focused element is entirely hidden under a fixed or sticky element (2.4.11), 35 tab stops
PASS  PL-11 A3: My account › Trust (/platform/trust) at 375 px: every tab stop is a visible element
PASS  PL-11 setup: Prospect (/front-office/prospects/:id) shows its own content, not Not found or an error
PASS  PL-11 A1: Prospect (/front-office/prospects/:id) at 1440 px: axe finds no serious or critical WCAG 2.2 A/AA violation
PASS  PL-11 A1: Prospect (/front-office/prospects/:id) at 1440 px, dark theme: axe finds no serious or critical WCAG 2.2 A/AA violation
PASS  PL-11 A2: Prospect (/front-office/prospects/:id) at 1440 px: no focused element is entirely hidden under a fixed or sticky element (2.4.11), 32 tab stops
PASS  PL-11 A3: Prospect (/front-office/prospects/:id) at 1440 px: every tab stop is a visible element
PASS  PL-11 A1: Prospect (/front-office/prospects/:id) at 375 px: axe finds no serious or critical WCAG 2.2 A/AA violation
PASS  PL-11 A1: Prospect (/front-office/prospects/:id) at 375 px, dark theme: axe finds no serious or critical WCAG 2.2 A/AA violation
PASS  PL-11 A2: Prospect (/front-office/prospects/:id) at 375 px: no focused element is entirely hidden under a fixed or sticky element (2.4.11), 32 tab stops
PASS  PL-11 A3: Prospect (/front-office/prospects/:id) at 375 px: every tab stop is a visible element
PASS  PL-11 setup: Retainer (/front-office/retainers/:id) shows its own content, not Not found or an error
PASS  PL-11 A1: Retainer (/front-office/retainers/:id) at 1440 px: axe finds no serious or critical WCAG 2.2 A/AA violation
PASS  PL-11 A1: Retainer (/front-office/retainers/:id) at 1440 px, dark theme: axe finds no serious or critical WCAG 2.2 A/AA violation
PASS  PL-11 A2: Retainer (/front-office/retainers/:id) at 1440 px: no focused element is entirely hidden under a fixed or sticky element (2.4.11), 29 tab stops
PASS  PL-11 A3: Retainer (/front-office/retainers/:id) at 1440 px: every tab stop is a visible element
PASS  PL-11 A1: Retainer (/front-office/retainers/:id) at 375 px: axe finds no serious or critical WCAG 2.2 A/AA violation
PASS  PL-11 A1: Retainer (/front-office/retainers/:id) at 375 px, dark theme: axe finds no serious or critical WCAG 2.2 A/AA violation
PASS  PL-11 A2: Retainer (/front-office/retainers/:id) at 375 px: no focused element is entirely hidden under a fixed or sticky element (2.4.11), 29 tab stops
PASS  PL-11 A3: Retainer (/front-office/retainers/:id) at 375 px: every tab stop is a visible element
PASS  PL-11 setup: Client record (/clients/:id) shows its own content, not Not found or an error
PASS  PL-11 A1: Client record (/clients/:id) at 1440 px: axe finds no serious or critical WCAG 2.2 A/AA violation
PASS  PL-11 A1: Client record (/clients/:id) at 1440 px, dark theme: axe finds no serious or critical WCAG 2.2 A/AA violation
PASS  PL-11 A2: Client record (/clients/:id) at 1440 px: no focused element is entirely hidden under a fixed or sticky element (2.4.11), 39 tab stops
PASS  PL-11 A3: Client record (/clients/:id) at 1440 px: every tab stop is a visible element
PASS  PL-11 A1: Client record (/clients/:id) at 375 px: axe finds no serious or critical WCAG 2.2 A/AA violation
PASS  PL-11 A1: Client record (/clients/:id) at 375 px, dark theme: axe finds no serious or critical WCAG 2.2 A/AA violation
PASS  PL-11 A2: Client record (/clients/:id) at 375 px: no focused element is entirely hidden under a fixed or sticky element (2.4.11), 39 tab stops
PASS  PL-11 A3: Client record (/clients/:id) at 375 px: every tab stop is a visible element
PASS  PL-11 setup: the client's email holds the signing link
PASS  PL-11 setup: Client signs, step 1 (/sign/:token) shows its own content, not Not found or an error
PASS  PL-11 A1: Client signs, step 1 (/sign/:token) at 1440 px: axe finds no serious or critical WCAG 2.2 A/AA violation
PASS  PL-11 A1: Client signs, step 1 (/sign/:token) at 1440 px, dark theme: axe finds no serious or critical WCAG 2.2 A/AA violation
PASS  PL-11 A2: Client signs, step 1 (/sign/:token) at 1440 px: no focused element is entirely hidden under a fixed or sticky element (2.4.11), 3 tab stops
PASS  PL-11 A3: Client signs, step 1 (/sign/:token) at 1440 px: every tab stop is a visible element
PASS  PL-11 A1: Client signs, step 1 (/sign/:token) at 375 px: axe finds no serious or critical WCAG 2.2 A/AA violation
PASS  PL-11 A1: Client signs, step 1 (/sign/:token) at 375 px, dark theme: axe finds no serious or critical WCAG 2.2 A/AA violation
PASS  PL-11 A2: Client signs, step 1 (/sign/:token) at 375 px: no focused element is entirely hidden under a fixed or sticky element (2.4.11), 3 tab stops
PASS  PL-11 A3: Client signs, step 1 (/sign/:token) at 375 px: every tab stop is a visible element
PASS  PL-11 setup: the signing page asks for the code from the email after "Send me a code"
PASS  PL-11 setup: Client signs, the code (/sign/:token) shows its own content, not Not found or an error
PASS  PL-11 A1: Client signs, the code (/sign/:token) at 1440 px: axe finds no serious or critical WCAG 2.2 A/AA violation
PASS  PL-11 A1: Client signs, the code (/sign/:token) at 1440 px, dark theme: axe finds no serious or critical WCAG 2.2 A/AA violation
PASS  PL-11 A2: Client signs, the code (/sign/:token) at 1440 px: no focused element is entirely hidden under a fixed or sticky element (2.4.11), 5 tab stops
PASS  PL-11 A3: Client signs, the code (/sign/:token) at 1440 px: every tab stop is a visible element
PASS  PL-11 A1: Client signs, the code (/sign/:token) at 375 px: axe finds no serious or critical WCAG 2.2 A/AA violation
PASS  PL-11 A1: Client signs, the code (/sign/:token) at 375 px, dark theme: axe finds no serious or critical WCAG 2.2 A/AA violation
PASS  PL-11 A2: Client signs, the code (/sign/:token) at 375 px: no focused element is entirely hidden under a fixed or sticky element (2.4.11), 5 tab stops
PASS  PL-11 A3: Client signs, the code (/sign/:token) at 375 px: every tab stop is a visible element
PASS  PL-11 A4: The signing page: the code field accepts a paste (3.3.8): no paste handler cancels it, autocomplete is not "off" — {"prevented":false,"autocomplete":"one-time-code"}
PASS  PL-11 setup: the emailed code opens the consent step — {"code":true,"consent":true}
PASS  PL-11 setup: Client signs, agree to sign electronically (/sign/:token) shows its own content, not Not found or an error
PASS  PL-11 A1: Client signs, agree to sign electronically (/sign/:token) at 1440 px: axe finds no serious or critical WCAG 2.2 A/AA violation
PASS  PL-11 A1: Client signs, agree to sign electronically (/sign/:token) at 1440 px, dark theme: axe finds no serious or critical WCAG 2.2 A/AA violation
PASS  PL-11 A2: Client signs, agree to sign electronically (/sign/:token) at 1440 px: no focused element is entirely hidden under a fixed or sticky element (2.4.11), 4 tab stops
PASS  PL-11 A3: Client signs, agree to sign electronically (/sign/:token) at 1440 px: every tab stop is a visible element
PASS  PL-11 A1: Client signs, agree to sign electronically (/sign/:token) at 375 px: axe finds no serious or critical WCAG 2.2 A/AA violation
PASS  PL-11 A1: Client signs, agree to sign electronically (/sign/:token) at 375 px, dark theme: axe finds no serious or critical WCAG 2.2 A/AA violation
PASS  PL-11 A2: Client signs, agree to sign electronically (/sign/:token) at 375 px: no focused element is entirely hidden under a fixed or sticky element (2.4.11), 4 tab stops
PASS  PL-11 A3: Client signs, agree to sign electronically (/sign/:token) at 375 px: every tab stop is a visible element
PASS  PL-11 setup: Case (/cases/:id) shows its own content, not Not found or an error
PASS  PL-11 A1: Case (/cases/:id) at 1440 px: axe finds no serious or critical WCAG 2.2 A/AA violation
PASS  PL-11 A1: Case (/cases/:id) at 1440 px, dark theme: axe finds no serious or critical WCAG 2.2 A/AA violation
PASS  PL-11 A2: Case (/cases/:id) at 1440 px: no focused element is entirely hidden under a fixed or sticky element (2.4.11), 127 tab stops
PASS  PL-11 A3: Case (/cases/:id) at 1440 px: every tab stop is a visible element
PASS  PL-11 A1: Case (/cases/:id) at 375 px: axe finds no serious or critical WCAG 2.2 A/AA violation
PASS  PL-11 A1: Case (/cases/:id) at 375 px, dark theme: axe finds no serious or critical WCAG 2.2 A/AA violation
PASS  PL-11 A2: Case (/cases/:id) at 375 px: no focused element is entirely hidden under a fixed or sticky element (2.4.11), 124 tab stops
PASS  PL-11 A3: Case (/cases/:id) at 375 px: every tab stop is a visible element
PASS  PL-11 A2: the case's Case team dialog, closed with Escape, puts focus back on "Case team" (2.4.3) — "<button data-slot=\"button\" class=\"inline-flex items-center justify-center whites"
PASS  PL-11 A2: the Case team dialog, closed with its Close button, puts focus back on "Case team" (2.4.3) — "<button data-slot=\"button\" class=\"inline-flex items-center justify-center whites"
PASS  PL-11 setup: Client questionnaire (/cases/:id/questionnaire) shows its own content, not Not found or an error
PASS  PL-11 A1: Client questionnaire (/cases/:id/questionnaire) at 1440 px: axe finds no serious or critical WCAG 2.2 A/AA violation
PASS  PL-11 A1: Client questionnaire (/cases/:id/questionnaire) at 1440 px, dark theme: axe finds no serious or critical WCAG 2.2 A/AA violation
PASS  PL-11 A2: Client questionnaire (/cases/:id/questionnaire) at 1440 px: no focused element is entirely hidden under a fixed or sticky element (2.4.11), 71 tab stops
PASS  PL-11 A3: Client questionnaire (/cases/:id/questionnaire) at 1440 px: every tab stop is a visible element
PASS  PL-11 A1: Client questionnaire (/cases/:id/questionnaire) at 375 px: axe finds no serious or critical WCAG 2.2 A/AA violation
PASS  PL-11 A1: Client questionnaire (/cases/:id/questionnaire) at 375 px, dark theme: axe finds no serious or critical WCAG 2.2 A/AA violation
PASS  PL-11 A2: Client questionnaire (/cases/:id/questionnaire) at 375 px: no focused element is entirely hidden under a fixed or sticky element (2.4.11), 71 tab stops
PASS  PL-11 A3: Client questionnaire (/cases/:id/questionnaire) at 375 px: every tab stop is a visible element
PASS  PL-11 setup: Combination, release pin (/c/:id) shows its own content, not Not found or an error
PASS  PL-11 A1: Combination, release pin (/c/:id) at 1440 px: axe finds no serious or critical WCAG 2.2 A/AA violation
PASS  PL-11 A1: Combination, release pin (/c/:id) at 1440 px, dark theme: axe finds no serious or critical WCAG 2.2 A/AA violation
PASS  PL-11 A2: Combination, release pin (/c/:id) at 1440 px: no focused element is entirely hidden under a fixed or sticky element (2.4.11), 44 tab stops
PASS  PL-11 A3: Combination, release pin (/c/:id) at 1440 px: every tab stop is a visible element
PASS  PL-11 A1: Combination, release pin (/c/:id) at 375 px: axe finds no serious or critical WCAG 2.2 A/AA violation
PASS  PL-11 A1: Combination, release pin (/c/:id) at 375 px, dark theme: axe finds no serious or critical WCAG 2.2 A/AA violation
PASS  PL-11 A2: Combination, release pin (/c/:id) at 375 px: no focused element is entirely hidden under a fixed or sticky element (2.4.11), 31 tab stops
PASS  PL-11 A3: Combination, release pin (/c/:id) at 375 px: every tab stop is a visible element
PASS  PL-11 setup: the partner's own link is sent — "/link#t=smo8GZtXoa_LFfMQEg7o6y4Qux9oilidYot_c6f2I1g"
PASS  PL-11 setup: The client's link, before the code (/link) shows its own content, not Not found or an error
PASS  PL-11 A1: The client's link, before the code (/link) at 1440 px: axe finds no serious or critical WCAG 2.2 A/AA violation
PASS  PL-11 A1: The client's link, before the code (/link) at 1440 px, dark theme: axe finds no serious or critical WCAG 2.2 A/AA violation
PASS  PL-11 A2: The client's link, before the code (/link) at 1440 px: no focused element is entirely hidden under a fixed or sticky element (2.4.11), 2 tab stops
PASS  PL-11 A3: The client's link, before the code (/link) at 1440 px: every tab stop is a visible element
PASS  PL-11 A1: The client's link, before the code (/link) at 375 px: axe finds no serious or critical WCAG 2.2 A/AA violation
PASS  PL-11 A1: The client's link, before the code (/link) at 375 px, dark theme: axe finds no serious or critical WCAG 2.2 A/AA violation
PASS  PL-11 A2: The client's link, before the code (/link) at 375 px: no focused element is entirely hidden under a fixed or sticky element (2.4.11), 2 tab stops
PASS  PL-11 A3: The client's link, before the code (/link) at 375 px: every tab stop is a visible element
PASS  PL-11 setup: The client's link, type the code (/link) shows its own content, not Not found or an error
PASS  PL-11 A1: The client's link, type the code (/link) at 1440 px: axe finds no serious or critical WCAG 2.2 A/AA violation
PASS  PL-11 A1: The client's link, type the code (/link) at 1440 px, dark theme: axe finds no serious or critical WCAG 2.2 A/AA violation
PASS  PL-11 A2: The client's link, type the code (/link) at 1440 px: no focused element is entirely hidden under a fixed or sticky element (2.4.11), 4 tab stops
PASS  PL-11 A3: The client's link, type the code (/link) at 1440 px: every tab stop is a visible element
PASS  PL-11 A1: The client's link, type the code (/link) at 375 px: axe finds no serious or critical WCAG 2.2 A/AA violation
PASS  PL-11 A1: The client's link, type the code (/link) at 375 px, dark theme: axe finds no serious or critical WCAG 2.2 A/AA violation
PASS  PL-11 A2: The client's link, type the code (/link) at 375 px: no focused element is entirely hidden under a fixed or sticky element (2.4.11), 4 tab stops
PASS  PL-11 A3: The client's link, type the code (/link) at 375 px: every tab stop is a visible element
PASS  PL-11 A4: The client's link: the code field accepts a paste (3.3.8): no paste handler cancels it, autocomplete is not "off" — {"prevented":false,"autocomplete":"one-time-code"}
PASS  PL-11 setup: the partner's own link, opened with its code — {"partner":"85df5678-9b06-401e-91b3-2c9e0582737f","session":true}
PASS  PL-11 setup: The client's link, their questions (/link) shows its own content, not Not found or an error
PASS  PL-11 A1: The client's link, their questions (/link) at 1440 px: axe finds no serious or critical WCAG 2.2 A/AA violation
PASS  PL-11 A1: The client's link, their questions (/link) at 1440 px, dark theme: axe finds no serious or critical WCAG 2.2 A/AA violation
PASS  PL-11 A2: The client's link, their questions (/link) at 1440 px: no focused element is entirely hidden under a fixed or sticky element (2.4.11), 68 tab stops
PASS  PL-11 A3: The client's link, their questions (/link) at 1440 px: every tab stop is a visible element
PASS  PL-11 A1: The client's link, their questions (/link) at 375 px: axe finds no serious or critical WCAG 2.2 A/AA violation
PASS  PL-11 A1: The client's link, their questions (/link) at 375 px, dark theme: axe finds no serious or critical WCAG 2.2 A/AA violation
PASS  PL-11 A2: The client's link, their questions (/link) at 375 px: no focused element is entirely hidden under a fixed or sticky element (2.4.11), 68 tab stops
PASS  PL-11 A3: The client's link, their questions (/link) at 375 px: every tab stop is a visible element
PASS  PL-11 setup: the portal invitation holds its activation link — "/portal/sample-firm/activate/O5i2klLVsYEEPlN_--_CTEx1JLHajLNrfv5dwXKPGGg"
PASS  PL-11 setup: Portal: Set up your portal (/portal/:firm/activate/:token) shows its own content, not Not found or an error
PASS  PL-11 A1: Portal: Set up your portal (/portal/:firm/activate/:token) at 1440 px: axe finds no serious or critical WCAG 2.2 A/AA violation
PASS  PL-11 A1: Portal: Set up your portal (/portal/:firm/activate/:token) at 1440 px, dark theme: axe finds no serious or critical WCAG 2.2 A/AA violation
PASS  PL-11 A2: Portal: Set up your portal (/portal/:firm/activate/:token) at 1440 px: no focused element is entirely hidden under a fixed or sticky element (2.4.11), 3 tab stops
PASS  PL-11 A3: Portal: Set up your portal (/portal/:firm/activate/:token) at 1440 px: every tab stop is a visible element
PASS  PL-11 A1: Portal: Set up your portal (/portal/:firm/activate/:token) at 375 px: axe finds no serious or critical WCAG 2.2 A/AA violation
PASS  PL-11 A1: Portal: Set up your portal (/portal/:firm/activate/:token) at 375 px, dark theme: axe finds no serious or critical WCAG 2.2 A/AA violation
PASS  PL-11 A2: Portal: Set up your portal (/portal/:firm/activate/:token) at 375 px: no focused element is entirely hidden under a fixed or sticky element (2.4.11), 3 tab stops
PASS  PL-11 A3: Portal: Set up your portal (/portal/:firm/activate/:token) at 375 px: every tab stop is a visible element
PASS  PL-11 A4: Portal set-up: the password field accepts a paste (3.3.8): no paste handler cancels it, autocomplete is not "off" — {"prevented":false,"autocomplete":"new-password"}
PASS  PL-11 setup: Portal: Home (/portal/:firm) shows its own content, not Not found or an error
PASS  PL-11 A1: Portal: Home (/portal/:firm) at 1440 px: axe finds no serious or critical WCAG 2.2 A/AA violation
PASS  PL-11 A1: Portal: Home (/portal/:firm) at 1440 px, dark theme: axe finds no serious or critical WCAG 2.2 A/AA violation
PASS  PL-11 A2: Portal: Home (/portal/:firm) at 1440 px: no focused element is entirely hidden under a fixed or sticky element (2.4.11), 3 tab stops
PASS  PL-11 A3: Portal: Home (/portal/:firm) at 1440 px: every tab stop is a visible element
PASS  PL-11 A1: Portal: Home (/portal/:firm) at 375 px: axe finds no serious or critical WCAG 2.2 A/AA violation
PASS  PL-11 A1: Portal: Home (/portal/:firm) at 375 px, dark theme: axe finds no serious or critical WCAG 2.2 A/AA violation
PASS  PL-11 A2: Portal: Home (/portal/:firm) at 375 px: no focused element is entirely hidden under a fixed or sticky element (2.4.11), 3 tab stops
PASS  PL-11 A3: Portal: Home (/portal/:firm) at 375 px: every tab stop is a visible element
PASS  PL-11 setup: the portal client's case is open (review r1 I2: never skipped in silence) — "568ba7f8-fd3f-4355-ba1d-069bc9fc0c38"
PASS  PL-11 setup: Portal: the case (/portal/:firm/cases/:id) shows its own content, not Not found or an error
PASS  PL-11 A1: Portal: the case (/portal/:firm/cases/:id) at 1440 px: axe finds no serious or critical WCAG 2.2 A/AA violation
PASS  PL-11 A1: Portal: the case (/portal/:firm/cases/:id) at 1440 px, dark theme: axe finds no serious or critical WCAG 2.2 A/AA violation
PASS  PL-11 A2: Portal: the case (/portal/:firm/cases/:id) at 1440 px: no focused element is entirely hidden under a fixed or sticky element (2.4.11), 27 tab stops
PASS  PL-11 A3: Portal: the case (/portal/:firm/cases/:id) at 1440 px: every tab stop is a visible element
PASS  PL-11 A1: Portal: the case (/portal/:firm/cases/:id) at 375 px: axe finds no serious or critical WCAG 2.2 A/AA violation
PASS  PL-11 A1: Portal: the case (/portal/:firm/cases/:id) at 375 px, dark theme: axe finds no serious or critical WCAG 2.2 A/AA violation
PASS  PL-11 A2: Portal: the case (/portal/:firm/cases/:id) at 375 px: no focused element is entirely hidden under a fixed or sticky element (2.4.11), 27 tab stops
PASS  PL-11 A3: Portal: the case (/portal/:firm/cases/:id) at 375 px: every tab stop is a visible element
PASS  PL-11 setup: Portal: page not found (/portal/:firm/*) shows its own content, not Not found or an error
PASS  PL-11 A1: Portal: page not found (/portal/:firm/*) at 1440 px: axe finds no serious or critical WCAG 2.2 A/AA violation
PASS  PL-11 A1: Portal: page not found (/portal/:firm/*) at 1440 px, dark theme: axe finds no serious or critical WCAG 2.2 A/AA violation
PASS  PL-11 A2: Portal: page not found (/portal/:firm/*) at 1440 px: no focused element is entirely hidden under a fixed or sticky element (2.4.11), 2 tab stops
PASS  PL-11 A3: Portal: page not found (/portal/:firm/*) at 1440 px: every tab stop is a visible element
PASS  PL-11 A1: Portal: page not found (/portal/:firm/*) at 375 px: axe finds no serious or critical WCAG 2.2 A/AA violation
PASS  PL-11 A1: Portal: page not found (/portal/:firm/*) at 375 px, dark theme: axe finds no serious or critical WCAG 2.2 A/AA violation
PASS  PL-11 A2: Portal: page not found (/portal/:firm/*) at 375 px: no focused element is entirely hidden under a fixed or sticky element (2.4.11), 2 tab stops
PASS  PL-11 A3: Portal: page not found (/portal/:firm/*) at 375 px: every tab stop is a visible element
PASS  PL-11 setup: Portal: Sign in (/portal/:firm/sign-in) shows its own content, not Not found or an error
PASS  PL-11 A1: Portal: Sign in (/portal/:firm/sign-in) at 1440 px: axe finds no serious or critical WCAG 2.2 A/AA violation
PASS  PL-11 A1: Portal: Sign in (/portal/:firm/sign-in) at 1440 px, dark theme: axe finds no serious or critical WCAG 2.2 A/AA violation
PASS  PL-11 A2: Portal: Sign in (/portal/:firm/sign-in) at 1440 px: no focused element is entirely hidden under a fixed or sticky element (2.4.11), 5 tab stops
PASS  PL-11 A3: Portal: Sign in (/portal/:firm/sign-in) at 1440 px: every tab stop is a visible element
PASS  PL-11 A1: Portal: Sign in (/portal/:firm/sign-in) at 375 px: axe finds no serious or critical WCAG 2.2 A/AA violation
PASS  PL-11 A1: Portal: Sign in (/portal/:firm/sign-in) at 375 px, dark theme: axe finds no serious or critical WCAG 2.2 A/AA violation
PASS  PL-11 A2: Portal: Sign in (/portal/:firm/sign-in) at 375 px: no focused element is entirely hidden under a fixed or sticky element (2.4.11), 5 tab stops
PASS  PL-11 A3: Portal: Sign in (/portal/:firm/sign-in) at 375 px: every tab stop is a visible element
PASS  PL-11 A4: Portal sign-in: the password field accepts a paste (3.3.8): no paste handler cancels it, autocomplete is not "off" — {"prevented":false,"autocomplete":"current-password"}
PASS  PL-11 setup: Portal: Forgot password (/portal/:firm/forgot-password) shows its own content, not Not found or an error
PASS  PL-11 A1: Portal: Forgot password (/portal/:firm/forgot-password) at 1440 px: axe finds no serious or critical WCAG 2.2 A/AA violation
PASS  PL-11 A1: Portal: Forgot password (/portal/:firm/forgot-password) at 1440 px, dark theme: axe finds no serious or critical WCAG 2.2 A/AA violation
PASS  PL-11 A2: Portal: Forgot password (/portal/:firm/forgot-password) at 1440 px: no focused element is entirely hidden under a fixed or sticky element (2.4.11), 3 tab stops
PASS  PL-11 A3: Portal: Forgot password (/portal/:firm/forgot-password) at 1440 px: every tab stop is a visible element
PASS  PL-11 A1: Portal: Forgot password (/portal/:firm/forgot-password) at 375 px: axe finds no serious or critical WCAG 2.2 A/AA violation
PASS  PL-11 A1: Portal: Forgot password (/portal/:firm/forgot-password) at 375 px, dark theme: axe finds no serious or critical WCAG 2.2 A/AA violation
PASS  PL-11 A2: Portal: Forgot password (/portal/:firm/forgot-password) at 375 px: no focused element is entirely hidden under a fixed or sticky element (2.4.11), 3 tab stops
PASS  PL-11 A3: Portal: Forgot password (/portal/:firm/forgot-password) at 375 px: every tab stop is a visible element
PASS  PL-11 A6: mutation: the sign-in's email field with its label removed → the same axe pass finds a critical "label" violation (the journey fails) — ["critical label (1): #_r_3_"]
PASS  PL-11: no page error in the browser — []
PASS  PL-11: all 25 pages were opened and checked at both widths — []
250/250 passed
```

## After round 1 and the breaker (A7 added: no sideways scroll at 320 px)
This branch with the reflow fix in `runtime/submission.tsx` and the journey's new A7: **275/275 passed, exit 0**, 0 notes, 25 A7 lines.
A7 mutation (the fix undone, `ONLY="^Case \("`): exit 1, 34/35 passed:
```
FAIL  PL-11 A7: Case (/cases/:id) at 320 px: the page does not scroll sideways (1.4.10) — {"scroll":342,"window":320}
```
