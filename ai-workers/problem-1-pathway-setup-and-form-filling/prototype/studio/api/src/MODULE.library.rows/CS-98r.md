Entry points: `GET|POST /api/library/corporate-rules` (library-corporate-rules.ts: a corporate rule file proposed, approved by a second person, written on the bypass use configurator.corporate-rules.apply); `rulesUnchanged`, `releaseCorporateRules`; `corporateRulesOf`, `ruleAt` (engine/corporate-rules.ts, the case side's read of its pinned release).
Tables: corpRuleSet, corpRuleWageThreshold, corpRulePrevailingWage, corpRuleAdvertising, corpRuleRestriction, corpRuleValidity, corpRuleReferenceList (platform-wide, app role read-only).
Tests: `tests/check_cs98r_lmia_rules.ts`.
