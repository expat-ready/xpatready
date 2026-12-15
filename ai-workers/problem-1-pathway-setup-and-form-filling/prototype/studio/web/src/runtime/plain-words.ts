// IR-9 (investor-ready audit §5 row 9): the server's words for a critical readiness line start "CRITICAL: "; the screen says
// it with a red "Must fix" tag (or, where a line has no tag, a "Must fix: " lead-in), so the sentence is shown without the
// capitals. A passed line's "(CRITICAL)" reads "(Must fix)". Fewer words never cut detail: a critical line always says so.
export const plainWords = (words: string) => words.replace(/^CRITICAL: /, "").replace(/ \(CRITICAL\)/g, " (Must fix)");
/** A critical line, by its severity or (a line from a refusal, a passed line) by its words. */
export const isMustFix = (l: { words: string; severity?: string }) => l.severity === "critical" || /^CRITICAL: /.test(l.words);
/** A line where no tag is shown (a refusal's list): "Must fix: <sentence>" for a critical one, the sentence otherwise. */
export const taggedWords = (l: { words: string; severity?: string }) => `${isMustFix(l) ? "Must fix: " : ""}${plainWords(l.words)}`;
