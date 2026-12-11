// SA1-COUNTRY (R1.84, R1.19; CR-571): one Canada country record, Draft to Active, activation only with a published pack
// release, sign-up only for an Active country. Each Done-when line with a pass and a fail, on an isolated copy (its own
// database and port, never :4400), through the API and the database underneath:
//   C1  the record: the migration's Canada (CA, CAD, America/Toronto, English and French; Active by its seed, the PR's
//       Question 1); a country added later starts Draft (the column's default); set back to Draft in the test it reads Draft;
//   C2  activate without a published pack release → 409 NO_PUBLISHED_RELEASE with its reason, still Draft, one REFUSED line;
//   C3  activate with one → 200 Active, one ALLOWED line with before (DRAFT) and after (ACTIVE); again → 409 ALREADY_ACTIVE;
//   C4  a Support person (system/country:view only) activating → 403, nothing changed; Support reads the record;
//   C5  sign-up with an Active CA → 202 (the door's answer, "check-email"); with CA set back to Draft → 422 "This country is
//       not open for sign-up" on countryCode; a code that is no country (US) → the same 422; our console's private
//       sign-up link for a Draft CA → the same 422, no link stored;
//   C6  the code cannot be changed and a country cannot be deleted (the database refuses both, even for the owner role);
//   C7  (review I3) a private link made while Canada is Active, used after it is set back to Draft → 409 COUNTRY_NOT_OPEN in
//       its own words; a pending sign-up confirmed while Draft → the same 409, no firm; once Active again it confirms;
//   C8  (review I1) the wall: a firm's session (xr_app with a firm) reads the record but cannot change or add one.
// Sample staff and emails only; US$0, no model call; live AI off. A fresh copy has no pack release: C2 runs on it as it is,
// any release a copy has is dated ahead for C2 and put back at once, and C3 adds one released pack version (Sample),
// as the Configurator's release writes it (the test's own setting, as the row's "with CA set back to Draft in the test").
// Run from prototype/:
//   zsh studio/tools/isolated.sh sa1c 4433 start AI_LIVE=off PLATFORM_IDENTITY=local PLATFORM_SYSTEM_IDENTITY=local && tsx studio/tests/check_sa1_country.ts 4433 xr_studio_sa1c
// (the form run-suites.sh reads; it starts and stops the copy itself. By hand, stop it after: isolated.sh sa1c 4433 stop)
import { client, recorder } from "./runtime/api.ts";

