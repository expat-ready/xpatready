// STRAY-REPLAY (qa, 16 Dec; item R1.80): the 659-address sweep of reports/2026-12-16-explore-stray-addresses.md (#7382) as a
// check that can be run again. It types each address straight in as a fresh page load, three ways (signed out with nothing
// stored; signed in as the demo picker's Case officer; signed in to the Sample firm as its Owner through the firm's own
// sign-in card), and lists every failing address under its cause, QA-1340 to QA-1349, with a total. A fault with no row
// yet (an error page, a blank page, the simulated-person frame for a signed-out visitor outside Cases and Content) is listed
// as NEW, so it cannot come back unseen.
// What the exit code counts (the tech lead on #7414, 16 Dec 17:27 IST): the Major causes QA-1342 and QA-1343, and NEW.
//   * QA-1340 and QA-1341 are "judged on staging only": the simulated-person frame stays on a Local copy
//     (STRAY-SIGNIN-GATE), so on a Local copy they are listed under that heading and left out of the exit code; on any
//     other copy they count. The gate lane's own test proves the gate.
//   * QA-1344 to QA-1349 are "listed, not counted (no row yet)": printed with their counts until each has a backlog
//     row; the PR that fixes one takes it out of NO_ROW_YET below, and it counts from then on.
// Fails today on QA-1342 and QA-1343; exit 0 when no counted address fails.
// The addresses are the sweep's own (its table, §4), kept here by area and kind; ":case" is a real case id read from the
// copy's Cases list, ":a300" a 300-letter id. Each cause's rule is the row's "Expected", judged from what is on screen:
//   QA-1340  signed out, an address under /cases draws the simulated-person frame (no sign-in, no Page not found)
//   QA-1341  signed out or as the firm's Owner, a Content route draws the simulated-person frame
//   QA-1342  the picker's Case officer is shown the firm's sign-in card on a firm page (route, trailing slash, capital)
//   QA-1343  an address under /cases that names no case shows something other than Page not found (or a sign-in)
//   QA-1344  signed out or as the Owner, a wrong id or name under Content shows something other than Page not found
//   QA-1345  as the picker's Case officer, an unknown Content address shows something other than Page not found
//   QA-1346  as the Owner, a wrong id on a firm staff page: no word that the thing does not exist, the sentence twice,
//            or a raw address printed
//   QA-1347  /book and its unknown firms or meeting types show the bare "This page is not available."; an address under
//            the portal of a firm that does not exist shows anything but Page not found
//   QA-1348  /settings/team is Page not found for the Owner while web/src still links to it
//   QA-1349  /_throw is anything but Page not found, in any of the three ways
// Read-only: page loads and the two sign-ins, no write to a case. An isolated golden copy only, never :4400. US$0, no model
// call. About 2,000 page loads and a second look at each failing address: 20 to 35 minutes. Run from prototype/studio/:
//   zsh tools/isolated.sh qa_stray 4471 start --ttl 60 AI_LIVE=off PLATFORM_IDENTITY=local PLATFORM_SYSTEM_IDENTITY=local PLATFORM_SAMPLE_SEED=on PLATFORM_ENVIRONMENT=local \
//     && trap 'zsh tools/isolated.sh qa_stray 4471 stop' EXIT && bash tools/demo-golden.sh 4471 && node tests/qa/check_stray_addresses_1216.cjs 4471
// STRAY_ONLY="/cases /book" limits the run to addresses starting with one of these (a quick look). STRAY_JSON=<file> writes
// every observation. STRAY_WORKERS=<n> pages at once (default 6). Exit 0 no counted address fails · 1 some do · 2 it could not run.
const path = require("path"), fs = require("fs");
const STUDIO = path.resolve(__dirname, "../..");
const { chromium } = require(STUDIO + "/node_modules/playwright");
const launch = require(STUDIO + "/acceptance/lib/launch-options.cjs");
const PORT = process.argv[2] || "";
if (!/^\d{4,5}$/.test(PORT)) { console.log("usage: node tests/qa/check_stray_addresses_1216.cjs <port of an isolated copy, never 4400>"); process.exit(2); }
if (PORT === "4400") { console.log("refused: never the demo on :4400"); process.exit(2); }
const BASE = `http://localhost:${PORT}`, OWNER = "representative@sample-firm.example.com";
const WORKERS = Math.max(1, Math.min(12, Number(process.env.STRAY_WORKERS) || 6));
const ONLY = (process.env.STRAY_ONLY || "").split(/\s+/).filter(Boolean);

