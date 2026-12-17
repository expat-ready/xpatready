// PL-11 (CR-355): the words of the public accessibility statement (/accessibility), in one typed file. Change the date
// whenever the checked pages, the method or the exceptions change. Exceptions are what tests/check_pl11_a11y.ts leaves
// open (minor or moderate axe findings, or what no automatic check can prove).

export const A11Y_AS_OF = "17 December 2026";
export const NO_COUNSEL = "Unconfirmed: no counsel";

export const STANDARD =
  "We aim for the Web Content Accessibility Guidelines (WCAG) 2.2 at level AA on the pages a firm demonstrates and on every page its clients use. This is a goal we test against, not a certified claim.";

export const CHECKED = [
  "The public pages: Pricing, Sign up, Trust and this statement.",
  "The firm's main screens: Home, the pipeline, a prospect, a retainer, a client's record, a case, a combination's release and My account › Trust.",
  "Every page a client sees: the retainer signing page, the questionnaire, the client's own link (with its code) and the client portal (set up, sign in, forgotten password, home and a case).",
] as const;

export const HOW_TESTED = [
  "An automatic check (axe-core, WCAG 2.0, 2.1 and 2.2 A and AA rules) runs on each of those pages at a desktop width (1440 pixels) and a phone width (375 pixels).",
  "A keyboard-only walk of each page: the keyboard walks every tab stop in order, and the focused control is never hidden under the \"Sample data\" ribbon or a fixed header.",
  "The codes and passwords a client enters can be pasted, or filled in by the browser or a password manager.",
] as const;

export type Exception = { id: string; where: string; what: string };
export const EXCEPTIONS: Exception[] = [
  { id: "toast", where: "The firm's screens", what: "A short notice in the bottom corner (for example \"Saved\") can cover a control near the bottom of the screen until it goes, after about 5 seconds (about 10 for an error). Its Dismiss button closes it at once." },
  { id: "dark-focus", where: "The firm's screens, dark theme", what: "On a few controls the keyboard focus ring is faint in the dark theme: the section links at the top of a case; on the case page, its Details fold-out, its Client portal switch and two other links; Back links; and one control each on the Automatic messages, Timings and Advanced settings pages. The ring is stronger in the light theme, though still pale." },
  { id: "move-to", where: "The firm's pipeline and prospect pages", what: "While the \"Move to…\" menu of a prospect is open, the page behind it is hidden from screen readers, but its controls are not marked as out of reach, which automatic checks report as a serious issue. Escape closes the menu and returns focus to its button." },
  { id: "manual-review", where: "Every page", what: "Automatic checks find only part of the barriers WCAG describes. No review by a person who uses assistive technology every day has been done yet." },
];
