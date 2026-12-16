// BULK-MINOR-E (bulk Minor lane E, screen wording; the tech lead's brief of 16 Dec): the rules of ten Minor fixes, read
// without a server: a FIX line and a fail-side line per row; each "main" line runs main 236fd5dd13's own words or
// expression (copied here) and shows it fails the same test. WIRED lines read the screen's or route's source and fail if
// it does not use the rule. No server, no database, no model call (US$0).
//   tsx --tsconfig studio/api/tsconfig.json studio/tests/check_bulk_minor_e.ts
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import * as E from "../web/src/runtime/minor-batch-e.ts";
import { providedBy, providersRuleWords } from "../web/src/runtime/providers-words.ts";
import { byFilingOrder, stampFileWords, withdrawnTooltip, WITHDRAWN_TOOLTIP } from "../engine/runtime/review.ts";
import { providersFor, type Candidate } from "../engine/runtime/case-checklist.ts";
import { LINK_FILE_WORDS } from "../contracts/person-link.ts";
import { recorder } from "./runtime/api.ts";

const { ok, summary } = recorder();
const at = (p: string) => readFileSync(fileURLToPath(new URL(`../${p}`, import.meta.url)), "utf8");

// ---- QA-800
{
  const own = { uploaded: "Document uploaded", "case.closed": "Case closed" };
  ok("QA-800 FIX: a case's opening lines read in words: \"Case opened\", \"Client record made\", \"Case officer assigned\"",
    E.entityLineWords("case:opened", own) === "Case opened" && E.entityLineWords("case client:added", own) === "Client record made" && E.entityLineWords("case:officer_assigned", own) === "Case officer assigned");
  ok("QA-800 FIX: any other bare-verb line reads \"<Entity>: <action>\", never \"Other change\"", E.entityLineWords("case filing:ready_to_file_reopened", own) === "Case filing: ready to file reopened", E.entityLineWords("case filing:ready_to_file_reopened", own));
  ok("QA-800 fail side: a line whose action the screen already words keeps its words; a dotted type is not this rule's (null)",
    E.entityLineWords("case document:uploaded", own) === "Document uploaded" && E.entityLineWords("case.sample-unknown-act", own) === null && E.entityLineWords("note", own) === null);
  const mainType = (action: string) => action;   // main: the line's type was the bare action, with no entity
  ok("QA-800 main: on main the opening line's type is the bare \"opened\", which the screen cannot word (fails the FIX test)", E.entityLineWords(mainType("opened"), own) === null);
  const t = at("api/src/case-notes/timeline.ts"), w = at("web/src/runtime/case-notes.tsx");
  ok("QA-800 WIRED: the timeline sends \"<entity>:<action>\" for an audit line (lineType) and the panel words it (entityLineWords)",
    /type: source === "audit" \? lineType\(r\.type, r\.entity\)/.test(t) && /action\.includes\("\."\) \|\| !entity \? action : `\$\{entity\}:\$\{action\}`/.test(t) && /entityLineWords\(l\.type, LINE_WORDS\)/.test(w));
  ok("QA-800 FIX (review nit 4): a finding added by hand and a stage's key details read in words, not \"Case: added\"",
    E.entityLineWords("case:added") === "Finding added by hand" && E.entityLineWords("case:changed") === "Stage key details changed");
}

