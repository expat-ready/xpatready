// MAIL-LOOK (founder's ask, 19 Dec, through Lead 21): our own invitation, set-password and sign-up verification emails
// look finished: a proper button whose address is the link shown under it as a small fallback, the firm's logo when set,
// one product name ("ExpatReady", one word: P-926, the founder 19 Dec P-1123). Each rule has a pass and a fail. No server, no model call, US$0:
//   L1 the layout: an email with an action draws one button (its href = the fallback link's href and words); without one,
//      no button, no fallback, and every line of the words is in the body (a firm email without a button is unchanged).
//   L2 the logo: drawn when the brand has one, absent when not.
//   L3 escaping: a firm name, a label and a link with HTML in them are text, never markup (L7: no button for a non-http link); MailAction refuses a
//      label or a link on two lines.
//   L4 the HTML body leaves out the link's own line (the plain-text part keeps it); a long sentence keeps its words.
//   L5 the four emails: sign-up verification (local and Cognito), the Owner invitation and the team invitation (same words
//      and button), the set-password email, our own staff's invite: subject and words say "ExpatReady", never
//      "Expat Ready"; each carries its button with the very link the words carry; the verification code stays in the words.
//   L6 pictures at 390 and 600 px of each email (product/screens/MAIL-LOOK/design/after/).
// Run from prototype/: tsx --tsconfig studio/api/tsconfig.json studio/tests/check_mail_look.ts
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium } from "playwright";
import launchLib from "../acceptance/lib/launch-options.cjs";
import { fakeMail } from "../ports/mail.ts";
import { MailAction, PLATFORM_ACCOUNT_NAME, PLATFORM_BRAND_NAME } from "../ports/messages.ts";
import { PASSWORD_KEPT } from "../api/src/platform/firms/signup.ts";
import { BROKEN_MAIL } from "../api/src/front-office/calendar/health.job.ts";
import { emailLayout } from "../api/src/platform/messages/layout/email-layout.ts";
import { bodyWithoutLink } from "../api/src/platform/messages/layout/link-text.ts";
import { NEUTRAL_COLOUR } from "../api/src/platform/branding/branding.ts";
import { LocalSignUp } from "../api/src/platform/firms/signup-identity.ts";
import { CognitoSignUp } from "../api/src/platform/firms/cognito-signup.ts";
import { setPasswordMail } from "../api/src/platform/identity/session/first-owner.ts";

