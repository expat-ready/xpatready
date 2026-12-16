// Bulk Minor lane F (messages and email), 16 Dec (the founder's ask: bulk PRs so the open-bug count moves). One section per
// qa/BUGS.md row this PR fixes; each section fails on origin/main 236fd5dd13 and passes with its fix. The pure sections run
// first (no server, no database); the others use an isolated copy's database. Sample rows only, live AI off, US$0.
// Run from prototype/:
//   zsh studio/tools/isolated.sh screens_bmf 4529 start && tsx studio/tests/check_bulk_minor_messages_f.ts 4529 xr_studio_screens_bmf
import "reflect-metadata";
import { unsubscribeHeaders, UnsubscribeTokens } from "../api/src/platform/messages/channels/email/unsubscribe.ts";
import { recorder } from "./runtime/api.ts";

const [PORT, DBNAME] = [Number(process.argv[2] ?? 4529), process.argv[3] ?? "xr_studio_screens_bmf"];
if (PORT === 4400 || DBNAME === "xr_studio_demo") { console.log("refused: never the demo on :4400"); process.exit(2); }
const { ok, summary } = recorder();
const F = "00000000-0000-4000-8000-0000000000f1", O = "00000000-0000-4000-8000-0000000000a1";

// ------------------------------------------------------------------------------------------------ QA-627 (pure)
// The one-click unsubscribe withdraws email marketing only, so only a marketing email carries its headers.
{
  const tokens = new UnsubscribeTokens(null);   // a key of its own for this run
  const h = (cls: "MARKETING" | "SERVICE" | "TRANSACTIONAL") => unsubscribeHeaders({ firmId: F, outboxId: O, class: cls }, tokens, "https://app.example");
  ok("QA-627 pass: a marketing email carries List-Unsubscribe and List-Unsubscribe-Post (one click)", /\/api\/public\/unsubscribe\/[A-Za-z0-9_-]+>$/.test(h("MARKETING")["List-Unsubscribe"] ?? "") && h("MARKETING")["List-Unsubscribe-Post"] === "List-Unsubscribe=One-Click", h("MARKETING"));
  ok("QA-627 fail: a service email carries no unsubscribe header (the click would stop marketing only)", Object.keys(h("SERVICE")).length === 0, h("SERVICE"));
  ok("QA-627 pass: a transactional email carries none (as before)", Object.keys(h("TRANSACTIONAL")).length === 0, h("TRANSACTIONAL"));
}

const failed = summary();
console.log(`${failed ? "FAIL" : "PASS"}  bulk Minor lane F: ${failed} failed`);
process.exit(failed ? 1 : 0);