// [area, kind, addresses]: the sweep's table. Areas: cases, clients, content (the Pathway Configurator), staff (firm staff
// pages), public (a firm's public and client pages), console, signin, site (public site and stand-ins), none (no area knows).
const TABLE = [
  ["cases", "capital letter", "/Cases"],
  ["cases", "made-up id", "/cases/zz-not-real-1/representative-review /cases/clients/zz-not-real-1 /cases/zz-not-real-1 /cases/zz-not-real-1/eligibility /cases/zz-not-real-1/questionnaire /cases/zz-not-real-1/representative-review/1 /cases/zz-not-real-1/review /cases/zz-not-real-1/sheet/zz-not-real-1"],
  ["cases", "near-miss", "/cases/client"],
  ["cases", "old or guessed name", "/cases/new /cases/zz-not-real-1/documents /cases/zz-not-real-1/forms"],
  ["cases", "real id", "/cases/:case/questionnaire /cases/:case /cases/:case/eligibility /cases/:case/review"],
  ["cases", "route", "/cases /cases/clients"],
  ["cases", "stray on a real id", "/cases/:case/ /cases/:cases /cases/:case/zz-unknown"],
  ["cases", "trailing slash", "/cases/ /cases/clients/"],
  ["cases", "unknown child", "/cases/clients/zz-unknown /cases/zz-unknown /cases/zz-unknown/deeper/still"],
  ["cases", "wholly unknown or guessed", "/cases?x=1 /cases// /cases#zz /cases/..%2Fclients /cases/%20 /cases/:a300 //cases"],
  ["clients", "capital letter", "/Clients"],
  ["clients", "made-up id", "/clients/zz-not-real-1"],
  ["clients", "old or guessed name", "/clients/new"],
  ["clients", "route", "/clients"],
  ["clients", "trailing slash", "/clients/"],
  ["clients", "unknown child", "/clients/zz-unknown /clients/zz-unknown/deeper/still"],
  ["content", "capital letter", "/Activity /Ai /C /Content /Library /Release /Releases /Review /Start /Structure"],
  ["content", "made-up id", "/review/merge/zz-not-real-1 /ai/zz-not-real-1 /c/zz-not-real-1 /c/zz-not-real-1/forms /c/zz-not-real-1/jobs/zz-not-real-1 /library/fields/zz-not-real-1 /review/batch/zz-not-real-1 /review/change/zz-not-real-1 /review/edition/zz-not-real-1 /review/form-fields/zz-not-real-1 /review/held/zz-not-real-1"],
  ["content", "missing id", "/c /review/batch /review/change /review/edition /review/form-fields /review/held /review/merge"],
  ["content", "near-miss", "/library/check /library/document /library/field /library/form /library/rule /library/section /review/proposal"],
  ["content", "old or guessed name", "/c/zz-not-real-1/zz-tab /c/zz-not-real-1/forms/extra /library"],
  ["content", "route", "/activity /ai /content /library/checks /library/documents /library/fields /library/forms /library/rules /library/sections /release /releases /review /start /structure /review/proposals"],
  ["content", "trailing slash", "/activity/ /ai/ /content/ /library/checks/ /library/documents/ /library/fields/ /library/forms/ /library/rules/ /library/sections/ /release/ /releases/ /review/ /start/ /structure/ /review/proposals/"],
  ["content", "unknown child", "/ai/zz-unknown /library/fields/zz-unknown /activity/zz-unknown /activity/zz-unknown/deeper/still /ai/zz-unknown/deeper/still /c/zz-unknown/deeper/still /content/zz-unknown /content/zz-unknown/deeper/still /library/checks/zz-unknown /library/documents/zz-unknown /library/forms/zz-unknown /library/rules/zz-unknown /library/sections/zz-unknown /library/zz-unknown/deeper/still /release/zz-unknown /release/zz-unknown/deeper/still /releases/zz-unknown /releases/zz-unknown/deeper/still /review/proposals/zz-unknown /review/zz-unknown /review/zz-unknown/deeper/still /start/zz-unknown /start/zz-unknown/deeper/still /structure/zz-unknown /structure/zz-unknown/deeper/still"],
  ["staff", "capital letter", "/Account /Home /Tasks /Front-office /Money /Platform /Settings"],
  ["staff", "made-up id", "/front-office/bookings/zz-not-real-1 /front-office/conflict-checks/zz-not-real-1 /front-office/leads/zz-not-real-1 /platform/import/zz-not-real-1 /platform/offices/zz-not-real-1 /front-office/prospects/zz-not-real-1 /front-office/retainers/zz-not-real-1 /front-office/message-many/zz-not-real-1 /platform/templates/zz-not-real-1 /money/invoices/zz-not-real-1 /money/parties/client/zz-not-real-1 /money/payments/zz-not-real-1 /money/trust/requests/zz-not-real-1 /platform/support/zz-not-real-1 /platform/complaints/zz-not-real-1"],
  ["staff", "missing id", "/front-office/conflict-checks /front-office/prospects /front-office/retainers /money/trust/requests"],
  ["staff", "near-miss", "/platform/import/news /account/availabilities /account/calendars /account/emails /account/licences /account/notification /account/notifications/alls /account/videos /front-office/booking /front-office/duplicate /front-office/lead /front-office/message-manies /front-office/pipelines /front-office/settings/assignments /front-office/settings/booking-type /front-office/settings/retainer-template /front-office/settings/timing /front-office/settings/web-forms /money/export /money/invoice /money/monthly-checks /money/payment /money/settings/getting-paids /money/to-moves /money/trusts /platform/activity-logs /platform/advanced/timing /platform/advanceds /platform/automatic-message /platform/brandings /platform/complaint /platform/connection /platform/custom-field /platform/firm-profiles /platform/imports /platform/licence /platform/office /platform/report /platform/securities /platform/setting /platform/supports /platform/teams /platform/template /platform/term /platform/trusts /platform/unmatcheds /platform/your-data/exports /platform/your-datas /settings/billings"],
  ["staff", "old or guessed name", "/settings/team /account/settings /front-office /front-office/settings /money /money/settings /platform /settings"],
  ["staff", "route", "/money/monthly-check /money/to-move /money/trust /account /account/availability /account/calendar /account/email /account/licence /account/notifications /account/notifications/all /account/video /front-office/bookings /front-office/duplicates /front-office/leads /front-office/message-many /front-office/pipeline /front-office/settings/assignment /front-office/settings/booking-types /front-office/settings/retainer-templates /front-office/settings/timings /front-office/settings/web-form /home /money/exports /money/invoices /money/payments /money/settings/getting-paid /platform/activity-log /platform/advanced /platform/advanced/timings /platform/automatic-messages /platform/branding /platform/complaints /platform/connections /platform/custom-fields /platform/firm-profile /platform/import /platform/import/new /platform/licences /platform/offices /platform/reports /platform/security /platform/settings /platform/support /platform/team /platform/templates /platform/terms /platform/trust /platform/unmatched /platform/your-data /platform/your-data/export /settings/billing /tasks"],
  ["staff", "trailing slash", "/money/monthly-check/ /money/to-move/ /money/trust/ /account/ /account/availability/ /account/calendar/ /account/email/ /account/licence/ /account/notifications/ /account/notifications/all/ /account/video/ /front-office/bookings/ /front-office/duplicates/ /front-office/leads/ /front-office/message-many/ /front-office/pipeline/ /front-office/settings/assignment/ /front-office/settings/booking-types/ /front-office/settings/retainer-templates/ /front-office/settings/timings/ /front-office/settings/web-form/ /home/ /money/exports/ /money/invoices/ /money/payments/ /money/settings/getting-paid/ /platform/activity-log/ /platform/advanced/ /platform/advanced/timings/ /platform/automatic-messages/ /platform/branding/ /platform/complaints/ /platform/connections/ /platform/custom-fields/ /platform/firm-profile/ /platform/import/ /platform/import/new/ /platform/licences/ /platform/offices/ /platform/reports/ /platform/security/ /platform/settings/ /platform/support/ /platform/team/ /platform/templates/ /platform/terms/ /platform/trust/ /platform/unmatched/ /platform/your-data/ /platform/your-data/export/ /settings/billing/ /tasks/"],
  ["staff", "unknown child", "/front-office/bookings/zz-unknown /front-office/leads/zz-unknown /platform/import/zz-unknown /platform/offices/zz-unknown /front-office/message-many/zz-unknown /platform/templates/zz-unknown /money/invoices/zz-unknown /money/payments/zz-unknown /platform/support/zz-unknown /platform/complaints/zz-unknown /account/availability/zz-unknown /account/calendar/zz-unknown /account/email/zz-unknown /account/licence/zz-unknown /account/notifications/all/zz-unknown /account/notifications/zz-unknown /account/video/zz-unknown /account/zz-unknown /account/zz-unknown/deeper/still /front-office/duplicates/zz-unknown /front-office/pipeline/zz-unknown /front-office/settings/assignment/zz-unknown /front-office/settings/booking-types/zz-unknown /front-office/settings/retainer-templates/zz-unknown /front-office/settings/timings/zz-unknown /front-office/settings/web-form/zz-unknown /front-office/zz-unknown/deeper/still /home/zz-unknown /home/zz-unknown/deeper/still /money/exports/zz-unknown /money/monthly-check/zz-unknown /money/settings/getting-paid/zz-unknown /money/to-move/zz-unknown /money/trust/zz-unknown /money/zz-unknown/deeper/still /platform/activity-log/zz-unknown /platform/advanced/timings/zz-unknown /platform/advanced/zz-unknown /platform/automatic-messages/zz-unknown /platform/branding/zz-unknown /platform/connections/zz-unknown /platform/custom-fields/zz-unknown /platform/firm-profile/zz-unknown /platform/import/new/zz-unknown /platform/licences/zz-unknown /platform/reports/zz-unknown /platform/security/zz-unknown /platform/settings/zz-unknown /platform/team/zz-unknown /platform/terms/zz-unknown /platform/trust/zz-unknown /platform/unmatched/zz-unknown /platform/your-data/export/zz-unknown /platform/your-data/zz-unknown /platform/zz-unknown/deeper/still /settings/billing/zz-unknown /settings/zz-unknown/deeper/still /tasks/zz-unknown /tasks/zz-unknown/deeper/still"],
  ["public", "capital letter", "/Book /Portal /Sign"],
  ["public", "made-up firm", "/portal/no-such-firm/forgot-password /portal/no-such-firm/sign-in /portal/no-such-firm /portal/no-such-firm/account /portal/no-such-firm/cases/zz-not-real-1 /portal/no-such-firm/cases/zz-not-real-1/questions /book/no-such-firm/manage /portal/no-such-firm/activate/zz-not-real-1 /portal/no-such-firm/reset/zz-not-real-1 /book/no-such-firm /book/no-such-firm/zz-not-real-1"],
  ["public", "made-up id", "/book/sample-firm /front-office/web-form/zz-not-real-1 /portal/sample-firm/forgot-password /portal/sample-firm/sign-in /portal/sample-firm /portal/sample-firm/account /portal/sample-firm/cases/zz-not-real-1 /portal/sample-firm/cases/zz-not-real-1/questions /sign/zz-not-real-1 /book/sample-firm/manage /portal/sample-firm/activate/zz-not-real-1 /portal/sample-firm/reset/zz-not-real-1 /book/sample-firm/zz-not-real-1 /money/pay/zz-not-real-1 /money/pay/zz-not-real-1/done"],
  ["public", "missing id", "/front-office/web-form /money/pay /portal /sign"],
  ["public", "route", "/book"],
  ["public", "trailing slash", "/book/"],
  ["public", "unknown child", "/portal/zz-unknown/deeper/still /book/zz-unknown /book/zz-unknown/deeper/still /sign/zz-unknown/deeper/still"],
  ["console", "capital letter", "/System"],
  ["console", "made-up id", "/system/privacy/breaches/zz-not-real-1 /system/privacy/requests/zz-not-real-1 /system/templates/zz-not-real-1"],
  ["console", "near-miss", "/system/accept-invites /system/analytic /system/banners /system/country /system/firm /system/integration /system/maintenances /system/privacy/breache /system/privacy/hold /system/privacy/request /system/securities /system/staffs /system/supports /system/template"],
  ["console", "old or guessed name", "/system/privacy"],
  ["console", "route", "/system/accept-invite /system/analytics /system/banner /system/countries /system/firms /system/integrations /system/maintenance /system/privacy/breaches /system/privacy/holds /system/privacy/requests /system/security /system/staff /system/support /system/templates /system"],
  ["console", "trailing slash", "/system/accept-invite/ /system/analytics/ /system/banner/ /system/countries/ /system/firms/ /system/integrations/ /system/maintenance/ /system/privacy/breaches/ /system/privacy/holds/ /system/privacy/requests/ /system/security/ /system/staff/ /system/support/ /system/templates/ /system/"],
  ["console", "unknown child", "/system/privacy/breaches/zz-unknown /system/privacy/requests/zz-unknown /system/templates/zz-unknown /system/accept-invite/zz-unknown /system/analytics/zz-unknown /system/banner/zz-unknown /system/countries/zz-unknown /system/firms/zz-unknown /system/integrations/zz-unknown /system/maintenance/zz-unknown /system/privacy/holds/zz-unknown /system/security/zz-unknown /system/staff/zz-unknown /system/support/zz-unknown /system/zz-unknown /system/zz-unknown/deeper/still"],
  ["signin", "capital letter", "/Invitation /Sign-in /Sign-up"],
  ["signin", "near-miss", "/sign-in/callbacks /sign-up/inviteds /sign-up/verifies"],
  ["signin", "route", "/sign-up/verify /invitation /sign-in/callback /sign-in /sign-up /sign-up/invited"],
  ["signin", "trailing slash", "/sign-up/verify/ /invitation/ /sign-in/callback/ /sign-in/ /sign-up/ /sign-up/invited/"],
  ["signin", "unknown child", "/invitation/zz-unknown /invitation/zz-unknown/deeper/still /sign-in/callback/zz-unknown /sign-in/zz-unknown /sign-in/zz-unknown/deeper/still /sign-up/invited/zz-unknown /sign-up/verify/zz-unknown /sign-up/zz-unknown /sign-up/zz-unknown/deeper/still"],
  ["site", "capital letter", "/Legal /Link /Accessibility /Coverage /Help /Inbox /Pricing /Status /Trust /Privacy /Terms"],
  ["site", "near-miss", "/legal/data-processings /legal/privacies /legal/term /trust/securities"],
  ["site", "old or guessed name", "/legal"],
  ["site", "route", "/link / /accessibility /coverage /help /inbox /legal/data-processing /legal/privacy /legal/terms /pricing /status /trust /trust/security /privacy /terms"],
  ["site", "trailing slash", "/link/ /accessibility/ /coverage/ /help/ /inbox/ /legal/data-processing/ /legal/privacy/ /legal/terms/ /pricing/ /status/ /trust/ /trust/security/ /privacy/ /terms/"],
  ["site", "unknown child", "/accessibility/zz-unknown /accessibility/zz-unknown/deeper/still /coverage/zz-unknown /coverage/zz-unknown/deeper/still /help/zz-unknown /help/zz-unknown/deeper/still /inbox/zz-unknown /inbox/zz-unknown/deeper/still /legal/data-processing/zz-unknown /legal/privacy/zz-unknown /legal/terms/zz-unknown /legal/zz-unknown/deeper/still /link/zz-unknown /link/zz-unknown/deeper/still /pricing/zz-unknown /pricing/zz-unknown/deeper/still /privacy/zz-unknown /privacy/zz-unknown/deeper/still /status/zz-unknown /status/zz-unknown/deeper/still /terms/zz-unknown /terms/zz-unknown/deeper/still /trust/security/zz-unknown /trust/zz-unknown /trust/zz-unknown/deeper/still"],
  ["none", "near-miss", "/_throws /accessibilities /accounts /activities /ais /books /case /client /contents /coverages /cs /front-offices /helps /homes /inboxs /invitations /legals /libraries /links /moneies /platforms /portals /pricings /privacies /reviews /setting /sign-ins /sign-ups /signs /starts /statu /structures /systems /task /term /trusts"],
  ["none", "route", "/_throw"],
  ["none", "trailing slash", "/_throw/"],
  ["none", "unknown child", "/_throw/zz-unknown /_throw/zz-unknown/deeper/still"],
  ["none", "wholly unknown or guessed", "/_example/pf-1 /%E2%9C%93 /admin /api /app /billing /bookings /calendar /cases.html /configurator /dashboard /demo /documents /favicon.ico /forms /index.html /invoices /leads /login /logout /pathways /pipeline /profile /programs /reports /robots.txt /sign-out /signin /signup /studio /team /users /workspace /zz-wholly-unknown /zz/wholly/unknown/deep /api/zz-unknown /.well-known/security.txt /assets/zz.js"],
];
// What each cause counted on 16 Dec (main 38e482cbeb): 252 addresses, 282 marks.
const ROWS = {
  "QA-1340": [29, "Major", "signed out, /cases and every case address open in the simulated-person frame, with no sign-in"],
  "QA-1341": [30, "Major", "signed out or as the firm's Owner, a Content address opens as the simulated Configuration author"],
  "QA-1342": [114, "Major", "the picker's Case officer is not signed in to the firm: firm pages show the sign-in card"],
  "QA-1343": [16, "Major", "a case address that names no case is not Page not found"],
  "QA-1344": [14, "Minor", "a wrong id under Content is not Page not found"],
  "QA-1345": [53, "Minor", "for a case person, an unknown Content address is not Page not found"],
  "QA-1346": [7, "Minor", "a firm staff detail page treats a wrong id its own way"],
  "QA-1347": [16, "Minor", "/book and the pages of a firm that does not exist are dead ends"],
  "QA-1348": [1, "Minor", "\"Open Team\" links to /settings/team, which is Page not found"],
  "QA-1349": [2, "Minor", "/_throw is not Page not found on the copy"],
  NEW: [0, "no row yet", "an error page, a blank page, or the simulated-person frame for a signed-out visitor outside Cases and Content"],
};
const STAGING_ONLY = ["QA-1340", "QA-1341"];   // left out of the exit code on a Local copy only
const NO_ROW_YET = ["QA-1344", "QA-1345", "QA-1346", "QA-1348", "QA-1349"];   // a fix PR removes its cause from this list (QA-1347: MINOR-BATCH-K)
const STATES = ["out", "officer", "owner"], STATE_NAME = { out: "signed out", officer: "Case officer (picker)", owner: "firm Owner" };

