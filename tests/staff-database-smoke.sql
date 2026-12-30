-- Run ONLY on a disposable preview database after the staff migration.
-- All fixture records and throttle changes are rolled back.
begin;
insert into public.staff_accounts(code,name,credential_hash,role)
values ('test_owner','Test manager',extensions.crypt('test-only-long-secret',extensions.gen_salt('bf',4)),'manager');
update public.staff_attempts set failures=0,window_at=clock_timestamp();
set local role service_role;
do $$
declare
  r jsonb;
  s jsonb;
  w text := (date_trunc('week',clock_timestamp() at time zone 'America/New_York')::date)::text;
  i int;
begin
  r := public.staff_command('manager','test_owner','test-only-long-secret','save_employee',
    '{"code":"test_emp","name":"Test employee","pin":"123456","hourly_cents":1500,"active":true}');
  assert r->>'ok'='true', 'employee creation';
  r := public.staff_command('employee','test_emp','000000','clock_in','{}');
  assert r->>'error'='Invalid credentials.', 'incorrect PIN';
  r := public.staff_command('employee','test_emp','123456','report',jsonb_build_object('week',w));
  assert r->>'error'='Invalid shift action.', 'employee cannot report';
  r := public.staff_command('employee','test_emp','123456','clock_in','{}');
  assert r->>'status'='Clocked in', 'clock in';
  r := public.staff_command('employee','test_emp','123456','clock_in','{}');
  assert r->>'error'='Invalid shift action.', 'duplicate clock in';
  r := public.staff_command('employee','test_emp','123456','paid_break','{}');
  assert r->>'status'='On break', 'break start';
  r := public.staff_command('employee','test_emp','123456','clock_out','{}');
  assert r->>'error'='Invalid shift action.', 'cannot clock out during break';
  r := public.staff_command('employee','test_emp','123456','end_break','{}');
  assert r->>'status'='Clocked in', 'break end';
  r := public.staff_command('employee','test_emp','123456','clock_out','{}');
  assert r->>'status'='Clocked out', 'clock out';
  r := public.staff_command('manager','test_owner','test-only-long-secret','report',jsonb_build_object('week',w));
  assert r::text not like '%credential_hash%', 'no credential hash in report';
  select value into s from jsonb_array_elements(r->'shifts') where value->>'employee_id'=
    (select value->>'id' from jsonb_array_elements(r->'employees') where value->>'code'='test_emp');
  assert s is not null, 'shift exists';
  r := public.staff_command('manager','test_owner','test-only-long-secret','correct_shift',
    jsonb_build_object('code','test_emp','shift_id',s->>'id','original',s,
      'started_at',s->>'started_at','ended_at',s->>'ended_at','breaks',s->'breaks','reason','test correction'));
  assert r->>'ok'='true', 'correction';
  r := public.staff_command('manager','test_owner','test-only-long-secret','save_employee',
    '{"code":"test_emp","name":"Test employee","pin":"654321","hourly_cents":1500,"active":true}');
  assert r->>'ok'='true', 'PIN reset';
  r := public.staff_command('employee','test_emp','123456','clock_in','{}');
  assert r->>'error'='Invalid credentials.', 'old PIN rejected';
  for i in 1..10 loop
    perform public.staff_command('employee','unknown','000000','status','{}');
  end loop;
  r := public.staff_command('employee','test_emp','654321','status','{}');
  assert r->>'error'='Too many attempts. Try again in 10 minutes.', 'persistent throttle';
end;
$$;
reset role;
set local role anon;
do $$
begin
  begin
    perform 1 from public.staff_accounts;
    raise exception 'Anonymous table access unexpectedly allowed';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.staff_command('employee','test_emp','123456','status','{}');
    raise exception 'Anonymous function execution unexpectedly allowed';
  exception when insufficient_privilege then null;
  end;
end;
$$;
reset role;
rollback;
