# Employee time tracking

This feature adds `/staff` (employee clock), `/managers` (manager-only sign-in and reports), and `POST /api/staff`. Cake orders require a separate authenticated session using those same account credentials.
Keep Square for payments/tips and use the exported hours with your payroll provider.

## Preview setup (before production)

1. Use a separate Supabase preview database (not the live bakery database) for
   the first test. In its SQL editor, run
   [20261227000000_employee_time_tracking.sql](../supabase/migrations/20261227000000_employee_time_tracking.sql)
   once. The migration creates staff_accounts, staff_shifts, staff_audit,
   staff_attempts and a service-role-only staff_command function. It enables
   RLS with no browser policies and revokes access from anon/authenticated.
   It uses pgcrypto in the usual Supabase extensions schema; if your project
   has pgcrypto installed in another schema, resolve that before running.
2. In Supabase SQL editor, provision your first manager. Replace BOTH example
   placeholders privately with a unique lower-case code (2–32 characters)
   and a strong randomly generated 16–72 character ASCII password. Never
   commit the password or use the placeholders. Escape SQL apostrophes by
   doubling them or choose a generated password without apostrophes.

   ```sql
   insert into public.staff_accounts (code, name, credential_hash, role)
   values (
     'REPLACE_WITH_LOWERCASE_CODE',
     'Bakery manager',
     extensions.crypt('REPLACE_WITH_RANDOM_PASSWORD', extensions.gen_salt('bf', 10)),
     'manager'
   );
   ```

   Create a separate manager account for each authorized manager if needed,
   rather than sharing credentials. To rotate a manager password, update
   credential_hash with the same crypt/gen_salt expression in the private
   SQL editor. Never expose that SQL or password in the browser or repo.
3. In Vercel Preview environment variables, set
   `STAFF_TIME_TRACKING_ENABLED=true`, `SUPABASE_URL`, and
   `STAFF_SUPABASE_SECRET_KEY` (server-only, a dedicated key for staff;
   leave the existing orders secret unchanged).
   Leave the feature flag unset until the database and credentials are ready.
   Redeploy the feature branch. Restrict preview access to authorized users.
4. Open `/managers` directly on an authorized manager device and sign in. The employee clock at `/staff` has no manager link. Add employees
   with a code, name, unique personal 6–8 digit PIN, and hourly rate. Test with
   dummy people first. Employees enter the code and PIN at every punch; both
   fields clear immediately, and the confirmation disappears after 12 seconds.
   Managers sign in with a strong separate password; reports and credentials
   stay in memory and clear on sign-out, navigating away from `/managers`,
   or five minutes of inactivity (including time in a hidden browser tab). No credential is placed in local storage or the URL.
5. Test on two devices: clock in, attempt a duplicate clock-in, start/end a
   break, clock out, load the week, correct a timecard
   with a reason, inspect audit history and download CSV. Check with an employee
   PIN that report requests are rejected. Verify cake ordering still works with both roles after the order-access migration below.
6. After review and approval, repeat the migration and manager provisioning
   in the production project, set the production feature flag, and redeploy.
   Never use the production database for preview dummy records.

## Payroll assumptions and controls

- Workweek is Monday 00:00 through next Monday 00:00 in America/New_York.
  Shift durations use elapsed time (including across midnight and DST).
- Reports show all worked hours without splitting or capping them. Base pay
  estimates multiply worked hours by each shift's snapshotted hourly rate.
  They are not final gross wages and do not calculate overtime premiums, taxes,
  tips or other payroll adjustments. Calculate all required wages and adjustments
  separately using your payroll provider before paying employees.
- New employee-clock breaks are paid. Historical unpaid meals and explicit
  manager timecard corrections retain the existing calculation: deduct only
  completed unpaid meals of at least 30 minutes. Review corrections with payroll.
- Rates are snapshotted at clock-in. A missing historical shift added by a
  manager uses the employee's current hourly rate. Review manual corrections
  after a wage change; rate correction is not supported by the UI.
