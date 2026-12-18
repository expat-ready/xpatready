// MINOR-BATCH-B (bulk Minor lane B, web runtime and pages; the tech lead's brief of 16 Dec): the rules of ten Minor fixes,
// read without a server, a FIX line and a fail-side line per row; each "main" line runs main 4cb1d34531's own expression
// (copied here) and shows it fails the same test. WIRED lines read the screen's source and fail if the screen does not
// use the rule. No server, no database, no model call (US$0).
//   tsx --tsconfig studio/api/tsconfig.json studio/tests/check_minor_batch_b.ts
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import * as B from "../web/src/runtime/minor-batch-b.ts";
import { ADDRESS_NEEDS } from "../contracts/runtime.ts";
import { recorder } from "./runtime/api.ts";

const { ok, summary } = recorder();
const src = (p: string) => readFileSync(fileURLToPath(new URL(`../web/src/${p}`, import.meta.url)), "utf8");

// ---- QA-523
{
  const main403 = () => "Your role does not allow this now. An Owner, Admin or Case manager can.";
  ok("QA-523 FIX: a 403 on Reopen names only the Owner and the Case manager (Admin cannot reopen)", !/Admin/.test(B.decisionRoleWords("reopen")) && /Owner or Case manager/.test(B.decisionRoleWords("reopen")), B.decisionRoleWords("reopen"));
  ok("QA-523 fail side: a 403 on a decision, withdrawal or closing still names Admin", ["decide", "withdraw", "close"].every((a) => /Owner, Admin or Case manager/.test(B.decisionRoleWords(a as B.DecisionAct))));
  ok("QA-523 main: main's words name Admin for Reopen too (fails the FIX test)", /Admin/.test(main403()));
  ok("QA-523 FIX: a withdrawn case with no decisions read shows no pill, never \"Closed\"", B.casePillWords("CLOSED", null) === null && B.casePillWords("CLOSED", { status: "CLOSED", closeOutcome: "WITHDRAWN" }) === "Withdrawn", B.casePillWords("CLOSED", null));
  ok("QA-523 fail side: an open case reads Open with or without the read; a closed one read as closed reads Closed", B.casePillWords("OPEN", null) === "Open" && B.casePillWords("CLOSED", { status: "CLOSED", closeOutcome: "CLOSED_BY_STAFF" }) === "Closed");
  const mainPill = (status: string, read?: { status: string; closeOutcome: string | null } | null) => (read?.status ?? status) === "OPEN" ? "Open" : read?.closeOutcome === "WITHDRAWN" ? "Withdrawn" : "Closed";
  ok("QA-523 main: main's pill says \"Closed\" with no read (fails the FIX test)", mainPill("CLOSED", null) === "Closed");
  const s = src("runtime/case-decision.tsx");
  ok("QA-523 WIRED: case-decision.tsx words its 403 by act and its pill by casePillWords", /decisionRoleWords\(act/.test(s) && /casePillWords\(/.test(s) && !/An Owner, Admin or Case manager can\."\s*:/.test(s));
}

// ---- QA-433
{
  const full = B.addRoleOffer({ label: "Spouse or partner (travelling)", max: 1, has: 1 });
  ok("QA-433 FIX: with its one spouse the Add button is not offered as working, and says why", full.full && full.why === "The release allows at most 1 spouse or partner (travelling) on a case; this case has 1.", full);
  const room = B.addRoleOffer({ label: "Child", max: 5, has: 2 });
  ok("QA-433 fail side: a role with room is offered with no reason", !room.full && room.why === null, room);
  const s = src("runtime/filing-changes.tsx");
  ok("QA-433 WIRED: filing-changes.tsx disables a full role's Add with addRoleOffer's words", /addRoleOffer\(r\)/.test(s) && /disabled=\{o\.full\}/.test(s));
}

// ---- QA-313
{
  const day = (at: string) => at.slice(0, 10), nameOf = (w: string) => (w === "u1" ? "Case officer (Sample)" : w);
  const changes: B.FilingChange[] = [
    { kind: "add_back", subject: "p2", reason: "Travelling after all", by: "u1", at: "2026-12-16T10:00:00Z" },
    { kind: "remove_filing", subject: "p2", reason: "Not travelling", by: "u1", at: "2026-12-15T10:00:00Z" },
    { kind: "remove_filing", subject: "p3", reason: "Stays home", by: "u1", at: "2026-12-14T10:00:00Z" },
  ];
  const back = B.rowChange(changes, "p2", true);
  ok("QA-313 FIX: after Add filing back the row shows the add-back and its reason", !!back && B.rowChangeWords(back, day, nameOf) === "Added back 2026-12-16 by Case officer (Sample): “Travelling after all”", back && B.rowChangeWords(back, day, nameOf));
  const gone = B.rowChange(changes, "p3", false);
  ok("QA-313 fail side: a removed person still shows the removal", !!gone && B.rowChangeWords(gone, day, nameOf) === "Removed 2026-12-14 by Case officer (Sample): “Stays home”");
  ok("QA-313 fail side: a person never changed shows nothing; one removed then added back long ago and removed again shows the removal", B.rowChange(changes, "p1", true) === undefined
    && B.rowChange([{ kind: "remove_filing", subject: "p4", reason: "x", by: "u1", at: "2" }, { kind: "add_back", subject: "p4", reason: "y", by: "u1", at: "1" }], "p4", false)?.kind === "remove_filing");
  const mainLast = (s: string, applies: boolean) => !applies ? changes.find((c) => c.subject === s && (c.kind === "remove_filing" || c.kind === "travelling_flag")) : undefined;
  ok("QA-313 main: main shows nothing on an added-back row (fails the FIX test)", mainLast("p2", true) === undefined);
  const s = src("runtime/filing-changes.tsx");
  ok("QA-313 WIRED: filing-changes.tsx shows rowChange's words on every row", /rowChange\(hist\.data\?\.changes, p\.subject_id, p\.applies\)/.test(s) && /rowChangeWords\(/.test(s));
}

// ---- QA-413
{
  const s = src("runtime/filing-changes.tsx");
  const nameCells = [...s.matchAll(/<td className="([^"]*)"[^>]*>\{p\.label\}|<td className="([^"]*)" data-filing-principal/g)].map((m) => m[1] ?? m[2]);
  ok("QA-413 FIX: People and filings' person and principal cells wrap between words (no overflow-wrap:anywhere)", nameCells.length === 2 && nameCells.every((c) => !c.includes("[overflow-wrap:anywhere]")), nameCells);
  ok("QA-413 fail side: the name cells use break-word (a column widens to its longest word) and the table keeps its own scroll box", nameCells.every((c) => c.includes(B.NAME_CELL_WRAP)) && /relative overflow-x-auto/.test(s));
}

// ---- QA-412
{
  const sponsor = { applicants: [], owner: { subject: "sponsor", label: "Sample Sponsor S" } };
  ok("QA-412 FIX: a co-filed sponsorship (no applicants) is named by its owner, the sponsor", B.filingWho(sponsor, "A person") === "Sample Sponsor S" && B.filingWho(sponsor, "this") === "Sample Sponsor S");
  ok("QA-412 fail side: a filing with an applying person is named by them; one with nothing known keeps the fallback",
    B.filingWho({ applicants: [{ label: "Sample Child", mode: "declared_only" }, { label: "Sample Principal S", mode: "applying" }] }, "A person") === "Sample Principal S"
    && B.filingWho({ applicants: [], owner: null }, "A person") === "A person"
    && B.filingWho({ applicants: [{ label: "Sample Spouse", subject: "s", mode: "applying" }, { label: "Sample Principal S", subject: "p", mode: "applying" }], owner: { subject: "p", label: "Sample Principal S" } }, "this") === "Sample Principal S");
  const mainWho = (f: { applicants: { label: string; mode?: string }[] }) => f.applicants.find((a) => a.mode === "applying")?.label ?? f.applicants[0]?.label ?? "A person";
  ok("QA-412 main: main names the sponsor's filing \"A person\" (fails the FIX test)", mainWho(sponsor) === "A person");
  // CL-L (bug cluster L): the screens now name a filing through the one helper, lib/display-name.ts filingDisplayName.
  ok("QA-412 WIRED: submission.tsx and forms.tsx name a filing through the one display-name helper (CL-L)", /filingDisplayName\(f\)/.test(src("runtime/submission.tsx")) && /filingDisplayName\(f\)/.test(src("runtime/forms.tsx")));
}

// ---- QA-288
{
  const a = B.copyButtonName("6 Nov, 09:51", "IMM 5257", "Client A (Sample)"), b = B.copyButtonName("6 Nov, 09:51", "IMM 5645", "Client A (Sample)");
  ok("QA-288 FIX: two copies made in the same minute have different button names, each naming its form and person", a !== b && a.includes("IMM 5257") && a.includes("Client A (Sample)"), [a, b]);
  ok("QA-288 fail side: the name still starts \"the copy of <date>\" (Download the copy of …, as the copy line's checks read it)", a.startsWith("the copy of 6 Nov, 09:51"));
  const mainName = (at: string) => `the copy of ${at}`;
  ok("QA-288 main: main's two names are equal (fails the FIX test)", mainName("6 Nov, 09:51") === mainName("6 Nov, 09:51"));
  const s = src("runtime/forms.tsx");
  ok("QA-288 WIRED: forms.tsx's Download and View form name the copy with copyButtonName", /aria-label=\{`Download \$\{copyButtonName\(/.test(s) && /label=\{copyButtonName\(/.test(s));
}

// ---- QA-357
{
  ok("QA-357 FIX: kept private with no link sent, the card does not say they answer on their own link", !/own link/.test(B.privateHeadline("Sample Child 19").words) && B.privateHeadline("Sample Child 19").words === "Sample Child 19's answers are private to them and the firm");
  ok("QA-357 FIX: after a take back, the card does not say they answer on their own link", !/own link/.test(B.privateHeadline("Sample Partner", "taken_back").words));
  ok("QA-357 fail side: while the link works (sent or accepted) it says they answer on their own link", B.privateHeadline("Sample Partner", "sent").words === "Sample Partner is answering on their own link" && B.privateHeadline("Sample Partner", "accepted").answering);
  const mainWords = (label: string) => `${label} is answering on their own link`;
  ok("QA-357 main: main's words say \"own link\" after a take back (fails the FIX test)", /own link/.test(mainWords("Sample Partner")));
  ok("QA-357 WIRED: privacy.tsx's card takes the link state and words it with privateHeadline", /privateHeadline\(label, link\)/.test(src("runtime/privacy.tsx")) && /link=\{person\.link\?\.state\}/.test(src("runtime/privacy.tsx")));
}

// ---- QA-1320
{
  const pc = "A Canadian postal code looks like A1A 1A1.";
  const only = B.invalidBoxes([pc], { [pc]: "postal_code" }, ADDRESS_NEEDS);
  ok("QA-1320 FIX: a wrong postal code marks only the postal code box", !!only && only.size === 1 && only.has("postal_code"), only && [...only]);
  const city = B.invalidBoxes(["Enter the city or town."], {}, ADDRESS_NEEDS);
  ok("QA-1320 FIX: a missing city marks only the city box", !!city && [...city].join() === "city");
  ok("QA-1320 fail side: a problem of the whole address marks every box (null); no problem marks none",
    B.invalidBoxes(["This address is not complete."], {}, ADDRESS_NEEDS) === null && B.invalidBoxes([], {}, ADDRESS_NEEDS)?.size === 0);
  ok("QA-1320 main: main marks every box for any problem (fails the FIX test: postal code alone)", (() => { const invalid = [pc].length > 0; return ["province", "country", "postal_code"].every(() => invalid); })());
  const s = src("runtime/questionnaire.tsx");
  ok("QA-1320 WIRED: questionnaire.tsx marks an address or date box by invalidBoxes", /invalidBoxes\(errors, q\.answer\?\.problem_parts, ADDRESS_NEEDS\)/.test(s) && /aria-invalid=\{boxBad\(part\)/.test(s) && /aria-describedby=\{bad\?\.has\(part\) \? noteId/.test(s));
}

// ---- QA-386
{
  ok("QA-386 FIX: a recorded Paper filing's header reads Done and its mailing step reads done", B.paperHeader({ words: "In progress", tone: "info" }, true).words === "Done" && B.mailStep("Mail the signed form", true).done && !/not recorded/.test(B.mailStep("Mail the signed form", true).words));
  ok("QA-386 fail side: before the submission is recorded the header keeps its state and the mailing step says it is not recorded", B.paperHeader({ words: "In progress", tone: "info" }, false).words === "In progress" && B.mailStep("Mail the signed form", false).words === "Mail the signed form. It is not recorded in the product yet.");
  const s = src("runtime/sign-steps.tsx");
  ok("QA-386 WIRED: sign-steps.tsx words the header and the mailing step through paperHeader and mailStep", /paperHeader\(/.test(s) && /mailStep\(s\.words, recorded\)/.test(s) && !/It is not recorded in the product yet/.test(s));
  ok("QA-386 fail side (review N2): the header reads Done only when every pen step also counts, never over a step that reads not done", /paperHeader\(st, recorded && PEN_STEPS\.every\(\(k\) => !!done\[k\]\)\)/.test(s));
}

// ---- QA-1141
{
  // A stand-in for the list: the entry appears only on the third look (the re-render after the read), as on the page.
  let looks = 0, focused = "";
  const el = (name: string, kids: Record<string, unknown> = {}) => ({ name, focus: () => { focused = name; }, querySelector: (sel: string) => (sel === B.ENTRY_FIELD ? kids.field ?? null : null) });
  const entries = () => (++looks >= 3 ? [el("entry 1", { field: el("entry 1 field") }), el("entry 2", { field: el("entry 2 field") })] : [el("entry 1", { field: el("entry 1 field") })]);
  const root = { querySelectorAll: () => entries() } as unknown as ParentNode;
  B.focusNewEntry(() => root, 1);
  await new Promise((r) => setTimeout(r, 300));
  ok("QA-1141 FIX: after Add an entry, focus goes to the new entry's first field once it is drawn", focused === "entry 2 field", { focused, looks });
  focused = ""; looks = 0;
  const none = { querySelectorAll: () => [el("entry 1", { field: el("entry 1 field") })] } as unknown as ParentNode;
  B.focusNewEntry(() => none, 1, 2);
  await new Promise((r) => setTimeout(r, 300));
  ok("QA-1141 fail side: with no new entry drawn, focus is not moved to an older one", focused === "", focused);
  const s = src("runtime/questionnaire.tsx");
  ok("QA-1141 WIRED: the client's list part focuses the new entry, and the remove confirm offers Keep first with the focus on it", /focusNewEntry\(\(\) => list\.current, before\)/.test(s) && /data-entry/.test(s) && /autoFocus onClick=\{\(\) => setRemoving\(null\)\}>Keep<\/Button><Button [^>]*variant="destructive"/.test(s));
  // Its screen check: tests/qa/minor-sweep-e4/check_qa1141_list_focus.ts (FAIL on main: focus BODY after both steps).
}

process.exit(summary() ? 1 : 0);
