// IR-13: the words of the three public legal pages, /legal/terms, /legal/privacy and /legal/data-processing (the addresses
// PF-5 part 1's migration recorded for the terms sign-up accepts). Every sentence here is Sample wording written by the
// product team, not by a lawyer: Unconfirmed: no counsel. It claims nothing about the product that qa/CAPABILITIES.md
// does not show as Works: no hosting place, no security promise, no export or deletion promise.

export type LegalKind = "TERMS_OF_SERVICE" | "PRIVACY_NOTICE" | "DATA_PROCESSING";
export type LegalSection = { heading: string; paragraphs: string[] };
/** `writtenFor`: the version whose text this is; a page never puts these words under another version's name (break F1). */
export type LegalDoc = { kind: LegalKind; path: string; title: string; writtenFor: string; intro: string; sections: LegalSection[] };

/** The mark every legal sentence carries (AGENTS.md rule 4). */
export const NO_COUNSEL = "Unconfirmed: no counsel";

export const LEGAL_DOCS: LegalDoc[] = [
  {
    kind: "TERMS_OF_SERVICE", path: "/legal/terms", title: "Terms of Service", writtenFor: "sample-2026-11-15",
    intro: "These terms describe how an immigration firm may use ExpatReady.",
    sections: [
      { heading: "Who these terms are between", paragraphs: ["These terms are between ExpatReady and the firm that signs up, accepted for the firm by its Owner.", "The people the firm invites use the service under these terms."] },
      { heading: "Using the service", paragraphs: ["The firm uses ExpatReady to prepare and track its clients' immigration applications.", "The firm stays responsible for the advice it gives and for what it submits to a government office."] },
      { heading: "Accounts", paragraphs: ["Each person signs in with their own account and keeps their sign-in details to themselves.", "The firm's Owner decides who in the firm has an account."] },
      { heading: "Plans and payment", paragraphs: ["The plans and their prices are on the Pricing page.", "A plan's price shows on the firm's plan before any payment is taken."] },
      { heading: "Changes to these terms", paragraphs: ["When these terms change, a new version is published with its own version name."] },
      { heading: "Ending", paragraphs: ["The firm's Owner can cancel the plan from Plan and billing."] },
    ],
  },
  {
    kind: "PRIVACY_NOTICE", path: "/legal/privacy", title: "Privacy Notice", writtenFor: "sample-2026-11-15",
    intro: "This notice describes the personal information ExpatReady handles and why.",
    sections: [
      { heading: "What we collect", paragraphs: ["The details a person gives when they sign up or are invited: their name, work email and firm.", "The case information a firm enters about its clients."] },
      { heading: "Why we use it", paragraphs: ["To run the service the firm signed up for.", "To send the emails the service needs, such as the link that confirms an email address at sign-up."] },
      { heading: "The firm's clients", paragraphs: ["For case information, the firm decides what is collected and why; ExpatReady handles it on the firm's behalf.", "A client with a question about their information asks their firm first."] },
      { heading: "Who we share it with", paragraphs: ["Only the service providers ExpatReady needs to run the service. Which providers, and on what terms, is not settled yet."] },
      { heading: "Questions", paragraphs: ["The contact for questions about this notice is not known yet."] },
    ],
  },
  {
    kind: "DATA_PROCESSING", path: "/legal/data-processing", title: "Data Processing Terms", writtenFor: "sample-2026-11-15",
    intro: "These terms describe how ExpatReady handles the personal information a firm enters on the firm's behalf.",
    sections: [
      { heading: "Roles", paragraphs: ["The firm decides what personal information it enters and why.", "ExpatReady handles that information only to provide the service to the firm."] },
      { heading: "Instructions", paragraphs: ["ExpatReady acts on the firm's instructions, given through the service and these terms."] },
      { heading: "Safeguards and service providers", paragraphs: ["The safeguards ExpatReady keeps, and the service providers it uses and on what terms, are not settled yet."] },
    ],
  },
];

export const legalDoc = (kind: LegalKind) => LEGAL_DOCS.find((d) => d.kind === kind)!;
