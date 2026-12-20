# CR Workspace — pending work and missing information

Student access remains closed until explicit launch approval. Reminders default off. No fabricated academic or student records.

## Pending information from CR
- Professor profiles: 7 names and 11 semester-3 subject links seeded from imported schedule. Email, phone, Telegram, office, consultation hours, official profile URLs and contact sharing approval remain pending.
- Final complete semester schedule: remaining ICS files/classes and verification.
- Per-subject presentation requirements and deadlines.
- Verified student Telegram IDs and consent/access linking.
- Actual semester-3 attendance and presentation backlog, assignments, task topics, and learning materials.
- Semester 1–2 records unavailable; do not reconstruct without source records.

## Implementation remaining
- Student identity staging: owner-only Telegram numeric ID registry and private admin setup implemented; no student authentication or authorization enabled. Verified linking, auth/session issuance and role-specific access remain pending.
- Attendance correction: admin-only request, atomic approval/rejection and revision-checked safe undo implemented; new edits cannot be overwritten by stale approvals/reversals. Signed-in UI testing, authenticated student requests and Sheets sync verification pending.
- Group presentation membership and correction approval; do not infer teams from topic.
- Per-subject presentation requirements and pending counts implemented in private setup/student preview; actual requirements, group recording and task-to-presentation linkage remain pending.
- Notice read confirmation; student materials uploads/approval.
- Support, late task approval, professor profile, and student dashboard end-to-end testing.
- English/Russian localization, opt-in important notifications, admin activity history/undo, backup/restore and security tests.
- Next semester: file submissions, resubmission, semester transition.

## Launch safeguards
- Pre-launch bot remains admin-only; no student ID registration triggers access or sends a message.
- Private setup has no launch control. No dummy academic records or student IDs retained.
- Database policies tested using rolled-back admin/non-admin transactions; signed-in browser and Telegram end-to-end testing pending.

- Security advisor: leaked password protection remains disabled; review Auth settings before launch.

## Language and pre-launch security checkpoint
- EN/RU selector persists on the device; static dashboard, login, navigation, attendance labels, private setup and common offline connection labels translated. Runtime report content, remaining module messages and Telegram multilingual UI still require localization. Database values and user content stay unchanged.
- Production database check: RLS enabled on all public tables, no anon/public RLS policies or public buckets; anonymous and unrelated authenticated role checks returned no student data. Four public RPCs are invoker-only and not executable by anon. Telegram admin-only gate and webhook credential validation remain unchanged.
- Localization unit checks (language toggle, labels, preference, option values, user content) and JavaScript syntax checks passed. Browser test was blocked by missing Chromium executable; actual signed-in testing remains pending. Auth advisor flags leaked-password protection as disabled.
- Final end-to-end testing must follow completion of all remaining phases. Student access remains closed.

## Attendance checkpoint
- Attendance saves retain five canonical statuses, unique semester/subject/date/session and one attendance per student/session. Rollback-only database tests passed all five statuses, duplicate sessions/pending requests, approve/reject, safe reversal history, stale approval and stale reversal (including status changed away and back).
- Offline sync now calls guarded RPC with expected session/data/revision. Rollback-only tests passed new-session saves, duplicate rejection, current baseline, stale attendance and stale presentation rejection. Older existing-session drafts without revision remain retained for manual review instead of overwriting records.
- Correction History shows request/review date and time (Moscow), reason, decision and reversal linkage. Only recent eligible approvals expose undo. No student access opened.
- Browser, actual disconnect/reconnect, full admin action history and independent backup remain pending. Google Sheets sync must be verified with real authorized report data; no fabricated rows sent.

- Verified all five private report files exist; existing hourly report automation was paused. Updated its instructions for all five statuses, semester-3 scoping, eligible denominator, and correction/undo idempotency; left paused as found. Live report read/write verification and resume remain pending.
- Student preview calculation tests passed: P+L+A+E+M = 67%; P+L = 100%; A = 0%; excluded-only/empty = not recorded. Existing 17 students, 1 session, 17 attendance, 0 presentation and 0 correction records remain; no test sessions persisted.

