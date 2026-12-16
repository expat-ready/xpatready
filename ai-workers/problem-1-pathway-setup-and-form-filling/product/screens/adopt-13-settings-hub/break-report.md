# ADOPT-13 settings hub: break report

Breaker: a fresh agent that did not build the row. Commit `ef9bf12f` on `claude/gallant-thompson-s1nli2`; isolated copy on :4443 (DB `xr_studio_adopt13`; never :4400). Read: concept §1–§9 (§8, §9 override), `challenge.md`, `settings/hub-sections.ts`, `settings/hub-page.tsx`, `settings/settings-menu.tsx`, `frame.tsx`, `nav-config.ts`, `account-sections.ts`, and the branch diff against main (no file under `api/` or `prisma/` changed). Probes were Playwright (Chrome channel) and curl as the Owner (user-R), Case Manager (user-T) and Case Officer (user-O), with Sample data only and US$0. Web paths are relative to `prototype/studio/web/src/modules/platform/`.

Scope (P-26): only what §2–§6 and §8–§9 say gets built. The following are not findings: "‹ All settings" (dropped, m1), a hub column below 1280 px (M2), and hub items that open tabs (M3).

## Verdict
**Ships with minor fixes.** I found no Blocker and no Major. Keys hold in the UI and on the server. Every hub address marks its own item. Back, Forward and reload hold. The terms gate holds. Switching role on a section page holds. The breaks below are five Minors about landmark names, heading order and addresses typed in unusual forms.

## Breaks

**B1 (Minor): two navigation landmarks are named "Settings" on every hub section page at 1280 px and wider.**
* Steps: as the Owner at 1440 px, open `/platform/branding`, then list the visible `nav` landmarks.
* Expected: each landmark has its own name, so a screen-reader landmark list can tell the side group from the hub menu (concept §4: the menu landmark is "Settings").
* Seen: the side menu's group is `nav aria-label="Settings"` (`frame.tsx:108`, because `nav-config.ts:18` renamed the group to "Settings", §9 Q3). The hub column is also `nav aria-label="Settings"` (`settings/settings-menu.tsx:17`).
* axe reports `landmark-unique` (moderate) on Branding and on Notifications at 1440 px. It is not serious or critical, so the common ADOPT axe condition still passes.
* Inside the side menu, the "Settings" landmark also holds the heading "Settings" and the link "Settings".
* Not seen below 1280 px (no hub column there) or on `/platform/settings` (no column there either).

**B2 (Minor): on a section page the hub menu's six `h2` group headings come before the page's `h1`.**
* Steps: at 1280 or 1440 px, open `/platform/branding` and list the headings in DOM order.
* Expected: the page's `h1` first. The concept asks for the side menu's own heading style, and the side menu uses a `<p>` (`frame.tsx:95`).
* Seen: `H2 Firm, H2 People, H2 Messages, H2 Data, H2 Billing, H2 Help, H1 Branding, H2 Preview` (`settings/settings-menu.tsx:20`). A screen-reader user who walks by headings meets six menu headings before the page's title, and the same happens on all 18 sections and their sub-addresses.
* axe does not flag this.

**B3 (Minor): an address in another letter case or percent-encoded opens the section without the hub menu, and its crumb says "My account".**
* Steps: as the Owner at 1440 px, open `/platform/TEAM`, then `/platform/te%61m`.
* Expected: the same as `/platform/team`: the hub menu with Team marked, the side "Settings" entry marked, and the trail "Settings › Team".
* Seen: React Router matches routes without regard to case and decodes the path, so the Team page is drawn (h1 "Team"). `hubSectionOf` compares the raw `pathname` exactly (`settings/hub-sections.ts:42-46`), so on both addresses:
  * there is no `[data-settings-menu]`;
  * the side menu marks nothing;
  * the trail is "My account".
* The trail half is ADOPT-05's `groupOf`, and it behaves the same way. The missing hub menu is this row's.

**B4 (Minor): a trailing slash changes the marking.**
* Steps (1440 px):
  * (a) open `/platform/team/`;
  * (b) open `/platform/settings/`.
* Expected: (a) Team is marked `aria-current="page"`, as on `/platform/team`. (b) The same as `/platform/settings`: the side "Settings" entry is marked "page", and the trail is "Settings" alone, not a link (§8 M4).
* Seen:
  * (a) Team is marked `aria-current="true"`. `hubSectionOf` trims the slash (`hub-sections.ts:42`), but the "page" test compares the raw pathname (`settings-menu.tsx:24`).
  * (b) The side menu marks nothing: `underSettings` compares without trimming (`hub-sections.ts:52`), and `NavLink end` does not match. The trail's "Settings" is a link to the page itself, because `placeCrumb`'s exact test (`nav-config.ts:56`) misses and `groupOf`'s prefix rule then matches the Settings entry.

