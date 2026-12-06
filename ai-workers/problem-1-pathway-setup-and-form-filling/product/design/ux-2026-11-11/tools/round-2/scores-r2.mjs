// Round 2 scores (5 Dec 2026, UX lane, read-only). Same rubric (01-rubric.md), same weights, same 23 journey screens as
// round 1, so the journey number compares like with like. Round-1 scores are read from ../scores.json; a screen whose
// evidence did not change keeps its round-1 score (said in its line); a changed one gets new scores with the evidence.
// New screens since 11 Nov (firm area, front office, money, console, public pages) are scored off the journey, and a
// separate "first look" path (what a first-time viewer meets) is scored on its own. Usage: node scores-r2.mjs <r1 scores.json> <out.json>
import fs from "fs";
const [, , r1File, outFile] = process.argv;
const r1 = JSON.parse(fs.readFileSync(r1File, "utf8"));
const D = r1.dims, W = r1.weights;
const arr = (sc) => D.map((d) => (sc[d] === "n/a" ? null : sc[d]));
const same = (id, why = "Counts within 3 % of round 1; same page") => ({ j: r1.screens[id].on_journey ? 1 : 0, s: arr(r1.screens[id].scores), p: [why], f: r1.screens[id].findings, carried: true });
const ch = (id, s, p, f) => ({ j: r1.screens[id]?.on_journey ? 1 : 0, s, p, f });
const S = {};
// ---- Round-1 screens: unchanged set-up screens (crawl: +3 words each, the new "Release 1 screens" menu entry) ----
for (const id of ["programs", "programs--story", "structure", "pathway-overview", "pathway-overview--approver", "pathway-forms", "pathway-sources", "pathway-questionnaires",
  "pathway-documents", "pathway-preview", "pathway-preview--studio", "pathway-tests", "pathway-review", "to-review", "to-review--approver", "to-review-proposals",
  "release", "release--story", "releases", "releases--story", "lib-fields", "lib-sections", "lib-documents", "lib-forms", "lib-checks", "lib-rules", "field-page",
  "dialog-field-merge", "dialog-field-must-verify", "ai", "ai-batch", "activity", "review-edition", "case-eligibility", "case-check", "answer-sheet",
  "representative-review", "client-questionnaire", "client-task-list--new", "client-questionnaire--as-staff", "client-link", "demo-inbox",
  "open-case-dialog", "open-case-dialog--error", "cases", "cases--not-found", "case-page--client-blocked", "studio--as-case-staff",
  "dialog-correct-number", "dialog-send-link", "dialog-keep-private", "dialog-case-team", "dialog-client-send-to-adult",
  "programs--empty", "to-review--empty", "lib-fields--empty", "release--empty", "cases--empty", "not-found"]) S[id] = same(id);
S["review-change"] = same("review-change", "Not reached in round 2 (no library change waits on the configured checkpoint today); round-1 score carried, not re-measured");
S["pathway-ai-job"] = ch("pathway-ai-job", [4, 5, 2, 4, 7, 7, 6, 5, 7, 7, 3, 8, 7, 8],
  ["84 filled buttons on one page (round 1: 29) and 10,031 words (4,013); 131 px sideways scroll at 375 px. The job crawled is IMM 5257's, larger than round 1's; the page has not changed shape (UXF-13)", "Raw keys still on the main path: case.funds_available_cad, case.intended_stay_from (UXF-13)"], ["UXF-13", "UXF-15", "UXF-23"]);
S["case-page--officer"] = ch("case-page--officer", [4, 4, 3, 5, 6, 5, 6, 4, 6, 7, 3, 4, 6, 6],
  ["Shorter than 11 Nov: 8,433 words (10,877), 41,837 px at 375 px (51,724), first view 217 words (351), small targets 19 (37); still the whole case on one page with 140 buttons and 7 filled ones in view (4) (UXF-05)",
   "Not signed in as firm staff, 'Notes and timeline' shows a full sign-in form inside the case, with 'Local stand-in (Sample data only) … Servers with real sign-in refuse it' (new, R2-03)",
   "A submitted case reads 'Readiness: Not ready · 55%' beside four 'Submitted' filings; the timeline lists seven identical 'Other change' rows (R2-07)", "Settles in 5.7 s (4.7 s) (UXF-19)"], ["UXF-05", "UXF-19", "R2-03", "R2-07"]);