let pass = 0, fail = 0;
const ok = (label: string, cond: boolean, info?: unknown) => { if (cond) { pass++; console.log(`PASS  ${label}`); } else { fail++; console.log(`FAIL  ${label}  ${JSON.stringify(info ?? "").slice(0, 400)}`); } };
const STUDIO = join(import.meta.dirname, "..");
const SHOTS = join(STUDIO, "..", "..", "product", "screens", "MAIL-LOOK", "design", "after");
const count = (s: string, needle: string) => s.split(needle).length - 1;
const attr = (html: string, marker: string) => new RegExp(`<a[^>]*${marker}[^>]*href="([^"]*)"|<a[^>]*href="([^"]*)"[^>]*${marker}`).exec(html)?.slice(1).find(Boolean) ?? null;
// &amp; last, so "&amp;lt;" stays "&lt;" (no double unescape; CodeQL on #7896).
const unescape = (s: string) => s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#x27;/g, "'").replace(/&amp;/g, "&");
const visible = (html: string) => unescape(html.replace(/<head>[\s\S]*?<\/head>/, "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " "));

const firm = { name: "Sample Northwind Immigration", colour: "#1f4e79", footer: "12 Sample Street, Toronto ON\nLicence text (Sample)", logoUrl: null };
const URL1 = "https://app.example.com/invitation#t=AbCdEfGhIjKlMnOpQrStUvWxYz0123456789_-abcde";
const words = { subject: "You are invited to join Sample Northwind Immigration", text: `Hello Sample Person,\n\nYou are invited to join Sample Northwind Immigration on ExpatReady.\nOpen your invitation: ${URL1}\nIt works for 72 hours. If you did not expect this, ignore this email.` };

// ------------------------------------------------------------------------------------------- L1
const withBtn = await emailLayout(firm, { ...words, action: { label: "Open your invitation", url: URL1 } });
const btnHref = attr(withBtn, "data-mail-action"), fbHref = attr(withBtn, "data-mail-fallback");
const fbText = /data-mail-fallback[^>]*>([^<]*)</.exec(withBtn)?.[1] ?? "";
ok("MAIL-LOOK L1 pass: an email with an action draws one button whose address equals the fallback link (its href and its words)",
  count(withBtn, "data-mail-action") === 1 && unescape(btnHref ?? "") === URL1 && unescape(fbHref ?? "") === URL1 && unescape(fbText) === URL1, { btnHref, fbHref, fbText });
ok("MAIL-LOOK L1 pass: the button reads the label, in the brand colour with white words; the fallback is small and muted",
  /data-mail-action[^>]*>[\s\S]*?Open your invitation/.test(withBtn) && withBtn.includes("background-color:#1f4e79") && /If the button does not work, copy this link into your browser/.test(withBtn));
const noBtn = await emailLayout(firm, words);
ok("MAIL-LOOK L1 fail: without an action there is no button and no fallback line, and every line of the words is in the body (as before)",
  !noBtn.includes("data-mail-action") && !noBtn.includes("data-mail-fallback") && !noBtn.includes("If the button does not work") && words.text.split("\n").filter(Boolean).every((l) => visible(noBtn).includes(l)));
ok("MAIL-LOOK L1 fail: a caller's own HTML is placed as given; an action beside it draws no button", !(await emailLayout(firm, { ...words, html: "<p>Sample</p>", action: { label: "Go", url: URL1 } })).includes("data-mail-action"));

// ------------------------------------------------------------------------------------------- L2
const logo = await emailLayout({ ...firm, logoUrl: "https://app.example.com/brand/sample-firm/logo.png", logoWidth: 96, logoHeight: 48 }, { ...words, action: { label: "Open your invitation", url: URL1 } });
ok("MAIL-LOOK L2 pass: with a logo, the header draws it (its link, its size, the firm's name as its text)", /<img[^>]*src="https:\/\/app\.example\.com\/brand\/sample-firm\/logo\.png"[^>]*>/.test(logo) && /<img[^>]*width="96"/.test(logo) && /<img[^>]*alt="Sample Northwind Immigration"/.test(logo));
ok("MAIL-LOOK L2 fail: without a logo, no image at all; the firm's name is the header", !/<img/.test(withBtn) && visible(withBtn).includes("Sample Northwind Immigration"));

// ------------------------------------------------------------------------------------------- L3
const evil = "Sample <b>Bold</b> & \"Co\" <script>alert(1)</script>";
const esc = await emailLayout({ ...firm, name: evil }, { subject: `Join ${evil}`, text: `You are invited to join ${evil} on ExpatReady.\nOpen your invitation: ${URL1}`, action: { label: "Open <i>it</i>", url: `${URL1}&x="><b>` } });
ok("MAIL-LOOK L3 pass: a firm name with HTML is shown as text (escaped), never as markup", esc.includes("&lt;b&gt;Bold&lt;/b&gt;") && !esc.includes("<b>Bold") && !esc.includes("<script>alert") && visible(esc).includes(evil));
ok("MAIL-LOOK L3 pass: a label and a link with HTML in them stay text and attribute values", !esc.includes("<i>it</i>") && esc.includes("Open &lt;i&gt;it&lt;/i&gt;") && !/href="[^"]*"><b>/.test(esc));
ok("MAIL-LOOK L3 fail: MailAction refuses a label on two lines, an empty label and a link on two lines",
  !MailAction.safeParse({ label: "Go\nnow", url: URL1 }).success && !MailAction.safeParse({ label: " ", url: URL1 }).success && !MailAction.safeParse({ label: "Go", url: `${URL1}\nx` }).success && MailAction.safeParse({ label: "Go", url: URL1 }).success);
{ // L7 (round 1 suites): a link that is no absolute http(s) address never stops the email and never becomes a button
  const js = await emailLayout(firm, { ...words, text: "Open: javascript:alert(1)", action: { label: "Go", url: "javascript:alert(1)" } });
  const bare = await emailLayout(firm, { ...words, text: "Open: l", action: { label: "Go", url: "l" } });
  ok("MAIL-LOOK L7 fail: a javascript: link or a bare word draws no button and no link; the words keep it as text",
    !js.includes("data-mail-action") && !/href="javascript/i.test(js) && visible(js).includes("javascript:alert(1)") && !bare.includes("data-mail-action") && visible(bare).includes("Open: l"));
  ok("MAIL-LOOK L7 pass: a lead-in holding a digit (a code) is never dropped from the HTML words; a plain label is",
    bodyWithoutLink(`Code 123456: ${URL1}`, URL1) === "Code 123456." && bodyWithoutLink(`Open your invitation: ${URL1}`, URL1) === "" && bodyWithoutLink(`${"\u{1F600}".repeat(40)} ${URL1}`, URL1) === "" && bodyWithoutLink(`${"\u{1F600}".repeat(41)} ${URL1}`, URL1) !== "");
}

// ------------------------------------------------------------------------------------------- L4
ok("MAIL-LOOK L4 pass: the HTML body leaves out a short lead-in line with the link; the plain words keep it",
  bodyWithoutLink(words.text, URL1) === "Hello Sample Person,\n\nYou are invited to join Sample Northwind Immigration on ExpatReady.\nIt works for 72 hours. If you did not expect this, ignore this email." && count(visible(withBtn), URL1) === 1);
ok("MAIL-LOOK L4 pass: a long sentence ending in the link keeps its words, with a full stop; a link alone on its line goes",
  bodyWithoutLink(`Set your password to sign in to Sample Firm on ExpatReady: ${URL1}\nThis link works for 60 minutes.`, URL1) === "Set your password to sign in to Sample Firm on ExpatReady.\nThis link works for 60 minutes." && bodyWithoutLink(`Hello,\n\n${URL1}\n\nBye.`, URL1) === "Hello,\n\nBye.");
ok("MAIL-LOOK L4 fail: a text without the link is unchanged", bodyWithoutLink(words.text, "https://other.example/x") === words.text);

// ------------------------------------------------------------------------------------------- L5
const NOW = () => new Date("2026-12-19T06:00:00Z");
const mail = fakeMail(), link = (code: string) => `https://app.example.com/sign-up/verify#token=${"T".repeat(43)}&code=${code}`;
await new LocalSignUp(NOW, mail).register({ email: "owner.local@example.com", password: "Correct-horse-9!", firmName: "Sample <b>New</b> Firm", link });
const noAdmin = { createUser: async () => { throw new Error("not used"); }, passwordState: async () => "NONE", setFirstPassword: async () => undefined, handOff: async () => ({ url: "" }) } as never;
await new CognitoSignUp(noAdmin, NOW, mail).register({ email: "owner.cognito@example.com", password: "Correct-horse-9!", firmName: "Sample Firm", link });
for (const [who, to] of [["local", "owner.local@example.com"], ["Cognito", "owner.cognito@example.com"]] as const) {
  const m = mail.inbox(to).at(-1) as (ReturnType<typeof mail.inbox>[number] & { action?: { label: string; url: string } }) | undefined;
  const code = /verification code is (\d{6})/.exec(m?.text ?? "")?.[1] ?? "";
  ok(`MAIL-LOOK L5 pass (sign-up, ${who}): subject "Your ExpatReady verification code"; the button "Confirm your email" is the words' own link; the code is in the words`,
    m?.subject === "Your ExpatReady verification code" && m?.action?.label === "Confirm your email" && m.action.url === link(code) && !!code && m.text.includes(link(code)), m);
  ok(`MAIL-LOOK L5 fail (sign-up, ${who}): no "Expat Ready" in its subject or words`, !!m && !/Expat Ready/.test(`${m.subject}\n${m.text}`));
}
const sp = setPasswordMail("00000000-0000-4000-8000-000000000001", "00000000-0000-4000-8000-000000000002", "person@example.com", "Sample Firm", "https://app.example.com/set-password#h=abc");
ok("MAIL-LOOK L5 pass (set-password): its button \"Set your password\" is the words' own link; \"ExpatReady\" in the words",
  sp.action.label === "Set your password" && sp.action.url === "https://app.example.com/set-password#h=abc" && sp.text.includes(sp.action.url) && /on ExpatReady/.test(sp.text) && !/Expat Ready/.test(`${sp.subject}${sp.text}`));
// The Owner invitation (first-owner.ts), the team invitation (identity/service.ts) and our own staff's invite
// (system-identity/invites.ts) build their words inline next to a transaction: their source is read here (the suites
// check_pf4bs_callback, check_pf19r_senders and check_pf117_invites send them for real).
const src = (f: string) => readFileSync(join(STUDIO, "api", "src", "platform", f), "utf8");
const owner = src("identity/session/first-owner.ts"), team = src("identity/service.ts"), staff = src("system-identity/invites.ts");
ok("MAIL-LOOK L5 pass (Owner and team invitations): each sends \"Open your invitation\" with the invitation link its words carry",
  /const invite = link\(`\/invitation#t=\$\{token\}`\);[^\n]*\n[^\n]*action: \{ label: "Open your invitation", url: invite \}/.test(owner) && /Open your invitation: \$\{invite\}/.test(owner)
  && /const invite = publicLink\(`\/invitation#t=\$\{token\}`\);[^\n]*\n[^\n]*action: \{ label: "Open your invitation", url: invite \}/.test(team) && /Open your invitation: \$\{invite\}/.test(team));
ok("MAIL-LOOK L5 pass (our staff's invite): \"Set your password\" (or \"Set a new password\" on reactivation) with the link its words carry; subject \"Your ExpatReady staff invite\"",
  /action: \{ label: kind === "REACTIVATE" \? "Set a new password" : "Set your password", url: link \}/.test(staff) && /subject: "Your ExpatReady staff invite"/.test(staff) && /"", link, ""/.test(staff));
const issueBody = staff.slice(staff.indexOf("async issue("), staff.indexOf("const inTx"));
const inviteFn = team.slice(team.indexOf("private async emailInvitation("), team.indexOf("One person's invitation checks"));
ok("MAIL-LOOK L5 fail: no \"Expat Ready\" in the words of the Owner invitation, the team invitation, the set-password email or our staff's invite",
  !/Expat Ready/.test(issueBody) && !/Expat Ready/.test(inviteFn) && !/Expat Ready/.test(owner) && issueBody.length > 200 && inviteFn.length > 200);
ok("MAIL-LOOK L5 pass: a platform account email's layout and its From name show \"ExpatReady\"; so do the sign-up's kept-password line and the calendar-reconnect email (the founder, 19 Dec: one word in every email)", PLATFORM_BRAND_NAME === "ExpatReady" && PLATFORM_ACCOUNT_NAME === "ExpatReady" && /ExpatReady/.test(PASSWORD_KEPT) && !/Expat Ready/.test(PASSWORD_KEPT) && !/Expat Ready/.test(`${BROKEN_MAIL.subject}\n${BROKEN_MAIL.text("https://x.example/c")}`) && /ExpatReady/.test(BROKEN_MAIL.text("https://x.example/c")));

// ------------------------------------------------------------------------------------------- L6 pictures
mkdirSync(SHOTS, { recursive: true });
const signupMail = mail.inbox("owner.local@example.com").at(-1) as unknown as { subject: string; text: string; action: { label: string; url: string } };
const platform = { name: PLATFORM_BRAND_NAME, colour: NEUTRAL_COLOUR, footer: null, logoUrl: null };
const staffText = ["Hello Sample Support Person,", "", "You have been invited to ExpatReady's staff console. Set your password and your second step to finish.", "", "https://app.example.com/system/accept-invite#token=" + "S".repeat(43), "", "This link works once and expires at 2026-12-22 06:00 UTC (72 hours).", "If you did not expect this email, ignore it."].join("\n");
const shots: [string, string][] = [
  ["signup-verification", await emailLayout(platform, signupMail, false)],
  // The picture's logo is a Sample drawing inline (an example domain's picture would not load here).
  ["team-invitation-logo", await emailLayout({ ...firm, logoUrl: `data:image/svg+xml;base64,${Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="96" height="48"><rect width="96" height="48" rx="6" fill="#1f4e79"/><text x="48" y="31" font-family="Arial" font-size="16" fill="#fff" text-anchor="middle">SAMPLE</text></svg>').toString("base64")}`, logoWidth: 96, logoHeight: 48 }, { ...words, action: { label: "Open your invitation", url: URL1 } })],
  ["team-invitation-no-logo", withBtn],
  ["set-password", await emailLayout(firm, { subject: sp.subject, text: sp.text, action: sp.action })],
  ["staff-invite", await emailLayout(platform, { subject: "Your ExpatReady staff invite", text: staffText, action: { label: "Set your password", url: "https://app.example.com/system/accept-invite#token=" + "S".repeat(43) } }, false)],
];
const browser = await chromium.launch(launchLib.launchOptions());
try {
  let wide = 0;
  for (const width of [390, 600]) {
    const page = await browser.newPage({ viewport: { width, height: 900 } });
    for (const [name, html] of shots) {
      const f = join(tmpdir(), `mail-look-${name}.html`); writeFileSync(f, html);
      await page.goto(`file://${f}`);
      if ((await page.evaluate(() => document.documentElement.scrollWidth)) > width) wide++;
      await page.screenshot({ path: join(SHOTS, `${name}-${width}.png`), fullPage: true });
    }
    await page.close();
  }
  ok("MAIL-LOOK L6 pass: each email pictured at 390 and 600 px, none wider than the screen", wide === 0, wide);
} finally { await browser.close(); }

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
