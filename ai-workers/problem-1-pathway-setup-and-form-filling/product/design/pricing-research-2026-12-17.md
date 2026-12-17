# Pricing research, 17 Dec 2026: three priced options for the founder

**What this is.** The pricing exercise page promised for 17 Dec (row PRICING-RESEARCH), so the founder can choose real prices for the Expat Ready Platform. It ends with **one question** and a recommendation (§8). Every price on this page is **Sample** until the founder decides; nothing here changes the app (that is row PRICING-APPLY). No immigration value is set by this page. Tax points are marked "Unconfirmed: no counsel".

**How it was read (limits, said plainly).**
* The vendors' own web sites could not be opened from this cloud session: every vendor host (officio.ca, visto.ai, immicase.com, caseeasy.com, docketwise.com, inszoom.com, clio.com) failed to resolve under the session's network rules on 17 Dec. Prices below were therefore read on 17 Dec 2026 from a web search index: where the index returned the **vendor's own pricing page** its URL is given and marked *(vendor page, via search index)*; where only a **third-party listing** had a price, that listing's URL is given and marked *(third-party listing, unconfirmed)*. Our own earlier direct read of vendor pages, `product/reports/verify-2026-11-03/V4-best-in-class.md` (3 Nov 2026), is used as a cross-check.
* The private repository (the 7 Oct R1 competitor summary, `commercial/research/R1-competitors-and-pricing-2026-10-07.md`, and `commercial/plan.md` v1.1 §3) is not attached to this session: GitHub answered "GitHub access to this repository is not enabled for this session" (HTTP 403). This page works from the vendors' pages instead.
* Before the founder signs a price, one person should open the seven vendor pages in a browser and confirm the figures (10 minutes; listed in §3).

## 1. What the founder has already decided (word for word, `ai-workers/decisions.md`)

| Row | Date | His words | What it fixes |
|---|---|---|---|
| AIW-D142 | 14 Oct 2026 | "Per firm, with users included in bands (Solo, up to 4, up to 10, plus a priced band above 10, e.g. up to 25). This decides the shape only. Price levels and allowances stay Proposals, set from cost to serve and pilot results (AIW-D111), not from the plan's or the website's current figures. Amend FD-18 on the paste-in sheet; the website changes later." | Per firm, four user bands. Replaced FD-18's per seat. |
| AIW-D144 | 14 Oct 2026 | "Hard limit: upgrade (Recommended)" | A firm at its band's user limit moves up a band before adding a user. |
| AIW-D111 | 12 Oct 2026 | "Choose subscription plans with the AI team included, a prepared-file allowance and clearly priced overage. Define exactly what counts as a billable prepared file; system retries, failed runs and corrections of our errors must not consume additional units. Show usage and warn before paid overage begins. Set allowances and prices using total cost to serve and measured customer benefit; CAD 25–40 remains illustrative. Describe this as workflow pricing. …" | AI team in every plan, an allowance, a priced overage; CAD 25–40 per extra file only illustrative. |
| AIW-D114 | 12 Oct 2026 | "Once per application" | One billable unit per application prepared, counted when the case officer accepts the readiness report. |
| AIW-D115 | 12 Oct 2026 | "Every plan" | Every plan includes the AI team; higher plans get a larger allowance. |
| AIW-D116 | 12 Oct 2026 | "Plan price only" | Founding-firm discount and yearly prepayment discount apply to the plan price only; extra applications always at list price. |
| AIW-D199 | 16 Oct 2026 | "Keep allowance + per application (Recommended)—predictable for firms; we manage AI costs" | Reaffirms allowance + per-application charge; no per-field, token or credit charge. "Exact prices and allowances remain open." |

**His asks of 16 Dec (not yet decisions; recorded by the Founder desk):** today's plans "look very cheap"; the top plan should be about **CAD 499–599**; price the AI workers; Sample data should look realistic.

**So what is still open is only numbers:** a price per band (monthly and yearly), a prepared-application allowance per band, and one price per application above the allowance.

## 2. What the app shows today

| Where | What | Source |
|---|---|---|
| Plan table, created | `platform_plan`: `seats_limit`, `monthly_price_cents`, `yearly_price_cents`, `currency` (default CAD), `stripe_monthly_price_id`, `stripe_yearly_price_id` | `prototype/studio/prisma/migrations/20261114015002_pf3_platform_tables/migration.sql:82-96` |
| Plans seeded | Solo (Sample) 1 seat, Team (Sample) 5, Firm (Sample) 20; 14-day trial | same file `:452-456` |
| Prices seeded | CAD 49 / 99 / 199 a month, 490 / 990 / 1,990 a year, "SAMPLE … placeholders for the demo, not the founder's prices" | `…/20261122030000_qa741_sample_plan_prices/migration.sql:4-10` |
| /pricing | "Plan names and prices are Sample." | `prototype/studio/web/src/modules/platform/signup/pricing-page.tsx:34` |
| "What's included" | seats, active cases, storage; **no AI allowance, no per-application line** | `…/signup/pricing-included.ts:13-23` |