// ---- QA-847
{
  const done = { phase: "done", words: "" }, running = { phase: "uploading", words: "Uploading… 40%" };
  ok("QA-847 FIX: once the file's own line holds the new file, the status line is empty (\"Uploaded ✓\" is said once)", E.uploadStatusWords(done, { removed: false }) === "" && E.uploadStatusWords(done, { removed: true }) === "");
  ok("QA-847 fail side: while it runs the status says the progress; done before the list holds the file, it says the checking words; failed, nothing (the alert says it)",
    E.uploadStatusWords(running, null) === "Uploading… 40%" && E.uploadStatusWords(done, null) === LINK_FILE_WORDS.checking && E.uploadStatusWords({ phase: "failed", words: "x" }, null) === "" && E.uploadStatusWords(null, null) === "");
  const mainStatus = (newFile: { removed: boolean } | null): string => !newFile ? LINK_FILE_WORDS.checking : newFile.removed ? LINK_FILE_WORDS.notKept : LINK_FILE_WORDS.uploaded;
  ok("QA-847 main: main's status line still said \"Upload complete\" beside the file's line (fails the FIX test)", mainStatus({ removed: false }) !== "");
  const s = at("web/src/runtime/link-page.tsx");
  ok("QA-847 WIRED: link-page.tsx's status line is uploadStatusWords(up, newFile)", /data-upload-words=\{up\?\.phase \?\? ""\}>\{uploadStatusWords\(up, newFile\)\}/.test(s) && !/LINK_FILE_WORDS\.uploaded/.test(s));
}

