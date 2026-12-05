# Decision log

Record started: 16 October 2026. This is a living log, not a reconstructed history of every earlier change.

## D001 - Keep decisions and execution flow beside the code

- Status: accepted by the user on 16 October 2026 (documentation changes only).
- Problem: future maintainers need the reasons behind changes and the path through the code.
- Decision: use root-level `decision.md` and `flow.md`, with durable instructions in `AGENTS.md`.
- Reason: Markdown is readable in GitHub, diffable and requires no extra library or service. The requested filenames are retained exactly.
- Alternative: only a Word/PDF handover. Useful for sharing, but harder to keep synchronized with each code review.
- Tradeoff: documentation needs maintenance; AGENTS.md requires updates alongside meaningful changes. It guides agents but is not a technical GitHub merge restriction.
- Scope: documentation only; no dependency, runtime or database changes.
- Verification: entry points and representative calls were checked against source. Runtime tests are unnecessary for this documentation-only change.

## D002 - Quiz before acceptance

- Status: accepted by the user on 16 October 2026 (documentation changes only).
- Decision: prepare and verify changes, then ask short questions about behaviour and tradeoffs before acceptance, commit/push/deployment.
- Reason: the user explicitly wants to understand changes before accepting them.
- Alternative: explain changes without checking understanding.
- Tradeoff: an extra conversation step; keep questions short and relevant. Unanswered questions never count as approval. Push/deployment still requires authorization.

## Baseline notes for already prepared local changes

These describe the existing implementation, not newly approved changes or a complete historical rationale.

### Mobile Settings shift fields

- Observed change: ShiftSettings.jsx uses labelled responsive form rows instead of the trip-sheet table; styles.css provides two columns on mobile, one below 360px, and Remove underneath.
- Reason supported by the reported bug: the shared trip table has a 1100px minimum width, which made Settings overflow and shrink on mobile.
- Tradeoff: repeated field labels use more vertical space but avoid horizontal scrolling for simple settings. No new library is needed.
- Verification recorded previously: client production build passed. Real iPhone layout remains to be confirmed. Status: local; acceptance under the new quiz rule pending.

### Expiry reminders

- Observed design: dashboard alerts are independent of email enablement. Email is off by default; the worker uses saved expiry dates, India calendar days, database delivery claims and provider idempotency.
- Tradeoff: an in-process scheduler cannot run while hosting sleeps. External scheduling and live Resend delivery remain deferred; do not describe them as configured.
- Relevant files: shared/vehicleExpiry.js; server/services/expiryReminderService.js; client/src/features/ExpiryAlerts.jsx and ReminderSettings.jsx; docs/expiry-reminders.md.
- Status: local implementation; external setup deferred. This note does not approve pending code.

## Template for the next meaningful change

- ID/date and status (prepared / awaiting quiz / accepted / superseded)
- Problem and desired behaviour
- Decision and reasons, including library choice if any
- Alternatives and accepted tradeoffs
- Affected files and flow.md updates
- Verification and remaining limitations
- Quiz questions, user answers and explicit acceptance reference

## D003 - Above 150 KM Overtime, Vehicle Compliance Permits, and Removal of Night Detention

- ID/date: D003 - 4 November 2026.
- Status: accepted (user explicitly authorized direct push to GitHub).
- Problem:
  1. Above 150 KM kilometre trips outside PNQ (such as Special multi-day trips like Cargo to Nashik) suppressed overtime calculation completely, resulting in 0 OT hours and ₹0 charges despite duty exceeding the 8-hour included allowance.
  2. Branded vehicle entry needed tracking and validation for Fitness Permit and Advertising Permit expiration alongside Insurance and PUC.
  3. Trip-based city services previously included a separate Night Detention charge, which is no longer billed and required complete removal from the rate chart, forms, calculation, and summaries.
