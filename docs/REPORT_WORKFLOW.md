# Verified clinician report

Where: **Clinical** screen → "Verified report for the clinician" (`components/clinical/ReportWorkflow.tsx`).
Shared logic, used both on the device and on the server: `src/shared/report/`.
Server API: `server/reports.ts`, routes under `api/reports/`.

## Quick check (current screen, 2026-10-23)

The owner found reviewing every statement exhausting, so the screen now works like this:

1. **Create summary.** Same request and frozen snapshot as before (step 1 below); Gemini wording is on by default when signed in.
2. **Summary.** Key figures (days practised, minutes, sessions completed, questions answered, right first time, hints, median response, a day-by-day table; `buildReportFigures` in `src/shared/report/caregiverInput.ts`, same formulas as the analytics) and the drafted summary as plain text.
3. **Your check** (one form):
   - "Do these results look right?" Yes, they match what I see at home / Something looks wrong (a note is required);
   - tickboxes: unwell, poor sleep, medicines changed, big change in routine, low mood or upset more often, needed more help than usual;
   - optional comments for the clinician.
4. **Create final report** (`finalizeWithCaregiverInput` in `workflow.ts`, `finalizeDeviceReport` in `services/reportService.ts`):
   - each tick becomes a fixed, checked sentence, added as a caregiver-context fact numbered after the snapshot's facts;
   - the report is drafted again (Gemini or fixed rules) from the snapshot plus those facts and checked by `validateDraft` exactly like any draft; ticked sentences a model leaves out are added back;
   - "Something looks wrong": measured and calculated statements stay as recorded, are marked as questioned by the caregiver, and the note is quoted beside them with "the stored activity records were not changed";
   - comments are quoted word for word as "Caregiver's comments";
   - the key figures are frozen into the version, which is confirmed by the caregiver (approval) in the same step.
5. **Download PDF** (`services/reportPdf.ts`): a real PDF made in the browser with jsPDF and html2canvas, loaded only when needed. Each block is drawn by the browser, so names and comments in Hindi, Assamese or Mizo appear correctly; the pages are images, so their text cannot be selected. "Change my answers" makes a new final version, and the earlier one can no longer be exported.

**What Gemini sees:** the coded facts and the ticked sentences only. The caregiver's comments and the "looks wrong" note are never sent to Gemini.

The statement-by-statement review below (verdicts, revision, second review, approval) is no longer on the screen at the owner's request. Its functions and the server routes remain, so older reports still open, and they can be finished with the quick check.

## Steps (statement-by-statement review, no longer on the screen)

1. **Request.** The caregiver chooses:
   - a date range;
   - whether to include caregiver notes;
   - optionally, which activities to include;
   - whether a language model words the draft.

   Trusted code then builds a **frozen evidence snapshot** (`snapshot.ts`). Each numbered fact (F1, F2, …) carries:
   - its kind (measured, calculated, caregiver context or limitation);
   - its wording;
   - the numbers and dates it allows;
   - the ids of the sessions, attempts, observations or plans behind it.

   Limitations are always included. When there is no evidence, the fact says so plainly.
2. **Draft.** A drafter turns the facts into claims grouped into these sections:
   - coverage;
   - activity results;
   - changes over time;
   - caregiver observations;
   - things that may have affected results;
   - limitations;
   - questions for the clinician.

   There are two drafters:
   - **Fixed rules** (`templateDrafter.ts`): the default. Runs on the device, sends nothing anywhere.
   - **Google Gemini** (`server/llm/gemini.ts`): optional and server-side only.

   Every drafted claim goes through `validateDraft` against the snapshot. A claim is removed (and logged) if:
   - it cites no fact or an unknown fact;
   - it contains a number or date that isn't in the facts it cites;
   - it contains diagnostic wording, stages, scales or benchmarks, decline language, medication or treatment advice, or a causal claim.

   Evidence ids are copied from the cited facts and never taken from the drafter. Missing limitations are added back in their exact wording. The draft is labelled **"AI-assisted draft — not yet caregiver verified"** (or "Draft — …" for fixed rules).
