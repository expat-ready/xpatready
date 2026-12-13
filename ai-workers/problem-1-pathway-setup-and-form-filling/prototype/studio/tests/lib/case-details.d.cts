// Types for case-details.cjs, so the .ts checks import it under TypeScript strict.
import type { Page } from "playwright";
declare const lib: { openCaseDetails(page: Page, timeout?: number): Promise<void> };
export = lib;