S["case-page--representative"] = ch("case-page--representative", [4, 4, 3, 5, 6, 5, 6, 4, 6, 7, 3, 4, 6, 6], ["Same page as the officer's (8,436 words); nothing ordered for the representative's job (UXF-05, R2-03, R2-07)"], ["UXF-05", "R2-03", "R2-07"]);
S["case-page--new-case"] = ch("case-page--new-case", [4, 3, 1, 4, 6, 6, 6, 4, 6, 7, 2, 5, 6, 7],
  ["Worse than 11 Nov: 12,820 words (7,555) and 64,774 px tall at 375 px (34,968), about 80 phone screens; 322 px sideways scroll at 375 px (0); 7 filled buttons (12) (UXF-05, UXF-15)", "Raw keys on the page: law_society, chambre_notaires_quebec (UXF-13 class)", "Settles in 5.4 s"], ["UXF-05", "UXF-15", "R2-03"]);
S["client-question-page"] = ch("client-question-page", [7, 8, 3, 3, 6, 7, 4, 7, 7, 8, 7, 8, null, 6],
  ["Part 1 is now 'Details of visit to Canada' with 17 answer boxes (round 1's part 1 asked whether the client is the principal applicant, now gone: good); 1,673 px at 375 px", "Still third person and field-definition wording: 'Relationship of the person or institution to be visited to the traveller' (UXF-02)", "Countries still typed as free text (UXF-03)"], ["UXF-02", "UXF-03", "UXF-20"]);
S["client-question-page--long"] = ch("client-question-page--long", [6, 7, 3, 3, 5, 7, 4, 7, 7, 7, 6, 8, null, 6],
  ["Longest part now 39 answer boxes (57), 4,247 px at 375 px (4,751), 16 small targets (26); still over the 5-input bar (UXF-01)", "'Whether the person has ever used another name (nickname, maiden name, alias)' and 'Country of citizenship' typed as text (UXF-02, UXF-03)"], ["UXF-01", "UXF-02", "UXF-03"]);