Gap against his decisions: three bands, not four; seats 5 and 20 instead of 4, 10 and above 10; no allowance; no per-application price; prices below every Canadian competitor in §3.

## 3. Competitors (read 17 Dec 2026)

| Vendor | Unit | Published prices | Allowance / AI | Source and how read |
|---|---|---|---|---|
| **Visto** (Canada, AI forms) | per firm | **CAD 199** Solo (3 users, 1 representative), **CAD 449** Growing (10 users, 5 representatives), **CAD 999** Established (20 users, 10 representatives) a month; "Save 10%" / "Save 20%" labels | **10 / 25 / 55 applications a month included; extra applications CAD 29 each**; AI document generation and Copilot in every plan | https://visto.ai/pricing/ (vendor page, via search index; the index copy was about 191 days old), read 17 Dec 2026. Same CAD 199/449/999 read directly on 3 Nov 2026 (`reports/verify-2026-11-03/V4-best-in-class.md:176`). |
| **Officio** (Canada) | per user (Solo 1 user) | Solo USD 69, PRO USD 99, Ultimate USD 129 a month | AI Writer mentioned, not priced | https://www.g2.com/products/officio/pricing and https://techjockey.com/detail/officio (third-party listing, unconfirmed), read 17 Dec 2026. Officio does not publish prices; its site refused direct reads on 3 Nov (`V4-best-in-class.md:183`). |
| **Immicase** (Canada) | per firm, case limits | CAD 29 (entry, "KriftAI"), CAD 49 Solo, CAD 99 Team a month; Firm "contact us" | Solo and Team have active-case limits; Firm unlimited | https://freedom251.com/apps/immicase/ and https://macmyths.com/apps/immicase/ (third-party listing, unconfirmed; listings checked about 1 Oct 2026), read 17 Dec 2026 |
| **CaseEasy** (Canada) | per user or tiered (sources differ) | from CAD 79 per user a month (Capterra); or about CAD 99 / 149 / 199 a month plus custom Enterprise (SoftwareFinder) | not stated | https://www.capterra.com/p/199351/CaseEasy/ and https://softwarefinder.com/legal/caseeasy (third-party listing, unconfirmed), read 17 Dec 2026 |
| **Docketwise** (US) | per user | Basic **USD 69**, Pro **USD 99**, Advanced USD 119 per user a month | AI data capture in beta (3 Nov read) | https://www.docketwise.com/pricing/ (vendor page, via search index; Advanced's figure from https://www.capterra.com/p/172490/Docketwise/pricing/, third-party), read 17 Dec 2026 |
| **INSZoom** (Mitratech) | custom quote | no price published; listings say "from USD 50 a month" or "USD 29 per user", unverified | not stated | https://www.g2.com/products/mitratech-inszoom/pricing ("has not provided pricing information") and https://www.capterra.com/p/181708/INSZoom/ (third-party listing, unconfirmed), read 17 Dec 2026 |
| **Clio** (legal practice management; reference, not immigration-specific) | per user | Canadian page: plans "start at $69 CAD per user per month"; tier table EasyStart / Essentials / Advanced USD 49 / 89 / 119 a month, 39 / 69 / 99 billed yearly | Clio's AI not priced here | https://www.clio.com/ca/pricing/ and https://www.clio.com/pricing/ (vendor pages, via search index), read 17 Dec 2026 |
| Migrawise (Canada; cross-check only) | per firm + per case | CAD 29 a month a firm; **AI CAD 15 a case** | AI per case | read directly 3 Nov 2026 (`V4-best-in-class.md:179`); not re-read 17 Dec |

**What the market says.**
* **The closest product to ours, Visto, already sells exactly his shape:** per firm, users included in bands, an application allowance, and a price per extra application (CAD 29). Its middle plan (10 users, 25 applications) is CAD 449.
* Per-user tools (Docketwise, Officio, Clio) charge about USD 69–129 per user a month. A 4-user firm pays about USD 280–520 a month there; a 10-user firm USD 690–1,290.
* The low end (Immicase, Migrawise) sits at CAD 29–99 a firm. Today's Sample CAD 49/99/199 sits with them, which is why it "looks very cheap" next to an AI-forms product.

