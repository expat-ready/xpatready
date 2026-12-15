// QA-1182 (qa milestone golden journeys, GJ re-walk batch 4, 14 Dec; GJ14 "Renewal or extension"; row SA1B-KEYDATES,
// "runtime + screens", "Status expiry date typed from the decision letter"): a staff member can type the status expiry only
// through the API (POST /api/runtime/cases/:id/milestones/status-expiry, SA1B-KEYDATES #6741); no screen sends it, so the
// journey cannot be walked by screens (gate A, P-348 (3)). A code check, no copy, US$0: it failed on 4874715276 and passes once a
// web screen sends that route with the request body the contract names (decisionId, expiresOn). When it passes, qa walks the
// screen as a person (record against an approved decision, a past date refused in words, the step and its four reminders
// shown on Government steps) before GJ14 counts. Passes on main since GJ14-FIX (#7074, 15 Dec): kept as a regression guard.
//   tsx studio/tests/qa/check_qa_1182_status_expiry_screen.ts
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { recorder } from "../runtime/api.ts";

const WEB = join(import.meta.dirname, "..", "..", "web", "src");
const { ok, summary } = recorder();
const files: string[] = [];
const walk = (d: string) => { for (const n of readdirSync(d)) { const f = join(d, n); if (statSync(f).isDirectory()) walk(f); else if (/\.(tsx?|jsx?)$/.test(n)) files.push(f); } };
walk(WEB);
const senders = files.filter((f) => /milestones\/status-expiry/.test(readFileSync(f, "utf8")));
ok("QA-1182 control: the web source was read", files.length > 100, files.length);
ok("QA-1182 (main's QA-1211): a web screen sends POST …/milestones/status-expiry (staff can type the status expiry from a decision letter)", senders.length > 0, senders.map((f) => f.slice(WEB.length + 1)));
const withBody = senders.filter((f) => { const t = readFileSync(f, "utf8"); return /expiresOn/.test(t) && /decisionId/.test(t); });
ok("QA-1182: that screen sends the decision and the date (decisionId, expiresOn), as RecordStatusExpiryBody names them", withBody.length > 0, withBody.map((f) => f.slice(WEB.length + 1)));
process.exit(summary() ? 1 : 0);
