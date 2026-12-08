# Product experience audit: does it feel like a product or a toy? (7 Dec 2026)

**What this is.** A read-only audit from the code on `origin/main` at `4c63099bf6`. Nothing was run, edited, committed or pushed. No browser, no server, no paid call. Roles only, no names.

**How it was made.** `git show` / `git grep` / `wc` on `origin/main`, on `prototype/studio/web/src` (321 screen files, 54,829 lines), `api/src` (1,328 files, 99,689 lines), `samples/`, `deploy/`, and the product records (`qa/CAPABILITIES.md`, `PRODUCT.md`, `EXPERIENCE.md`, `design/release-2-scope-draft-2026-12-05.md`). The look-and-feel audit was read from local commit `385d745125` (the network fetch of PR 5503 was refused by the sandbox; the file is the same one). Its 7 cross-app findings and top 10 fixes are not repeated here.

**Limits.** Everything below is read from code and records, not seen on screen. Where a point is an inference, it says "from code, not run". Estimates are labelled.

**Verdict scale.** Product-grade / Acceptable / Weak / Toy.

---

## 0. The one thing to know first

The app is **two products glued together**, and the weaker half is the core.

* **Firm side** (sign-up, sales, bookings, retainers, money, settings, our console): real sign-in with password and authenticator code, permission keys, walls between firms at the database. Route files: `web/src/modules/{platform,front-office,client-money,portal,system}`. This half reads as a product.
* **Case side and Content side** (cases, client questionnaire, forms, submission, programs, library): no sign-in at all. The browser sends a header `x-actor: user-O` and the server trusts it. Nine hard-coded "simulated people" in two hard-coded Sample firms (`web/src/lib/simulated-people.ts`, `samples/firms.json`, `web/src/lib/api.ts` line 40). 340 route lines in 73 API files read `x-actor`.

So the journey an investor cares most about (case → questionnaire → forms → submission) runs on a role picker, not on the firm that just signed up. The qa record says the same in its own words: **QA-896**, "signed-in firm B reads firm A's case on `/cases/<id>` through the simulated-person door; `x-actor` alone answers 200" (`qa/CAPABILITIES.md`, row R1.3, 6 Dec). The fix is in flight in files this audit was told not to touch (`api/src/features/case-firm-door.ts`), and a production configuration already refuses opening a case through the simulated door (`api/src/runtime.ts` line 302). Until it lands, this is the answer to "is it a toy?": **the front half is a product; the core half is still a prototype with a product's depth behind it.**

---

## 1. The front door

| Flow | Exists as a real flow? | Evidence | Verdict |
|---|---|---|---|
| Marketing / home page | **No.** The root address `/` opens "Immigration programs", our own content tool, as the simulated Configuration author, with a "Prototype · demo workspace" pill | `web/src/App.tsx` lines 93, 127; `modules.tsx` APP_ROUTES | **Toy** |
| Pricing | Yes. Reads plans from the server, monthly/yearly, honest "prices unavailable" state. No features per plan, no footer | `modules/platform/signup/pricing-page.tsx` | Acceptable |
| Sign-up (self-serve, no card) | Yes. Field errors, terms tick with versions, abuse trap, email link | `signup/signup-page.tsx`, `verify-page.tsx`; R1.90 Works | Product-grade |
| Email verification | Yes; used or expired link refused in words | `signup/verify-page.tsx` | Product-grade |
| Staff sign-in | Yes: password, then authenticator code, set-up step on first use. **But the same card also shows "Local stand-in (Sample data only)": firm key and email, no password** | `platform/password-sign-in.tsx`; `platform/frame.tsx` lines 51-60 | Acceptable (Weak while the stand-in box shows) |
| Two-step sign-in | Yes (authenticator app). Key shown as text, no QR code. Passkeys not built (R1.5 Partial) | `password-sign-in.tsx` header | Acceptable |
| Forgot password (staff) | **Not found.** No "forgot" route in `platform/identity/session/routes.ts`, no link on the card. Only a manager can send a set-password link (`staff/:id/set-password-link`) | grep "forgot" in `web/src/modules/platform`: none | **Weak** |
| Forgot password (client portal) | A page that says "Contact your firm. They can send you a new link." | `portal/copy.ts` `forgotBody` | Weak |
| Invite acceptance (firm staff) | Yes | `platform/staff/accept-page.tsx`, `signup/invited-page.tsx` | Product-grade |
| Session expiry | Yes: "Signed in elsewhere", terms gate, our staff auto sign-out (60 min idle). Web refresh before expiry not merged (R1.5 note: PF-4br part 2) | `signed-in-elsewhere.tsx`, `system/session-watch.tsx` | Acceptable |
| Sign-out | Yes; clears drafts in other tabs | `platform/frame.tsx` `signOut` | Product-grade |
| Sign-in to Cases and Content | **Simulated.** `/sign-in` is "Who are you today? Simulated people: no passwords. Pick a role" | `pages/sign-in.tsx` | **Toy** |
| Our own console sign-in | "Local stand-in sign-in (second step taken) until our staff's sign-in pages are built" | `modules/system/contract.ts` line 42 | Weak |
| Client sign-in | Portal password sign-in exists, **local stand-in only**: on any non-local server it is "not set up" | `api/src/platform/integrations/adapters.ts` (client-sign-in) | Weak |