- Open shifts appear as provisional totals but block CSV export. An employee
  must end any active break before clocking out. Managers can add a missing
  shift or correct a full shift and its breaks with a required reason. Use the
  date/time pickers for the actual Charlotte (Eastern) wall time, even on a
  device in another time zone. Nonexistent spring-forward times are rejected;
  repeated fall-back hours require choosing the first or second occurrence.
  Corrections must not overlap and must end in the past.
- Audit history records punches, employee changes (without credential hashes)
  and timecard corrections including before/after values and actor code.
  Records cannot be changed by the UI. The SQL editor/service administrator
  remains privileged; use normal database backup and retention controls.
- CSV is spreadsheet-compatible, contains hours to four decimals and
  base pay estimates, and escapes formula-like employee names. Exported
  payroll files are sensitive: store them securely.
- Failed authentication is limited persistently to 12 employee or 5 manager
  failures per 10-minute global window. This intentionally prevents distributed
  guessing, but a malicious user can temporarily lock a role out. Advise staff
  to report a lockout; production may benefit from additional edge rate limits
  or restricting the app to the store's devices/network.
- Employee PINs are salted bcrypt hashes. Managers use longer passwords.
  Always use HTTPS. Do not reuse Square PINs. The cake-order API validates a server-side session on every request.
  Keep the preview restricted to authorized testers.

## Recovery

Disabling STAFF_TIME_TRACKING_ENABLED also disables order sign-in and access;
keep the flag enabled for any deployment using the authenticated order UI. Keep the staff tables for audit/payroll retention. Do not drop
tables with real employee records merely to roll back the UI.

## Verification

Run npm run lint, npm run typecheck, npm test and npm run build.
The report tests cover full worked hours, rate changes, break treatment, open shifts,
week boundaries, daylight-saving transitions, and CSV injection protection.
A PostgreSQL-compatible local smoke test was run separately using PGlite
with pgcrypto, including anon role checks. Live Supabase and an actual iPad
still need the preview acceptance test above.

For repeatable database verification, run [staff-database-smoke.sql](../tests/staff-database-smoke.sql)
on a disposable preview database after migration. It exercises the RPC as
service_role and anon and rolls back its dummy records.

## Manager overview

After signing in, the manager sees team totals, worked hours,
base pay estimates, and a searchable employee roster with active/inactive
and open-shift filters. Use Previous week, Next week, This week, or the
date picker to inspect a workweek. Select a name to see daily hours and
filter the timecards to that employee. Refresh pulls a fresh report;
current-week statuses and provisional open-shift hours are snapshots as of
the displayed update time, not a background live feed. Historical weeks show
open/closed shift records instead of current attendance. No additional
database migration is needed for the overview.

## Optional employee email receipts

Apply [20261228000000_staff_email_receipts.sql](../supabase/migrations/20261228000000_staff_email_receipts.sql)
**after** the original time-tracking migration, once per database. It adds optional
email, opt-in and language preferences; existing employees, credentials, shifts
and audits stay intact. The UI hides these fields until the migration is installed.

1. Create a Resend account and verify an owned sending domain. During initial
   provider testing, use only the provider-permitted test recipient. Create a
   sending-only API key (restrict it to the sending domain where possible).
2. In Vercel, set `STAFF_EMAIL_API_KEY` as a server-only Secret and
   `STAFF_EMAIL_FROM` to the verified sender (e.g. Jonny's Bakery
   <timeclock@your-verified-domain.example>). Scope both to the feature preview.
   Add `STAFF_EMAIL_ENABLED=true` only when ready to send, and redeploy.
   Verify provider quotas/pricing before enabling real employees.
3. At `/managers`, edit an employee, enter their confirmed email,
   choose English or Spanish, and check the consent box only if they agreed.
   Start with your own test address. A blank email or unchecked box means no sends.
4. Clock in and out. The clock-out message includes the current shift and all
   worked hours on the Charlotte calendar date of clock-out, including multiple
   shifts and eligible unpaid meal deductions; an overnight shift's full hours
   are shown separately. A later shift or manager correction can change totals.
