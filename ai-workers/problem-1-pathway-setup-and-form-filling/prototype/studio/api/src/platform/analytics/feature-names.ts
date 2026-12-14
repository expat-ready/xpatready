// WORDING-SCREENS (QA-890): the Usage table and its CSV name each feature in words, never its code ("staff_invite"). Pure
// code, no imports: the Business page (web) and the CSV route both read it. A code with no name here reads as its words.
const NAMES: Record<string, string> = { staff_invite: "Invite a staff member", case_open: "Open a case", document_upload: "Upload a document" };
export const featureName = (code: string): string => NAMES[code] ?? (code.charAt(0).toUpperCase() + code.slice(1)).replace(/_+/g, " ");