## Student dashboard / personal academic report checkpoint
- Four student menu categories remain intact. Performance uses freshly loaded data for the selected student, per-subject class history and attendance/presentation progress, known-requirement pending totals, task progress, and explicit missing/unconfigured labels. Student access remains closed; only owner preview is available.
- Personal report: per-subject summary, saved-class details, task statuses, correction/reversal history, semester 1–2 data-unavailable note, CSV export and browser print/Save PDF. Print is scoped to the selected report; no data permanently cached in the report view. No university grades or achievements inferred.
- Pure calculation tests passed five statuses/missing rows, unknown requirements, presentation counts, task progress, CSV formula protection and mixed-student rejection for attendance, presentation, task submissions and corrections. JavaScript syntax checked. Actual authenticated browser and print/PDF testing, final student login, full localization and live data validation pending.

- My Performance now displays a direct, bilingual Download My Performance Report panel above the subject list: instant CSV download and standard browser Save as PDF/Print. Export always fetches and validates the selected student again; real student identity authorization must precede launch. No separate menu or access activation.

## English/Russian localization expansion
- Expanded EN/RU catalog to 534 interface phrases covering login, attendance, offline sync, tasks, announcements, study materials, support, professor directory, correction workflow, semester/schedule and personal reports. Russian report export translates headings/status labels, not student names, subject records, presentation topics or canonical database states. Dynamic text refreshes on reopening a view; existing edits are not discarded on language change.
- Telegram function version 13 deployed: chooses English/Russian using Telegram language_code, recognizes Russian menu commands, localizes admin messages, keyboard and schedule (Russian imported subject name when available). Original private-chat/owner authorization and webhook checks remain. Mocked tests passed English/Russian routing, unauthorized denial, and non-admin Coming Soon with no database read. No student access activated and no real messages sent during mock tests.
- JavaScript syntax and report data/translation checks passed. Live signed-in browser, actual Telegram device checks, full dynamic-message coverage/translation proofreading and future module localization remain pending. Do not mark language phase 100% until those checks pass.

## Independent backup checkpoint
- Owner-only read-only `cr_export_backup()` produces a consistent snapshot of 20 application tables. RLS and explicit owner check enforced; anon cannot execute. Owner test returned 17 students, 1 session, 17 attendance; unrelated authenticated user denied. No real records modified.
- Private Setup includes local encrypted backup export and read-only verification (AES-GCM, PBKDF2, random salt and IV). Tests passed round-trip, bad password, tampering, malformed file and wrong group. No backup file sent to other services. Recovery write/merge, attachment binaries, automatic backup scheduling, unsynced drafts and live browser test remain pending. Verify/download a backup before importing backlog.

## Private bulk data upload checkpoint
- Semester-3 CSV template, roster/subject matching, UTF-8/quoted CSV parser, individual attendance and presentation topics, preview, backup confirmation and atomic new-class commit in Private Setup. Blank statuses remain unrecorded; NO_TOPIC explicitly means a confirmed presentation with unknown topic. Existing classes are rejected, not overwritten; use the existing record editing workflow. No inferred group membership.
- Owner-only invoker RPC `cr_import_backlog`: preview is read only; validates semester enrollment, duplicates, five statuses, date and presentation topics. New sessions and records are saved within one transaction. Duplicate batch or existing class blocks all writes. Anon execute revoked. Rollback tests passed preview, insert, duplicate, atomic conflict and invalid status; unrelated authenticated user denied. CSV parser tests and JS syntax passed. Existing 17 students, 1 session, 17 attendance, 0 presentations remain. Actual signed-in browser/file import and group recording pending. No students enabled or notifications sent.

