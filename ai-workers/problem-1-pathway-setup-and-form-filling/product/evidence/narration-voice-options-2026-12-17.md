# Film narration: AI voice options (NARRATION-VOICE-OPTIONS, P-1038; FILM-1-READY line 8)

Read on **17 Dec 2026**, evidence lane, read-only on the product, **US$0 spent, no account made, no payment details
entered**. P-1038 (founder, 16 Dec): the film narration is AI-generated, not the founder's voice; options go through
STANDARDS §1 (the technology gate). Legal points (licences, terms) are a lay reading: **Unconfirmed: no counsel**.

**How the facts were read.** This lane's network reaches docs.aws.amazon.com and github.com, but not elevenlabs.io,
openai.com or aws.amazon.com. Facts from those three come from a web search's excerpts of their own pages (URL given),
not from the live page; the desk re-reads the live page before any Go. Prices are US$, before tax.

## Recommendation

**Film 1 (English): Option A, Kokoro, voice `af_heart` (or `bm_george` if the founder prefers a male British voice), if
the founder judges the sample good enough for investors by ear.** US$0, no account, no vendor, the text never leaves the
machine, and any lane can regenerate the narration in about a minute when the script's words change (this lane did,
in the cloud). Its sample exists today, so FILM-1-READY line 8 can close on the founder's listen.