S["add-person-dialog"] = ch("add-person-dialog", [8, 8, 8, 5, 6, 7, 6, 7, 7, 8, 7, 8, null, 5], ["Still name only (QA-248); its hint reads 'Sample names only in the prototype' (R2-01)"], ["R2-01"]);
// ---- New since 11 Nov (off the round-1 journey) ----
const N = (j, data, pattern, purpose, s, p, f) => ({ j, data, pattern, purpose, s, p, f, isNew: true });
const firmList = [7, 6, 8, null, 7, 7, 6, 5, 6, 8, 7, 8, 7, 7];
const firmForm = [7, 7, 7, 7, 7, 7, 7, 5, 6, 8, 7, 8, 7, 7];
const firmP = (x) => [...x, "Clean list or form on one calm layout; the firm frame is the fourth frame (Studio, Cases, firm, console) and its menu mixes 'My account' with firm settings (R2-05)", "Browser tab reads 'Product Studio' (R2-02)"];
Object.assign(S, {
  "sign-in": N(0, "checkpoint", "Notice (sign-in)", "The first page a new visitor meets: pick a person.", [5, 7, 7, null, 7, 7, 6, 4, 6, 8, 7, 8, null, 3],
    ["'Who are you today? Simulated people: no passwords. Pick a role' with 'Expat Ready staff · Simulated' on each card; header 'Pathway Configurator' and 'Prototype · demo workspace' (R2-01)", "Two spellings of the name: 'ExpatReady' (logo) and 'Expat Ready' (tab title, cards) (R2-04)"], ["R2-01", "R2-04"]),
  "start": N(0, "checkpoint", "Demo chrome", "Demo › Starting points: load a known state.", [6, 8, 8, null, 7, 7, 7, 5, 7, 8, 7, 8, null, 6], ["Demo scaffolding, clear for its job; never shown to a customer ('Each starting point empties the demo workspace…')"], ["R2-01"]),
  "home": N(0, "checkpoint", "Workspace (home)", "The firm person's home: what needs them.", [5, 4, 7, null, 7, 7, 6, 4, 5, 8, 7, 8, 6, 5],
    ["A 'Release 1 screens' box of 22 links sits above the page's own title 'Home' (R2-06)", "Header shows the firm's key 'sample-firm', not its name 'Sample immigration firm' (R2-04)", "'Needs you: Nothing needs you right now' on a firm with an open case"], ["R2-02", "R2-04", "R2-06"]),
  "tasks": N(0, "checkpoint", "Library list", "My tasks.", firmList, firmP(["Empty on the demo data: 'Nothing due' (R2-08)"]), ["R2-02", "R2-05", "R2-08"]),
  "account": N(0, "checkpoint", "Form", "My profile.", firmForm, firmP([]), ["R2-02", "R2-05"]),
  "account-availability": N(0, "checkpoint", "Form", "My working hours for bookings.", firmForm, firmP([]), ["R2-02", "R2-05"]),
  "account-notifications": N(0, "checkpoint", "Form", "Which notices I get.", [7, 7, 7, 7, 7, 7, 7, 5, 6, 7, 6, 8, 7, 7], firmP(["16 targets under 24 px at 375 px"]), ["R2-02", "R2-05"]),
  "account-licence": N(0, "checkpoint", "Form", "My licence (CICC number).", firmForm, firmP([]), ["R2-02", "R2-05"]),
  "clients": N(0, "checkpoint", "Library list", "The firm's clients.", [7, 6, 8, null, 7, 7, 6, 5, 6, 8, 7, 8, 7, 7], ["In the Cases frame with 'Acting as', not the firm frame (R2-05)", "The search box shows 'CL-00012' as a hint that reads like a typed value"], ["R2-02", "R2-05"]),
  "client-record": N(0, "checkpoint", "Workspace", "One client: details and cases.", [6, 6, 6, null, 7, 7, 6, 5, 6, 8, 6, 8, 7, 6], ["7 type sizes; 11 small targets at 375 px"], ["R2-02", "R2-05"]),
  "fo-leads": N(0, "checkpoint", "Library list", "Leads.", firmList, firmP(["Header says 'Sales', menu 'Sales'; elsewhere the area is 'Front office' (R2-04)", "Empty on the demo data (R2-08)", "Dates typed as mm/dd/yyyy (US) where the rest of the product writes '5 Dec 2026' (R2-04)"]), ["R2-02", "R2-04", "R2-05", "R2-08"]),
  "fo-pipeline": N(0, "checkpoint", "Board", "Prospects by stage.", firmList, firmP(["Empty on the demo data (R2-08)"]), ["R2-02", "R2-05", "R2-08"]),
  "fo-bookings": N(0, "checkpoint", "Calendar", "Bookings calendar.", firmList, firmP(["Empty on the demo data (R2-08)"]), ["R2-02", "R2-05", "R2-08"]),
  "fo-duplicates": N(0, "checkpoint", "Library list", "People to merge.", firmList, firmP([]), ["R2-02", "R2-05"]),
  "fo-set-booking-types": N(0, "checkpoint", "Form", "Booking types.", firmForm, firmP([]), ["R2-02", "R2-05"]),
  "fo-set-retainers": N(0, "checkpoint", "Form", "Retainer templates.", firmForm, firmP([]), ["R2-02", "R2-05"]),
  "fo-set-timings": N(0, "checkpoint", "Form", "Timings.", firmForm, firmP([]), ["R2-02", "R2-05"]),
  "fo-set-web-form": N(0, "checkpoint", "Form", "The website enquiry form.", firmForm, firmP(["2 filled buttons"]), ["R2-02", "R2-05"]),
  "money-invoices": N(0, "checkpoint", "Library list", "Invoices.", firmList, firmP(["Empty on the demo data (R2-08)"]), ["R2-02", "R2-05", "R2-08"]),
  "money-payments": N(0, "checkpoint", "Library list", "Payments.", firmList, firmP(["Empty on the demo data (R2-08)"]), ["R2-02", "R2-05", "R2-08"]),
  "money-trust": N(0, "checkpoint", "Notice", "Trust account.", [5, 3, 9, null, 6, 6, 4, 5, 6, 8, 8, 8, 4, 6], ["'Not available. This page is not available for your firm.' with no reason and no way on (the firm answered No to trust money on Invoices) (R2-09)"], ["R2-09"]),
  "money-to-move": N(0, "checkpoint", "Notice", "Money to move between accounts.", [5, 3, 9, null, 6, 6, 4, 5, 6, 8, 8, 8, 4, 6], ["Same bare 'Not available' (R2-09)"], ["R2-09"]),
  "money-exports": N(0, "checkpoint", "Form", "Exports for the accountant.", firmForm, firmP([]), ["R2-02", "R2-05"]),
  "money-getting-paid": N(0, "checkpoint", "Form", "Getting paid settings.", firmForm, firmP([]), ["R2-02", "R2-05"]),
  "pf-team": N(0, "checkpoint", "Library list", "The firm's people and roles.", [7, 7, 8, null, 7, 7, 6, 5, 6, 8, 7, 8, 7, 7], firmP(["'Last sign-in 12/5/2026, 7:50:29 AM' (US format) beside '5 Dec 2026' elsewhere; roles 'Case Officer' here, 'Case officer' elsewhere (R2-04)"]), ["R2-02", "R2-04", "R2-05"]),
  "pf-licences": N(0, "checkpoint", "Library list", "Licences of the firm's people.", firmList, firmP([]), ["R2-02", "R2-05"]),
  "pf-security": N(0, "checkpoint", "Form", "Firm security.", firmForm, firmP([]), ["R2-02", "R2-05"]),
  "pf-terms": N(0, "checkpoint", "Form", "Terms the firm accepted.", firmForm, firmP([]), ["R2-02", "R2-05"]),
  "pf-complaints": N(0, "checkpoint", "Library list", "Complaints register.", firmList, firmP([]), ["R2-02", "R2-05"]),
  "pf-firm-profile": N(0, "checkpoint", "Form", "Firm profile.", firmForm, firmP([]), ["R2-02", "R2-05"]),
  "pf-offices": N(0, "checkpoint", "Library list", "Offices.", firmList, firmP([]), ["R2-02", "R2-05"]),
  "pf-branding": N(0, "checkpoint", "Form with preview", "How clients see the firm.", [7, 7, 7, 7, 7, 7, 7, 5, 6, 8, 7, 8, 7, 7], firmP(["Good: a live preview beside the form (EXPERIENCE §2.4)"]), ["R2-02", "R2-05"]),
  "pf-custom-fields": N(0, "checkpoint", "Library list", "Custom fields.", firmList, firmP(["2 filled buttons"]), ["R2-02", "R2-05"]),
  "pf-templates": N(0, "checkpoint", "Library list", "Message templates.", firmList, firmP([]), ["R2-02", "R2-05"]),
  "pf-template": N(0, "checkpoint", "Form with preview", "One message template.", firmForm, firmP([]), ["R2-02", "R2-05"]),
  "pf-import": N(0, "checkpoint", "Library list", "Import records.", firmList, firmP(["2 filled buttons"]), ["R2-02", "R2-05"]),
  "pf-reports": N(0, "checkpoint", "Dashboard", "Reports: sales, cases, money.", [7, 6, 7, null, 7, 7, 7, 5, 6, 8, 7, 8, 7, 7], firmP(["Mostly empty tiles on the demo data (R2-08)"]), ["R2-02", "R2-05", "R2-08"]),
  "pf-support": N(0, "checkpoint", "Library list", "Help and support tickets.", [6, 7, 8, null, 7, 7, 5, 5, 6, 8, 7, 8, 7, 7], firmP(["Subtitle 'In Settings: Help & support. Ask us anything; we reply here.' reads like a developer's note (R2-01)"]), ["R2-01", "R2-02", "R2-05"]),
  "pf-activity-log": N(0, "checkpoint", "Library list", "Firm activity log.", [6, 6, 5, null, 7, 7, 6, 5, 7, 8, 7, 8, 7, 8], firmP(["1,297 words, 57 actions"]), ["R2-02", "R2-05"]),
  "pf-advanced": N(0, "checkpoint", "Form", "Two firm-wide switches.", [6, 6, 6, 7, 7, 7, 6, 5, 6, 8, 7, 8, 7, 6], firmP(["'In My account: Advanced. Two switches for your whole firm…'; '(Sample wording)' in a sentence (R2-01)"]), ["R2-01", "R2-02", "R2-05"]),
  "billing": N(0, "checkpoint", "Workspace", "Plan, seats and invoices.", [6, 6, 8, 6, 6, 6, 6, 5, 7, 8, 7, 8, 7, 5],
    ["'Plan changes need our billing provider, which is not set up on this server. Nothing was changed.' (R2-01)", "'Team (Sample) plan'; 6 type sizes"], ["R2-01", "R2-02", "R2-05"]),
  "pricing": N(0, "public", "Marketing page", "Plans and prices.", [6, 7, 8, null, 7, 7, 7, 5, 7, 8, 7, 8, null, 6], ["'Solo (Sample)', 'Plan names and prices are Sample.'; a plain template page, no product story (R2-01)", "Tab 'Pricing · Expat Ready' (spaced) (R2-04)"], ["R2-01", "R2-04"]),
  "sign-up": N(0, "public", "Form", "Start a free trial.", [6, 7, 8, 7, 7, 7, 7, 5, 4, 8, 7, 8, null, 5], ["Its three legal links (/legal/terms, /legal/privacy, /legal/data-processing) open 'Page not found' inside the Product Studio frame (R2-10, for qa)", "'14 days free (Sample)'; 'version sample-2026-11-15' (R2-01)"], ["R2-01", "R2-04", "R2-10"]),
  "legal-terms": N(0, "public", "Notice (error)", "The Terms of Service link from sign-up.", [3, 2, 9, null, 3, 5, 3, 3, 2, 8, 7, 8, null, 3], ["Opens the Studio's 'Page not found' with the simulated-people menu, 'Prototype · demo workspace' and 'Not production' (R2-10)"], ["R2-01", "R2-10"]),
  "book": N(0, "public", "Public page", "A visitor books a meeting with a firm.", [7, 8, 9, null, 7, 7, 7, 7, 7, 8, 8, 8, 7, 6], ["Clean, firm-branded; 'Free consultation (Sample)'"], ["R2-01"]),
  "book-type": N(0, "public", "Public page", "Pick a time.", [7, 8, 8, 7, 7, 7, 7, 7, 7, 8, 8, 8, 7, 6], ["Clean; 50 time buttons"], []),
  "staff-signin-card": N(0, "checkpoint", "Notice (sign-in)", "A firm page opened without a session.", [6, 7, 8, 7, 7, 7, 7, 5, 6, 8, 7, 8, null, 5], ["Email and password, then 'Local stand-in (Sample data only)' with a firm-key box below it (R2-01, R2-03)"], ["R2-01", "R2-03"]),
  "case-page--signed-in": N(0, "finished story", "Workspace (case)", "The case page as firm staff who are signed in.", [4, 4, 3, 5, 6, 5, 6, 4, 6, 7, 3, 4, 6, 6], ["8,703 words; 30 small targets at 375 px; notes box with a tall empty area; seven 'Other change' rows (UXF-05, R2-07)"], ["UXF-05", "R2-07"]),
  "cases-client-portal": N(0, "finished story", "Notice (permission)", "Client A opens 'their cases'.", [6, 5, 9, null, 6, 6, 5, 5, 5, 8, 8, 8, null, 6], ["Client A is told 'This page is for the firm's staff … Choose a firm person under Acting as'; the client also sees the staff role picker (R2-03)"], ["R2-03"]),
  "client-link--new": N(0, "checkpoint", "Notice (error)", "The client's link page without a token.", [6, 5, 9, null, 6, 6, 5, 6, 5, 8, 8, 8, null, 6], ["'Stand-in' chip above 'This link does not work' (R2-01)"], ["R2-01"]),
});
const conBuilt = [7, 7, 8, null, 7, 7, 7, 7, 7, 8, 7, 8, 8, 7], conSoon = [5, 3, 9, null, 7, 6, 5, 7, 7, 8, 8, 8, 3, 5];
for (const [id, p] of [["console-firms", "Firms: health, plan, usage"], ["console-support", "Every firm's tickets"], ["console-security", "Our security settings"], ["console-maintenance", "Maintenance mode"], ["console-privacy-requests", "Data requests to us"], ["console-privacy-breaches", "Breaches"], ["console-privacy-holds", "Legal holds"]])
  S[id] = N(0, "checkpoint", "Library list", p + " (our own staff).", conBuilt, ["Clean and consistent inside the console; 'Platform Owner (Sample)'"], []);
