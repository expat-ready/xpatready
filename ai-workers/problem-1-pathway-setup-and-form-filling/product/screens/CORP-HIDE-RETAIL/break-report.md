# CORP-HIDE-RETAIL (R1.80, P-1121) break report

Breaker, 19 Dec. Commit `a6b5472c9afb342e34b5885aa83311df0c8495cb` on `claude/runtime-corp-hide-retail`. Isolated copy `brk_corphide` on :4463 (`PLATFORM_IDENTITY=local`), stopped and dropped at the end. Sample firms only, live AI off, US$0.
Spec: the brief `night/briefs/2026-12-19-4.md` on `lead/2026-12-18-l21b`. Scope is its Build list: one switch, the five places, the refusal, "it is not a permission", "nothing that exists is ever hidden".
Seed: leads and corporate prospects made through the API; company clients, worker cases and links from a WORKER_PERMIT LMIA file (Labour Market Impact Assessment) written in SQL with constraints off, as the row's own test does.
Screenshots (git-ignored): `product/screens/CORP-HIDE-RETAIL/screenshots/*.png`.

## Findings

### Major 1: once the switch is off, the server still creates corporate records, so an existing record can end up hidden
- Steps: as the Owner (user-R), `PUT /api/platform/corporate-work {"on":false}` gives 200. Then `POST /api/front-office/leads/<lead>/engage/corporate {"companyName":"Sample Off Co","newCompany":true}`.
- Actual: `201`, `{"id":…,"number":"P-00001","type":"CORPORATE",…}`. The switch stays `{"on":false,"offered":false}`. The Pipeline shows no Individual / Corporate switch, so the prospect can be reached only by typing `?type=CORPORATE` by hand (`pipeline-corporate-url-off.png`). Turning the switch on and then off again gives `409 "Your firm has 1 corporate prospect on file…"`. This proves the record is "on file" and was hidden.
- Same result from a second session: a tab with the Engage panel already open on "Corporate" sends the same request after another tab turns the switch off.
- Expected: the brief says "Nothing that exists is ever hidden". The refusal checks this only at the moment the switch is turned off. Nothing stops a corporate record being added once it is off.
- Where: `api/src/features/corporate-work.ts:45-58` checks only at the change. `api/src/front-office/sales/corporate/routes.ts:35` does not read the switch.

### Major 2: a race between the refusal check and a new corporate prospect leaves the switch off with a prospect on file
- Steps: switch on, a fresh lead. In parallel: `POST …/engage/corporate` as user-R, and `PUT /platform/corporate-work {"on":false}` as user-F (Admin). Run 6 times.
- Actual: 5 runs gave `eng=201 off=409` (correct). Run 5 gave `eng=201 off=200`. The stored setting was `false` with `prospects=1`.
- Expected: either the engage or the switch-off is refused. The advisory lock `firm_switch:<firm>:corporate.work` serialises only switch changes. The prospect insert does not take it. Under READ COMMITTED the count at line 52 does not see the uncommitted prospect.
- Where: `api/src/features/corporate-work.ts:47,52`.

### Major 3: with the switch off, the employer routes answer 404, so it does act as a permission
- Steps: switch off (allowed, nothing on file). Then a company client is added to the firm (an employer, here in SQL, as Major 1 or 2 lets one arrive). As the Owner, `GET /api/runtime/corporate/employers` and `GET /api/runtime/corporate/employers/<id>`.
- Actual: `404 {"title":"Not found","detail":"No such page in your firm.","code":"NOT_FOUND"}` and `404 "No such employer in your firm."`. `GET /runtime/cases/:id/corporate-employer` gives `{employer:null}`. After switching on, the same list gives 200 with "Sample Late Employer".
- Expected: the brief says it "hides menus and choices only. It is not a permission and changes no rule on who may see a record." The PR body says "no route is refused because of it". `CorporateEmployers.on` now includes the switch, and three read routes gate on it.
- Where: `api/src/case-delivery/corporate/employers.ts:59` (the change), and the gates at `:88`, `:101` and `:130`.

