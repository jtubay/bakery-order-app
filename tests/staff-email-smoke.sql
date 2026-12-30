-- Run only on disposable preview DB after both staff migrations; never sends email.
begin;
set local role postgres;
insert into public.staff_accounts(code,name,credential_hash,role)
values('email_smoke_mgr','Email smoke manager',extensions.crypt('test-only-email-manager-1',extensions.gen_salt('bf',10)),'manager');
set local role service_role;
do $$
declare r jsonb; p jsonb; eid bigint;
begin
  r := public.staff_command('manager','email_smoke_mgr','test-only-email-manager-1','save_employee',
    '{"code":"email_smoke_emp","name":"Test employee","pin":"896752","hourly_cents":1500,"active":true,"contact_email":"smoke@example.invalid","email_receipts":true,"receipt_language":"es"}');
  if r->>'ok' is distinct from 'true' then raise exception 'contact save failed'; end if;
  r := public.staff_command('employee','email_smoke_emp','896752','clock_in','{}');
  if r->>'receipt_event_id' is null or r ? 'contact_email' or r ? 'email' then raise exception 'unsafe or missing receipt reference'; end if;
  eid := (r->>'receipt_event_id')::bigint;
  p := public.staff_email_receipt(eid);
  if p->>'email' is distinct from 'smoke@example.invalid' or p->>'language' is distinct from 'es'
    or p->>'action' is distinct from 'clock_in' then raise exception 'receipt payload invalid'; end if;
  perform pg_sleep(0.01);
  r := public.staff_command('employee','email_smoke_emp','896752','clock_out','{}');
  p := public.staff_email_receipt((r->>'receipt_event_id')::bigint);
  if p->>'action' is distinct from 'clock_out' or jsonb_array_length(p->'shifts')<1 then raise exception 'clockout receipt missing'; end if;
  r := public.staff_command('manager','email_smoke_mgr','test-only-email-manager-1','save_employee',
    '{"code":"email_smoke_emp","name":"Test employee","pin":"","hourly_cents":1500,"active":true,"contact_email":"smoke@example.invalid","email_receipts":false,"receipt_language":"es"}');
  if r->>'ok' is distinct from 'true' or public.staff_email_receipt(eid) is not null then raise exception 'opt-out failed'; end if;
  r := public.staff_command('employee','email_smoke_emp','896752','clock_in','{}');
  if r ? 'receipt_event_id' then raise exception 'receipt generated after opt-out'; end if;
end $$;
reset role;
do $$
begin
 if has_function_privilege('anon','public.staff_email_receipt(bigint)','EXECUTE') or
    has_function_privilege('authenticated','public.staff_email_receipt(bigint)','EXECUTE') then
    raise exception 'receipt RPC exposed to browser roles';
 end if;
end $$;
rollback;