for (const id of ["console-staff", "console-banner", "console-integrations"])
  S[id] = N(0, "checkpoint", "Placeholder", "A console page planned, not built.", conSoon, ["In the menu, opens 'Coming soon. This page is not built yet.' (R2-11)"], ["R2-11"]);
for (const id of ["console-analytics", "console-templates"])
  S[id] = N(0, "checkpoint", "Placeholder (no key)", "A console page planned, not built; no one holds its key yet.", conSoon, ["Not in the menu; its address reads 'Your roles do not include the permission this page needs.' (no key seeded yet)"], ["R2-11"]);
// ---- First look: what a first-time viewer meets, in order (the founder showing a co-founder) ----
const FIRST = ["sign-in", "programs", "pathway-overview", "cases", "case-page--officer", "client-questionnaire", "client-question-page", "home", "pf-team", "pricing"];
// ---- Scoring (as round 1's scores.mjs) ----
const mean = (a, w) => { let n = 0, d = 0; a.forEach((v, i) => { if (v != null) { n += v * w[i]; d += w[i]; } }); return d ? n / d : null; };
const out = { round: 2, date: "2026-12-05", commit: process.env.COMMIT, dims: D, weights: W, screens: {} };
for (const [id, x] of Object.entries(S)) {
  const sc = {}; D.forEach((d, i) => (sc[d] = x.s[i] == null ? "n/a" : x.s[i])); const wm = mean(x.s, W); sc.weighted = wm == null ? "n/a" : +wm.toFixed(1);
  const was = r1.screens[id]?.scores?.weighted;
  out.screens[id] = { purpose: x.purpose ?? r1.screens[id]?.purpose ?? "", on_journey: !!x.j, new_since_round_1: !!x.isNew, carried_from_round_1: !!x.carried, pattern: x.pattern ?? r1.screens[id]?.pattern ?? "", data: x.data ?? r1.screens[id]?.data ?? "", round_1_weighted: was ?? null, scores: sc, problems: x.p, findings: x.f };
}
const group = (list) => { const per = D.map((_, i) => { const v = list.map((x) => x.s[i]).filter((v) => v != null); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; });
  return { screens: list.length, per_dimension: Object.fromEntries(D.map((d, i) => [d, per[i] == null ? "n/a" : +per[i].toFixed(1)])), weighted: +mean(per, W).toFixed(1), raw: mean(per, W) }; };
