// Types for shell.cjs, so the .ts checks import it under TypeScript strict.
import type { Locator, Page } from "playwright";
type ClickOpts = Parameters<Locator["click"]>[0];
type MenuLink = { label: string; href: string; account: string | null; work: string | null; home: boolean; demo: boolean; current: string | null };
type StaffMenu = { count: number; groups: { id: string | null; label: string | null; links: MenuLink[] }[]; links: MenuLink[] };
type Crumbs = { count: number; area: string | null; crumbs: string[]; links: { label: string; href: string | null }[]; places: string[];
  back: string | null; backTo: string | null; other: string | null; text: string; title: string | null; place: string | null };
declare const lib: {
  SEL: { readonly staffMenu: string; readonly staffMenuSmall: string; readonly menuButton: string; readonly userMenuButton: string; readonly userMenu: string; readonly where: string; readonly whereBack: string; readonly whereArea: string; readonly crumbPath: string };
  signOutControl(page: Page): Locator;
  signOutViaUserMenu(page: Page, opts?: ClickOpts): Promise<void>;
  signOutCount(page: Page, opts?: { exact?: boolean }): Promise<number>;
  signOutShown(page: Page): Promise<boolean>;
  /** UI-3a: opens the header's user menu (no-op when open). */
  openUserMenu(page: Page, timeout?: number): Promise<void>;
  /** UI-3a: closes the user menu with Escape, if open. */
  closeUserMenu(page: Page): Promise<void>;
  accountSection(page: Page, path: string): Locator;
  visibleAccountSection(page: Page, path: string): Locator;
  accountSections(page: Page): Locator;
  visibleAccountSections(page: Page): Locator;
  openAccountSection(page: Page, path: string, opts?: ClickOpts): Promise<void>;
  waitForAccountSection(page: Page, path: string, timeout?: number): Promise<void>;
  accountSectionCount(page: Page, path: string): Promise<number>;
  staffMenu(page: Page | Locator, opts?: { narrow?: boolean }): Locator;
  shownStaffMenu(page: Page): Locator;
  staffMenuLink(page: Page | Locator, path: string, opts?: { narrow?: boolean }): Locator;
  waitForStaffMenu(page: Page, timeout?: number, opts?: { narrow?: boolean }): Promise<void>;
  readStaffMenu(page: Page, opts?: { narrow?: boolean; visibleOnly?: boolean }): Promise<StaffMenu>;
  staffMenuGroups(page: Page): Promise<(string | null)[]>;
  /** UI-4b: opens the phone menu drawer (no-op where the side column shows). */
  openPhoneMenu(page: Page, timeout?: number): Promise<boolean>;
  /** UI-4b: closes the phone menu drawer with "Close menu", if open. */
  closePhoneMenu(page: Page): Promise<void>;
  waitForMenuFocus(page: Page, menu?: string, timeout?: number): Promise<void>;
  whereLine(page: Page, area?: string): Locator;
  crumbTrail(page: Page): Locator;
  waitForCrumbs(page: Page, timeout?: number): Promise<void>;
  readCrumbs(page: Page): Promise<Crumbs>;
  whereText(page: Page): Promise<string>;
  backLink(page: Page): Locator;
  goBack(page: Page, opts?: ClickOpts): Promise<void>;
  otherAreaLink(page: Page): Locator;
};
export = lib;