## Admin activity checkpoint
- Append-only activity trigger on 20 application tables. Owner-only RLS SELECT, no browser INSERT/UPDATE/DELETE; private trigger writes timestamp, actor ID/role, table, action, record identifiers and changed-field names, with old/new attendance status only. No secret values or private message bodies duplicated. Existing history cannot be reconstructed. Admin Private Setup activity list has filtering and cursor pagination; attendance correction safe undo remains in Corrections. Other operation undo not implemented.
- Rolled-back tests passed audit event and old/new attendance status, direct insert/delete denied, unrelated user read denied. Backup v2 includes activity history as table 21; v1 files still supported. Encryption round-trip tests passed both versions; database snapshot verified 17 students, 1 session, 17 attendance, zero audit records after rollback. Live browser test pending; security advisor still flags leaked password protection disabled.

## Group presentation checkpoint
- Private Setup group entry records explicit members (at least two), date/class/subject and optional topic. One linked presentation per confirmed member; no inferred group membership or attendance changes. Duplicate same-topic group or overlapping member/topic blocked; legacy individual editing preserves linked group rows and refuses accidental group removal. Group editing/removal and bulk group upload remain pending.
- Rollback tests passed member count, duplicate denial, individual edit preservation and removal denial; non-admin RPC denied. Backup v3 includes group table (22 tables); v1/v2 files still readable, all three format round-trip tests passed. JS syntax checked. Actual signed-in browser test pending.
- Independent data change observed during development: current live counts 17 students, 2 sessions, 34 attendance, 3 presentations, 0 group records and 21 activity events. Test transactions were rolled back; new observed records have not been deleted or altered. Verify provenance with CR before any additional backlog uploads.

## Data quality checkpoint
- Owner-only read-only `cr_backlog_health` reports actual saved semester-3 counts, missing marks per saved class, unconfigured presentation requirements, inconsistent group member credits and unassigned records. Private Setup view does not infer absence or zero presentation requirements. Current readback: 17 students, 5 tracked subjects, 2 sessions, 34 attendance, 3 presentations, zero missing marks in saved classes, zero unassigned rows, zero group mismatches, all 5 presentation requirements unknown. Not a verification of completeness of paper backlog. Non-owner RPC blocked. Live UI testing pending.

## Reports / independent backup / admin operations checkpoint (19 Dec)
- Five active semester-3 subjects confirmed: IFRS, Industry Economy, Law Studies, Entrepreneurial Activity, Business Communication and Negotiation Practices. Psychology workbook preserved untouched. Synchronized 5 private Sheets (created new Business Communication report from private blank template), verified exact cells/notes/formulas, roster and B21 preserved, no formula errors. Source: 30 classes, 510 attendance, 28 dated presentations; Business supplements counted as dated+undated+approved, pending excluded. Combined teacher totals not allocated to individual subjects. Owner explicitly approved hourly private report sync; existing automation resumed with new mapping and supplemental logic. Actual scheduled run verification remains pending; no students or Telegram notifications enabled.
- Teacher report now supports real OOXML DOCX download and scoped browser print/Save PDF in addition to CSV. Wide tables split into readable sections; source academic report rows only. JS syntax, generated ZIP CRC and XML parse passed. Actual authenticated browser and Word/print layout verification pending; existing manually exported files not sent to anyone.
- Encrypted backup v4 captures all 25 application tables including supplements, combined totals and late reviews; v1-v4 compatibility round-trip tests passed. Snapshot verified 17 students, 30 classes, 510 attendance, 28 dated presentations. Recovery discovers and previews complete missing semester-3 classes, then restores selected classes/attendance/presentations/group links atomically without overwriting existing classes, auth, history or other tables. Rollback-only preview/restore/duplicate tests passed. Full disaster restore of all tables, attachment files, and automatic encrypted backup remain pending. No real restore run.
- Audit includes new supplementary, combined, late-review tables; future attendance updates record revision and linked reversal. Owner-only undo validates current revision, blocks duplicate/stale and pending/approved correction conflicts. Rollback-only tests passed. Legacy events without revision cannot be undone. Nonattendance undo remains unsupported. Owner-only new admin overview provides active subject metrics, attendance gaps, missing requirements, pending teacher reviews and report navigation. Nonowner RPC calls denied. Current counts unchanged after rollback tests. Security advisor flags existing owner-guarded SECURITY DEFINER late review and leaked password protection; browser verification remains pending.


