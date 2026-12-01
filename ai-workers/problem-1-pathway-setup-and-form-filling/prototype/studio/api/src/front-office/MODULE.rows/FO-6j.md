Entry points: FO-6j: `POST /api/public/sign/:token/pay` (the signed link's Pay: FO-7c part 2a's pay link for the client's invoice; empty JSON body); `GET /api/public/sign/:token` also answers `TO_PAY` (invoice number, amount due), `USED` and, past expiry with something to pay, `EXPIRED`; `signing/door.ts` `PayStep`, `payTokenOf`.
Tests: tests/check_fo6j_sign_then_pay.ts
