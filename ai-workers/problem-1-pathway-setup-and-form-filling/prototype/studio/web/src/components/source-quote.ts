// QA-177 (MINOR-BATCH-S2): the words the Source panel starts with for a number with no source yet. The item's own quote
// is filled in only when it states the number (the server's own test, G1 BR-3); a quote that does not would only be
// refused on Save, so the field starts empty and the hint asks for the page's words. Checked by check_minor_batch_s2.ts.
import { statesValue } from "../../../engine/states-value.ts";

export const itemQuoteFor = (n: { item_quote?: string | null; value: string }): string => (n.item_quote && statesValue(n.item_quote, n.value) ? n.item_quote : "");
