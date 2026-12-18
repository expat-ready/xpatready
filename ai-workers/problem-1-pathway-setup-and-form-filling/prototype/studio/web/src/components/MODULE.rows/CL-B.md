Entry points: CL-B: `PageNotFound`, `PageError`, `PageNoAccess`, `PageFailed` and `failedWords` (`page-states.tsx`: one whole-page state each for a 404, a failed read with Try again, and a 403 or a page for another kind of person; each with a heading, true words, never the server's raw title, and one way on).
Tests: tests/check_cluster_b_not_found_state.ts
