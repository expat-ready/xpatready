// R1.91-3: the billing-emails sweep lists every firm with a plan change or cancel still to email, then sends each in its
// own firm scope (as the exit notices' sweep).
import { defineBypassUse } from "../../firm-scope.ts";

export const BILLING_EMAILS_SWEEP = defineBypassUse("job:platform.billing.emails", { why: "the billing-emails sweep lists every firm with a plan change or cancel not yet emailed, then sends each in its own firm scope (R1.91-3, PF-16 part 2, SA-4-53)", routes: [], outside: true, audit: "per-firm" });