5. A punch commits before email delivery is attempted; provider errors never
   undo the punch. A successful submission means Resend accepted the message,
   not that it reached the inbox. Delivery is best-effort in this first version
   (no durable retry queue); do not repeat a punch to resend a receipt.
   Check the provider dashboard for delivery/bounces. Disable the feature flag
   to stop sending without affecting time tracking.

Emails are only accessible in authenticated manager reports and the server-only
receipt RPC. The browser receives delivery status, never employee email addresses
from employee punch responses. New employee change audit entries record that an
address changed without retaining its old/new value; payroll CSV excludes email.
No employee email or PIN is sent to logs. The provider receives the employee's
confirmed address, name and their own punch information, not PINs or payroll pay.

## Manager weekly print and email

Use **Print payroll** to refresh the selected week and print its complete roster
and base pay estimates, or save as PDF using the device's print dialog.
The print layout excludes navigation, PINs, contacts, forms and audit history.
**Email payroll** sends a confidential weekly summary and attached CSV after
explicit manager confirmation. It reauthenticates and retrieves the report
server-side; open shifts block print, CSV, and email. An unfinished workweek
without open shifts can still be exported as an as-of snapshot, not final payroll.

To enable email, use the same server-only Resend configuration above and set
`STAFF_PAYROLL_EMAIL_TO` to one confirmed, authorized payroll inbox in Vercel.
Only the configured destination is permitted; no employee addresses are used.
Use a dummy dataset and provider-permitted recipient during testing. The
manager sees the destination and must confirm sending. The report uses
the chosen UI language for the summary; CSV headers remain in English.
Email is not encrypted end-to-end; keep the inbox and downloaded files secure.
Provider acceptance does not guarantee inbox delivery. Check Resend before
retrying a failed/uncertain send to avoid duplicates. No additional SQL
migration is needed for payroll print/email. The employee-contact migration
is still required for employee receipts.

## Cake-order authentication (required before deploying this update)

After both staff migrations, run
[20261229000000_order_access.sql](../supabase/migrations/20261229000000_order_access.sql)
once in the target preview database's SQL Editor. It adds a session table,
service-role-only session lookup/revocation, and extends the existing password/PIN
RPC. It does not recreate or reset employee accounts, email preferences, shifts,
or payroll history. If public.orders exists, it enables RLS and removes direct
browser-role grants; the API continues using SUPABASE_SECRET_KEY. If the orders
table is created later, enable RLS and revoke anon/authenticated/public grants
before storing customer data. Keep NEXT_PUBLIC_ORDERS_STORAGE=supabase for shared
production orders; browser-local mode is for dummy data only.

- Employees and managers sign into the cake dashboard using their existing
  respective credentials, without creating a clock event. Order sessions expire
  after 30 minutes; sign-out revokes the token. PIN resets, role changes and
  account deactivation revoke existing sessions. No additional env vars are
  required beyond the existing staff and order configuration.
- Today, orders (including photo, create, update and delete) and calendar require
  sign-in. Unauthenticated order API requests receive 401; unavailable auth
  fails closed. Completed orders cannot be deleted.
- The public-facing clock screen still requires PIN for each punch; the manager
  dashboard still authenticates each report command and keeps its independent
  short idle timeout. A cake-order session does not itself authorize payroll.
- New browser sessions default to Spanish unless an explicit English preference
  was saved. The language toggle is available on every page.
- Test in preview: sign in as an existing employee and manager, create, edit,
  view and delete **dummy** pending orders; verify direct GET/POST/DELETE and
  photo requests without a cookie return 401. Sign out, attempt the old cookie,
  reset the test employee PIN, deactivate/reactivate the test account, and verify
  prior sessions are rejected. Verify anonymous/authenticated direct Supabase
  orders access is denied, then exercise staff breaks and payroll. Run
  tests/staff-order-session-smoke.sql on a disposable database only.
- Apply this migration to production after approval and before merging/deploying
  the authenticated UI. Missing migration or staff configuration blocks cake
  access intentionally. Do not use production records for preview acceptance.