const js = Object.values(S).filter((x) => x.j), os = Object.values(S).filter((x) => !x.j && x.s.some((v) => v != null));
const oldOff = Object.entries(S).filter(([id, x]) => !x.j && !x.isNew && x.s.some((v) => v != null)).map(([, x]) => x);
const nw = Object.values(S).filter((x) => x.isNew);
out.journey = group(js); out.off_journey = group(os); out.off_journey_round_1_set = group(oldOff); out.new_screens = group(nw);
out.first_look = { path: FIRST, ...group(FIRST.map((id) => S[id])) };
out.product_weighted = +((out.journey.raw * 3 * js.length + out.off_journey.raw * os.length) / (3 * js.length + os.length)).toFixed(1);
out.product_weighted_round_1_set = +((out.journey.raw * 3 * js.length + out.off_journey_round_1_set.raw * oldOff.length) / (3 * js.length + oldOff.length)).toFixed(1);
for (const k of ["journey", "off_journey", "off_journey_round_1_set", "new_screens", "first_look"]) delete out[k].raw;
fs.writeFileSync(outFile, JSON.stringify(out, null, 1));
console.log("journey", out.journey.weighted, out.journey.per_dimension, "\noff", out.off_journey.weighted, "off(r1 set)", out.off_journey_round_1_set.weighted, "new", out.new_screens.weighted, "first look", out.first_look.weighted, "\nproduct", out.product_weighted, "product(r1 set)", out.product_weighted_round_1_set, "screens", Object.keys(S).length);
for (const [id, x] of Object.entries(out.screens)) if (x.on_journey || (x.round_1_weighted != null && x.round_1_weighted !== x.scores.weighted)) console.log(id, x.round_1_weighted, "->", x.scores.weighted, x.on_journey ? "J" : "");
