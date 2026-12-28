# Employee time tracking

This feature adds `/staff` and `POST /api/staff`. It does not change the cake
orders API, data model, storage settings, or existing database tables.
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
4. Open /staff on the iPad. Select Manager reports and sign in. Add employees
   with a code, name, unique personal 6–8 digit PIN, and hourly rate. Test with
   dummy people first. Employees enter the code and PIN at every punch; both
   fields clear immediately, and the confirmation disappears after 12 seconds.
   Managers sign in with a strong separate password; reports and credentials
   stay in memory and clear on sign-out, tab hiding, navigating away or after
   five minutes. No credential is placed in local storage or the URL.
5. Test on two devices: clock in, attempt a duplicate clock-in, start/end a
   paid break, start/end a meal, clock out, load the week, correct a timecard
   with a reason, inspect audit history and download CSV. Check with an employee
   PIN that report requests are rejected. Verify cake ordering still works.
6. After review and approval, repeat the migration and manager provisioning
   in the production project, set the production feature flag, and redeploy.
   Never use the production database for preview dummy records.

## Payroll assumptions and controls

- Workweek is Monday 00:00 through next Monday 00:00 in America/New_York.
  Shift durations use elapsed time (including across midnight and DST).
- Overtime estimate is 1.5× after 40 worked hours per individual workweek;
  with multiple snapshotted shift rates, the estimate uses a weighted average
  regular rate. This assumes hourly, nonexempt employees and ordinary hourly
  wages only. It excludes tips, bonuses, deductions, taxes and any other
  payroll-specific adjustments. Confirm workweek, overtime and break rules
  with your payroll provider before using exports to pay employees.
- Breaks are paid by default. A separately selected unpaid meal is deducted
  only if completed and at least 30 minutes long. Managers should verify the
  employee was fully relieved of duty and correct the break if necessary.
- Rates are snapshotted at clock-in. A missing historical shift added by a
  manager uses the employee's current hourly rate. Review manual corrections
  after a wage change; rate correction is not supported by the UI.
- Open shifts appear as provisional totals but block CSV export. An employee
  must end any active break before clocking out. Managers can add a missing
  shift or correct a full shift and its breaks with a required reason. Enter
  timestamps with explicit offsets to avoid ambiguous DST times (-05:00 in
  Charlotte winter, -04:00 in summer); corrections must not overlap and must
  end in the past.
- Audit history records punches, employee changes (without credential hashes)
  and timecard corrections including before/after values and actor code.
  Records cannot be changed by the UI. The SQL editor/service administrator
  remains privileged; use normal database backup and retention controls.
- CSV is spreadsheet-compatible, contains hours to four decimals and
  estimated gross pay, and escapes formula-like employee names. Exported
  payroll files are sensitive: store them securely.
- Failed authentication is limited persistently to 12 employee or 5 manager
  failures per 10-minute global window. This intentionally prevents distributed
  guessing, but a malicious user can temporarily lock a role out. Advise staff
  to report a lockout; production may benefit from additional edge rate limits
  or restricting the app to the store's devices/network.
- Employee PINs are salted bcrypt hashes. Managers use longer passwords.
  Always use HTTPS. Do not reuse Square PINs. The existing cake order API
  has not been authenticated by this feature: follow the existing README's
  protected-deployment guidance for order data.

## Recovery

If needed, disable STAFF_TIME_TRACKING_ENABLED and redeploy; orders remain
unchanged. Keep the staff tables for audit/payroll retention. Do not drop
tables with real employee records merely to roll back the UI.

## Verification

Run npm run lint, npm run typecheck, npm test and npm run build.
The report tests cover overtime, rate changes, break treatment, open shifts,
week boundaries, daylight-saving transitions, and CSV injection protection.
A PostgreSQL-compatible local smoke test was run separately using PGlite
with pgcrypto, including anon role checks. Live Supabase and an actual iPad
still need the preview acceptance test above.

For repeatable database verification, run [staff-database-smoke.sql](../tests/staff-database-smoke.sql)
on a disposable preview database after migration. It exercises the RPC as
service_role and anon and rolls back its dummy records.

## Manager overview

After signing in, the manager sees team totals, regular/overtime hours,
estimated gross pay, and a searchable employee roster with active/inactive
and open-shift filters. Use Previous week, Next week, This week, or the
date picker to inspect a workweek. Select a name to see daily hours and
filter the timecards to that employee. Refresh pulls a fresh report;
current-week statuses and provisional open-shift hours are snapshots as of
the displayed update time, not a background live feed. Historical weeks show
open/closed shift records instead of current attendance. No additional
database migration is needed for the overview.