3. **Claim review.** For every statement the caregiver chooses Accurate, Incorrect, Partly accurate or Unable to verify. Incorrect and Partly accurate require a correction. Reviews are append-only; each records the reviewer, time and round. Caregiver confirmation is **not** clinical validation.
4. **Revision** (`reviseReport`) uses only the reviews:
   - **Accurate:** kept.
   - **Unable to verify:** kept, marked "Not verified".
   - **Incorrect or partly accurate, on a measured or calculated statement or a limitation:** kept unchanged and marked **disputed**. The caregiver's correction is added beside it, and the records are not changed.
   - **Incorrect or partly accurate, on other wording:** replaced by the caregiver's wording.

   Each revised version stores a before/after diff and a rationale.
5. **Second review and approval.** Only new or changed statements need review again; statements confirmed earlier carry over. Approval is explicit, applies to one version, and records its content fingerprint (SHA-256). Any caregiver edit creates a new version, and an earlier approval then no longer applies (that version shows as *superseded*).

   Report states: `draft`, `in_review`, `revision_needed`, `approved` and `failed` (the draft could not be checked against the evidence). `superseded` is the state of a version whose approval no longer applies.
6. **PDF.** Only the current approved version, with a matching fingerprint, can be exported (`exportApproved`). It's printed with the browser's "Save as PDF". The printout contains:
   - the date range, version and approval times;
   - the data used;
   - every statement with its verification status;
   - the method;
   - the disclaimer.

   It includes no personal details beyond the patient's name. All text is rendered as text, never as HTML. The server export route (`GET /api/reports/:id/export`) has the same checks: members only, 404 for other patients, and `no-store`.

## Language model (Gemini)

- **Keys.** Server-only env vars: `GEMINI_API_KEY`, plus optional `GEMINI_MODEL` (default `gemini-3.5-flash`; `gemini-2.5-flash` is no longer offered to new keys). The key is sent in a header, never in a URL, and is never logged.
- **What is sent.** Only the coded facts: fact id, kind, topic and wording, with **no caregiver note text, names, photos or record ids**. Tests check this.
- **Fallback.** If the model isn't configured, errors, times out (40 s; the report API functions may run for 60 s), refuses, or returns unusable output, the fixed-rule drafter is used. The reason is shown on the version.
- **Device reports.** The device sends its coded facts to `POST /api/reports/draft`, which stores nothing, and validates the answer against its own snapshot. This needs a cloud account and a patient registered in the cloud. Otherwise the device uses fixed rules.
- **Data protection.** Use a paid or data-protected Gemini tier for real patients; free tiers may use prompts to improve Google's products.

## Storage and concurrency

- **On the device:** IndexedDB table `reports` (Dexie version 4), one row per report.
- **On the server:** tables `metric_snapshots`, `reports`, `report_versions`, `report_claims` and `claim_reviews` (migration 0002).
- **Stale requests:** every action names the version the caregiver saw (`base_updated_at`). Stale requests, such as a double click or a second window, are refused with 409 and change nothing.
- **Duplicates:** creating a report is idempotent by report id.

## Not yet done

- **Supabase store not verified against a real project.** `server/supabaseStore.ts` report persistence is written but untested against real Supabase, and it isn't one database transaction. A Postgres function would make it atomic.
- **Server reports have no plan decisions,** because plans aren't synced yet (Prompt 10).
- **Gemini hasn't been called for real here.** No key was available, so the client is tested against simulated responses: success, HTTP errors, refusal, non-JSON and timeout.
- **No server-generated PDF file.** The PDF is the browser's print-to-PDF.

## Tests

`src/services/reportQuickCheck.test.ts` covers the quick check: tick sentences and their numbering, a confirmed final version in one step with frozen figures, "something looks wrong" (results kept and marked, note quoted), nothing of the comments or note reaching Gemini, ticks added back when a model leaves them out, invented numbers rejected, changing answers, and invalid input.


- `src/shared/report/report.test.ts` (16): the snapshot, validation (invented numbers, dates, ids, diagnoses, advice and causal claims), model fallback, and the full workflow (conflicting corrections, approval rules, version invalidation, export mismatch, determinism).
- `server/reports.test.ts` (12): authorization and cross-patient access, duplicates, stale requests, the API workflow, model use and failure, and the Gemini client.
- `src/services/reportService.test.ts` (3): device reports, model fallback, and stale actions.