**Section verdict: Weak.** The sign-up to firm sign-in path is real and careful. The root address, the role picker and the missing "forgot password" undo it in the first minute.

---

## 2. States, consistency, design system, phone, dark mode, accessibility

Measured on `web/src` (321 `.tsx` files):

| Thing | Count | Reading |
|---|---|---|
| Colour source | One token file (`styles/tokens.css`, 241 lines), contrast rules written in it | One design system. Good |
| Hard-coded hex colours in screens | 37 in 16 files | Small leak |
| `<Button>` vs raw `<button>` | 1,347 in 245 files vs 180 in 84 files | Mostly one kit |
| `<Input/Select/Textarea>` vs raw | 599 vs 173 | Mostly one kit |
| Off-scale font sizes | `text-[13px]` 215, `text-[11px]` 43, `text-[12px]` 29, `text-[10px]` 2 | 289 one-off sizes against the rule "no one-off values" (`EXPERIENCE.md` §1) |
| Loading states | Skeleton 120 uses in 48 files; Spinner 44 in 24 | Good |
| Empty / error components | EmptyState 27 in 12 files; ErrorState 13 in 7; Notice 782 in 228 | Errors are everywhere, mostly as one grey/red "Notice" box. Empty states that teach are rare |
| App-wide error boundary | **0** | A screen bug gives a white page. No "Something went wrong" page |
| 404 page | Three different one-line notices ("Page not found" + a link) in `App.tsx` 152, `runtime/cases.tsx` 83, `runtime/clients.tsx` 77; the portal has a proper one | Inconsistent; unknown addresses fall into the Content tool |
| Browser `window.confirm` | 8 call sites (e.g. `components/ui/controls.tsx` 84, `platform/settings/help-button.tsx` 42) | A grey browser pop-up inside a styled app is a prototype tell |
| Phone / tablet | 558 responsive classes in 134 files; client questionnaire and link page written "phone first (390 px)". Staff menu below 768 px becomes wrapped rows of 25+ links (`platform/frame.tsx` AccountMenu `small`) | Client: good. Staff on a phone: Weak |
| Dark mode | Token-level dark sheet, toggle only in the Content header (`App.tsx` ThemeToggle); the firm side has no toggle | Half done |
| Accessibility | 1,306 `aria-` attributes in 255 files, 152 `sr-only`, 412 `focus-visible`, axe used in 346 test files | Product-grade |
| Permission denied | Server words shown ("Your roles do not include the permission this page needs"; "This page is for the configuration people") | Good |
| Validation | Field-level errors from the server contract, focus moved to the field | Good |
| French | None on staff or client screens (only the maintenance page and platform banner are EN/FR) | A Canadian buyer will ask |

**Section verdict: Acceptable, close to Product-grade.** The kit, states and accessibility are better than most seed-stage products. The gaps are cheap: no error boundary, browser confirms, three 404s, off-scale type, staff phone menu.

