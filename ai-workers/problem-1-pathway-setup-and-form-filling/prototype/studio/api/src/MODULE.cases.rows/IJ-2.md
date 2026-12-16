Entry points: IJ-2 (R1.3; P-841): `firms.ts` `firmById`, `firmByKey`, `firmOfActor` (async: a firm and its people from the platform tables, not samples/firms.json), `firmKeyOfActor`, `simulatedFirmKey`, `caseIdOfStaff`; `core.ts` RUNTIME_ACTORS carry `firmKey`.
Tables: IJ-2: platformFirm, platformStaff, platformStaffCredential, platformRoleGrant, platformRolePermission (read only, as the firm).
Tests: IJ-2: `tests/check_ij2_firm_from_platform.ts`.
