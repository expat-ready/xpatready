# PF-11s concept — Security & your data › Export, and the hold page's "Download your data" (addendum to PF-5s r2)

Row: BACKLOG PF-11s and its note row (Lead 31, 5 Dec). Sources: AG-16-20@87555207 (§3.5 "Key screens": one request
button, status, download, export history), SA-2-33@606e02e0, SA-2-38@041dd054, AUD-4s concept C5. API: PF-11 part 1
(merged; `api/src/platform/firm-export/`). Wording Sample. Legal points: Unconfirmed: no counsel.

## Job
A firm's Owner gets one copy of all the firm's data, also while the firm is on payment hold or set to cancel, and knows
the date the data goes. Admins see that it happened. Nobody else sees the page.

## Choices
* **C1 — Where it lives.** `main` has no "Settings" index; firm settings live in PF-6's My account menu. One menu entry,
  **Security & your data** (`/platform/your-data`), opens a small index with two cards: **Export**
  (`/platform/your-data/export`) and **Activity log** (`/platform/activity-log`, address unchanged). AUD-4s's own
  "Activity log" menu entry is removed (AUD-4s C5, the PF-11s note row); its page's crumbs become Security & your data ›
  Activity log. The entry shows to anyone holding any of `agent/firm-data-export:list`, `:request` or `agent/audit:read`
  (`AccountSection.key` takes a list: any one of them). Departure from AG-16's "Settings ›" path, as AUD-4s C5 (P-48).
* **C2 — Who (PF-11's keys, never the page's own rule).** Owner (`:request`): request button and Download on their own
  rows. Admin (`:list` only): the history, and in words "Only the firm's Owner can request or download the firm's data."
  Anyone else: a plain no-access notice and no menu entry. Only the requester downloads (PF-11: another person gets 404),
  so a row asked for by someone else says "Only the person who requested it can download it."
* **C3 — Status.** The five states of AG-16-20 in one word each: Queued, Ready, Downloaded, Expired, Failed (a pill
  plus a line: "Being made.", "Available until 12 Dec 2026.", "Downloaded …", "No longer available. Request a new
  download.", "Not made: <server's reason>. Request a new download."). While one is Queued the list is read again every
  3 s (Sample) and, while the person's own request is Queued, the request button is off (a second Owner may still ask:
  PF-11 allows it). One status region (role=status) stays on the page: after a press, focus moves to it and it says
  "We're making your download…"; when the person's own request turns Ready or Failed it says so (challenge M3, m4). No
  format or dataset picker (AG-16-20).
* **C4 — The hold page's panel (SA-2-38).** On Plan and billing, under the plan box, while `hold` is set or
  `cancelAtPeriodEnd` is true: **Download your data** — "Your data will be permanently deleted on 14 Jan 2027. Download it
  now and keep your own copy for as long as your professional rules require." The date is `hold.deletionDate` from
  `GET /api/platform/billing`. With no hold (set to cancel), the record has no deletion date, so the line is only "Download
  it now and keep your own copy…" (not known, not invented). Owner: a link styled as the primary button to the Export
  page. Others: the owner-only sentence. No legal duty, regulator or number of years (SA-2-38, rule 7). The Export page
  shows the same line at its top while the firm is on hold or set to cancel (SA-2-38 names "the data-download screen";
  challenge M2), read from the billing record when the person holds `agent/subscription:pay`.
* **C5 — Request safety.** One `operationId` per press, kept until the server answers, so a retry after a lost answer
  is the same request (PF-11: 201 then 200); a refusal shows the server's words and moves focus to them.
* **C6 — Download.** Fetched with the bearer token, saved under the server's file name (`firm-data-YYYY-MM-DD.zip`);
  nothing is saved if the session changed meanwhile (as AUD-4s's CSV); the history then reads Downloaded.

## States
Loading ("Loading downloads…"), empty ("No downloads requested yet."), list error with Retry, refusal words, queued,
ready, downloaded, expired, failed. 1024 and 1440 px; below 640 px the "By" column hides.

## Tests (`tests/check_pf11s_export_browser.ts`)
EX1 Owner by keyboard: menu → Security & your data → Export → Request → Queued → Ready → Download (a zip, "PK") → the row
reads Downloaded; one requested and one downloaded audit line. EX2 Admin: history visible, no request button, the
owner-only words; a Case Officer: no menu entry and the no-access words. EX3 hold page: the panel shows the deletion date
from the billing record and the Owner's link reaches Export; an Admin sees the words, no link; the panel's words name
no regulator, years or duty. EX4 axe clean and no sideways scroll at 1024 and 1440 on the hub, Export and the hold page.

## Challenge
See `challenge.md` (a fresh reader, before the label).
