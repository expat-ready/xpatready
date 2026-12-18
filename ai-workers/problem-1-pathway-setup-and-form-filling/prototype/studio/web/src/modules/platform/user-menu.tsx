// UI-3a (UI-SHELL-POLISH concept §2.2, §8 row UI-3; UXL-06, UXL-08): the user menu at the header's right: the avatar's
// letters, the person's name and role; it opens the person's own pages in groups (user-menu-groups.ts), then Sign out set
// apart. Radix's dropdown menu (already used by the case header's More actions) gives the keyboard rules: Enter or Space
// opens it and moves to the first entry, the arrow keys move, Escape closes it and focus returns to the button. MenuRoot
// closes it when its workspace tab is hidden. Below 1024 px only the avatar shows; the name and role stay in the button's words for screen readers.
import * as React from "react";
import { Link } from "react-router-dom";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import { ChevronDown, LogOut } from "lucide-react";
import { MenuRoot } from "@/components/ui/menu-root";
import { cn } from "@/lib/utils";
import { avatarLetters, userMenuGroups } from "./user-menu-groups";

const ITEM = "flex min-h-9 cursor-pointer items-center rounded-md px-3 text-sm text-text outline-none select-none data-[highlighted]:bg-text/5 data-[highlighted]:text-text-link data-[disabled]:opacity-50";

export function UserMenu({ name, role, keys, onSignOut, leaving = false }: { name: string; /** The person's role words ("Owner · Representative"). */ role: string;
  keys: readonly string[]; onSignOut: () => void; /** Sign out is in progress. */ leaving?: boolean }) {
  const groups = userMenuGroups(keys), letters = avatarLetters(name);
  // The menu is drawn inside the staff workspace (not at the page's end), so the workspace's link rules hold for its
  // entries as for the side menu's: a click opens or focuses the page's tab, Ctrl/Cmd or middle click opens one behind.
  const [host, setHost] = React.useState<HTMLElement | null>(null);
  const hostOf = React.useCallback((el: HTMLButtonElement | null) => setHost(el?.closest<HTMLElement>("[data-workspace]") ?? null), []);
  return (
    <MenuRoot modal={false}>
      <DropdownMenu.Trigger asChild>
        <button ref={hostOf} type="button" title={`${name} · ${role}`} data-user-menu-button
          className="flex min-h-11 min-w-11 shrink-0 items-center gap-2 rounded-lg px-1 text-left outline-none hover:bg-text/5 focus-visible:ring-[3px] focus-visible:ring-ring/50 sm:pr-2">
          <span aria-hidden className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-text-link" data-user-avatar>{letters || "?"}</span>
          {/* The button's name is its words (WCAG 2.5.3, label in name): the visible name and role from 1024 px, the same
              words for screen readers only below. */}
          <span className="sr-only lg:hidden" data-user-menu-words>{name}, {role}</span>
          <span className="hidden min-w-0 max-w-44 leading-tight lg:block">
            <span className="block truncate text-sm font-semibold" data-staff-name>{name}</span>
            <span className="block truncate text-xs text-text-muted" data-staff-role>{role}</span>
          </span>
          <ChevronDown aria-hidden className="hidden size-4 shrink-0 text-text-muted lg:block" />
        </button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal container={host ?? undefined}>
        <DropdownMenu.Content align="end" sideOffset={6} collisionPadding={8} className="z-50 max-h-[calc(100dvh-4.5rem)] w-64 overflow-y-auto rounded-lg border border-border bg-surface-raised p-1 shadow-lg" data-user-menu data-workspace-open="menu">
          {groups.map((g, i) => (
            <DropdownMenu.Group key={g.id} aria-label={g.label} data-user-menu-group={g.id}>
              {i ? <DropdownMenu.Separator className="my-1 h-px bg-border" /> : null}
              <DropdownMenu.Label className="px-3 pt-2 pb-1 text-xs font-semibold text-text-muted">{g.label}</DropdownMenu.Label>
              {g.entries.map((s) => (
                <DropdownMenu.Item key={s.path} asChild className={ITEM}>
                  <Link to={s.path} data-account-section={s.path}>{s.label}</Link>
                </DropdownMenu.Item>
              ))}
            </DropdownMenu.Group>
          ))}
          <DropdownMenu.Separator className="my-1 h-px bg-border" />
          <DropdownMenu.Item className={cn(ITEM, "gap-2")} disabled={leaving} onSelect={() => onSignOut()} data-sign-out>
            <LogOut aria-hidden className="size-4 text-text-muted" />{leaving ? "Signing out…" : "Sign out"}
          </DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </MenuRoot>
  );
}