## Itemized late presentation approval (19 Dec 2026)
- Added owner-only semester/subject/student scoped submissions, normalized work references, group/multi-entry, actual date and deadline snapshot, optional private PDF link, pending/approved/rejected, required professor confirmation, optional late label, atomic bulk decisions, rejection reason, resubmission, version-checked undo, item history, aggregate updates and encrypted backup v5. Legacy aggregate counts retained; legacy edits blocked for students with itemized submissions in that subject.
- SQL rollback tests passed (including duplicate, group partial decision, stale version, non-owner denial, resubmission and undo); client payload tests passed. No test records persisted. Student access remains closed.
- Remaining: signed-in browser test, next successful scheduled Sheets sync after real approval, direct PDF upload/replacement UX (currently link existing private PDF), cross-source duplicate reconciliation, student workflow private test. Backup includes new metadata/history, not PDF payload files.


## Premium private Telegram Mini App dashboard (19 Dec 2026)
- Responsive, original blue/emerald glass-like subject cards, attendance progress/ring, distinct status chips with numbered same-day classes, searchable admin-only roster with initial avatars, collapsible history, four existing tabs and existing report downloads. Existing owner-authenticated preview route is reused; no public student data, fake roster or new credentials.
- Corrected preview/report confirmed presentation totals to dated + undated + approved later; pending submissions excluded. Combined teacher totals displayed separately, not allocated or double counted. Existing CR reports/attendance not modified.
- Admin Telegram main keyboard retains four menu entries; My Performance is a direct Web App button. Text command /performance retains native fallback. Explicit prelaunch guard rejects every non-admin before any academic DB read. No student accounts enabled or messages broadcast. Mock webhook tests and report calculation checks passed. Signed-in Telegram device and responsive visual verification pending.


## Telegram passwordless owner sign-in (19 Dec 2026)
- Existing authorized admin Telegram ID can request fresh private Mini App and web browser links. Each is a random single-use ticket with a two-minute expiry, stored as a hash only and delivered only after verified private admin webhook identity. Mini App design unchanged. Student prelaunch lock remains in place.
- Dedicated origin-restricted Edge Function atomically consumes a ticket, verifies the existing confirmed owner account and refuses banned/deleted/MFA-enabled accounts. Uses Supabase passwordless server exchange and returns only the owner access token (not service credentials, generated link, OTP or refresh token). Ticket is in URL fragment and removed before network exchange; existing password/offline login remains.
- Automatic online-only login reuses current owner data-loading flow; encrypted offline drafts still need password. A copied unused link is a short-lived bearer credential, so links must not be shared. No new student accounts created or permissions granted. Rollback ticket and mocked server tests passed; actual on-device end-to-end testing pending.
- Follow-up: live test proved the frontend recognizes and safely rejects invalid browser tickets; four issued tickets had not been consumed. Mini App now uses Telegram-signed launch identity (HMAC, exact owner ID, freshness, replay prevention) rather than URL ticket; external browser retains separate one-use ticket. Auth script and shell version 28. Mock tests cover signed identity, tampering, foreign users, stale launches, replay, and existing browser tickets; real Telegram device test pending.