---

## 3. Trust signals

| Signal | State | Evidence | Verdict |
|---|---|---|---|
| Terms, privacy, data agreement | Recorded acceptance works (R1.100). **No public `/terms` or `/privacy` page in the app**; versions are links to a stored URL, version label "sample-…" | `platform/terms/terms-gate.tsx`; no such route in any `routes.tsx` | Weak |
| Footer on public pages | None on Pricing, Sign up, booking, pay, sign. Only the portal has one | grep `<footer` | Weak |
| Cookie notice | None. (Few cookies are used; still expected) | grep "cookie" | Weak |
| Help / support | "?" button on every staff page, support requests, our console's support queue (R1.93) | `platform/settings/help-button.tsx`, `support-page.tsx` | Product-grade |
| Status page, changelog | None | no route | Weak |
| Favicon, title | Present; title "ExpatReady". No description, no social-share tags | `web/index.html` | Acceptable |
| Branded emails | One layout with the firm's logo, colour, footer, unsubscribe; SES adapter with bounces | `api/src/platform/messages/layout/email-layout.ts`, `channels/email/ses.ts` | Product-grade |
| PDF outputs | Official IRCC PDFs filled and read back, signatures kept; invoices and statements | `api/src/fill.ts`; R1.80 Works | Product-grade (where a fill trial exists: 6 forms in `samples/fill-trials.json`) |
| Brand name | "ExpatReady" 92 strings, **"Expat Ready" 16 strings** (tab titles of Pricing, Sign up, Sign in; "Join your firm on Expat Ready"), "Studio" still said in error notices ("The studio server is not answering. Start it with studio/start.sh", `App.tsx` 125) | counts by grep | Weak |
| Domain | `expatready.com` 47, `expatready.ca` 1, `expatready.local` 181 (error ids in API answers) | grep on `api/src`, `web/src` | Acceptable; pick one |
| Hosting proof | Staging in ca-central-1 proven from committed reads; production not deployed (R1.1 Partial) | `qa/CAPABILITIES.md` R1.1 | Acceptable |

**Section verdict: Weak.** The hard parts (emails, PDFs, audit, support) are real. The cheap parts a buyer checks in ten seconds (legal pages, footer, one name) are missing.

---

## 4. Words that give it away (measured in `web/src`, text a person can see: string literals and screen text, comments stripped)

