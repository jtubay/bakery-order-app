-- Disposable preview database only. All fixtures and session records roll back.
begin;
insert into public.staff_accounts(code,name,credential_hash,role)
values ('session_smoke_mgr','Session test manager',extensions.crypt('test-only-session-password',extensions.gen_salt('bf',4)),'manager');
update public.staff_attempts set failures=0,window_at=clock_timestamp();
set local role service_role;
do $$
declare
 r jsonb;
 employee_hash text := repeat('a',64);
 manager_hash text := repeat('b',64);
 other_hash text := repeat('c',64);
begin
 r := public.staff_command('manager','session_smoke_mgr','test-only-session-password','save_employee',
   '{"code":"session_smoke_emp","name":"Session test employee","pin":"123456","hourly_cents":1500,"active":true}');
 assert r->>'ok'='true';
 r := public.staff_command('employee','session_smoke_emp','000000','order_login',jsonb_build_object('token_hash',employee_hash));
 assert r->>'error'='Invalid credentials.';
 assert public.staff_order_session(employee_hash,false) is null;
 r := public.staff_command('employee','session_smoke_emp','123456','order_login',jsonb_build_object('token_hash',employee_hash));
 assert r->>'role'='employee';
 assert public.staff_order_session(employee_hash,false)->>'role'='employee';
 r := public.staff_command('employee','session_smoke_emp','123456','status','{}');
 assert r->>'status'='Clocked out', 'login must not clock employee in';
 r := public.staff_command('manager','session_smoke_mgr','test-only-session-password','order_login',jsonb_build_object('token_hash',manager_hash));
 assert r->>'role'='manager';
 assert public.staff_order_session(manager_hash,false)->>'role'='manager';
 perform public.staff_order_session(manager_hash,true);
 assert public.staff_order_session(manager_hash,false) is null, 'sign-out revokes session';
 r := public.staff_command('employee','session_smoke_emp','123456','clock_in','{}');
 assert r->>'status'='Clocked in';
 r := public.staff_command('employee','session_smoke_emp','123456','meal_break','{}');
 assert r->>'error'='Invalid shift action.', 'unpaid meal action removed';
 r := public.staff_command('employee','session_smoke_emp','123456','paid_break','{}');
 assert r->>'status'='On break';
 r := public.staff_command('employee','session_smoke_emp','123456','end_break','{}');
 assert r->>'status'='Clocked in';
 r := public.staff_command('employee','session_smoke_emp','123456','clock_out','{}');
 assert r->>'status'='Clocked out';
 r := public.staff_command('manager','session_smoke_mgr','test-only-session-password','save_employee',
   '{"code":"session_smoke_emp","name":"Session test employee","pin":"654321","hourly_cents":1500,"active":true}');
 assert r->>'ok'='true';
 assert public.staff_order_session(employee_hash,false) is null, 'PIN reset revokes session';
 r := public.staff_command('employee','session_smoke_emp','654321','order_login',jsonb_build_object('token_hash',other_hash));
 assert r->>'role'='employee';
 r := public.staff_command('manager','session_smoke_mgr','test-only-session-password','save_employee',
   '{"code":"session_smoke_emp","name":"Session test employee","pin":"","hourly_cents":1500,"active":false}');
 assert r->>'ok'='true';
 assert public.staff_order_session(other_hash,false) is null, 'deactivation revokes session';
 r := public.staff_command('manager','session_smoke_mgr','test-only-session-password','save_employee',
   '{"code":"session_smoke_emp","name":"Session test employee","pin":"","hourly_cents":1500,"active":true}');
 assert r->>'ok'='true';
 assert public.staff_order_session(other_hash,false) is null, 'reactivation does not revive session';
 r := public.staff_command('employee','session_smoke_emp','654321','order_login',jsonb_build_object('token_hash',other_hash));
 assert r->>'role'='employee';
end $$;
reset role;
update public.staff_order_sessions set expires_at=clock_timestamp()-interval '1 minute' where token_hash=repeat('c',64);
set local role service_role;
do $$ begin
 assert public.staff_order_session(repeat('c',64),false) is null, 'expired token rejected';
end $$;
reset role;
do $$ begin
 assert not has_function_privilege('anon','public.staff_order_session(text,boolean)','EXECUTE');
 assert not has_function_privilege('authenticated','public.staff_order_session(text,boolean)','EXECUTE');
 assert not has_table_privilege('anon','public.staff_order_sessions','SELECT');
 if to_regclass('public.orders') is not null then
   assert not has_table_privilege('anon','public.orders','SELECT');
   assert not has_table_privilege('authenticated','public.orders','INSERT');
   assert not has_table_privilege('authenticated','public.orders','DELETE');
 end if;
end $$;
rollback;
