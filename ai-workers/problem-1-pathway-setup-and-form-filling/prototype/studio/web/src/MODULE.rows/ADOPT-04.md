Entry points: `lazyPage`, `PageLoading` (`modules.tsx`, ADOPT-04): a page loads on first use in its own chunk, with a skeleton while it loads (inside the staff frame on a staff address); a chunk that fails reloads the page once
Tests: tests/check_adopt04_chunks.ts, tests/check_adopt04_split_browser.ts