**B5 (Minor): the hub page at 1280 px and wider does not match the approved §8 m2.**
* Expected (§8 m2, approved in §9): "The hub page's body lists the groups only below 1280 px; at 1280 px and wider the column alone."
* Seen: at every width (375 to 1440 px), `/platform/settings` draws the body list (`settings/hub-page.tsx:15`) and no column (`[data-settings-menu]` absent). This follows the challenger's m2 wording, which the file's comment cites, not the approved §8 text.
* The person sees all 18 items either way. The record and the build disagree, so the Lead should state which one is meant in the PR, or correct §8.

## What held
* **Keys, UI (BR-2).**
  * The Owner sees six groups with 18 items, in the row's order.
  * The Case Officer and Case Manager each see exactly Firm profile, Terms, Advanced, Templates, Notifications, Trust and Help & support, under the groups Firm, Messages and Help. No empty group heading is drawn.
  * In the side menu's Settings group, the Officer sees only "Settings" and "Web form".
* **Keys, server (BR-4).**
  * Section pages opened by address as the Officer (Team, Licences, Import and the others) show the page's own refusal beside the hub menu, with no item marked.
  * As the Officer, these API calls answer 403: `GET /api/platform/staff`, `/licences`, `/billing`, `/imports`, `/firm-export`, `/roles`, `/settings/two-step`, `/audit`, and `POST /offices` (`MISSING_PERMISSION agent/settings:edit`). The Owner gets 200 on the same calls.
  * The branch has no API, schema or permission change.
* **Odd addresses.**
  * `/platform/settings/x`, `/platform/teamx` and `/platform//team` give "Page not found".
  * A query string or hash (`/platform/team?x=1#y`, `/platform/settings?tab=x`) keeps the marking.
  * Sub-addresses mark their section with `aria-current="true"`, and the side "Settings" entry gets "true" (Notifications and Help & support do not, per Q4). The sub-addresses tried: `/platform/offices/<id>`, `/platform/templates/<key>`, `/platform/import/new`, `/platform/your-data/export`, `/platform/activity-log`, `/platform/advanced/timings`, `/account/notifications/all` and `/platform/support/<id>`.
  * There is never more than one marked item in each nav.
* **Crumb trail.**
  * Hub firm sections and their sub-addresses read "Settings › …", with "Settings" linking to `/platform/settings`. The Activity log reads "Settings › Security & your data › Activity log".
  * The hub page's own trail is "Settings" alone, with no link.
  * Notifications and Help & support keep "My account › …".
* **Back, Forward and reload (BR-5).** Hub → Team (body item) → Offices (column item), then Back → Team → hub, then Forward → Team, reload, Forward → Offices. The address, the marked item and the h1 are right at each step.
* **Workspace tabs (BR-6, §8 M3).**
  * Hub items move the current tab: after hub → Team → Offices there is still one tab.
  * The side "Settings" entry opens a tab, and a second click focuses it.
  * Ctrl-clicking hub items opens background tabs up to the cap of 12, and the strip stays at 12.
  * Clicking a hub item whose section is already open in another tab brings that tab forward.
* **Widths.**
  * At 375 px: the narrow rows ("Settings sections"), with the "Settings" item marked.
  * At 768, 1023, 1024 and 1279 px: no hub column, and `main` keeps today's width (816 px at 1024).
  * At 1280 and 1440 px: the column is shown.
  * No horizontal scroll at any width. Branding, Templates and the Activity log lay out without overflow at 1280 px.
  * At 200 % zoom the CSS widths are these same widths, so the same results apply.
  * axe finds no serious or critical issue on the hub or Branding at any of these widths.
* **Keyboard.**
  * Tab walks the header, then the side menu, then the trail, then the hub items in order (focus ring visible), then the page.
  * Enter opens the item.
  * After the move, focus lands on `body`. The side menu and the trail behave the same, so this is not specific to this row.
* **Sign-out and sign-in.** On `/platform/team` the Owner signs out, then the Officer signs in through the stand-in card. The hub drops to the Officer's seven items, nothing is marked, and Team shows its refusal. The same holds for Case Manager → Officer on Templates.
* **Terms gate (428).**
  * I published a Sample PRIVACY_NOTICE pending only for user-T, then accepted it for everyone afterwards.
  * On `/platform/advanced` and `/platform/settings` the terms page replaces the body, and neither the hub column nor the hub list shows.
  * The trail ("Settings › Advanced") and the side menu stay, as on every staff page.
* **Duplicate ids.** The `hub-<group>` ids exist only on the hub page, once each.

Note for the Lead: during the run, something else on :4443 signed in user-R again about once a minute, and the Owner's tabs then showed "Signed in elsewhere". I re-ran those probes, or ran them as user-T. This is not a finding about the row.