## Version 1.0 launch gate — 20 Dec 2026
- Live database review: 17 active students, 1 linked pilot, 30 saved classes and 510 recorded attendance marks; all saved classes have 17 marks. 247 imported schedule entries. 4 of 5 tracked subject presentation requirements are configured; Law Studies remains unconfirmed. Recorded marks do not prove every held class was captured or that provisional attendance is accurate. Schedule comparison flags possible missing practice records (Business Communication 9/16/23/30 October, two each; Entrepreneurial 13/20 November, two each; Law 3/10/17 November and 8 December, one each). CR must confirm actual held classes and names; do not generate absences from schedule.
- Portal: current four tabs, own-only scoped snapshot, student request actions, notice acknowledgement, late task submissions, and file/material controls checked. Rollback-only live DB tests passed personal scope, targeted announcements, read confirmation, late submission, question, support idempotency, and Absent-to-Present correction when available. No synthetic data retained. All 30 public tables have RLS; anonymous and generic authenticated access to portal service RPCs denied. Password leak protection remains disabled; verify plan/config before launch.
- Student UI: private session expiry checked on resume and before API actions, language choice persisted without caching academic data, translated statuses, explicit empty tasks, and class schedule Today/Next class day. PDF summary clarifies known presentation requirements, including configured zero rather than displaying zero as unknown; English/Russian report arithmetic and A4 PDF parsing passed using synthetic examples.
- Backup v6 adds notice read receipts to all 27 prior durable application tables. Owner-scoped database test and encrypted round-trip/wrong-password tests passed; old formats still supported. Temporary PDF links/session/request bookkeeping not backed up; binary attachments, complete disaster restore and actual device download remain unverified.
- Hourly CR Report Auto Sync re-enabled after prior automated pause caused by missing skill access. Current chat can access both required skills; scheduled runtime must still prove access and successful readback. Preserve prior privacy and safety checks. No report sharing changes.
- Remaining launch blockers: confirm missing/correct attendance and Law presentation requirement; real device test with pilot (all four tabs, native PDF, forms, EN/RU); verify next successful scheduled sync and private backup download; verify final 16 Telegram IDs only after owner consent. Public launch remains disabled. No percentage inferred from code-only checks.

## Reliability checkpoint — 20 Dec 2026
- Student UI v7: bounded network requests, retryable startup, recoverable temporary errors, read-only offline state for the currently authenticated session, no offline mutation, session validation on refresh and download, duplicate-request protection for identical retries, finite native PDF callback wait, translated error messages. Local synthetic UI/network tests passed for all four tabs, language, offline retry, correction and support idempotency; report calculation, identity denial, PDF ticket and file generation tests passed.
- Live checks: all 30 public tables have RLS; one pilot linked, public student launch remains disabled. Admin authentication and actual PDF server GET requests were observed succeeding. Student device save and end-to-end testing still require the pilot's Telegram client.
- Hourly Sheets automation paused itself again because its scheduled runtime lacks needed access/skills. Current interactive access does not prove scheduled access. Do not treat it as operational or repeatedly re-enable without resolving runtime issue. Manual reconciliation found 510 matching attendance marks; 18 presentation totals needed refresh. No source attendance changes.
- Final readback: all five private workbooks remain in the private folder. Corrected 18 presentation totals (Industry 5, IFRS 8, Entrepreneurial 5); all 85 presentation totals and 510 existing attendance marks agree with the database, no unexpected cell changes or formula errors. B21 and formats unchanged.
- Telegram Bot v32 active, public portal browser confirms student-mini.js?v=7 and direct unauthenticated access shows only the safe Telegram link guidance. Pilot's signed-in device tests remain pending.

## Hide Law Studies from student-facing performance (20 Dec 2026)
- Law Studies remains in semester 3 admin attendance, source reports and class schedule; student performance snapshot, preview, report downloads and bot text performance exclude it, with attendance totals recalculated across four visible subjects. No existing records or student access changed.

## Student correction request UX (20 Dec 2026)
- Student portal v8 places a separate, visible Record Correction Request section before performance cards, with required class/reason, explicit validation, safe request ID generation for older WebViews, in-place Pending CR review confirmation and history. General/presentation requests remain separate under Contact CR. No automatic attendance approval. UI simulated clicks, retry, offline and pending history tests passed; service-role SQL correction transaction tested and rolled back. Real student device retest pending.
