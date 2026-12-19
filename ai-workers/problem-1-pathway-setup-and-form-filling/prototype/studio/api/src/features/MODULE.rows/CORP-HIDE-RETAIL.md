Entry points: CORP-HIDE-RETAIL (R1.80, P-1121): `features/corporate-work.ts` (`GET|PUT /api/platform/corporate-work`: the firm switch "We also work for employers", setting `case_delivery.corporate_work` in `case-delivery/corporate/employers.ts` with `corporateShown`, on by default; off refused 409 CORPORATE_ON_FILE while a corporate record is on file).
Tests: tests/check_corp_hide_retail.ts
