// WORDING-SCREENS (QA-504): a refusal for a missing permission names the action in plain words and who can grant it,
// never the key ("agent/staff:manage" reads "manage staff"). Every platform guard's 403 says it through missingPermission.
const SEE = new Set(["show", "list", "read", "view"]);
/** The plain action a key allows: "agent/staff:manage" → "manage staff", "agent/case:view.own" → "see your own case". */
export function permissionAction(key: string): string {
  const [left, verbRaw = ""] = key.replace(/^(agent|system)\//, "").split(":");
  const thing = left.replace(/-/g, " ");
  const verb = verbRaw.replace(/\.$/, "");
  if (verb === "view.own") return `see your own ${thing}`;
  if (verb === "view.all") return `see every ${thing}`;
  if (SEE.has(verb)) return `see ${thing}`;
  return `${verb.replace(/[-.]/g, " ")} ${thing}`.trim();
}
/** The sentence a person reads when their roles lack the given keys. */
export function missingPermission(keys: readonly string[]): string {
  const acts = [...new Set(keys.map(permissionAction))];
  const who = keys.length && keys.every((k) => k.startsWith("system/")) ? "the Platform Owner" : "your firm's Owner or an Admin";
  return `Your role does not let you ${acts.join(" or ")}. Ask ${who} if you need it.`;
}
