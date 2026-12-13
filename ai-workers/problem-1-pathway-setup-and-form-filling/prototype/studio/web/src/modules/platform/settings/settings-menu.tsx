// ADOPT-13 (CR-878, R1.92; concept screens/adopt-13-settings-hub §8, §9): the hub's menu as a column, drawn by PlatformFrame
// beside a hub section's own page from 1280 px (challenge M2), with that section's item marked ("page" on its own address,
// "true" under it: challenge M4). Its links move the current workspace tab; only the side menu's "Settings" entry opens one
// (challenge M3). Its own file so frame.tsx imports it without importing the hub page (which imports frame.tsx).
import { Link, useLocation } from "react-router-dom";
import { cn } from "@/lib/utils";
import { hubGroups, hubSectionOf, normPath } from "./hub-sections";

export const itemClass = (current: boolean) => cn("flex min-h-9 items-center rounded-lg px-3 text-sm outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
  current ? "bg-primary/10 font-medium text-text-link" : "text-text hover:bg-text/5");

/** The hub's menu beside a section's page (≥ 1280 px only; below, the crumb "Settings" leads back to the hub). */
export function SettingsMenu({ keys }: { keys: readonly string[] }) {
  const { pathname } = useLocation();
  const here = hubSectionOf(pathname);
  return (
    <nav aria-label="Settings sections" className="hidden w-52 shrink-0 xl:block" data-settings-menu>
      {hubGroups(keys).map(({ group, sections }, i) => (
        <div key={group.id} className={i ? "mt-4" : undefined} data-settings-group={group.id}>
          <p className="px-3 pb-2 text-xs font-medium text-text-muted">{group.label}</p>
          <ul>{sections.map((s) => {
            const current = here === s.path;
            return <li key={s.path}><Link to={s.path} className={itemClass(current)} data-settings-section={s.path}
              aria-current={current ? (normPath(pathname) === s.path ? "page" : "true") : undefined}>{s.label}</Link></li>;
          })}</ul>
        </div>
      ))}
    </nav>
  );
}