| Word | In visible strings | Files | Top places |
|---|---|---|---|
| "Sample" | 242 | 82 | `App.tsx` 17, `pages/library-forms.tsx` 15, `pages/review-items.tsx` 12, `pages/workspace/forms.tsx` 10 |
| "Demo" | 109 | 24 | `pages/start.tsx` 24, `App.tsx` 20, `pages/review.tsx` 9, `platform/frame.tsx` 5 ("Demo · public pages" group in the firm's own menu) |
| "Simulated" | 19 | 8 | `App.tsx`, `runtime/cases.tsx`, `pages/sign-in.tsx`, `components/frame.tsx` |
| "Unconfirmed: no counsel" | 14 | 11 | client-money trust screens, retainer templates, complaints |
| "not built (yet)" | 10 | 6 | `runtime/checklist.tsx` 265 ("A full history of every state change is not built yet"), `pages/to-review.tsx` 135, `pages/library-rules.tsx` 63 |
| "Prototype" | 9 | 5 | `runtime/cases.tsx` 293, 350, 512; `App.tsx` 93, 114; `pages/sign-in.tsx` 31; `runtime/privacy.tsx` 66 |
| "Stand-in" | 7 | 6 | `platform/frame.tsx` 53, `saas/billing-page.tsx`, `components/stand-in.tsx` |
| "Coming soon" | 2 | 2 | `platform/automation/contract.ts` 27, `system/placeholders/sections.tsx` 6 |
| Internal ids (R1.x, PF-, QA-, P-nnn…) | 18 | 14 | `runtime/eligibility.tsx`, `employer.tsx`, `checklist.tsx`, `pages/library-forms.tsx` (2,710 in code and comments; nearly all hidden) |
| "POC" | 0 | 0 | |

Worst single lines, word for word:
* "Simulated client login: the prototype has no client records yet" (`runtime/cases.tsx` 350)
* "Sample names only in the prototype" (case-opening form, `runtime/cases.tsx` 293, 512)
* "Simulated people; local PostgreSQL demo database. AI drafting uses the guarded prototype route… Not production." (`App.tsx` 114)
* "The studio server is not answering. Start it with studio/start.sh" (`App.tsx` 125)
* "Client login that answers: Client A (simulated) / Client B (simulated)" as a form field when opening a case (`runtime/cases.tsx` 294)

**Section verdict: Toy on the Cases and Content side; Acceptable on the firm side.** The internal-id discipline is good (18 leaks). The damage is "prototype", "simulated" and "not built" said by the product about itself.

---

## 5. Depth of the core journey

| Step | What is real | What is thin or a stand-in | Verdict |
|---|---|---|---|
| Lead → prospect → conflict check → retainer | Real, walled per firm, audited (R1.26–R1.36, R1.53, R1.55, R1.108) | | Product-grade |
| E-signature | Flow, evidence, decline, re-issue | **No vendor bound on main: "Fake signing (nothing is sent to sign)"** (`integrations/adapters.ts`; `signing/handlers.ts` line 13). R1.54 Partial | **Toy until a sandbox vendor is bound** |
| Client pays | Invoices, tax by province, trust ledger, statements (R1.56, R1.58, R1.96, R1.111) | Card payment not proven on Stripe test mode (R1.57 Partial, 10 of 27 steps fail on the hosted card page). Card into trust held | Weak on the card rail; Product-grade on the ledger |
| Firm's own subscription | Plans, trial, invoices with tax, hold | Card, invoices and cancel through the provider's portal not proven on test mode (R1.91 Partial); local server says "billing provider not set up" | Weak |
| Case opening and team | Real rules, pinned release, stages (R1.72, R1.73) | Runs as simulated people; a case "client" is a simulated login, not a client record | Weak |
| Client questionnaire | 1,135-line screen, conditions, reasons, phone first; an extra adult gets a real code-by-email link (`/link`) | **The principal client reaches it by "Hand to Client A (simulated)"**. The client portal shows cases and updates only: "No link to the questionnaire, documents, signing or payments until those pages exist" (`portal/case-page.tsx` header) | **Weak: three client doors that do not join** (sign link, `/link`, portal) |
| Document upload | Resumable upload, file-type check, versions, preview, flags (R1.63–R1.70) | Virus scan is "Local test scan (EICAR test file only)"; on S3 "no virus scanner is set up" on main (adapter file exists, `scan/guardduty-scan.ts`; live scan is a pending AWS step). R1.66 is "Works" on the stand-in | Acceptable; say it honestly |
| AI | Guardrails, cost card, review and accept; passports read by rules (no AI) | **Live AI is off everywhere**: firms get "A saved AI read, replayed: US$0", Sample documents only (`runtime/documents-drawer.tsx` 38; `sources.ts` 79) | **Weak: an investor cannot see the AI do anything live** |
| Government forms | Official PDFs filled and read back, barcodes, IRCC's own Validate (R1.80) | Proven on 6 forms (IMM 0008, 1295, 1344, 5257, 5409, 5707). Others show "Checked copy, not for filing". Six Sample combinations | Product-grade but narrow |
| Submission | A record of what was filed, number, fees worked out and cited | The product does not submit to IRCC; a person files in the portal and records it. Normal for this market; say it | Acceptable |
| Email | SES adapter, outbox, bounces, consent gate, unsubscribe | Local uses a "demo inbox"; connected mailbox and WhatsApp not built (R1.52) | Acceptable |
| Notifications, tasks, search | Bell, settings, My Tasks, find box (R1.50, R1.75, R1.102) | | Product-grade |
| Reports | Counts and tables from records, audited CSV (R1.79, R1.118) | 179-line page, no charts, no date range (from code) | Acceptable |
| Data export | One person's data; firm export on request (R1.34) | Firm export lacks the case side and client money (R1.22 Partial) | Weak |
| Settings, team, roles, branding, offices | Real (R1.19–R1.24, R1.92) | Custom roles optional/out | Product-grade |
| Our console | Firms, staff, maintenance, banner, templates, privacy registers (R1.113–R1.121) | Its own sign-in is a stand-in | Acceptable |

---

## 6. The first ten minutes: can the product answer?

| Question | Answer today | Evidence |
|---|---|---|
| Can I sign up myself? | **Yes.** No card, email link, trial. Then you land on an empty Home | R1.90 Works; `signup/` |
| Can two firms see each other's data? | **Sales, money, settings: no, refused at the database. Cases: yes, today, through the simulated-person door** | R1.3 Partial; QA-896, QA-897 (52 of 184 firm tables not forced) |
| What happens when I pay? | Subscription: trial and plan change work; the card step is not proven on the provider's test mode. Client fees: ledger real, card step fails in the test walk | R1.91, R1.57 Partial |
| Where is my data? | Staging runs in Canada (Montréal), proven from account reads; production is not deployed | R1.1 Partial, R1.65, R1.14 Works |
| Can my client use it on a phone? | The questionnaire is built phone first. But the client's way in is simulated; the real portal shows only status | `runtime/link-page.tsx`, `portal/case-page.tsx` |
| What does the AI do? | Drafts form set-up for our content team, and proposes values from documents. On every copy today it replays saved answers; nothing live | `sources.ts` 79; `documents-drawer.tsx` 38 |
| How do I get my data out? | One person's export works. Whole-firm export exists but leaves out cases and money | R1.34 Works; R1.22 Partial |
| Which programs and forms do you cover? | Six Sample combinations; six forms with a proven fill. No page lists coverage | `samples/programs.json`, `samples/fill-trials.json` |
| Do you submit to IRCC? | No. You file; the product checks, fills and records | `runtime/submission.tsx` |
| Is it in French? | No | §2 |

---

## 7. Is "about 80% of a full first release" credible?

**By the row count: more than 80%.** 110 rows: 98 Works, 11 Partial, 1 Not built (counted on `origin/main` today). That is 89%.

**By what a firm needs day to day: no. My estimate is 55-65% built, and 35-45% ready for a paying firm** (estimates, from the evidence above, not measured). Reasons:

1. A row is "Works" against its own narrow test sentence, often on a stand-in. R1.66 (virus scan) Works on a scanner that finds only a test file. R1.62 (client portal) Works for "sees own cases and updates". R1.80 (forms) Works on the forms that have a trial. The rows are honest; the headline number is not what a buyer hears.
2. The 11 Partial rows are the ones a buyer asks about first: hosting in production, walls between firms, sign-in, e-signature, card payments, plan billing, LMIA/corporate, audit chain, keep periods, leaving-firm export.
3. The core journey is not yet joined to the firm that signs up (§0).
4. The release-2 scope draft lists 30+ production-readiness items still open (outside security test, counsel read, on-call, breach response, load test, private repository) (`design/release-2-scope-draft-2026-12-05.md` section D).

**Plainly missing for a firm's working day:** its own staff working cases under its own sign-in; the client's own way into the questionnaire and documents; a bound e-signature vendor; a proven card payment; live AI; staff forgot-password; French; connected mailbox; more than six forms and six combinations; whole-firm export; legal pages; production hosting.

**What is unusually strong for this stage** (say it, it is true): 1,146 check suites and 89 journey walks in `tests/`; an audit trail with a hash chain; row-level walls on the firm side; real IRCC PDFs filled and validated; a regulator-aware retainer and trust ledger; one design system with accessibility built in. `PRODUCT.md` §1 still opens with "A simple working prototype". That line is out of date in both directions.

---

## (a) Overall verdict

**It is a real product on the firm side and a deep, well-tested prototype at the core, shown through a demo shell. Score: 5.5 out of 10 as a product an investor is told is 80% of a first release** (engineering depth alone would score 8; first-impression product experience 4). The engineering is not a toy: the tests, walls, audit chain and form filling are beyond what seed investors usually see. But the product tells on itself. The root address opens an internal tool with a "Prototype" pill. The most important journey runs on a "who are you today?" role picker. A firm that signs up cannot work its own cases as itself. E-signature is a fake, AI is a replay, and the client's three doors do not join. An investor who clicks off the script will find this in under five minutes. Sell it as "the firm side is live-grade, the case engine is proven and being joined to it", not as "80% done".

## (b) Toy tells, ranked by damage to first impression

1. **The root address is our internal content tool with a "Prototype · demo workspace" pill.** No landing page, no sign-in at the front door.
2. **"Who are you today? Simulated people: no passwords."** The core journey has no sign-in. A new firm's Owner who clicks "Cases" lands in the Sample firm's cases as a simulated Case officer (from code, not run: `home/release-one-menu.ts` → `/cases` → `x-actor`; QA-896).
3. **Cases can be read across firms through that door** (QA-896). One diligence question ends the "walls" story.
4. **The sign-in card offers "Local stand-in (Sample data only)": firm key and email, no password**, right under the real one.
5. **The product says "prototype", "simulated" and "not built yet" about itself** (9 + 19 + 10 visible strings), including on the case-opening form.
6. **E-signature is "Fake signing (nothing is sent to sign)"** and card payment fails on the provider's test page.
7. **AI never runs live.** The headline claim is shown as a replay.
8. **The client has three unconnected doors**; the portal is a status page only; the principal client is "handed to" by a simulated button.
9. **No forgot-password for staff; no terms, privacy or footer on public pages.**
10. **A white page on any screen bug** (no error boundary); browser grey pop-ups for "Discard changes?"; "Start it with studio/start.sh" as an error message.
11. **"Expat Ready" and "ExpatReady" both on screen**; "Studio" in errors.
12. **Six Sample programs, six forms**, and no page that says what is covered.

## (c) Ranked fixes NOT in the existing top-10 (at most 15)

Size: S ≤ half a day, M ≤ 2 days, L more (estimates). "Parallel" = can be built without touching `api/src/person-link*.ts`, `api/src/features/case-firm-door.ts`, `prisma/**`, `deploy/**`, `api/src/platform/identity/**`, billing/Stripe files.

| # | What | Why | Size | Screens-only or backend | Parallel? |
|---|---|---|---|---|---|
| 1 | **Cases under the firm's own sign-in**: firm staff open and work cases as themselves; the simulated door off for firm staff; cross-firm read refused (closes QA-896) | Tells 2 and 3. Nothing else matters as much | L | Backend + screens | **No** (case-firm-door, identity). In flight; protect it |
| 2 | **A real front door**: `/` becomes a public landing page (what it is, who it is for, Pricing, Sign in); the content tool moves under its own address; unknown addresses get one branded "Page not found" | Tell 1 | M | Screens-only (`App.tsx`, `modules.tsx` route list, one new page) | Yes |
| 3 | **Hide the "Local stand-in" sign-in block unless the server says it is local**; same for the console card's wording | Tell 4 | S | Screens + one read-only flag (if not already in a public answer) | Yes (`modules/platform/frame.tsx`, `modules/system/frame.tsx`) |
| 4 | **Staff "Forgot your password?"** on the sign-in card (email a set-password link) | Every buyer tries it | M | Backend | **No** (identity) |
| 5 | **One client door**: the portal case page links to the questionnaire, documents, sign and pay; the principal client gets their own emailed link | Tell 8; "can my client use it on a phone?" | L | Backend + screens | **No** for the link part (person-link); the portal page links can be prepared in `modules/portal/**` |
| 6 | **Bind the e-signature vendor's sandbox on the demo and staging servers**; one green vendor walk | Tell 6; R1.54 to Works | M | Backend/config | **No** (deploy, secrets) |
| 7 | **Fix the card rail on the provider's test page** (R1.57 walk step W4; likely cause in the record: no payment method type set, not confirmed) | "What happens when I pay?" | M | Backend | **No** (Stripe files) |
| 8 | **One live AI moment, safely**: on a Sample document, one live read with the cost card, behind the founder's Go; else a clear "AI: what it did, on what, what a person confirmed" panel on the replay | Tell 7. Needs the founder's Go for any live switch | M | Backend exists; screens | Yes (`runtime/documents-drawer.tsx`), decision first |
| 9 | **App-wide error page**: an error boundary with "Something went wrong", a reference and "Reload"; replace the three 404 notices with one | Tell 10 | S | Screens-only (`main.tsx`, one component) | Yes |
| 10 | **Public legal and contact**: `/terms`, `/privacy`, a footer on every public page (Pricing, Sign up, booking, sign, pay) with support contact and "Hosted in Canada"; wording Unconfirmed: no counsel | Tell 9 | M | Screens-only (text from the stored terms versions) | Yes |
| 11 | **Coverage page**: "Programs and forms we support today" from the released combinations and fill trials, with "in progress" marked | Tell 12; turns a weakness into a roadmap | M | Screens-only (reads existing answers) | Yes |
| 12 | **One name, one domain**: "ExpatReady" in the 16 "Expat Ready" strings and tab titles; "Studio" out of error messages; choose `.com` or `.ca` | Tell 11 | S | Screens-only | Yes |
| 13 | **Replace the 8 browser confirms** with the app's own dialog; **bring the 289 off-scale font sizes onto the scale** (13 px → 14 px or 12 px) | Tell 10; polish that reads as "finished" | S + M | Screens-only | Yes (touches many files; do after other screen work lands) |
| 14 | **Staff menu on a phone**: a drawer in place of wrapped rows of links; dark-mode toggle on the firm side or removed from Content | "Does it work on my phone?" for staff | M | Screens-only (`platform/frame.tsx`) | Yes, but the same file as the header fix in the top-10; one after the other |
| 15 | **Reports that look like reports**: date range and simple charts on the Reports page; whole-firm export to include cases and money | "Can I see my business? Can I leave?" | M (charts, screens-only) + L (export, backend) | Mixed | Charts: yes. Export: check with the Lead (case tables) |

Not a fix but a rule for the meeting: **update `PRODUCT.md` §1** ("A simple working prototype… Local only") before any investor reads the repository.

## (d) Investor's first questions: the honest answer today

| # | Question | Honest answer today |
|---|---|---|
| 1 | Can a firm sign up and start by itself? | Yes for sign-up, sales, bookings, retainers and money. Its case work is still shown on Sample firms; joining the two is in progress. |
| 2 | Can one firm see another firm's data? | Not in sales, money or settings: the database refuses it and a test proves it on every change. On cases, not yet walled; that work is open and is the top item. |
| 3 | Where is the data? | Canada. Staging runs in Montréal with a backup copy in Calgary, read from the cloud account. Production is not deployed yet. |
| 4 | What happens when someone pays? | Invoices, tax and the trust ledger are real. The card step runs through a payment provider in test mode and is not yet proven end to end. No live money has moved. |
| 5 | How do clients sign? | The signing flow and its evidence are built against a vendor's interface. No vendor is switched on in the main build yet; one sandbox run is the missing proof. |
| 6 | What does the AI do, and can I see it? | It drafts form set-up from official forms for our content team and proposes values from clients' documents, always for a person to accept. In the demo it replays saved answers; live runs are switched off to control cost and privacy. |
| 7 | Does it fill and submit government forms? | It fills the official PDFs, reads every value back and passes IRCC's own validation on six forms so far. A person files with IRCC; the product records it. |
| 8 | Can my client use it on a phone? | The questionnaire is built for a phone. The client's own sign-in today shows status only; the questionnaire link for the main applicant is still simulated. |
| 9 | Can I get my data out? | One person's data, yes. A whole-firm export exists but does not yet include cases and money. |
| 10 | How much of release 1 is done? | 98 of 110 capability rows pass their independent test. The 11 open ones include the hard ones (walls on cases, sign-in, e-signature, card payments, production hosting), and several passes are on stand-ins. Honest estimate: 55-65% built, 35-45% ready for a paying firm (estimate). |
