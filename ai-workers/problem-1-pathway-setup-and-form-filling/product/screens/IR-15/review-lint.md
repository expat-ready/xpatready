# IR-15 lint fix — independent review (P-277, diff only)

* **Range:** `d3890536ad376357ab96e0295668e5ab091e0324..f46c547fdca8f4f9742e5ef3788ff5a17e31d29d`. One file: `prototype/studio/tests/check_g4_tests_tab_browser.ts` (+1 / -2).
* **Change:** `let asked = "";` … `asked = await confirmWords(p);` became `const asked = await confirmWords(p);`.
* **Checked:** `asked` appears only twice in the file: the declaration (line 372) and one read in the C5.7 BR-1 `step(...)` (line 376), after the assignment. It is never read before assignment and never reassigned, so `const` is valid. The `""` initial value could never be seen: if `confirmWords` throws, the throw ends the check either way. The Remove click still happens before `confirmWords`, as before. Behaviour unchanged.
* **eslint:** `npx eslint tests/check_g4_tests_tab_browser.ts` (node v24.21.0) printed nothing; exit code 0.
* **Verdict:** Approve f46c547fdca8f4f9742e5ef3788ff5a17e31d29d.
