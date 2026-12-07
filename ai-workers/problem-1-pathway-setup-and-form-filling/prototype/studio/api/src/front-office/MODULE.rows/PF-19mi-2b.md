Entry points: PF-19mi-2b: `FrontOfficeMailMatcher.visible(viewer, record)` (MailMatcher's new `visible`): a lead by `sees` (an owner no longer active counts as none), a prospect to all with view.all and "everyone sees all", else its owner; `visibilityOf`/`sees` take only the context fields they read.
Tests: tests/check_pf19mi_inbound.ts