## 4. Cost to serve

| Cost | Figure | Source |
|---|---|---|
| Platform running cost per firm (both stages, at about 100 firms) | **US$7.0–8.1 a firm a month**; production only US$4.8–5.3 | `product/design/data-room-2026-12/cost-per-firm.md:17,32` (an estimate; AWS list prices not re-checked) |
| Same, at 10 firms | US$70–81 a firm a month (below about 20 firms the fixed estate is over US$35 a firm) | `cost-per-firm.md:15,33` |
| Email, storage, e-signature, card fees, support | not known | `cost-per-firm.md:23-29` |
| One AI run (measured, 101 saved live runs) | median **US$0.40**, max US$4.92 | `product/design/ai-worker-strategy.md:25` |
| Per-form field mapping (draft + checker) | median about US$2.03 a form | `ai-worker-strategy.md:25,76` |
| Set-up co-pilot, one combination (5–10 forms; one-off per firm set-up, not per application) | about US$12–25 at the medians; US$3–55 full range | `ai-worker-strategy.md:76` |
| Run cap | US$5 a run | `product/PRODUCT.md:55` |

**Per prepared application [estimate, not measured].** No application has yet been prepared end to end with live AI, so this is built from the measured run costs: about 5–10 runs per application (read documents, fill each form, check) at the US$0.40 median ≈ **US$2–4 an application**; if every run hit its US$5 cap, US$25–50. At an assumed 1.40 CAD per US$ (not read; to confirm) that is about **CAD 3–6** typical, CAD 35–70 worst case. Retries and our own errors are ours to absorb (AIW-D111), so the per-application price must cover the worst case, not the median, until pilot firms give a measured figure.

**Reading.** At 100 firms the platform costs about CAD 10–11 a firm a month; AI at the typical figure adds about CAD 3–6 per prepared application. Any of the options below covers that many times over; the real constraint is the market (§3) and the founder's "looks very cheap", not cost.

## 5. Three priced options on the AIW-D142 bands (all Sample)

