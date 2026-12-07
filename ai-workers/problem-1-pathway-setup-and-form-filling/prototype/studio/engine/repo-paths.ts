// The studio's one door to packages/repo-paths (repository clean-up stage 5, design/repo-cleanup-plan-2026-11-27.md).
// Studio code names a folder outside the studio (the prototype, the Solution 1 folder, official sources, the repository
// root) through repoPath(area, ...) or these constants, never by counting ".." levels, so the folder move (stage 6)
// changes LAYOUT and the relative import below, and nothing else. Paths inside the studio stay relative to the file.
// No decorators and no NestJS here: gate B's tsx and the plain tests load this file without the API's tsconfig.
export { findRoot, LAYOUT, MARKER, repoPath, ROOT, type Area } from "../../../../../packages/repo-paths/index.ts";