**If the founder hears it as not investor-grade: Option B, Amazon Polly generative (`Ruth` or `Matthew`), on the AWS
account the platform already uses**, with a Go of **up to US$1** (Film 1 with five full retakes is about US$0.32; US$0 if
the account is still in Polly's 12-month free tier). B is also the pick for any **French** film: it has two Canadian
French generative voices; Kokoro has one France-French voice of middling grade.

**Option C, ElevenLabs, is not recommended now**: it is the most natural-sounding by reputation, but it needs a new
account and a paid plan (US$6 a month, Starter) for a commercial licence; the free plan forbids commercial use.

**Whichever is chosen:** one voice for the whole film (P-1038: "one consistent voice"), and a suggestion for the
founder: the film's one "the firm and people shown are fictional" line (founder, 16 Dec) adds "and the narration is
AI-generated". OpenAI's terms require that disclosure; for the three options here it is good practice, not a found rule.

## The comparison (STANDARDS §1)

| | A. Kokoro-82M (open model, run locally) | B. Amazon Polly, generative engine | C. ElevenLabs (Starter plan) |
|---|---|---|---|
| **Licence for commercial use** | Weights Apache-2.0 (hexgrad/kokoro README: "Apache-licensed weights … deployed anywhere from production environments to personal projects"); the `kokoro-onnx` wrapper MIT (pypi.org/project/kokoro-onnx). VOICES.md (huggingface.co/hexgrad/Kokoro-82M) has a "CC BY" column for voices trained on CC BY data: `ff_siwis` comes from the SIWIS dataset, so a French film credits it. **Unconfirmed: no counsel.** | Pay-per-use under the AWS customer agreement and service terms the platform already accepts for SES, S3 and Cognito. The Polly service-terms wording on storing and re-using output was not readable from this lane (aws.amazon.com blocked): the desk reads it before the Go. **Unconfirmed: no counsel.** | Paid plans include a commercial licence ("all paid plans include a commercial license", help centre excerpt, elevenlabs.io/docs/help-center/legal/can-i-publish-the-content-i-generate-on-the-platform); the free plan "does not include a commercial license" and needs "elevenlabs.io" credited. **Unconfirmed: no counsel.** |
| **Cost per film minute** (≈ 900 characters of speech a minute, measured on the sample: 267 characters in 17.3-18.6 s) | **US$0** (runs on the Mac or a cloud lane; one-off 354 MB model download from github.com). | **≈ US$0.027** (US$30 per 1 M characters, aws.amazon.com/polly/pricing excerpt; free tier 100 k characters a month for the first 12 months). Film 1's words (2,115 characters) ≈ US$0.06 a take. | **≈ US$0.07-0.09** at API rates (US$0.08-0.10 per 1 k characters, Multilingual v2, elevenlabs.io/pricing/api excerpts disagree), but in practice **US$6 a month** for Starter (≈ 30 k characters ≈ 33 minutes of speech; the page excerpt also shows a US$1 first month). |
| **English voices** | 20 US and 8 UK voices in `voices-v1.0.bin` (listed by the model, 17 Dec); sampled: `af_heart`, `am_michael`, `bm_george`. | en-US generative: Danielle, Joanna, Matthew, Ruth, Salli, Stephen, Tiffany, Nate, Kenneth; en-GB Amy, Brian (docs.aws.amazon.com/polly/latest/dg/generative-voices.html, read 17 Dec). No en-CA voice exists in Polly. | Large library, many accents (no exact list read). |
| **French voices** | One: `ff_siwis` (France French, female; VOICES.md grade B, under 11 hours of training data). No Canadian French. Sampled. | **fr-CA Gabrielle (F), Liam (M)**; fr-FR Ambre, Céline, Florian, Léa, Rémi (same page). | Multilingual models speak French; Canadian-accent voices are in its library (not verified). |
| **How the script feeds it** | Plain text. The demo script's "Words (voice-over)" column, one text per scene, through a 30-line Python script (`gen-kokoro.py`, in the samples folder) → one WAV per scene. A pronunciation fix is a respelling in the text. | Plain text or SSML (pauses, pronunciation via `<phoneme>`; "many (but not all) SSML tags" on generative, same page) through the AWS CLI or the AWS SDK's Polly client (the studio already pins `@aws-sdk/*` 3.1161.0 for SES/S3; Polly would be one new package or a CLI call), region `ca-central-1` offers generative. Needs the founder's AWS credentials: cloud lanes cannot run it. | Plain text through the web app or the API with an API key; pronunciation dictionaries for names. Needs a new account and key. |
| **Data and upkeep** | Nothing leaves the machine. Upkeep: a Python venv and a 354 MB model file outside git. | Script text (Sample content only, no personal data) goes to AWS, the platform's existing vendor. Upkeep: none beyond the account. | Script text goes to a new vendor. Upkeep: a subscription to cancel, a key to hold. |
| **20-second sample of Film 1's opening** | **Made, US$0:** 4 clips (3 English, 1 French), 17.3-18.6 s each. | **Needs a Go: US$0.01** (≈ 270 characters × 4 voices ≈ 1,100 characters; US$0 in the free tier), run from the founder's AWS console or CloudShell. | **Needs a Go: US$6** (or US$1 first month) plus a new account; the free plan's 10 k characters cannot be used for commercial work. |
| **When to reconsider** | If the founder hears it as robotic, or a French film is shaped. | If the AWS free tier has ended and the film runs to many retakes (still under US$1). | If A and B both fail the founder's ear. |

Considered and left out: **OpenAI text-to-speech** (gpt-4o-mini-tts ≈ US$0.015 a minute, an estimate on OpenAI's
pricing table; developers.openai.com marks both it and tts-1 deprecated on its model pages, read through search
excerpts; a new account and key; its usage policy requires telling listeners the voice is AI-generated). **Google Cloud
and Azure text-to-speech**: same shape as B on a vendor the platform does not use, so §1 ("prefer what the team already
has") ranks them below B.

## The samples (Option A, made 17 Dec, US$0)

Text: Film 1's opening, the words of scenes 1 and 2 verbatim from `design/demo-script-2026-12.md`: "A Canadian
immigration firm re-types the same family's facts into a dozen government forms. One typo, and the work starts again.
ExpatReady runs the whole firm, and asks each fact once. A firm starts in two minutes, no card. Home tells it what to do
next to be ready." The French clip reads the lane's own draft translation (voice test only, not approved copy).

Where: the private home (AGENTS rule 10; audio is not a record this repository's records PRs carry),
**expat-ready/private, branch `claude/narration-voice-samples-2026-12-17`, folder
`notes/films/narration-voice-samples-2026-12-17/`** (commit e372092507): the four MP3s, the generation script and a
README with the model files' sha256 and each clip's length and level.

| Clip | Voice | Length | Peak / mean level |
|---|---|---|---|
| film1-opening-kokoro-af_heart.mp3 | US English, female | 17.3 s | -1.3 / -22.2 dB |
| film1-opening-kokoro-am_michael.mp3 | US English, male | 18.6 s | -3.8 / -24.2 dB |
| film1-opening-kokoro-bm_george.mp3 | British English, male | 18.2 s | -4.8 / -21.3 dB |
| film1-opening-kokoro-ff_siwis.mp3 | France French, female | 18.1 s | -1.6 / -20.5 dB |

Not listened to by this lane (a cloud container has no audio out): length and level were measured, nothing else. The
founder's ear is the test, in particular how "ExpatReady" and "IRCC" are said (both can be respelled in the text).

## The question for the founder (for the desk)

"Film 1's narration voice: (1) Kokoro `af_heart`, US$0, sample ready (recommended if it sounds right to you);
(2) Amazon Polly generative on our AWS account, Go up to US$1; (3) ElevenLabs Starter, new account, US$6 a month."
If (2) or (3): the Go names the US$ amount, and the samples for it are made after the Go.

Sources: hexgrad/kokoro README (github.com/hexgrad/kokoro), thewh1teagle/kokoro-onnx release `model-files-v1.0`
(github.com), huggingface.co/hexgrad/Kokoro-82M VOICES.md (search excerpt), docs.aws.amazon.com/polly/latest/dg/generative-voices.html
and available-voices.html (read), aws.amazon.com/polly/pricing (search excerpt), elevenlabs.io/pricing,
elevenlabs.io/pricing/api and the help-centre page above (search excerpts), developers.openai.com model pages for
gpt-4o-mini-tts, tts-1, tts-1-hd (search excerpts). Tries used: 1 of 3.