// ---- QA-353
{
  const s = at("api/src/case-documents.ts");
  const fn = /export function nothingToReadWords\(onFile: string\[\]\): string \{[\s\S]*?\n\}/.exec(s)?.[0] ?? "";
  // The function is pure: run its source (the API module itself needs a database to import).
  const nothingToReadWords = !fn ? () => "(no nothingToReadWords in case-documents.ts)" : new Function(`${fn.replace(/^export /, "").replace(/\(onFile: string\[\]\): string/, "(onFile)")}; return nothingToReadWords;`)() as (x: string[]) => string;
  const one = nothingToReadWords(["Proof of financial support"]), two = nothingToReadWords(["Proof of financial support", "Letter of invitation"]);
  ok("QA-353 FIX: with a document on file that gives no fact of the section, the words name it and say to type the answers, never \"upload it\"",
    /Proof of financial support is on file/.test(one) && /Type the answers\./.test(one) && !/upload/i.test(one) && /Proof of financial support and Letter of invitation are on file/.test(two), [one, two]);
  ok("QA-353 fail side: with nothing on file, the officer is still asked to upload one on the checklist line", /upload it on the person's checklist line/.test(nothingToReadWords([])));
  ok("QA-353 main: main's one sentence asked to upload a document already uploaded (fails the FIX test)", /upload it/.test("No document of this person can give a fact of this section yet: upload it on the person's checklist line."));
  ok("QA-353 fail side (break F3): only documents about this person are named; another person's document (an absent parent's passport copy) never is",
    /read\.filter\(\(x\) => !inScope\.includes\(x\) && x\.about === who\.subjectId\)/.test(s));
  ok("QA-353 WIRED: fill-from-documents answers nothingToReadWords(onFile), onFile from the section's scope", /: nothingToReadWords\(onFile\) \}/.test(s) && /const \{ docs, byPerson, who, onFile \} = await this\.scope\(/.test(s) && /const onFile = \[\.\.\.new Set\(read\.filter\(\(x\) => !inScope\.includes\(x\)/.test(s));
}

// ---- QA-436
{
  ok("QA-436 FIX: once every filing in the round is approved, the page says so and names the next step", /^All 3 filings are approved\. Next: Ready to file/.test(E.roundDoneWords([{ status: "approved" }, { status: "approved" }, { status: "approved" }]) ?? ""));
  ok("QA-436 fail side: while any filing is not approved (or none), no done words", E.roundDoneWords([{ status: "approved" }, { status: "under_review" }]) === null && E.roundDoneWords([]) === null);
  ok("QA-436 fail side (review I-1): an approval since withdrawn, or an older round, is not done",
    E.roundDoneWords([{ status: "approved", latest: true, withdrawn: ["item-1"] }]) === null && E.roundDoneWords([{ status: "approved", latest: false, withdrawn: [] }]) === null
      && E.roundDoneWords([{ status: "approved", latest: true, withdrawn: [] }]) !== null);
  const order = ["principal", "spouse", "child"], rows = [{ filingId: "spouse" }, { filingId: "gone" }, { filingId: "principal" }];
  ok("QA-436 FIX: the round's filings are in the case's filing order (the principal's first); one no longer listed goes last",
    [...rows].sort(byFilingOrder(order, (r) => r.filingId)).map((r) => r.filingId).join(",") === "principal,spouse,gone");
  ok("QA-436 main: main kept the order the filings were ticked in (spouse first; fails the FIX test)", rows.map((r) => r.filingId)[0] === "spouse");
  const w = at("web/src/runtime/representative-review.tsx"), a = at("api/src/review-rounds.ts");
  ok("QA-436 WIRED: the review page shows roundDoneWords with a way to Ready to file; the API sorts the round by byFilingOrder",
    /roundDoneWords\(v\.filings\) \?/.test(w) && /nav\(`\/cases\/\$\{id\}#readiness-h`\)\} data-round-next>Open Ready to file/.test(w) && /rows\.sort\(byFilingOrder\(view\.filings\.map\(\(f\) => f\.id\), \(r\) => r\.filingId\)\)/.test(a));
}

// ---- QA-378
{
  const file = stampFileWords({ waits: false, stamped: true, kind: "validated_copy", online: false, barcode: true, fileWithdrawn: true, stampedOn: "10 Nov" });
  ok("QA-378 FIX: on a file withdrawal the stamp line names an earlier copy, and the tooltip names the file, not a fact",
    file === "Stamped on 10 Nov with an earlier validated copy: not the file filed now" && !/fact/.test(withdrawnTooltip("file")) && /validated copy filed since/.test(withdrawnTooltip("file")), [file, withdrawnTooltip("file")]);
  ok("QA-378 FIX: the button says Re-approve with the file now filed when only the file changed; \"changed form\" when a fact did",
    E.reapproveWords([{ withdrawn_words: "Approval withdrawn: the validated copy read back since is not the file this approval stamped. Re-approve to stamp the file that is filed." }]) === "Re-approve 1 form with the file now filed"
    && E.reapproveWords([{ withdrawn_words: "Approval withdrawn: Date of birth changed by Client A." }, { withdrawn_words: "Approval withdrawn: the validated copy read back since …" }]) === "Re-approve 2 changed forms");
  const none = (online: boolean) => stampFileWords({ waits: false, stamped: true, kind: "none", online, barcode: false, fileWithdrawn: false, stampedOn: null });
  ok("QA-378 FIX: \"an online form has none\" only on an Online form; a PDF-upload form's stamp line does not say it", /online form/.test(none(true)) && !/online/.test(none(false)), [none(true), none(false)]);
  ok("QA-378 fail side: a fact withdrawal keeps its tooltip; a current stamp keeps \"Stamped with the validated copy read back\"",
    withdrawnTooltip("facts") === WITHDRAWN_TOOLTIP && stampFileWords({ waits: false, stamped: true, kind: "validated_copy", online: false, barcode: true, fileWithdrawn: false, stampedOn: "10 Nov" }) === "Stamped with the validated copy read back"
    && stampFileWords({ waits: true, stamped: false, kind: "waits", online: false, barcode: false, fileWithdrawn: false, stampedOn: null }) === "Not stamped: waits for an answer");
  ok("QA-378 main: main's tooltip said a fact changed for a file withdrawal too (fails the FIX test)", /a fact on it changed/.test(WITHDRAWN_TOOLTIP));
  const a = at("api/src/review-rounds.ts"), w = at("web/src/runtime/representative-review.tsx");
  ok("QA-378 WIRED: the API words the tooltip by withdrawnTooltip(st.why) and the stamp line by stampFileWords; the page's button and dialog by reapproveWords",
    /withdrawnTooltip\(st\.why\)/.test(a) && /words: stampFileWords\(\{ waits, stamped: !!f\.stampedAt, kind, online: now\?\.channel === "ONLINE"/.test(a) && /fileWithdrawn: st\.state === "approval_withdrawn" && st\.why === "file"/.test(a)
    && /\{reapproveWords\(changedForms\)\}<\/Button>/.test(w) && /title=\{`\$\{reapproveWords\(forms\)\}\?`\}/.test(w));
}

// ---- QA-435
{
  const d = at("web/src/pages/workspace/documents.tsx"), p = at("web/src/pages/workspace/preview.tsx"), y = at("samples/own-yes-no.json");
  ok("QA-435 FIX: the Documents tab and the preview note no longer say \"(M3)\" on screen", !/document reader \(M3\);/.test(d) && !/document reader \(M3\);/.test(p) && /comes with the document reader; until then/.test(d));
  // "(CIC on the form)" stays: the meaning is in released snapshots (samples/own-yes-no.json), and a change there moves
  // every pinned case's release fingerprint (check_bk16_family_forms_api.ts). Out of a wording bulk; handed back to qa.
  ok("QA-435 fail side: the released research-contact meaning is main's, word for word (a release text change is not this PR's)", (y.match(/by IRCC \(CIC on the form\), or an organization/g) ?? []).length === 3);
}

// ---- QA-1212
{
  const p = (id: string, role: string, age: number | null): Candidate => ({ id, role: role as Candidate["role"], label: `Sample ${id}`, applies: true, age });
  const unknown = providersFor([], [p("Q", "principal", null), p("S", "spouse", 17)], "2026-12-16");
  const known = providersFor([], [p("Q", "principal", 40), p("S", "spouse", 17)], "2026-12-16");
  ok("QA-1212 FIX: a principal of unknown age is named by the condition (\"once their birth date shows 18\"), not by name",
    providedBy({ providers: unknown.providers, providers_rule: unknown.rule }) === "the principal applicant, once their birth date shows 18" && /once their birth date shows 18 or older/.test(unknown.words) && !/Sample Q/.test(unknown.words),
    [providedBy({ providers: unknown.providers, providers_rule: unknown.rule }), unknown.words]);
  ok("QA-1212 FIX: the rule line under it says the same", /once their birth date shows 18/.test(providersRuleWords({ providers: unknown.providers, providers_rule: unknown.rule })));
  ok("QA-1212 fail side: a principal of known age (18 or older) is still named", providedBy({ providers: known.providers, providers_rule: known.rule }) === "Sample Q" && /Sample Q, the principal applicant, provides it/.test(known.words) && !known.providers[0].once_18);
  ok("QA-1212 main: main named the principal of unknown age (fails the FIX test)", ["Sample Q"].join(" and ") !== "the principal applicant, once their birth date shows 18");
}

// ---- QA-368
{
  ok("QA-368 FIX: once the adult accepted their link, the principal's Resend says first that it ends the link in use",
    /Resend sends a new link to p•••@example\.com: the one Sample Partner uses stops working/.test(E.resendEndsLinkWords("Sample Partner", { state: "accepted" }, "new", "p•••@example.com") ?? ""));
  ok("QA-368 fail side: no such words while the link is only sent, or when Resend keeps the link working (\"same\")",
    E.resendEndsLinkWords("Sample Partner", { state: "sent" }, "new", "p•••") === null && E.resendEndsLinkWords("Sample Partner", { state: "accepted" }, "same", "p•••") === null && E.resendEndsLinkWords("Sample Partner", null, "new", "p•••") === null);
  const s = at("web/src/runtime/privacy.tsx");
  ok("QA-368 WIRED: the principal's Resend opens a confirm when it ends the link (words shown before the press)",
    /onClick=\{\(\) => \(ends \? setDialog\("resend"\) : resend\.mutate\(undefined\)\)\} data-resend>/.test(s) && /data-resend-ends>\{ends\}/.test(s) && /title=\{`Send \$\{person\.label\} a new link\?`\} description=\{ends\}/.test(s));
  ok("QA-368 main: main's Resend sent at once with no words (fails the WIRED test)", !/onClick=\{\(\) => \(ends \?/.test("onClick={() => resend.mutate(undefined)}"));
  ok("QA-368 fail side (break F2): a double click on Send a new link sends one link: the press is held by a ref until the send settles",
    /onClick=\{\(\) => \{ if \(sending\.current\) return; sending\.current = true; resend\.mutate/.test(at("web/src/runtime/privacy.tsx")));
}

process.exit(summary() ? 1 : 0);
