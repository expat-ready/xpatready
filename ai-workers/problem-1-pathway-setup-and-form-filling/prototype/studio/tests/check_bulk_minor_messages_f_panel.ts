// Bulk Minor lane F (messages and email), 16 Dec: QA-1061, the Messages card's words. The card reads only what this app
// sent (GET /api/platform/messages), so beside a lead page's Emails card it must not say it holds every email. Pure: the
// real component rendered to HTML with its query answer put in the cache (no server, no browser, no database).
// Run from prototype/ (run-suites.sh runs every tsx suite with the api tsconfig, so the check runs itself again under the
// web one, which has the web files' "@/" path):
//   tsx studio/tests/check_bulk_minor_messages_f_panel.ts
import { spawnSync } from "node:child_process";
import { join } from "node:path";
import * as React from "react";
import { recorder } from "./runtime/api.ts";

if (process.env.BMF_PANEL_WEB !== "1") {
  const studio = join(import.meta.dirname, "..");
  const r = spawnSync(join(studio, "node_modules", ".bin", "tsx"), ["--tsconfig", join(studio, "web", "tsconfig.json"), import.meta.filename], { stdio: "inherit", env: { ...process.env, BMF_PANEL_WEB: "1" } });
  process.exit(r.status ?? 1);
}

(globalThis as unknown as { React: typeof React }).React = React;   // the web files are compiled for the browser's JSX runtime
const { QueryClient, QueryClientProvider } = await import("@tanstack/react-query");
const { renderToStaticMarkup } = await import("react-dom/server");
// The web module by its web path ("@/", the web tsconfig this check runs under); the api typecheck, which reads tests/,
// has no "@/" path, so the name is a value and the import is typed here.
const PANEL = "@/modules/platform/messages/messages-panel";
const { MessagesPanel } = await import(PANEL) as { MessagesPanel: React.ComponentType<{ subject: { kind: "LEAD" | "FO_PERSON" | "CASE_PARTY"; id: string } }> };
const { ok, summary } = recorder();

const render = (kind: "LEAD" | "FO_PERSON" | "CASE_PARTY") => {
  const qc = new QueryClient();
  qc.setQueryData(["pf", "messages", kind, "x"], { pages: [{ messages: [], nextCursor: null }], pageParams: [null] });
  return renderToStaticMarkup(React.createElement(QueryClientProvider, { client: qc }, React.createElement(MessagesPanel, { subject: { kind, id: "x" } })))
    .replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
};

// ------------------------------------------------------------------------------------------------ QA-1061 (pure)
{
  const lead = render("LEAD"), person = render("FO_PERSON"), party = render("CASE_PARTY");
  ok("QA-1061 fail: the lead page's card no longer says it holds every email to the person", !/Every email to this person/.test(lead), lead);
  ok("QA-1061 pass: it says it holds the emails this app sent, and that a connected mailbox's emails and replies are under Emails",
    /Emails this app sent to this person/.test(lead) && /connected mailbox, and replies to them, are under Emails/.test(lead), lead);
  ok("QA-1061 fail: with none, it says no email was sent from this app (not \"No messages yet.\", above an Emails card that has some)",
    /No emails sent from this app yet\./.test(lead) && !/No messages yet/.test(lead), lead);
  ok("QA-1061 pass: the person view says the same; the case page's card keeps no line about leads", /Emails this app sent/.test(person) && !/leads/.test(party) && /No emails sent from this app yet\./.test(party), { person, party });
}

const failed = summary();
console.log(`${failed ? "FAIL" : "PASS"}  bulk Minor lane F (Messages card): ${failed} failed`);
process.exit(failed ? 1 : 0);   // the query client's timers would keep the process open
