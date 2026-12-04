// PF-22s part 5: the reads the Views menu and its lists share. One answer per list (`["pf", "saved-views", list]`, dropped
// with every other ["pf", …] answer when the person changes), one per record kind for the custom fields. `useSavedList`
// is what a list page asks: the custom-field words it may send, whether it may ask yet, and whether the view applied
// shows nothing for this person (the server's `empty`: a shared view's source part never widens, BR-13, challenge M3).
import { useQuery } from "@tanstack/react-query";
import { staffApi } from "../session";
import { CF, cfProblem, CustomFields, filterOf, PART_WORDS, SAVED, sameFilter, SavedViews, type CustomField, type Filter, type SavedView } from "./contract";

export const viewsKey = (list: string) => ["pf", "saved-views", list] as const;
export const useSavedViews = (list: string) => useQuery({ queryKey: viewsKey(list), queryFn: async () => SavedViews.parse(await staffApi(`/platform/saved-views?list=${encodeURIComponent(list)}`)) });
export const useCustomFields = (kind: string, enabled = true) => useQuery({ enabled, queryKey: ["pf", "custom-fields", kind], staleTime: 30_000,
  queryFn: async () => CustomFields.parse(await staffApi(`/platform/custom-fields?kind=${encodeURIComponent(kind)}`)).fields.filter((f) => !f.archived) });

/** The view named by `?saved=`, when the person may open it (their own or a shared one). */
export function activeView(data: SavedViews | undefined, params: URLSearchParams): SavedView | undefined {
  const id = params.get(SAVED);
  return id ? [...(data?.personal ?? []), ...(data?.shared ?? [])].find((v) => v.id === id) : undefined;
}
/** The cf.* words of the address, each with the field it names and why it cannot be used (null when it can). */
export function cfParts(params: URLSearchParams, fields: CustomField[] | undefined) {
  return [...new Set([...params.keys()].filter((k) => CF.test(k)))].map((k) => {
    const key = k.slice(3), values = params.getAll(k).filter((x) => x !== ""), field = fields?.find((f) => f.key === key);
    return { word: k, key, values, field, problem: fields ? cfProblem(field, values, key) : null };
  });
}
/** What a list page needs: `qs` (the usable cf.* words, "&cf.x=…"), `ready` (the fields are known when the address has
 *  cf words, and the view named by ?saved= is known), and `nothing`: null, or the words a page shows in place of its list
 *  when the view applied must show nothing: the server's `empty` (Lead M3), the views not loaded (never the unfiltered list
 *  under a view's name, break r1 M1), or a part the page could not apply as the view says (`used`: the words the page
 *  really sends; break r1 M3). */
export function useSavedList(list: string, kind: string, keys: readonly string[], params: URLSearchParams, noun: string, used?: Filter) {
  const views = useSavedViews(list);
  const hasCf = [...params.keys()].some((k) => CF.test(k));
  const fields = useCustomFields(kind, hasCf);
  const parts = cfParts(params, fields.data);
  const qs = parts.filter((p) => !p.problem).flatMap((p) => p.values.map((v) => `&${encodeURIComponent(p.word)}=${encodeURIComponent(v)}`)).join("");
  const view = activeView(views.data, params), named = params.has(SAVED);
  const unchanged = !!view && sameFilter(filterOf(params, keys), view.applies);
  const unused = view && unchanged && used ? Object.keys(view.applies).filter((k) => !CF.test(k) && !sameFilter({ [k]: view.applies[k] }, { [k]: used[k] ?? [] })) : [];
  const nothing = named && views.isError ? `Your saved views could not be loaded, so the view is not applied and no ${noun} are shown. Open Views and use Try again, or choose No view.`
    : view && unchanged && view.empty ? `None of the ${noun} you may see match this view.`
      : unused.length ? `This view filters by ${unused.map((k) => PART_WORDS[k] ?? k).join(" and ")} in a way you cannot use here, so no ${noun} are shown. Choose No view in Views, or change the filters.`
        : null;
  return { qs, ready: (!hasCf || !fields.isPending) && !(named && views.isPending), nothing };
}
