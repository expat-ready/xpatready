// IR-7 part A (concept product/screens/IR-7/concept.md §3, §6; Lead 49, P-939): the signing door's brand and "What you
// are signing", against FO-6's real door on an isolated copy (no fake API), one pass and one fail per rule:
//   BR-1 a waiting retainer link answers `summary` with no code sent; a waiting consultation link answers `summary: null`.
//   BR-2 the facts are the sent version's: a credential changed after the send does not change them.
//   BR-3 fees and total in the version's words, one source; a fee without an amount answers null, never a made-up one.
//   BR-4 no page count is answered.
//   BR-5 no client or signer data (name, email) and no id in the answer.
//   BR-6 the licence number only with a live door session: code on, no cookie → none; after a right code → the number;
//        code off, before consent → none; after consent → the number.
//   BR-7, BR-9 the token's firm's brand: its colour, tagline and logo link; the firm key only inside the image links.
//   BR-8 no colour set → ExpatReady's neutral colour, no images.
//   BR-10 an expired link: brand and sentence, no summary; an unknown link: the one 404 with no brand and no firm.
// Sample values; US$0, no model call, no vendor call, no live mail. Arguments: the isolated copy's port and database:
//   zsh studio/tools/isolated.sh screens_ir7 4617 start PLATFORM_IDENTITY=local && tsx studio/tests/check_ir7_door_brand.ts 4617 xr_studio_screens_ir7
import "reflect-metadata";
import { recorder } from "./runtime/api.ts";
import { COLOUR, ir7Setup, LICENCE, LICENSING_BODY, NEUTRAL, TAGLINE } from "./lib/ir7-signing.ts";

const PORT = Number(process.argv[2]), DBNAME = process.argv[3] ?? "";
if (!PORT || !/^xr_studio_[a-z0-9_]+$/.test(DBNAME)) { console.log("usage: <port of an isolated copy, never 4400> <its database, xr_studio_<name>>"); process.exit(2); }
if (PORT === 4400 || DBNAME === "xr_studio_demo") { console.log("refused: never the demo"); process.exit(2); }
const { ok, summary } = recorder();

