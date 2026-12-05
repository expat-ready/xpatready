# PF-F1: the recorded fake S3 client

`fake-s3.ts` is the AWS SDK's `requestHandler` (the seam the SES adapter's test uses). The real `S3Client` builds every HTTP request; the handler keeps it and answers from memory. Nothing reaches the network; no AWS account is used (US$0).

**What "recorded" means here, plainly:** the requests are recorded for real (they are what `@aws-sdk/client-s3` 3.1161.0 sends). The **answers were not captured from a live bucket** (no AWS call is allowed in this row; the founder's AWS is an outside dependency). Their shapes are written from the SDK's own published documentation, read in the installed package on 22 Nov 2026:

| Fixture | What it is | Source |
|---|---|---|
| `errors.json` `PreconditionFailed` 412, `ConditionalRequestConflict` 409 | the conditional put's refusals | `node_modules/@aws-sdk/client-s3/dist-types/models/models_0.d.ts`, `IfNoneMatch`: "Otherwise, Amazon S3 returns a `412 Precondition Failed` error. If a concurrent operation occurs during the upload S3 returns a `409 ConditionalRequestConflict` response. On a 409 failure you should retry the upload." |
| `errors.json` `NoSuchKey` 404, `AccessDenied` 403, `InternalError` 500 | S3's standard error codes | the SDK's error classes and its XML error parser (the test proves the SDK reads each into `name` and `$metadata.httpStatusCode`) |
| `error.xml` | S3's error document (`Error/Code/Message/Resource/RequestId/HostId`) | read by the SDK's own parser in the test |
| `list-objects-v2.xml`, `list-objects-v2-contents.xml` | `ListBucketResult` with `Contents`, `IsTruncated`, `NextContinuationToken` | read by the SDK's own deserialiser in the test (`ListObjectsV2CommandOutput`) |

**Not verified:** `docs.aws.amazon.com` is blocked on the cloud network, so the S3 API reference pages were not opened. **Not verified against a real bucket** (round 1's review m2 and break report):
* the status a bucket policy gives an unencrypted put (403 `AccessDenied` here), and the code of an expired signed address (403 here);
* a put with `If-Match` on an absent key (404 here);
* a missing key answers 404 only when the role holds `s3:ListBucket`; without it S3 answers 403 (`HeadObjectCommand` documentation in the SDK) and the adapter would throw instead of answering absent. PF-F1c's role needs `s3:ListBucket` (also for `usedBytes`);
* an SSE-KMS object's ETag (not the MD5 of its bytes: here a made-up one per put);
* header values: the fake trims spaces at their ends, as an HTTP hop does; it does not refuse characters Node's HTTP layer refuses (the adapter keeps the exact content type in metadata, base64url, and sends only a safe Content-Type header);
* a HEAD has no body, so the SDK names every HEAD 404 `NotFound`: `exists`, `delete` and a link's `open` cannot tell a missing bucket from a missing key and answer absent (GET and PUT name `NoSuchBucket` and throw). A start-up check of the bucket would close this: not in this row (listed in the PR);
* the CRC32 checksum the SDK sends on every put is not checked; signatures are not checked; a signed address that dies early because the task role's temporary credentials end is not modelled; a body that never ends is not modelled. PF-F1c runs the same contract (`ports/contracts/files-port.contract.ts`) against the real bucket and replaces any answer here that differs.

The fake does not check request signatures. Ids, keys and the bucket name in tests are made up (`pff1-recorded-…`), never real.

## AUD-2 part 2: `objectLock: true` (the write-once archive's bucket)

Off by default, so PF-F1's bucket answers exactly as before. On, it is a versioned bucket with Object Lock, written from the SDK's own documentation in the installed `@aws-sdk/client-s3` 3.1161.0 (`models_0.d.ts`: `PutObjectRequest.ObjectLockMode`, `ObjectLockRetainUntilDate`, `ChecksumSHA256`; `HeadObjectOutput` and `GetObjectOutput.ObjectLockMode`, `ObjectLockRetainUntilDate`, `VersionId`, returned "only if the requester has the `s3:GetObjectRetention` permission"; `DeleteObjectRequest.VersionId`), read 2 Dec 2026: each put gets a version id; a put with lock headers on a bucket without Object Lock, or a locked put without `Content-MD5` or an `x-amz-checksum-*` header, answers 400 `InvalidRequest`; GET and HEAD return the lock mode, keep-until date and version; a DELETE of a version under a COMPLIANCE lock before its date answers 403 `AccessDenied`; a DELETE without a version (a delete marker) is not answered.

**Not verified against a real bucket** (the staging account's keys were refused from the cloud lane on 2 Dec, `InvalidAccessKeyId`): the exact status and code of a locked delete (403 here), of a lock header on a bucket without Object Lock and of a locked put without a checksum (400 here); that If-None-Match: * on a versioned bucket answers 412 while a current version exists. AUD-2c runs `auditArchivePortContract` against the real 1-day test bucket and replaces any answer here that differs.


## PF-F3 follow-up: GetObjectTagging (GuardDuty's scan tag)

`GET <key>?tagging` answers the object's tags as S3's `Tagging` document (`TagSet` of `Tag`, each `Key` and `Value`), written from the installed `@aws-sdk/client-s3` 3.1161.0's own schema (`dist-es/schemas/schemas_0.js`: `GetObjectTaggingOutput$` with `TagSet` of `Tag$` [`Key`, `Value`], `VersionId` from the `x-amz-version-id` header; `GetObjectTaggingCommand.d.ts`: "you must have permission to perform the `s3:GetObjectTagging` action. By default, the GET action returns information about current version of an object"), read 5 Dec 2026, and read back by the SDK's own deserialiser in `tests/check_pff3_guardduty.ts`. An absent key is 404 `NoSuchKey`. `tag(key, tags)` stands in for GuardDuty tagging an object after its scan.

**Not verified against a real bucket:** the tag GuardDuty writes on a real object (key `GuardDutyMalwareScanStatus`, values from AWS's GuardDuty user guide, read by Lead 23 on 5 Dec 2026) and the answer to a missing key for a role with `s3:GetObjectTagging` and `s3:ListBucket` (404 here). The 5 Dec cloud window checks one clean file and the EICAR file.
