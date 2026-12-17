// IR-2a: the ribbon's words and its CSS variable, in a plain .ts file so the api-side browser check can import them
// (a .tsx import into the api type check fails with TS6142, "--jsx is not set"; types job on #5613, 215053d392).
/** The ribbon's words after its "Sample data" label, read by tests/check_ir2a_sample_ribbon_browser.ts. Official values
 *  (IRCC fees, forms, editions) are real and cited where they show, so the words claim only what is made up (review I1).
 *  Plan prices are Sample, not founder-set (AGENTS rule 4, P-170; Lead 46 on #5613): Plan and billing lost its own
 *  "(Sample)" on its price line, so the ribbon names prices. PRICING-APPLY (P-1044): the monthly plan prices are the
 *  founder's now, so the ribbon names only the yearly prices, which are not decided. */
export const SAMPLE_RIBBON = "The people, firms, cases and yearly prices here are made up, and nothing is a real application. Official values show their source.";

/** The CSS variable holding how much of the ribbon is on screen now (its height less the page's scroll, never below 0).
 *  Panels pinned under the header use top-[calc(3.5rem+var(--sample-ribbon-h,0px))] (review I2). */
export const RIBBON_VAR = "--sample-ribbon-h";