Common to all three: users included as a **hard limit** per band (AIW-D144); band edges Solo = 1, up to 4, up to 10, and "above 10" = up to 25 (the edge is a Proposal in AIW-D142); the AI team in every plan (AIW-D115); allowance = prepared applications a month, one unit per application accepted by the case officer, re-runs never counted (AIW-D114, AIW-D199); yearly = 10 × monthly (two months free; discount on the plan price only, AIW-D116; same rule as today's Sample table); prices in CAD, before taxes.

### Option A — Entry price (keeps us near the low end)
| Band | Users | Monthly | Yearly | Applications included a month | Each extra application |
|---|---|---|---|---|---|
| Solo | 1 | CAD 79 | CAD 790 | 5 | CAD 25 |
| Up to 4 | 4 | CAD 179 | CAD 1,790 | 12 | CAD 25 |
| Up to 10 | 10 | CAD 299 | CAD 2,990 | 30 | CAD 25 |
| Above 10 | 25 | CAD 449 | CAD 4,490 | 70 | CAD 25 |

### Option B — His top band, CAD 599 (market-matched)
| Band | Users | Monthly | Yearly | Applications included a month | Each extra application |
|---|---|---|---|---|---|
| Solo | 1 | CAD 149 | CAD 1,490 | 8 | CAD 29 |
| Up to 4 | 4 | CAD 279 | CAD 2,790 | 20 | CAD 29 |
| Up to 10 | 10 | CAD 449 | CAD 4,490 | 40 | CAD 29 |
| Above 10 | 25 | **CAD 599** | CAD 5,990 | 80 | CAD 29 |

### Option C — Premium (Visto-level, AI as the reason to pay)
| Band | Users | Monthly | Yearly | Applications included a month | Each extra application |
|---|---|---|---|---|---|
| Solo | 1 | CAD 199 | CAD 1,990 | 10 | CAD 35 |
| Up to 4 | 4 | CAD 399 | CAD 3,990 | 25 | CAD 35 |
| Up to 10 | 10 | CAD 699 | CAD 6,990 | 55 | CAD 35 |
| Above 10 | 25 | CAD 999 | CAD 9,990 | 120 | CAD 35 |

### How they compare (a 4-user firm preparing 25 applications a month)
| | Option A | Option B | Option C | Visto (for reference) | Per-user US tools (4 users) |
|---|---|---|---|---|---|
| Monthly bill | 179 + 13 × 25 = **CAD 504** | 279 + 5 × 29 = **CAD 424** | 399 + 0 = **CAD 399** | Growing CAD 449 (25 included) | USD 276–516 (Docketwise, Officio), no AI allowance |
| Per user | CAD 126 | CAD 106 | CAD 100 | CAD 45 | USD 69–129 |

* **A** looks cheapest on the price list but is the most expensive for a busy firm: the overage carries the bill, which is what AIW-D199 called less "predictable for firms".
* **B** puts his CAD 599 top on the above-10 band, prices the middle band where Visto's 10-user plan sits (CAD 449), and gives allowances generous enough that a typical firm rarely pays overage. CAD 29 matches Visto's per-application price and sits in his illustrative CAD 25–40 (AIW-D111).
* **C** charges about Visto's level; strong margin, but a new product with no pilot results asks firms to pay the market leader's price.
* **Margin check (Option B, up to 10 band, 40 applications used):** cost ≈ CAD 11 platform + 40 × CAD 3–6 AI ≈ CAD 130–250 against CAD 449. At the worst case (every run at its cap) 40 applications cost up to CAD 2,800: the run cap and the pilot measurement (AIW-D111 "total cost to serve") must come before the allowance is final.

## 6. Where the prices should live

* **Today:** the plan table (`platform_plan`) is the price master. /pricing reads it on a server with no Stripe key (QA-741, `…qa741_sample_plan_prices/migration.sql:1-3`). The Stripe set-up script makes a monthly and a yearly Stripe price **from** the plan table, keyed `xr-plan-<code>-<month|year>-v1`, and writes the Stripe ids back (`prototype/studio/api/src/platform/billing/stripe-setup.ts:3-11`). A Stripe price cannot change; a new amount needs a new key version (`stripe-setup.ts:6-8`). Charges only ever use a Stripe price id (`…qa741…/migration.sql:5`).
* **Recommendation: keep the plan table as the one master, Stripe as its copy for charging.** One place for the founder's figures, readable by /pricing, the case workspace usage display and tests without Stripe; Stripe stays the only thing that charges. When he decides, PRICING-APPLY changes the table by one data migration and the set-up script makes `-v2` Stripe prices.
* **What the table lacks:** a prepared-application allowance and a per-application price. The plan already has per-plan limits read by "What's included" (`pricing-included.ts:13-23`); the allowance fits there as a new limit, and the per-application price needs one more column and, in Stripe, a usage-based price. That is PRICING-APPLY's build, not this page's.
* **Taxes:** the set-up script treats prices as before tax ("+ applicable taxes", Stripe Tax adds GST/HST/QST: `stripe-setup.ts:4-5`). Whether the price list must show tax-inclusive amounts in any province: **Unconfirmed: no counsel.**

## 7. Risks and what is not known

* Vendor prices were read through a search index, not the vendors' own pages opened live; Officio, Immicase, CaseEasy and INSZoom prices come only from third-party listings. Confirm in a browser before the figures are published.
* Per-application AI cost is estimated, not measured (§4). Pilot firms give the real figure; AIW-D111 asks for prices from total cost to serve and measured benefit.
* Support, e-signature, email and storage costs are not known (`cost-per-firm.md:23-29`).
* Founding-firm discount size is not set (AIW-D116 fixes only where it applies).
* Visto's "Save 10% / 20%" labels were not readable in detail; our yearly rule (two months free, about 17%) is in the same range.

## 8. The founder's question

**Which price list should the Expat Ready Platform show (Sample until you confirm, then real)?**
1. **Option B — CAD 149 / 279 / 449 / 599 a month, 8 / 20 / 40 / 80 applications included, CAD 29 each above (Recommended).**
2. Option A — CAD 79 / 179 / 299 / 449, 5 / 12 / 30 / 70 included, CAD 25 each above.
3. Option C — CAD 199 / 399 / 699 / 999, 10 / 25 / 55 / 120 included, CAD 35 each above.

**Recommendation: Option B.** Why:
* It is the one option that meets both his 16 Dec asks: no longer "very cheap" (about three times today's Sample prices band for band) and a top of CAD 599.
* It matches the market's closest product at the band where most firms sit (10 users at CAD 449, like Visto) and the same CAD 29 per extra application, so a firm comparing the two sees the same shape and a lower entry.
* Its allowances keep a typical firm's bill predictable, the reason he chose allowance + per application (AIW-D199).
* At the measured AI cost it keeps a wide margin over cost to serve (§4–5), and the figures can move after the pilot without changing the shape.

**What happens next once he answers:** the answer becomes a DECISIONS row; PRICING-APPLY builds the four bands, allowance and per-application line into the plan table and /pricing, still labelled Sample until that row quotes his figures.
