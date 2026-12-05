# Secrets live check: staging, 2026-12-05T09:52:34.623Z
Commit e8928633845f341359f0881462ac3efe9da94255 · image sha256:a46bda9eb38087dab33be8fe7833a750a71fdb0c25e7424ee3320dd6eefe756f · task definition xrstagingAppTask7031B6E4:11 · 358 s · exit 1
- PASS S1: 12 secrets in the service container, each from xr/staging/*; none in its environment
- PASS S2: 12 secrets on the stage key 5719e23a-2b19-49b9-bc53-35fe1c8462ac (rotation on), no rotation Lambda; deploy 100%/200% with rollback
- PASS S3: the execution role reads exactly the 12 referenced secrets; the task role none
- PASS S4: image sha256:a46bda9eb38087dab33be8fe7833a750a71fdb0c25e7424ee3320dd6eefe756f: 8 layers, its Env and history hold no secret value
- PASS S5: /xr/staging/app, 14 days: 155715 events (38.9 MB, cap 200.0 MB), no secret value
- PASS S6: task eb5ad89e548b4406af2c0cd310a0947a exited 1, naming PLATFORM_STRIPE_SECRET_KEY, PLATFORM_STRIPE_WEBHOOK_SECRET, PLATFORM_BOLDSIGN_API_KEY, PLATFORM_ZOOM_CLIENT_SECRET, PLATFORM_ZOOM_WEBHOOK_SECRET_TOKEN, PLATFORM_SECRET_BOX_KEYS as missing
- FAIL S7: msg_mailbox.credential could not be counted: row-level security hides other firms' rows from this reader, and it may not become xr_staff_bypass
- FAIL S8: expatready/staging/PLATFORM_STRIPE_SECRET_KEY is not one of the stack's secrets: delete it (the founder) or record an exception (the tech lead)
- FAIL S8: expatready/staging/PLATFORM_BOLDSIGN_API_KEY is not one of the stack's secrets: delete it (the founder) or record an exception (the tech lead)
