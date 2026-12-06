// PF-118 (SA-09 BR-15, SA9-D9): the business time zone, alone in its own file so the usage port (usage.ts), which the
// upload rail and the link and portal doors import, never reaches the nightly count's query (nightly.ts names the
// assessment table; FO-15b DW8 keeps those doors away from it; QA-877 CI).
/** The business time zone for days, months and the 30-day windows, a code constant (ExpatReady's head office, Toronto). */
export const BUSINESS_ZONE = "America/Toronto";
