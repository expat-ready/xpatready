// Copy batch C-2 (UI-SHELL-POLISH copy-audit.md §5, "Billing and trial messages"): the words on Plan and billing and
// in two billing refusals, words only (no amount, no logic). Each line fails on the words before the batch and passes
// on the new ones. Pure: the contract values are imported and called; the account refusal is thrown by the real
// BillingAccount over a stand-in database that finds no plan; the page and panel strings, which sit inside JSX or a
// transaction, are read from their source lines (no server, no browser, no database, US$0).
// Run from prototype/:
//   tsx studio/tests/check_copy_c2_billing_words.ts
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { recorder } from "./runtime/api.ts";
import { TAX_WORDS, taxWords } from "../web/src/modules/platform/saas/billing-contract.ts";
import { BillingAccount } from "../api/src/platform/billing/account.ts";

const { ok, summary } = recorder();
const studio = join(import.meta.dirname, "..");
const src = (p: string) => readFileSync(join(studio, p), "utf8");
const SAAS = "web/src/modules/platform/saas/";
const page = src(SAAS + "billing-page.tsx"), tax = src(SAAS + "tax-numbers-section.tsx"), address = src(SAAS + "address-panel.tsx");
const panel = src(SAAS + "plan-change-panel.tsx"), booking = src("api/src/platform/entitlements/plan-booking.ts");

// ------------------------------------------------------------------------------------------------ contract values (called)
ok("C-2 row 54: the GST/HST hint names the Canada Revenue Agency, not \"the CRA\"", /\(Canada Revenue Agency format\)\. We check the format only\.$/.test(TAX_WORDS.gstHint) && !/\bCRA\b/.test(TAX_WORDS.gstHint), TAX_WORDS.gstHint);
// Row 55 is not built (tech lead on #7617, AGENTS rule 4): the QST format cites no official source, so its label stays;
// recording mode hides Sample words (P-1047). This line guards the label; it passes on main too.
ok("C-2 row 55 kept (AGENTS rule 4): the QST hint keeps \"(Sample format)\" until an official source is cited", TAX_WORDS.qstHint === "10 digits, TQ and 4 digits, like 1234567890 TQ 0001 (Sample format). We check the format only.", TAX_WORDS.qstHint);
const noTax = taxWords({ taxCents: null, currency: "CAD", taxLines: [] });
ok("C-2 row 60: an invoice whose tax the provider has not given says \"Not calculated yet\"", noTax === "Not calculated yet", noTax);
ok("C-2 row 60 (no logic change): an invoice with its tax still shows the amount", /^\$6\.37/.test(taxWords({ taxCents: 637, currency: "CAD", taxLines: [] })));

// ------------------------------------------------------------------------------------------------ API refusal (thrown)
const none = { platformSubscription: { findFirst: async () => null } };
const thrown = await (new BillingAccount(none as never, {} as never) as unknown as { current(f: string): Promise<unknown> }).current("00000000-0000-4000-8000-000000000001")
  .then(() => null, (e: { getResponse?: () => unknown }) => (e.getResponse?.() ?? e) as { detail?: string; status?: number });
ok("C-2 row 81: a firm with no plan is told we could not find its plan and where to ask (not \"This firm has no subscription.\")",
  thrown?.detail === "We could not find your firm's plan. Ask us through Help (the ? at the top of the page).", thrown);

// ------------------------------------------------------------------------------------------------ page and panel words (source)
// UI-7 (UI-SHELL-POLISH §2.3, design/mockups/billing-*, founder look-OK P-1078): the purpose line names what the page holds.
ok("C-2 row 41: the page's lead line says plan, seats, address, invoices, Canadian dollars and plus tax",
  page.includes(">Your plan, seats, business address and invoices. Prices are in Canadian dollars, plus tax.</p>") && !page.includes("applicable taxes"));
ok("C-2 row 44: the plan read's failure says what happened and what to do",
  page.includes('title="Plan not loaded"><span data-billing-refused>{refusal(q.error, "We could not load your plan. Reload the page in a minute.")}') && !page.includes('title="Not available"'));
ok("C-2 row 45: the invoices read's failure says what happened and what to do",
  page.includes('title="Invoices not loaded"><span data-invoices-error>{refusal(q.error, "We could not load your invoices. Reload the page in a minute.")}') && !page.includes("Invoices not available"));
ok("C-2 row 47: the screen-reader text of View never says \"(stand-in)\"", /<span className="sr-only"> invoice \{i\.number \?\? ""\} \{stripeUrl\(href\) \? "on Stripe" : ""\}<\/span>/.test(page) && !page.includes('"(stand-in)"'));
ok("C-2 row 48: the address button says what it edits", page.includes('{address ? "Edit address" : "Add address"}'));
ok("C-2 row 49: the tax numbers button says what it edits", tax.includes('{t.recorded ? "Edit tax numbers" : "Add numbers"}'));
ok("C-2 row 50: the payment-provider notice leads with what it means for the firm",
  page.includes('title="Card details may be out of date" className="mb-4">We could not reach our payment provider. Reload the page in a few minutes.</Notice>') && !page.includes("Stripe didn't answer"));
ok("C-2 row 51: a failed plan change says it was the plan change, nothing changed, and when to try again",
  panel.includes('refusal(e, "We could not change your plan. Nothing was changed. Try again in a few minutes.")') && !panel.includes("Something went wrong"));
ok("C-2 row 56: a failed address save says so with no \"Please\"", address.includes('{ message: "The address was not saved. Try again in a minute." }') && !/Please/.test(address));
// UI-8b (UI-SHELL-POLISH §11.1): the address panel lists each field to check under "There is a problem", with that
// field's own words naming the field (review I1), each a link to it; the tax numbers form keeps its one line.
ok("C-2 row 57 (and the tax numbers form): the fields to check are listed with no \"Please\"",
  address.includes("bad.map((k) => ({ message: named(k, x.field(k) ?? \"\"), target: idOf(k), key: k }))") && tax.includes("`Check these: ${bad.map((k) => LABEL[k]).join(\", \")}.`"));
ok("C-2 row 58: a failed tax numbers save says so with no \"Please\"", tax.includes('setFailed("Your tax numbers were not saved. Try again in a minute.")') && !/Please/.test(tax));
ok("C-2 row 59: a plan with no seat limit says \"Unlimited seats\"", panel.includes('x.seatsLimit === null ? "Unlimited seats"') && !panel.includes("Seats not limited"));
ok("C-2 row 83: a plan change with no active plan says so and where to ask (title and words), on both of its paths",
  booking.split('problem(409, "NO_LIVE_SUBSCRIPTION", "No active plan", "Your firm has no active plan to change. Ask us through Help.")').length === 3 && !booking.includes('"No live subscription"') && !booking.includes("Your firm has no live subscription"));

const failed = summary();
console.log(`${failed ? "FAIL" : "PASS"}  copy batch C-2 (billing and trial words): ${failed} failed`);
process.exit(failed ? 1 : 0);