- Decision and reasons:
  1. Updated `adhocRateService.js` so `applyOvertime: true` applies across kilometre-based services. For PNQ above 150 KM, 16 base hours and `pnqOvertimeRate` apply; for non-PNQ (including Special multi-day trips), 8 base hours and `chart.overtimeRate` (the rate chart's detention rate after 8 hrs) apply.
  2. Added `fitnessValid`, `fitnessExpiry`, `advertisingValid`, and `advertisingExpiry` to `Vehicle` model, Zod validation, UI master config, and `expiryAlerts` monitor in `shared/vehicleExpiry.js`. Expiry dates are validated only when the corresponding permit checkbox is checked and cleared when unchecked.
  3. Removed `nightDetention` from `CityRate` model and validator, removed `nightDetentionAmount` calculation in `tripCalculationService.js`, removed the column from Rate Chart UI in `Masters.jsx`, and removed night detention checkboxes from Adhoc trip forms and summaries.
- Alternatives:
  - Keep Night Detention optional: Rejected because the user explicitly requested removing the column and all related calculation logic.
  - Require separate rate rules for Special multi-day trips: Rejected in favor of using the vehicle's standard detention rate after 8 hours when above 150 KM outside PNQ.
- Tradeoffs:
  - Non-PNQ trips above 150 KM will now bill overtime whenever duty exceeds 8 hours (at `overtimeRate` per hour).
  - Night detention can no longer be configured or billed on city trips.
- Affected files:
  - `server/services/adhocRateService.js`
  - `server/services/tripCalculationService.js`
  - `server/models/index.js`
  - `server/validators/index.js`
  - `server/routes/invoices.js`
  - `server/scripts/loadAdhocRates.js`
  - `server/tests/adhocRates.test.js`
  - `server/tests/api.integration.js`
  - `server/tests/vehicleDocuments.test.js`
  - `shared/adhoc.js`
  - `shared/vehicleExpiry.js`
  - `client/src/features/masterConfig.js`
  - `client/src/features/AdhocTripForm.jsx`
  - `client/src/features/AdhocTripTable.jsx`
  - `client/src/components/UI.jsx`
  - `client/src/pages/Masters.jsx`
  - `flow.md`
- Verification:
  - `npm test` passed with 82/82 tests.
  - `npm run build` completed cleanly with Vite (0 errors).
- Quiz summary:
  1. Non-PNQ Above 150 KM trips calculate detention after 8 base hours using the rate chart's standard detention rate (`overtimeRate`).
  2. If the fitness or advertising permit checkbox is unchecked, expiry date is not required and is cleared to an empty string.
  3. Night detention is completely removed from city trip rates, calculations, and invoice summaries.
- User authorization: user explicitly instructed pushing directly to GitHub (`https://github.com/taabishshaikh2/LuckyTrasnport`).

## D004 - Client and Operational User Guide (Word, PDF, Markdown)

- ID/date: D004 - 4 November 2026.
- Status: accepted (created per user explicit instruction).
- Problem: The client needed a comprehensive yet simple and structured guide explaining all application features and operational workflows (masters, compliance permits, trip logging, branded shifts, invoicing models, payment tracking, and step-by-step cheatsheet).
- Decision: Generated `docs/Lucky_Transport_User_Guide.docx`, `docs/Lucky_Transport_User_Guide.pdf`, and `docs/USER_GUIDE.md` using the project's existing `docx` and `pdfkit` libraries via a reproducible generator script `server/scripts/generateUserGuide.js`.
- Tradeoffs: Maintained as both binary documents (DOCX and PDF for client distribution) and plain Markdown for Git version tracking.
- Affected files:
  - `docs/Lucky_Transport_User_Guide.docx`
  - `docs/Lucky_Transport_User_Guide.pdf`
  - `docs/USER_GUIDE.md`
  - `server/scripts/generateUserGuide.js`
- Verification: Documents generated cleanly; test suite passed (82/82); build verified.

## D005 - Layman User Guide in Roman English with Screenshots and System Dependencies

- ID/date: D005 - 4 November 2026.
- Status: accepted (created and pushed per user explicit instruction).
- Problem: Client required a simple, layman user guide in Roman English explaining how to add vehicles, configure rate charts, enter adhoc & special trips, issue GST invoices, and record payments, with real UI screenshots and explicit emphasis on system dependencies (e.g. vehicle must exist before trip; rate chart must exist before calculation; trip must be approved before invoice; invoice must exist before payment).
- Decision: Generated `docs/Lucky_Transport_User_Guide_Roman_English.pdf` and `docs/USER_GUIDE_ROMAN_ENGLISH.md` via `server/scripts/generateRomanGuidePdf.js` using `pdfkit`. Embedded 8 real system screenshots saved in `docs/images/` covering vehicle registration, rate charts, multi-day trip entries, and invoice generation.
- Alternatives: Producing only an English guide was insufficient for ground staff. Roman English provides an intuitive, conversational guide that drivers, fleet managers, and billing staff can easily digest.
- Tradeoffs: Maintained both PDF (with embedded visual figures) and Markdown (for git diffs and web browsing).
- Affected files:
  - `docs/Lucky_Transport_User_Guide_Roman_English.pdf`
  - `docs/USER_GUIDE_ROMAN_ENGLISH.md`
  - `docs/images/*` (8 image assets)
  - `server/scripts/generateRomanGuidePdf.js`
- Verification: Script generated valid 314 KB PDF file; test suite passed 82/82; client production build passed cleanly.

## Documentation acceptance - 16 October 2026

- Scope: D001 and D002; decision.md, flow.md and AGENTS.md.
- Quiz answers: reasons for choosing a library or approach belong in decision.md; the agent must wait for quiz answers and explicit acceptance.
- User explicitly accepted the documentation changes with "yes" after the quiz.
- This acceptance does not approve other pending code changes or authorize a commit, push or deployment.

## D006 - Vehicle Maintenance, Driver Roster, Undo/Restore, Auto Invoice Due Date, Manual Invoices, and Branded Vehicle Shift Removal

- ID/date: D006 - 29 November 2026.
- Status: accepted (quiz answered by user on 29 November 2026, with follow-up Archive page and delete-guard adjustment).
- Problem:
  1. Fleet staff needed a vehicle maintenance log recording work done, date, workshop/location, optional invoice reference, and optional amount, with per-vehicle totals and Excel exports both with and without amounts (per vehicle and across all vehicles).
  2. Users needed delete and undo/restore capability across vehicles, rates, masters, roster entries, and imported GST rows while preserving existing guards on active/unfinished trips and issued invoices. Test data cleanup keeping only Admin login accounts was also requested.
  3. Operations needed a Driver & Supervisor Roster page modeled on the monthly roster workbook (`DRIVER` and `SUPERVISOR` sheets) with date-range Excel export.
  4. Invoice due dates needed to auto-calculate from `invoiceDate` using a configurable due period in Settings (default 45 days) without manual entry.
  5. Billing needed a `Manual` invoice type for spare parts or miscellaneous charges without requiring trips or branded logs.
  6. Branded vehicles do not have a fixed shift at the vehicle level; shifts are chosen per shift log (or overridden on the invoice).
- Decision and reasons:
  1. Added `VehicleMaintenance` in `server/models/index.js` registered under `masters.maintenance` and dedicated exports in `server/services/maintenanceRosterExportService.js` using existing `xlsx-js-style` (no new dependencies). Built `client/src/pages/Maintenance.jsx`.
  2. Added `POST /api/masters/:entity/:id/restore`, `GET /api/masters/:entity?archived=true`, `GET /api/archive`, and GST archive/restore endpoints, plus a central Archive page (`client/src/pages/Archive.jsx`) alongside inline `Delete`, `Undo delete`, and `Show deleted` / `Restore` views in `Masters.jsx`, `Maintenance.jsx`, `DriverRoster.jsx`, and `Gst.jsx`. Updated `masters.js` delete validation so vehicles, drivers, customers, and routes are only blocked from deletion when an active (non-cancelled) invoice has been generated for them (keeping invoice cancellation/claim guards unchanged).
  3. Added `clearAllTestData()` in `server/services/testDataCleanupService.js`, CLI script `server/scripts/clearTestData.js --confirm`, and an Admin-only password-verified endpoint `POST /api/settings/clear-test-data` in `Settings.jsx` (needed because MongoDB Atlas IP access may not be available from developer environments).
  4. Added `DriverRoster` model, `server/routes/roster.js`, `driverRosterWorkbook()` in `maintenanceRosterExportService.js`, and `client/src/pages/DriverRoster.jsx`.
  5. Added `invoiceDueDays` (default 45) to `CompanyProfile`, `companyProfileSchema`, and `Settings.jsx`; shared `addDaysIso()` in `shared/invoiceDueDate.js`; computed `dueDate` server-side in `server/routes/invoices.js` and read-only in `BillingInvoiceForm.jsx`.
  6. Added `billingType: "Manual"` with `manualItems` in `invoiceSchema`, `invoices.js`, and `BillingInvoiceForm.jsx`.
  7. Removed `shiftHours` from vehicle fields in `client/src/features/masterConfig.js`, removed the `!vehicle.shiftHours` gate in `server/services/brandedBillingService.js`, and marked `shiftHours` required on `brandedLogs` in `Masters.jsx`.
- Alternatives and tradeoffs:
  - Storing `DriverRoster` as per-day entries (`roleType`, `location`, `personName`, `date`, `shift`) instead of monthly blobs enables arbitrary date-range exports across month boundaries at the cost of more documents.
  - Keeping invoice `dueDate` optional in `invoiceSchema` while computing it authoritatively on the server preserves compatibility with existing integration test payloads while enforcing the configured due period.
  - Remote MongoDB Atlas data could not be cleared directly from this environment because the current IP is not whitelisted; provided both CLI and Admin Settings cleanup tools.
- Affected files:
  - `shared/invoiceDueDate.js`
  - `server/config/env.js`, `server/models/index.js`, `server/validators/index.js`, `server/app.js`
  - `server/services/companyProfileService.js`, `server/services/brandedBillingService.js`, `server/services/maintenanceRosterExportService.js`, `server/services/testDataCleanupService.js`
  - `server/routes/masters.js`, `server/routes/roster.js`, `server/routes/exports.js`, `server/routes/invoices.js`, `server/routes/gst.js`
  - `server/scripts/clearTestData.js`
  - `server/tests/newFeatures.test.js`, `server/tests/api.integration.js`
  - `client/src/layouts/Shell.jsx`, `client/src/main.jsx`, `client/src/features/masterConfig.js`, `client/src/features/BillingInvoiceForm.jsx`
  - `client/src/pages/Maintenance.jsx`, `client/src/pages/DriverRoster.jsx`, `client/src/pages/Masters.jsx`, `client/src/pages/Vehicles.jsx`, `client/src/pages/Invoices.jsx`, `client/src/pages/Settings.jsx`, `client/src/pages/Gst.jsx`
  - `flow.md`, `decision.md`
- Verification:
  - `npm test`: 86/86 unit tests passed.
  - `npm run test:integration`: 10/10 integration tests (31 total including subtests) passed against `MongoMemoryReplSet`.
  - `npm run build`: client Vite production build succeeded (`0` errors).
  - Remaining limitation: remote MongoDB Atlas database could not be reached from this environment because the current IP is not whitelisted on Atlas; live test data cleanup must be run by the user via Settings (`Clear test data`) or `node server/scripts/clearTestData.js --confirm`.

## D007 - Adhoc Vehicle Fitness Permit Field, Permit Alert Projection Fix, and Expiry-Day/Overdue Emails

- ID/date: D007 - 5 December 2026.
- Status: accepted (user answered quiz and confirmed acceptance on 5 December 2026).
- Problem:
  1. Adhoc vehicle add/edit modal in `Masters.jsx` filtered fields to only `vehicleNumber`, `vehicleType`, `insuranceValid`/`insuranceExpiry`, and `pucValid`/`pucExpiry`, hiding `fitnessValid` and `fitnessExpiry` even though the backend model and validator already supported them.
  2. `getExpiryAlerts()` in `server/services/expiryReminderService.js` projected only `insuranceValid`, `insuranceExpiry`, `pucValid`, and `pucExpiry` from MongoDB, silently dropping `fitnessValid`, `fitnessExpiry`, `advertisingValid`, and `advertisingExpiry` before passing vehicles to `expiryAlerts()`. As a result, neither dashboard alerts nor reminder emails fired for fitness or advertising permits.
  3. UI copy in `ExpiryAlerts.jsx` and `ReminderSettings.jsx` mentioned only Insurance & PUC.
  4. Email reminders previously stopped on expiry day (`daysRemaining === 0`) and did not send while overdue (`daysRemaining < 0`); user requested expiry-day and overdue alerts to also send via email once configured.
- Decision and reasons:
  1. Added `fitnessValid` and `fitnessExpiry` to the non-branded (adhoc) vehicle field whitelist in `client/src/pages/Masters.jsx` (reusing existing `masterConfig.js` fields and `validators/index.js` validation; no schema or dependency changes).
  2. Expanded the Mongoose `.select(...)` in `getExpiryAlerts()` in `server/services/expiryReminderService.js` to include `fitnessValid`, `fitnessExpiry`, `advertisingValid`, and `advertisingExpiry` so both `GET /api/reminders/alerts` and `runExpiryReminders()` evaluate all four document types.
  3. Updated `emailDue` in `shared/vehicleExpiry.js` to `days <= 7` (days 7..1 before expiry, expiry day `0`, and overdue `< 0`) and updated email subject/body formatting in `expiryReminderService.js` for `expires today` and `expired N day(s) ago`.
  4. Updated headings/copy in `ExpiryAlerts.jsx`, `ReminderSettings.jsx`, and `docs/expiry-reminders.md`.
- Alternatives and tradeoffs:
  - Removing `.select(...)` entirely in `getExpiryAlerts()` would fetch unnecessary fields; keeping an explicit projection preserves minimal payloads while requiring field additions if new document types are added later.
  - Continuing daily overdue emails until renewed/unchecked/archived ensures missed renewals are not silent, at the tradeoff of sending one email per overdue document per recipient per day until updated (quota still governed by the Resend plan).
  - Kept `advertisingValid`/`advertisingExpiry` restricted to branded vehicles in the UI (per user request, only fitness permit was added to adhoc vehicles).
- Affected files:
  - `client/src/pages/Masters.jsx`
  - `client/src/features/ExpiryAlerts.jsx`
  - `client/src/features/ReminderSettings.jsx`
  - `shared/vehicleExpiry.js`
  - `server/services/expiryReminderService.js`
  - `server/tests/expiryReminders.test.js`
  - `server/tests/api.integration.js`
  - `docs/expiry-reminders.md`, `flow.md`, `decision.md`
- Verification:
  - `npm test`: 86/86 unit tests passed.
  - `npm run test:integration`: 10/10 integration test blocks (31/31 subtests) passed against `MongoMemoryReplSet`.
  - `npm run build`: client Vite production build succeeded (`0` errors).
- Quiz questions:
  - Q1 (unchecked fitness permit clears date and sends no alert): answered correctly ("No").
  - Q2 (expiry-day and overdue alerts): user requested expiry-day and overdue alerts to also send daily emails when configured, and confirmed the tradeoff of one daily overdue email per document/recipient until renewed, unchecked, or archived ("yes that is okay").