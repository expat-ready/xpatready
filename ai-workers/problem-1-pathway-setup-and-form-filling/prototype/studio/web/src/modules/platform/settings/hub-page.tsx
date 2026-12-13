// ADOPT-13 (CR-878, R1.92; concept screens/adopt-13-settings-hub §8, §9): the settings hub. The page at /platform/settings
// lists the person's settings in the row's six groups, at every width (no menu column on this page: challenge m2; the column
// beside each section's page is settings-menu.tsx). Keys: hubGroups reads visibleSections (BR-2).
import { Link } from "react-router-dom";
import { PageScaffold } from "@/components/frame";
import { PlatformFrame, usePlatformStaff } from "../frame";
import { hubGroups } from "./hub-sections";
import { itemClass } from "./settings-menu";

function HubBody() {
  const me = usePlatformStaff();
  return (
    <div className="max-w-3xl">
      <PageScaffold title="Settings" intro={<p className="mt-1 text-sm text-text-muted" data-settings-intro>Your firm's settings in one place. You see the ones your role can open.</p>} />
      <div className="mt-6 grid gap-6 sm:grid-cols-2" data-settings-hub>
        {hubGroups(me.keys).map(({ group, sections }) => (
          <section key={group.id} aria-labelledby={`hub-${group.id}`} className="rounded-xl border border-border bg-surface-raised p-4" data-settings-group={group.id}>
            <h2 id={`hub-${group.id}`} className="text-sm font-semibold">{group.label}</h2>
            <ul className="mt-2">{sections.map((s) => <li key={s.path}><Link to={s.path} className={itemClass(false)} data-settings-section={s.path}>{s.label}</Link></li>)}</ul>
          </section>
        ))}
      </div>
    </div>
  );
}

/** /platform/settings: the hub (every signed-in staff member; each section shown only with its key). */
export function SettingsHubPage() {
  return <PlatformFrame><HubBody /></PlatformFrame>;
}
