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
- Attendance correction: admin-only request and atomic approval/rejection implemented; signed-in UI testing and Sheets sync verification pending.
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