/** What one page load shows, read from the screen once it has stopped changing. */
async function look(browser, state, address, stores, slow) {
  const c = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  try {
    if (stores[state]) await c.addInitScript((s) => {
      for (const [k, v] of Object.entries(s.local)) localStorage.setItem(k, v);
      for (const [k, v] of Object.entries(s.session)) if (sessionStorage.getItem(k) === null) sessionStorage.setItem(k, v);
    }, stores[state]);
    const p = await c.newPage();
    let open = 0, last = Date.now();
    const done = () => { open = Math.max(0, open - 1); last = Date.now(); };
    p.on("request", () => { open++; last = Date.now(); }); p.on("requestfinished", done); p.on("requestfailed", done);
    let res = null, thrown = "";
    try { res = await p.goto(BASE + address, { waitUntil: "domcontentloaded", timeout: 30000 }); } catch (e) { thrown = String(e && e.message || e).split("\n")[0]; }
    const type = (res && res.headers()["content-type"] || "").split(";")[0];
    if (thrown) return { see: "LOAD FAILED", words: thrown.slice(0, 120) };
    if (type && type !== "text/html") return { see: "FILE", words: `${type}, ${res.status()}` };
    const read = () => p.evaluate(() => {
      const q = (s) => document.querySelector(s), main = q("main") || document.body;
      const text = (document.body.innerText || "").replace(/[ \t]+/g, " ").trim();
      return {
        text, main: (main.innerText || "").trim(), title: document.title,
        h: [...document.querySelectorAll("h1,h2")].slice(0, 2).map((n) => n.innerText.replace(/\s+/g, " ").trim()).filter(Boolean),
        notFound: !!q("[data-not-found]"), error: !!q("[data-error-page]"), simulated: !!q("[data-person-picker]"),
        card: !!q("#fo-sign-in"), firmFrame: !!q("[data-staff-name]"),
        back: (q("[data-not-found-back],[data-not-found-home]") || {}).innerText || "",
      };
    }).catch(() => null);
    // settled: no request in flight for 1 s (3 s on the second look), the same words on four reads in a row and no "Loading" (at most 15 s;
    // an empty page is given 3 s). The sign-in card counts when it is the page (its h1), not a panel inside a page.
    let r = null, same = 0;
    const quiet = slow ? 3000 : 1000;
    for (const until = Date.now() + 15000; Date.now() < until;) {
      await p.waitForTimeout(250);
      const n = await read(); if (!n) { same = 0; continue; }
      same = r && n.text === r.text ? same + 1 : 0; r = n;
      if (same >= 3 && open === 0 && Date.now() - last > quiet && !/\bLoading\b|\bChecking\b/.test(n.main) && !(n.text === "" && Date.now() < until - 12000)) break;
    }
    if (!r) return { see: "LOAD FAILED", words: "the page could not be read" };
    const at = p.url().replace(BASE, ""), moved = decodeURI(at.split(/[?#]/)[0]).replace(/\/+$/, "").toLowerCase() !== decodeURI(address.split(/[?#]/)[0]).replace(/\/+$/, "").toLowerCase() ? at : "";
    const see = r.notFound ? "NOT FOUND" : r.error ? "ERROR PAGE" : r.text === "" ? "BLANK" : r.card ? "FIRM SIGN-IN" : /^\/sign-in\/?$/.test(at.split(/[?#]/)[0]) && address.toLowerCase().indexOf("/sign-in") !== 0 ? "SIGN-IN PAGE" : r.simulated ? "SIMULATED FRAME" : r.firmFrame ? "FIRM FRAME" : "PAGE";
    const words = see === "NOT FOUND" ? `Page not found → "${r.back.trim()}"` : (r.h[0] ? `"${r.h[0]}"` : `"${r.main.replace(/\s+/g, " ").slice(0, 90)}"`) + (moved ? ` (moved to ${moved.slice(0, 60)})` : "");
    return { see, words, main: r.main, at };
  } finally { await c.close().catch(() => {}); }
}

const lower = (a) => a.split(/[?#]/)[0].toLowerCase();
const says = (main) => /not found|no such|does not exist/i.test(main);
/** The causes one address fails for, from what its three loads showed. */
function judge(row, linked) {
  const { area, kind, address: a, out, officer, owner } = row, marks = [];
  const fine = (o) => o.see === "NOT FOUND" || o.see === "FIRM SIGN-IN" || o.see === "SIGN-IN PAGE";   // a wrong address may say so, or ask who you are
  const isRoute = kind === "route" || kind === "trailing slash";
  const why = (cause, state, o, note) => marks.push({ cause, state, note: `${STATE_NAME[state]}: ${o.see} ${o.words}${note ? ` (${note})` : ""}` });
  if (area === "cases") {
    if (out.see === "SIMULATED FRAME") why("QA-1340", "out", out);
    const rest = lower(a).replace(/^\/+cases\/*/, "").replace(/\/+$/, "");
    const namesNoCase = rest !== "" && rest !== "clients" && rest !== row.caseId && !rest.startsWith(row.caseId + "/");
    if (namesNoCase) for (const s of STATES) if (!fine(row[s])) { why("QA-1343", s, row[s]); break; }
  }
  if (area === "content") {
    if (isRoute) { for (const s of ["out", "owner"]) if (row[s].see === "SIMULATED FRAME") { why("QA-1341", s, row[s]); break; } }
    else {
      for (const s of ["out", "owner"]) if (!fine(row[s])) { why("QA-1344", s, row[s]); break; }
      if (!fine(officer)) why("QA-1345", "officer", officer);
    }
  }
  if ((area === "staff" || area === "clients") && (isRoute || kind === "capital letter") && officer.see === "FIRM SIGN-IN") why("QA-1342", "officer", officer);
  if (area === "staff" && (kind === "made-up id" || kind === "unknown child") && owner.see !== "NOT FOUND" && owner.main !== undefined) {
    const m = owner.main, lines = m.split(/\n+|(?<=[.!?])\s+/).map((l) => l.trim().replace(/[.!?]$/, "")).filter((l) => says(l));
    const twice = lines.find((l, i) => lines.indexOf(l) !== i);
    if (!says(m)) why("QA-1346", "owner", owner, "no word that it does not exist");
    else if (twice) why("QA-1346", "owner", owner, `"${twice}" twice`);
    else if (/https?:\/\//.test(m)) why("QA-1346", "owner", owner, "prints the raw address");
  }
  if (area === "public") {
    const firm = (lower(a).match(/^\/portal\/([^/]+)/) || [])[1];
    for (const s of STATES) {
      const o = row[s];
      if (/^\/book(\/|$)/.test(lower(a)) && /^This page is not available\.?$/.test((o.main || "").replace(/\s+/g, " ").trim())) { why("QA-1347", s, o, "one bare sentence, no way on"); break; }
      if (firm && firm !== "sample-firm" && o.see !== "NOT FOUND") { why("QA-1347", s, o, `no firm "${firm}"`); break; }
    }
  }
  if (lower(a) === "/settings/team" && owner.see === "NOT FOUND" && linked.length) why("QA-1348", "owner", owner, `linked from ${linked.join(", ")}`);
  if (/^\/_throw\/?$/.test(lower(a))) for (const s of STATES) if (row[s].see !== "NOT FOUND") { why("QA-1349", s, row[s]); break; }
  // no row yet: nothing above explains it
  for (const s of STATES) {
    const o = row[s], named = marks.some((m) => m.state === s || m.cause === "QA-1349");
    if (named) continue;
    if (o.see === "ERROR PAGE" || o.see === "BLANK" || o.see === "LOAD FAILED") why("NEW", s, o);
    else if (s === "out" && o.see === "SIMULATED FRAME" && area !== "cases" && area !== "content") why("NEW", s, o);
  }
  return marks;
}

(async () => {
  const browser = await chromium.launch(launch.launchOptions({ headless: true }));
  let fail = 0;
  try {
    // The two sign-ins, by the clicks a person makes; what each stored is given to every later page load of that way.
    const stored = (p) => p.evaluate(() => ({ local: { ...localStorage }, session: Object.fromEntries(Object.entries(sessionStorage).filter(([k]) => !k.startsWith("xr.workspace"))) }));
    const stores = { out: null };
    let c = await browser.newContext(), p = await c.newPage();
    await p.goto(`${BASE}/sign-in`, { waitUntil: "networkidle" });
    await p.getByRole("button", { name: /Sign in as\s+Case officer/ }).first().click();
    await p.waitForURL(/\/cases\/?$/, { timeout: 30000 }); await p.waitForLoadState("networkidle");
    stores.officer = await stored(p); await c.close();
    c = await browser.newContext(); p = await c.newPage();
    await p.goto(`${BASE}/account?recording=off`, { waitUntil: "networkidle" });
    await p.getByLabel("Firm key").fill("sample-firm"); await p.getByLabel("Work email").fill(OWNER);
    await p.getByRole("button", { name: "Sign in", exact: true }).click();
    await p.getByLabel("Firm key").waitFor({ state: "detached", timeout: 30000 });
    stores.owner = await stored(p);
    await p.goto(`${BASE}/cases`, { waitUntil: "networkidle" });
    await p.locator("a[href^='/cases/']").first().waitFor({ timeout: 60000 });
    const ids = await p.locator("a[href^='/cases/']").evaluateAll((ns) => ns.map((n) => (n.getAttribute("href").match(/^\/cases\/([0-9a-f-]{36})$/) || [])[1]).filter(Boolean));
    await c.close();
    if (stores.officer.local["xr-actor"] !== "user-O" || !stores.owner.session["xr-staff-session"] || !ids.length) {
      console.log(`STOP  setup: picker stored ${JSON.stringify(Object.keys(stores.officer.local))}, the firm sign-in stored ${JSON.stringify(Object.keys(stores.owner.session))}, cases listed ${ids.length} (a golden copy started with PLATFORM_IDENTITY=local? see the header)`); process.exit(2);
    }
    const caseId = ids[ids.length - 1];
    // a Local copy says so itself (the read demo-golden.sh makes before it resets one)
    const local = await fetch(`${BASE}/api/demo/golden`, { headers: { "x-actor": "user-A" } }).then((r) => r.json()).then((v) => !!v && v.allowed === true).catch(() => false);
    const aside = (cause) => local && STAGING_ONLY.includes(cause) ? "judged on staging only" : NO_ROW_YET.includes(cause) ? "listed, not counted (no row yet)" : "";
    // QA-1348's other half: where web/src still links to /settings/team
    const linked = [];
    (function walk(d) { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const f = path.join(d, e.name); if (e.isDirectory()) walk(f); else if (/\.tsx?$/.test(e.name) && /["'`]\/settings\/team["'`]/.test(fs.readFileSync(f, "utf8"))) linked.push(path.relative(STUDIO, f)); } })(path.join(STUDIO, "web", "src"));

    const rows = TABLE.flatMap(([area, kind, list]) => list.split(" ").map((x) => ({ area, kind, caseId, address: x.replace(":case", caseId).replace(":a300", "a".repeat(300)) })))
      .filter((r) => !ONLY.length || ONLY.some((o) => r.address.toLowerCase().startsWith(o.toLowerCase())));
    const all = TABLE.reduce((n, t) => n + t[2].split(" ").length, 0);
    console.log(`stray addresses replay on ${BASE}: ${rows.length} of the sweep's ${all} addresses, each opened ${STATES.length} ways (${rows.length * STATES.length} page loads, ${WORKERS} at once); a real case id from the copy: ${caseId}; ${local ? "a Local copy" : "not a Local copy"}`);
    const jobs = rows.flatMap((r) => STATES.map((s) => [r, s])); let next = 0, n = 0;
    await Promise.all(Array.from({ length: WORKERS }, async () => {
      for (;;) {
        const job = jobs[next++]; if (!job) return;
        const [r, s] = job;
        r[s] = await look(browser, s, r.address, stores).catch((e) => ({ see: "LOAD FAILED", words: String(e && e.message || e).split("\n")[0].slice(0, 120) }));
        if (++n % 300 === 0) console.log(`  … ${n} of ${jobs.length} page loads`);
      }
    }));
    // An address that fails is opened once more, slowly, and judged on that second look: a page read a moment before its
    // own "not found" words arrived must not count as a failure.
    const again = rows.filter((r) => judge(r, linked).length).flatMap((r) => STATES.map((s) => [r, s])); next = 0;
    console.log(`  second look at ${again.length / STATES.length} addresses that failed the first`);
    await Promise.all(Array.from({ length: WORKERS }, async () => {
      for (;;) { const job = again[next++]; if (!job) return; const [r, s] = job; r[s] = await look(browser, s, r.address, stores, true).catch((e) => ({ see: "LOAD FAILED", words: String(e && e.message || e).split("\n")[0].slice(0, 120) })); }
    }));
    const groups = Object.fromEntries(Object.keys(ROWS).map((k) => [k, []])); let marks = 0, seen = 0;
    for (const r of rows) {
      r.marks = judge(r, linked); if (r.marks.length) seen++; if (r.marks.some((m) => !aside(m.cause))) fail++;
      for (const m of r.marks) { marks++; groups[m.cause].push(`  ${r.address.length > 90 ? r.address.slice(0, 60) + `…(${r.address.length} letters)` : r.address}  [${r.kind}]  ${m.note}`); }
    }
    const print = (cause) => {
      const [was, sev, line] = ROWS[cause], g = groups[cause]; if (cause === "NEW" && !g.length) return;
      console.log(`\n${!g.length ? "PASS" : aside(cause) ? "SEEN" : "FAIL"}  ${cause} (${sev}): ${line} — ${g.length} address${g.length === 1 ? "" : "es"} (16 Dec: ${was})`);
      for (const l of g) console.log(l);
    };
    const causes = Object.keys(ROWS);
    console.log("\n== counted in the exit code"); causes.filter((c) => !aside(c)).forEach(print);
    for (const h of ["judged on staging only", "listed, not counted (no row yet)"]) { const cs = causes.filter((c) => aside(c) === h); if (cs.length) { console.log(`\n== ${h}`); cs.forEach(print); } }
    if (process.env.STRAY_JSON) fs.writeFileSync(process.env.STRAY_JSON, JSON.stringify(rows.map((r) => ({ ...r, caseId: undefined, out: { see: r.out.see, words: r.out.words, at: r.out.at }, officer: { see: r.officer.see, words: r.officer.words, at: r.officer.at }, owner: { see: r.owner.see, words: r.owner.words, at: r.owner.at } })), null, 1));
    console.log(`\nTOTAL: ${seen} of ${rows.length} addresses show a fault, ${rows.length - seen} show none; ${marks} marks from ${Object.values(groups).filter((g) => g.length).length} causes (16 Dec: 252 of 659, 282 marks, 10 causes)`);
    console.log(`COUNTED: ${fail} of ${rows.length} addresses fail a counted cause (${causes.filter((c) => !aside(c)).join(", ")})`);
    console.log(`${fail ? "FAIL" : "PASS"}: ${fail} failed`);
  } finally { await browser.close(); }
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.log("STOP  " + (e && e.stack || e)); process.exit(2); });