### Minor 1: an old Pipeline or Reports address applies a corporate view that is hidden and cannot be undone
- Steps: switch off. Open `/front-office/pipeline?type=CORPORATE&view=list`, then `/platform/reports?clientType=CORPORATE` (an old bookmark or a saved view).
- Actual: Pipeline shows "Employers you are working, by stage." and offers no Individual switch to go back. Reports shows no Client type select, yet sends `"filters":{…,"clientType":"CORPORATE"}`, so every card counts corporate only. The "Whole firm" badge does not say so (`reports-hidden-filter.png`). Cases and Clients handle the same case correctly: `?kind=corporate` is ignored when the filter is not offered (`/runtime/clients?page=1`).
- Expected: when the choice is hidden, its value is ignored, as the kind filter on Cases and Clients does.
- Where: `web/src/modules/front-office/sales/pipeline-page.tsx:40,211`; `web/src/modules/platform/reports/reports-page.tsx:157` with `reports/contract.ts` `readFilters`/`apiFilters`.

### Minor 2: the refusal names a lost prospect, but the person is not told where to find it
- Steps: one corporate prospect moved to Lost. Owner turns the switch off.
- Actual: `409 "Your firm has 1 corporate prospect on file…"` with `prospects:1`. The default Pipeline view ("Every stage but Lost") shows nothing, so the person cannot find what blocks them. Refusing is consistent with "nothing that exists is hidden". Only the words fall short of "words that say which".
- Where: `api/src/features/corporate-work.ts:52-54`.

### Minor 3: Settings › Advanced words do not cover the new switch, and a failed read shows nothing
- The page header still says "Switches for your whole firm: Escalation and At-risk marks are on unless…" (`advanced-page.tsx:64`). The new row sits below the note about missed deadlines (`:75`), which does not apply to it.
- If `GET /platform/corporate-work` fails, `CorporateWork` returns `null` (`:89`). The switch disappears with no error, unlike the other switches' "Could not load the switches".

### Note (test only): `check_corp_hide_retail.ts` assumes the other firm's switch was never touched
- Rerun on my copy after sample-solo had been switched off and on: H1 default and H5 failed with `stored(FS) === "true"` (19/21). This is not a product defect. "Unaffected" is tested as "no stored row", so the check passes only on a fresh database.

## What held
- Default on with no stored row, for all three firms. GET reads 200 for every staff role. Unauthenticated gives 401.
- Permissions: Case Officer `PUT` → `403 "You need the "Firm capability: manage" permission…"`. Nothing is stored and no audit line is written. Admin+Billing (user-F) and Owner may change it. In the UI the switch is `aria-disabled` with "Only an Owner or Admin can change this." and no PUT is sent.
- Bad bodies: `{"on":"false"}`, `{}`, `{"on":false,"x":1}`, `[]`, `{"on":0}`, text/plain → `422 INVALID_BODY "Send on: true or false, and nothing else."`. `null`/garbage → 400. Nothing is stored.
- Concurrency of the switch itself: 10 parallel `off` PUTs (Owner and Admin mixed) gave 1 audit line. 10 parallel `on` PUTs gave 1 more. The line has `from`/`to`, the key and the acting staff member.
- Refusal rules: company client → 409 naming it (the row's test). Open LMIA-linked worker case with no company client → `409 "1 open corporate case"`, `openCases:1`. The same case closed → off allowed. Corporate prospect → 409.
- Cross-firm: sample-solo's own open linked case refused only sample-solo. sample-firm's prospect did not block sample-solo. Switching sample-solo off left sample-firm `{"on":true}` and `/runtime/corporate {"on":true}`.
- UI: the refusal is shown in the server's words in `role="alert"`. The switch stays `aria-checked="true"`. Focus stays on it. It is reached by Tab and toggled with Space. No sideways scroll at 390 px or at 512 px (1024 at 200 %) (`refused-390-z1.png`, `refused-512-z1.png`). Turning it off in the UI removes the Corporate menu at once. Back to Cases shows no kind filter and no menu entry (`flip-off-cases.png`).
- CORP-NAV 44/44 and CORP-FILTERS 46/46 pass on this commit. The row's own check gave 19/21 on my used copy (see the note). The 21/21 on a fresh database is the builder's claim; I did not rerun it fresh.