try {
  const s = await ir7Setup(PORT, DBNAME, "d");
  ok("IR-7 setup: the brand is saved, the logo uploaded and a retainer template uploaded (PF-13, FO-5)", s.brandSet.status < 300 && s.logoSet.status < 300 && !!s.tpl.body?.id, { brand: s.brandSet.status, logo: s.logoSet.status, tpl: s.tpl.text.slice(0, 160) });
  const a = await s.sent("A");
  ok("IR-7 setup: a real Send emails the client a signing link", a.send < 300 && !!a.token, { draft: a.draft, send: a.send });

  // ------------------------------------------------------------------------------------- BR-1 to BR-5, BR-7, BR-9
  const w = await s.door(a.token), b = w.body ?? {};
  ok("IR-7 BR-1 pass: a waiting retainer link answers what was sent, with no code sent (no code email in the inbox)", w.status === 200 && b.state === "WAITING" && !!b.summary && !(await s.inbox(a.p.email)).some((m) => /code/i.test(m.subject)), w.text.slice(0, 300));
  ok("IR-7 BR-2 pass: the representative is the sent version's (name and licensing body)", b.summary?.representative?.name === s.ownerName && b.summary?.representative?.licensingBody === LICENSING_BODY, b.summary?.representative);
  const rows = b.summary?.fees?.rows ?? [];
  ok("IR-7 BR-3 pass: the fees in the version's words, the stated total, a fee with no amount as null", rows.length === 2 && rows[0].label === "Deposit on signing" && /1,500\.00/.test(rows[0].amount ?? "") && rows[1].amount === null && /1,500\.00/.test(b.summary?.fees?.total ?? ""), b.summary?.fees);
  const today = new Date().toISOString().slice(0, 10);
  ok("IR-7 BR-3: the dates are the request's full times (sent today, open until after it), for the page to show in its own zone", String(b.summary?.sentAt ?? "").startsWith(today) && /T\d{2}:\d{2}/.test(b.summary?.expiresAt ?? "") && b.summary?.expiresAt > b.summary?.sentAt, { sentAt: b.summary?.sentAt, expiresAt: b.summary?.expiresAt });
  ok("IR-7 BR-4: no page count is answered (it is not stored)", !/page/i.test(JSON.stringify(b.summary ?? {})));
  ok("IR-7 BR-5 fail line: no client or signer name or email, and no id, in the answer", !w.text.includes(a.p.email) && !w.text.includes(a.p.given) && !w.text.includes(s.firmA) && !w.text.includes(s.ownerId) && !/"(id|firmId|firmKey|staffId)"/.test(w.text));
  ok("IR-7 BR-7 pass: the token's firm's brand: its colour, tagline and logo link", b.brand?.colour === COLOUR && b.brand?.tagline === TAGLINE && /\/api\/public\/firms\/sample-firm\/branding\/logo\?v=/.test(b.brand?.logo ?? ""), b.brand);
  ok("IR-7 BR-9: the firm key appears only inside the image links", !Object.entries(b).some(([k, v]) => k !== "brand" && JSON.stringify(v).includes("sample-firm")) && Object.entries(b.brand ?? {}).every(([k, v]) => k === "logo" || k === "favicon" || k === "banner" || !String(v).includes("sample-firm")));

  // ------------------------------------------------------------------------------------- BR-6: the licence number
  ok("IR-7 BR-6 fail line: code on, no session cookie → no licence number", b.summary?.representative?.licenceNumber === null && !w.text.includes(LICENCE));
  const before = (await s.inbox(a.p.email)).length;
  const sentCode = await s.door(a.token, "/code", { body: {} });
  const code = await s.codeFor(a.p.email, before);
  const v = await s.door(a.token, "/code/verify", { body: { code } });
  ok("IR-7 BR-6 setup: a right code starts this browser's session (a cookie)", sentCode.status === 200 && v.status === 200 && /^xr_sign=/.test(v.cookie), { send: sentCode.status, verify: v.status });
  const w2 = await s.door(a.token, "", { cookie: v.cookie });
  ok("IR-7 BR-6 pass: code on, with the live session → the licence number", w2.body?.summary?.representative?.licenceNumber === LICENCE, w2.body?.summary?.representative);
  const w3 = await s.door(a.token, "", { cookie: "xr_sign=" + "A".repeat(43) });
  ok("IR-7 BR-6 fail line: a made-up session cookie → no licence number", w3.body?.summary?.representative?.licenceNumber === null);
  s.codeOff();
  const c = await s.sent("C");
  const c0 = await s.door(c.token);
  ok("IR-7 BR-6 fail line: code off, before consent → no licence number (the link alone never shows it)", c0.body?.codeRequired === false && c0.body?.summary?.representative?.licenceNumber === null && !c0.text.includes(LICENCE));
  const cons = await s.door(c.token, "/consent", { body: { agree: true, consentTextVersion: c0.body?.consentTextVersion } });
  const c1 = await s.door(c.token, "", { cookie: cons.cookie });
  ok("IR-7 BR-6 pass: code off, after consent (the session starts there) → the licence number", cons.status === 200 && c1.body?.summary?.representative?.licenceNumber === LICENCE, { consent: cons.status, rep: c1.body?.summary?.representative });
  s.codeOn();

  // ------------------------------------------------------------------------------------- BR-2 fail: frozen at send
  s.sql(`update platform_staff_credential set licensing_body = 'Another body (Sample)' where staff_id = '${s.ownerId}' returning id`);
  const w4 = await s.door(a.token);
  ok("IR-7 BR-2 fail line: a credential changed after the send does not change what the link shows", w4.body?.summary?.representative?.licensingBody === LICENSING_BODY, w4.body?.summary?.representative);
  s.sql(`update platform_staff_credential set licensing_body = '${LICENSING_BODY}' where staff_id = '${s.ownerId}' returning id`);

  // ------------------------------------------------------------------------------------- BR-8: neutral
  await s.clearBrand();
  const n = await s.door(a.token);
  ok("IR-7 BR-8 pass: no colour and no logo set → ExpatReady's neutral colour and no images", n.body?.brand?.colour === NEUTRAL && n.body?.brand?.logo === null && n.body?.brand?.tagline === null, n.body?.brand);
  s.sql(`insert into platform_firm_setting (firm_id, key, value, changed_by) values ('${s.firmA}', 'platform.branding.colour', '"#eeeeee"', 'system:test') on conflict (firm_id, key) do update set value = '"#eeeeee"' returning key`);
  const n2 = await s.door(a.token);
  ok("IR-7 BR-8 fail line: a stored colour that no longer passes 4.5:1 → the neutral colour, never the stored one", n2.status === 200 && n2.body?.brand?.colour === NEUTRAL, n2.body?.brand);
  await s.restoreBrand();

  // ------------------------------------------------------------------------------------- BR-1 fail: not a retainer
  const cs = await s.door(s.consultation());
  ok("IR-7 BR-1 fail line: a waiting consultation link answers summary null (only a retainer has what was sent), with the brand", cs.status === 200 && cs.body?.state === "WAITING" && cs.body?.summary === null && cs.body?.brand?.colour === COLOUR, cs.text.slice(0, 200));

  // ------------------------------------------------------------------------------------- BR-10: ended and unknown
  const e = await s.door(s.expired());
  ok("IR-7 BR-10 pass: an expired link answers its sentence and the firm's brand, and no summary", e.status === 200 && e.body?.state === "EXPIRED" && e.body?.brand?.colour === COLOUR && !("summary" in (e.body ?? {})), e.text.slice(0, 200));
  const u = await s.door(`${s.firmA.replace(/-/g, "")}.${"x".repeat(43)}`);
  ok("IR-7 BR-10 fail line: an unknown link is the one 404, with no brand and no firm", u.status === 404 && !u.text.includes("brand") && !u.text.includes("/api/public/firms/") && !u.text.includes(s.firmName), u.text.slice(0, 200));
} catch (e) {
  ok(`IR-7: the run stopped: ${(e as Error).message}`, false);
}
process.exit(summary() ? 1 : 0);
