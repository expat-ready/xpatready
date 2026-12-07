// IR-9 (investor-ready audit §5 row 9): the server's words for a critical readiness line start "CRITICAL: "; the screen's
// red "Must fix" tag says it, so the sentence is shown without the capitals. A passed line's "(CRITICAL)" reads "(Must fix)".
export const plainWords = (words: string) => words.replace(/^CRITICAL: /, "").replace(/ \(CRITICAL\)/g, " (Must fix)");
