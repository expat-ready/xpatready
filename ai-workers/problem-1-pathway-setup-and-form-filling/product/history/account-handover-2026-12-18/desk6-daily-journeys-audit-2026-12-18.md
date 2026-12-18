# Everyday journeys: proof on staging (Desk 6 audit, 18 Dec 08:2x IST; origin/main 2de1a0fcc0)
Headline: on staging only the smoke staff sign-in is walked through the screens (check_r15_staging_walk.ts). Every j_* walk runs locally with PLATFORM_IDENTITY=local. Staging has no prospects, clients or cases (QA-1369).
Film-path gaps (fix before Sun via the desk's Maple walk by screens, which IS the staging walk):
- sign-up → trial → paid (lines 15/27/28 red);
- enquiry → booking → consult → retainer → sign → pay → case (scenes 3-6; lines 25/26 red; signing uses a stand-in rail without the BoldSign key);
- case, family, questionnaire, forms → ready to file (scenes 6-10);
- client portal sign in/upload/sign/pay (scene 5.1; CP1-PORTAL-PAY open);
- calendar and Gmail (lines 24-26 red; the real Google connection is not walked);
- content staff publish (QA-1341, Studio breaks on staging).
Not in the film; defer to Mon 21 Dec unless an investor asks:
- forgot password + lost authenticator (AG1-RECOVER already Stage 1);
- Google sign-in (PF-128);
- role change walk;
- refunds: no screens (j_96 API only);
- trust account: API only (j_58);
- search, export, phone width, session timeout on staging.
Founder has watched no whole journey (only the 5 Dec with-me sample, local).
Prerequisites to check now for the Maple walk: BoldSign test key on staging, Stripe test mode for client pay on staging, Google connection for Maple's Gmail/Calendar, QA-1341 for content publish.
