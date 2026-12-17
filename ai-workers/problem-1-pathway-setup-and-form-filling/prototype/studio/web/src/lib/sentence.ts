// QA-254 (EXPERIENCE: plain words): a sentence built around a person's own words ("Reason: <reason>.") ends with one full
// stop, whether or not their words already end with one ("… (Sample, qa).." before). Pure. Test: tests/check_qa254_one_stop.ts.

/** The text with one closing stop: kept when it already ends in . ! ? (or … ), else "." added. */
export const endSentence = (text: string) => (/[.!?…]["”')\]]*\s*$/.test(text) ? text.trimEnd() : `${text.trimEnd()}.`);