const [PORT, DBNAME] = [Number(process.argv[2] ?? 4433), process.argv[3] ?? "xr_studio_sa1c"];
if (PORT === 4400 || DBNAME === "xr_studio_demo") { console.log("refused: never the demo on :4400"); process.exit(2); }
const BASE = `http://localhost:${PORT}`;
const { ok, summary } = recorder();
const { sql: rawSql } = client(PORT, DBNAME);
const sql = (q: string) => (rawSql(q) ?? "").split("\n")[0].trim();
/** A statement run inside a transaction that is rolled back: its first row (psql prints BEGIN first). */
const rolledBack = (q: string) => (rawSql(`begin; ${q}; rollback;`) ?? "").split("\n")[1]?.trim() ?? "";
/** A statement the database should refuse: its error text, or "" when it ran. */
const refusedBy = (q: string) => { try { rawSql(q); return ""; } catch (e) { return String((e as { stderr?: unknown }).stderr ?? e); } };
type Ans = { status: number; body: any };   // eslint-disable-line @typescript-eslint/no-explicit-any -- API answers are read loosely, as in the other checks
const api = async (t: string | null, path: string, method = "GET", body?: unknown): Promise<Ans> => {
  const r = await fetch(`${BASE}/api${path}`, { method, headers: { "content-type": "application/json", ...(t ? { authorization: `Bearer ${t}` } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await r.text(); let j: unknown = null; try { j = JSON.parse(text); } catch { /* not JSON */ }
  return { status: r.status, body: j };
};
const stop = (why: string) => { console.error(`STOP  ${why}`); process.exit(2); };
const ourToken = async (email: string) => {
  const r = await api(null, "/system/session/local", "POST", { email, secondStep: true });
  return r.body?.token as string ?? stop(`our sign-in refused for ${email} (PLATFORM_SYSTEM_IDENTITY=local): ${JSON.stringify(r.body).slice(0, 300)}`);
};
const seedStaff = (email: string, name: string, role: string) => sql(`with s as (insert into plat_system_staff (id, email, display_name) values (gen_random_uuid(), '${email}', '${name}') on conflict (email) do update set display_name = excluded.display_name returning id)
  insert into plat_system_role_grant (id, staff_id, role_code) select gen_random_uuid(), id, '${role}' from s where not exists (select 1 from plat_system_role_grant g where g.staff_id = s.id) returning staff_id`);
const ca = () => sql("select status || '|' || coalesce(activated_by, '-') from plat_country where code = 'CA'");
const toDraft = () => sql("update plat_country set status = 'DRAFT', activated_at = null, activated_by = null where code = 'CA' returning status");
const lines = (outcome: string) => Number(sql(`select count(*) from plat_system_audit where route like '%/countries/:code/activate' and outcome = '${outcome}'`));
const lastLine = (outcome: string) => JSON.parse(sql(`select target::text from plat_system_audit where route like '%/countries/:code/activate' and outcome = '${outcome}' order by at desc limit 1`) || "{}");

// ------------------------------------------------------------------------------------------------ setup (Sample)
await api(null, "/session");   // waits for the copy's start-up
seedStaff("owner.sa1c@expatready.example.com", "Owner (Sample)", "platform-owner");
seedStaff("support.sa1c@expatready.example.com", "Support only (Sample)", "platform-support");
const tOwner = await ourToken("owner.sa1c@expatready.example.com"), tSup = await ourToken("support.sa1c@expatready.example.com");

// C1 the record
const seeded = sql("select code || '|' || name || '|' || currency || '|' || time_zone || '|' || array_to_string(languages, ',') || '|' || status || '|' || activated_by from plat_country");
const count = sql("select count(*) from plat_country");
ok("SA1 C1 pass: one country, Canada, as the migration made it (CA, CAD, America/Toronto, en and fr; Active by its seed: Question 1)", count === "1" && seeded === "CA|Canada|CAD|America/Toronto|en,fr|ACTIVE|seed:sa1_country", { count, seeded });
const fresh = rolledBack("insert into plat_country (code, name, currency, time_zone, languages) values ('ZZ', 'Test country (Sample)', 'CAD', 'America/Toronto', array['en']) returning status");
ok("SA1 C1 pass: a country added later starts Draft (the column's default; rolled back, Canada stays the only one)", fresh === "DRAFT" && sql("select count(*) from plat_country") === "1", fresh);
const noEn = refusedBy("insert into plat_country (code, name, currency, time_zone, languages) values ('ZY', 'No English (Sample)', 'CAD', 'America/Toronto', array['fr'])");
const badZone = refusedBy("insert into plat_country (code, name, currency, time_zone, languages) values ('ZX', 'Typed zone (Sample)', 'CAD', 'Toronto time', array['en'])");
const activeNoWho = refusedBy("insert into plat_country (code, name, currency, time_zone, languages, status) values ('ZW', 'Active, no one (Sample)', 'CAD', 'America/Toronto', array['en'], 'ACTIVE')");
const flat = refusedBy("update plat_country set languages = '{{en,fr}}' where code = 'CA'"), twice = refusedBy("update plat_country set languages = array['en','en'] where code = 'CA'");
const ctrl = refusedBy("update plat_country set name = E'Can\\u202Eada' where code = 'CA'");
ok("SA1 C1 fail (break F3, F4): a two-level languages list, a language twice and a name with a bidi control are refused", /plat_country_facts_set/.test(flat) && /once/.test(twice) && /plat_country_facts_set/.test(ctrl), { flat: flat.slice(0, 100), twice: twice.slice(0, 100), ctrl: ctrl.slice(0, 100) });
ok("SA1 C1 fail: a country without English, with a typed time zone, or Active with no activation is refused by the database", /plat_country_facts_set/.test(noEn) && /not an IANA time zone/.test(badZone) && /plat_country_facts_set/.test(activeNoWho) && sql("select count(*) from plat_country") === "1", { noEn: noEn.slice(0, 120), badZone: badZone.slice(0, 120), activeNoWho: activeNoWho.slice(0, 120) });
toDraft();
const read = await api(tOwner, "/system/countries");
ok("SA1 C1 pass: set back to Draft in the test, the console reads Canada Draft, with its settings, and the Owner may activate", read.status === 200 && read.body?.countries?.length === 1 && read.body.countries[0].status === "DRAFT" && read.body.countries[0].timeZone === "America/Toronto" && read.body.canActivate === true, read.body);

// C2 no published release
sql("drop table if exists sa1c_saved; create table sa1c_saved as select id, released_at from pack_version");
sql("update pack_version set released_at = now() + interval '10 years'");
const [allowed0, refused0] = [lines("ALLOWED"), lines("REFUSED")];
const noRel = await api(tOwner, "/system/countries/CA/activate", "POST", {});
ok("SA1 C2 fail: activate without a published pack release → 409 NO_PUBLISHED_RELEASE with its reason; still Draft; one REFUSED line, no ALLOWED", noRel.status === 409 && noRel.body?.code === "NO_PUBLISHED_RELEASE" && /no pack release is published/.test(noRel.body?.detail ?? "") && ca() === "DRAFT|-" && lines("REFUSED") === refused0 + 1 && lines("ALLOWED") === allowed0, { status: noRel.status, body: noRel.body, ca: ca() });
ok("SA1 C2 pass: the page's read says no release is published", (await api(tOwner, "/system/countries")).body?.countries?.[0]?.releasePublished === false);
sql("update pack_version p set released_at = s.released_at from sa1c_saved s where s.id = p.id; drop table sa1c_saved");

// C4 Support (before the Owner activates, so a refusal can be seen to change nothing)
const sup = await api(tSup, "/system/countries/CA/activate", "POST", {});
const supRead = await api(tSup, "/system/countries");
ok("SA1 C4 fail: a Support person activating → 403; Canada stays Draft", sup.status === 403 && ca() === "DRAFT|-", { status: sup.status, ca: ca() });
ok("SA1 C4 pass: Support reads the record (system/country:view) and may not activate", supRead.status === 200 && supRead.body?.canActivate === false && supRead.body?.countries?.[0]?.code === "CA", supRead.body);

// C5 sign-up while Draft
const plans = await api(null, "/public/plans");
const form = (over: Record<string, unknown> = {}) => ({ email: `owner.${Date.now().toString(36)}@sa1c.example.com`, password: "correct horse battery staple", firmName: "Maple Immigration (Sample)", countryCode: "CA",
  acceptedTerms: (plans.body?.terms ?? []).map((t: { id: string }) => t.id), formStamp: plans.body?.formStamp ?? "", ...over });
const pend0 = sql("select count(*) from platform_signup_pending");
const draftUp = await api(null, "/public/signup", "POST", form());
ok("SA1 C5 fail: sign-up with CA Draft → 422 \"This country is not open for sign-up\" on countryCode; nothing stored", draftUp.status === 422 && draftUp.body?.fields?.countryCode === "This country is not open for sign-up." && sql("select count(*) from platform_signup_pending") === pend0, draftUp);
const us = await api(null, "/public/signup", "POST", form({ countryCode: "US" }));
ok("SA1 C5 fail: a code that is no country of ours (US) → the same 422", us.status === 422 && us.body?.fields?.countryCode === "This country is not open for sign-up.", us);
const links0 = sql("select count(*) from platform_signup_link");
const link = await api(tOwner, "/system/signup-links", "POST", { email: `invited.${Date.now().toString(36)}@sa1c.example.com`, countryCode: "CA", planCode: "team", period: "YEARLY", reason: "Sales-led firm (Sample)" });
ok("SA1 C5 fail: our console's private sign-up link for a Draft CA → 422 on countryCode; no link stored", link.status === 422 && link.body?.fields?.countryCode === "This country is not open for sign-up." && sql("select count(*) from platform_signup_link") === links0, link);

// C3 activate with a published release (a fresh copy has none: one released pack version, Sample, as studio.ts writes it)
if (sql("select count(*) from pack_version where released_at <= now()") === "0") {
  const ws = sql("select id from workspace where key = 'demo'") || sql("select id from workspace order by key limit 1");
  sql(`insert into pack_version (id, workspace_id, version, author_ids, approver_id, summary) select gen_random_uuid(), '${ws}', coalesce(max(version), 0) + 1, array['user-A'], 'user-B', '{"rows": 1, "via": "SA1-COUNTRY check (Sample)"}' from pack_version where workspace_id = '${ws}' returning id`);
}
const act = await api(tOwner, "/system/countries/CA/activate", "POST", {});
const line = lastLine("ALLOWED");
ok("SA1 C3 pass: activate with a published pack release → 200 Active, by our staff member", act.status === 200 && act.body?.status === "ACTIVE" && /^ACTIVE\|staff:/.test(ca()), { status: act.status, body: act.body, ca: ca() });
ok("SA1 C3 pass: one ALLOWED line with the before (DRAFT) and after (ACTIVE)", lines("ALLOWED") === allowed0 + 1 && line.country === "CA" && line.before?.status === "DRAFT" && line.after?.status === "ACTIVE" && line.before?.activatedBy === null && /^staff:/.test(line.after?.activatedBy ?? ""), line);
const refusedBefore = lines("REFUSED");
const again = await api(tOwner, "/system/countries/CA/activate", "POST", {});
ok("SA1 C3 fail: activate again → 409 ALREADY_ACTIVE, one REFUSED line, no second ALLOWED", again.status === 409 && again.body?.code === "ALREADY_ACTIVE" && lines("REFUSED") === refusedBefore + 1 && lines("ALLOWED") === allowed0 + 1, again);
const nope = await api(tOwner, "/system/countries/XX/activate", "POST", {});
ok("SA1 C3 fail: a code that is no country → 404", nope.status === 404 && nope.body?.code === "COUNTRY_NOT_FOUND", nope);
const refusedN = lines("REFUSED"), nul = await api(tOwner, "/system/countries/CA%00/activate", "POST", {});
ok("SA1 C3 fail (break F2): a code with a null character → 404 with its REFUSED line, never 500", nul.status === 404 && lines("REFUSED") === refusedN + 1, nul);

// C5 sign-up while Active
const up = await api(null, "/public/signup", "POST", form());
ok("SA1 C5 pass: sign-up with an Active CA → 202 check-email (the door's own answer)", up.status === 202 && up.body?.status === "check-email", up);

// C6 the code and the record stay
const recode = refusedBy("update plat_country set code = 'CB' where code = 'CA'");
const del = refusedBy("delete from plat_country where code = 'CA'");
ok("SA1 C6 fail: changing the code is refused by the database; so is deleting the country", /code never changes/.test(recode) && /never deleted/.test(del) && sql("select count(*) from plat_country where code = 'CA'") === "1", { recode: recode.slice(0, 160), del: del.slice(0, 160) });
const rename = rolledBack("update plat_country set name = 'Canada' where code = 'CA' returning code");
ok("SA1 C6 pass: an update that keeps the code is allowed (rolled back)", rename === "CA", rename);

// C7 a private link and a pending sign-up whose country closes in between (Canada Active here, after C3)
const tokenOf = (l: unknown) => String(l ?? "").match(/token=([A-Za-z0-9_-]{32,})/)?.[1] ?? null;
const run = Date.now().toString(36), linkAsk = { countryCode: "CA", planCode: "team", period: "YEARLY", reason: "Sales-led firm (Sample)" };
const inv1 = `invited1.${run}@sa1c.example.com`, inv2 = `invited2.${run}@sa1c.example.com`;
const l1 = tokenOf((await api(tOwner, "/system/signup-links", "POST", { ...linkAsk, email: inv1 })).body?.link), l2 = tokenOf((await api(tOwner, "/system/signup-links", "POST", { ...linkAsk, email: inv2 })).body?.link);
const terms = (plans.body?.terms ?? []).map((t: { id: string }) => t.id);
const invitedBody = { password: "Correct-horse-9!", firmName: `Sample Invited Firm ${run}`, acceptedTerms: terms };
const used1 = await api(null, `/public/signup/${l1}`, "POST", invitedBody);
let verify: string | undefined;
for (let i = 0; i < 75 && !verify; i++) { await new Promise((r) => setTimeout(r, 200)); const box = (await api(null, `/demo/platform-inbox?address=${encodeURIComponent(inv1)}`)).body?.messages ?? []; verify = (box as { body: string }[]).map((m) => m.body.match(/token=([A-Za-z0-9_-]{43})&code=(\d{6})/)?.[0]).find(Boolean); }
ok("SA1 C7 pass: while Active, a private link signs up (202) and its confirmation email arrives", !!l1 && !!l2 && used1.status === 202 && !!verify, { l1: !!l1, l2: !!l2, used1: used1.status, verify: !!verify });
toDraft();
const used2 = await api(null, `/public/signup/${l2}`, "POST", invitedBody);
ok("SA1 C7 fail: a link made while Active, used once Canada is Draft → 409 COUNTRY_NOT_OPEN in its own words (not expired); the link stays unused",
  used2.status === 409 && used2.body?.code === "COUNTRY_NOT_OPEN" && /not open at the moment/.test(used2.body?.detail ?? "") && sql(`select count(*) from platform_signup_link where email = '${inv2}' and used_at is null`) === "1", used2);
const vBody = { token: verify?.match(/token=([A-Za-z0-9_-]{43})/)?.[1], code: verify?.match(/code=(\d{6})/)?.[1] };
const firms0 = sql("select count(*) from platform_firm");
const conf1 = await api(null, "/public/signup/verify", "POST", vBody);
ok("SA1 C7 fail: confirming a pending sign-up while Canada is Draft → 409 COUNTRY_NOT_OPEN; no firm made", conf1.status === 409 && conf1.body?.code === "COUNTRY_NOT_OPEN" && sql("select count(*) from platform_firm") === firms0, conf1);
sql("update plat_country set status = 'ACTIVE', activated_at = now(), activated_by = 'seed:sa1_country' where code = 'CA' returning code");
const conf2 = await api(null, "/public/signup/verify", "POST", vBody);
ok("SA1 C7 pass: once Active again the same confirmation makes the firm", conf2.status === 200 && Number(sql("select count(*) from platform_firm")) === Number(firms0) + 1, conf2);

// C8 the wall (review I1): a firm's session reads, never writes
const firm = sql("select id from platform_firm order by id limit 1");
const asFirm = (q: string) => { try { return (rawSql(`begin; set local role xr_app; select set_config('app.firm_id', '${firm}', true); ${q}; commit;`) ?? "").split("\n").map((l) => l.trim()); } catch (e) { return [String((e as { stderr?: unknown }).stderr ?? e)]; } };
const seen = asFirm("select 'seen=' || count(*) from plat_country");
ok("SA1 C8 pass: a firm's session reads the country record", seen.includes("seen=1"), seen);
const changed = asFirm("with u as (update plat_country set status = 'DRAFT', activated_at = null, activated_by = null, name = 'Hacked' where code = 'CA' returning code) select 'changed=' || count(*) from u");
const added = asFirm("insert into plat_country (code, name, currency, time_zone, languages, status, activated_at, activated_by) values ('US', 'United States', 'USD', 'America/New_York', array['en'], 'ACTIVE', now(), 'seed:x')");
ok("SA1 C8 fail: a firm's session cannot change Canada (0 rows) or add an Active country (row-level security); nothing changed",
  changed.includes("changed=0") && /row-level security/.test(added.join(" ")) && ca().startsWith("ACTIVE") && sql("select count(*) from plat_country") === "1" && sql("select name from plat_country where code = 'CA'") === "Canada", { changed, added: added.join(" ").slice(0, 160) });

process.exit(summary() ? 1 : 0);
