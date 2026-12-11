// PL-9 part 1 (CR-353; research G10): the help entries, one typed list. Each is 2 to 5 plain sentences saying only what the
// app does on that step, and one same-tab link (P-993 (1)). No immigration value (program, form, fee, threshold, document
// rule) is ever named here: those stay on the screens that cite them (P-170). The "?" beside each step (help-tip.tsx) and the
// help centre at /help (help-page.tsx) both read this list, so a step's help is written once. Pure, no React:
// tests/check_pl9_help.ts reads it on plain data.

export type HelpEntry = {
  /** Stable id: the "?"'s `data-help-tip` and the help centre's anchor (`/help#<id>`). */
  id: string;
  /** The step's name, as the "?" says it ("Help: <title>") and the panel's title. */
  title: string;
  /** Where the step is, in plain words, for the help centre. */
  where: string;
  /** 2 to 5 sentences, each ending in a full stop. */
  sentences: string[];
  /** One link, in the same tab, to an address the app routes. */
  link: { label: string; to: string };
};

export const HELP: readonly HelpEntry[] = [
  {
    id: "pricing", title: "Choosing a plan", where: "Pricing",
    sentences: [
      "Each card shows one plan and what it includes.",
      "Switch between Monthly and Yearly to compare what each plan costs over that period.",
      "No card is needed to sign up, and plan names and prices shown here are Sample.",
    ],
    link: { label: "How we protect your firm's data", to: "/trust" },
  },
  {
    id: "sign-up", title: "Signing up your firm", where: "Sign up",
    sentences: [
      "Fill in your firm's details and your own, agree to the terms, then send the form.",
      "We email you a link; open it to confirm your address and finish setting up your firm.",
      "If a field needs fixing, the form says which one in words and keeps what you typed.",
    ],
    link: { label: "See the plans", to: "/pricing" },
  },
  {
    id: "home-needs-you", title: "Needs you", where: "Home",
    sentences: [
      "Needs you lists your unread deadline reminders on your own cases, newest first.",
      "Open a reminder to go to its case, or hide it until the next reminder for that deadline.",
      "Deadline reminders show here when in-app reminders are on in your notification settings.",
    ],
    link: { label: "Your notification settings", to: "/account/notifications" },
  },
  {
    id: "pipeline", title: "The pipeline", where: "Front office › Pipeline",
    sentences: [
      "Each column is a stage, and each card is a prospect you are working.",
      "Use Move to on a card, or drag the card, to change its stage; the server checks each move.",
      "Lost prospects leave the board and stay in the List, under Stage: Lost.",
    ],
    link: { label: "Open the leads", to: "/front-office/leads" },
  },
  {
    id: "conflict-check", title: "Conflict check", where: "Front office › a prospect",
    sentences: [
      "Run a check searches your past and current clients, prospects, leads and company contacts for this person.",
      "Read the matches, choose the result and save it.",
      "Each saved check stays listed on the prospect, so you can see what was searched and decided.",
    ],
    link: { label: "Back to the pipeline", to: "/front-office/pipeline" },
  },
  {
    id: "retainer-check", title: "Check before sending", where: "Front office › a retainer",
    sentences: [
      "This column shows the values the retainer will hold, read from the client's record and the fees you set.",
      "A value marked blocks Send must be filled before the retainer can go; a value marked missing can be sent without.",
      "The regulator's Code list ticks each item the agreement's text covers, and says how we check the ones it cannot find.",
      "That list helps you check and never stops a send.",
    ],
    link: { label: "Retainer templates", to: "/front-office/settings/retainer-templates" },
  },
  {
    id: "client-sign", title: "Signing your agreement", where: "The client's signing link",
    sentences: [
      "This page shows the agreement your representative sent you, with its fees and who represents you.",
      "Read it, confirm the code we email you when asked, then agree and sign.",
      "If something looks wrong, decline instead and tell your representative why.",
      "You sign once; after signing, the same link shows only what is left to do, such as paying an invoice.",
    ],
    link: { label: "How we protect your data", to: "/trust" },
  },
  {
    id: "case-overview", title: "The case overview", where: "Cases › a case",
    sentences: [
      "The three cards say how ready the case is, the next step to take, and the next deadline.",
            "The case works from the release it was opened on, so later changes to the set-up do not move it.",
    ],
    link: { label: "All cases", to: "/cases" },
  },
  {
    id: "questionnaire", title: "The client questionnaire", where: "Cases › a case › Client questionnaire",
    sentences: [
      "The questionnaire asks each fact once, for everyone travelling on the application.",
      "Each answer is saved when you press Save, so you can stop and come back at any time.",
      "Forms are filled from these answers once they are declared and confirmed.",
    ],
    link: { label: "All cases", to: "/cases" },
  },
  {
    id: "your-questions", title: "Your questions", where: "Your own questionnaire link",
    sentences: [
      "This page asks the questions about you that your representative needs.",
      "Each answer is saved when you press Save.",
      "To come back later, open your link again and ask for a new code.",
    ],
    link: { label: "How we protect your data", to: "/trust" },
  },
  {
    id: "form-status", title: "A form's status", where: "Cases › a case › Prepare application",
    sentences: [
      "Each form says one status: what its copy is for, whether its facts are answered and confirmed, and how its read-back went.",
      "A form is filled from declared and confirmed answers, and a new copy is made only when you ask.",
      "The evidence behind each part of the status is in the form's Evidence drawer.",
      "A locked copy never changes.",
    ],
    link: { label: "All cases", to: "/cases" },
  },
  {
    id: "submission", title: "Recording a submission", where: "Cases › a case › Submission",
    sentences: [
      "Record what the government acknowledged, once per submission.",
      "A recorded submission is read-only, so the case keeps an exact record of what was sent.",
    ],
    link: { label: "All cases", to: "/cases" },
  },
  {
    id: "release-pin", title: "Releases and pinned cases", where: "Set-up › a combination",
    sentences: [
      "A release is a frozen copy of this combination's set-up.",
      "A case opens on one release and stays on it, so your later changes never move an open case.",
      "Draft changes wait here until you release them; the header says how many there are.",
    ],
    link: { label: "Open the releases", to: "/releases" },
  },
  {
    id: "trust", title: "Trust", where: "My account › Trust",
    sentences: [
      "This page lists each promise we make about your firm's data, with the proof you can check yourself.",
      "Where a check can run live, it runs on your own firm's data when you ask.",
      "The same promises, without your firm's checks, are on the public Trust page.",
    ],
    link: { label: "The public Trust page", to: "/trust" },
  },
];

/** The entry for an id; throws on an unknown id, so a "?" placed with a typo stops the screen's own check. */
export function helpEntry(id: string): HelpEntry {
  const e = HELP.find((h) => h.id === id);
  if (!e) throw new Error(`No help entry "${id}" (web/src/modules/platform/help/help-entries.ts)`);
  return e;
}

/** Words that would make a help text name an immigration value (P-170): a number, a sum of money, a form or program code. */
export const IMMIGRATION_VALUE = /\d|\$|\bIMM\b|\bCRS\b|\bNOC\b|\bTEER\b|\bLICO\b|\bCLB\b|\bLMIA\b|\bfee of\b/i;
