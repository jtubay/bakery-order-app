begin;
-- Only a SHA-256 digest of the random browser token is stored. Sessions may
-- access cake orders for 30 minutes, not employee punches or manager reports.
create table public.staff_order_sessions (
  token_hash text primary key check (token_hash ~ '^[a-f0-9]{64}$'),
  account_id uuid not null references public.staff_accounts(id) on delete cascade,
  expires_at timestamptz not null
);
create index staff_order_sessions_expiry on public.staff_order_sessions(expires_at);
create index staff_order_sessions_account on public.staff_order_sessions(account_id);
alter table public.staff_order_sessions enable row level security;
revoke all on public.staff_order_sessions from public, anon, authenticated;

create function public.staff_revoke_order_sessions() returns trigger
language plpgsql security definer set search_path = pg_catalog, public as $$
begin
  if old.credential_hash is distinct from new.credential_hash or old.active is distinct from new.active
      or old.role is distinct from new.role then
    delete from public.staff_order_sessions where account_id=new.id;
  end if;
  return new;
end;
$$;
revoke all on function public.staff_revoke_order_sessions() from public, anon, authenticated;
create trigger staff_revoke_order_sessions_after_update
  after update of credential_hash, active, role on public.staff_accounts
  for each row execute function public.staff_revoke_order_sessions();

create function public.staff_order_session(p_token_hash text, p_revoke boolean)
returns jsonb language plpgsql security definer set search_path = pg_catalog, public as $$
declare result jsonb;
begin
  if p_token_hash is null or p_token_hash !~ '^[a-f0-9]{64}$' then return null; end if;
  if p_revoke then
    delete from public.staff_order_sessions where token_hash=p_token_hash;
    return jsonb_build_object('ok',true);
  end if;
  select jsonb_build_object('name',a.name,'role',a.role) into result
    from public.staff_order_sessions s join public.staff_accounts a on a.id=s.account_id
    where s.token_hash=p_token_hash and s.expires_at>clock_timestamp() and a.active;
  return result;
end;
$$;
revoke all on function public.staff_order_session(text,boolean) from public, anon, authenticated;
grant execute on function public.staff_order_session(text,boolean) to service_role;

-- The app's existing order API exclusively uses a server-side secret.
-- Close any legacy direct anonymous/authenticated REST access too.
do $$
begin
  if to_regclass('public.orders') is not null then
    alter table public.orders enable row level security;
    revoke all on public.orders from public, anon, authenticated;
  end if;
end;
$$;

-- Preserve all existing punch, audit, payroll and email behavior; add a
-- non-punching authentication action under the same credential throttle.
create or replace function public.staff_command(p_role text, p_code text, p_credential text, p_action text, p_data jsonb)
returns jsonb language plpgsql security definer set search_path = pg_catalog, public, extensions as $$
declare
  a public.staff_accounts%rowtype;
  target public.staff_accounts%rowtype;
  s public.staff_shifts%rowtype;
  old_s jsonb;
  b jsonb;
  br jsonb;
  n timestamptz := clock_timestamp();
  start_at timestamptz;
  end_at timestamptz;
  break_start timestamptz;
  break_end timestamptz;
  previous_end timestamptz;
  week_date date;
  week_start timestamptz;
  week_end timestamptz;
  reason text;
  attempt public.staff_attempts%rowtype;
  employee_rows jsonb;
  shift_rows jsonb;
  audit_rows jsonb;
  account_before jsonb;
  contact_before text;
  receipt_event bigint;
begin
  if p_role not in ('employee','manager') or p_role is null or p_code is null
    or p_credential is null or length(p_credential) > 72 then
    return jsonb_build_object('error','Invalid credentials.');
  end if;
  -- Global limits also cover unknown IDs and distributed guessing attempts.
  select * into attempt from public.staff_attempts where bucket = p_role for update;
  if attempt.window_at <= n - interval '10 minutes' then
    update public.staff_attempts set failures=0, window_at=n where bucket=p_role;
    attempt.failures := 0;
  end if;
  if attempt.failures >= (case when p_role='manager' then 5 else 12 end) then
    return jsonb_build_object('error','Too many attempts. Try again in 10 minutes.');
  end if;
  select * into a from public.staff_accounts where code=lower(p_code) and role=p_role and active for update;
  if not found or extensions.crypt(p_credential, a.credential_hash) is distinct from a.credential_hash then
    update public.staff_attempts set failures=failures+1 where bucket=p_role;
    return jsonb_build_object('error','Invalid credentials.');
  end if;
  n := clock_timestamp();
  if p_action='order_login' then
    if coalesce(p_data->>'token_hash','') !~ '^[a-f0-9]{64}$' then
      return jsonb_build_object('error','Invalid request.');
    end if;
    delete from public.staff_order_sessions where expires_at<=n
      or token_hash=p_data->>'previous_hash';
    insert into public.staff_order_sessions(token_hash,account_id,expires_at)
      values(p_data->>'token_hash',a.id,n+interval '30 minutes');
    return jsonb_build_object('name',a.name,'role',a.role);
  end if;
  if p_role='employee' then
    select * into s from public.staff_shifts where employee_id=a.id and ended_at is null for update;
    old_s := case when s.id is null then null else to_jsonb(s) end;
    b := case when s.id is null then null else s.breaks -> -1 end;
    if p_action='clock_in' and s.id is null then
      if exists(select 1 from public.staff_shifts where employee_id=a.id and ended_at>n) then
        return jsonb_build_object('error','Invalid shift action.');
      end if;
      insert into public.staff_shifts(employee_id, started_at, hourly_cents) values(a.id,n,a.hourly_cents) returning * into s;
    elsif p_action='clock_out' and s.id is not null and coalesce(b->>'end','') <> '' then
      update public.staff_shifts set ended_at=n where id=s.id returning * into s;
    elsif p_action='clock_out' and s.id is not null and jsonb_array_length(s.breaks)=0 then
      update public.staff_shifts set ended_at=n where id=s.id returning * into s;
    elsif p_action='paid_break' and s.id is not null and (b is null or b->>'end' is not null) then
      update public.staff_shifts set breaks=breaks || jsonb_build_array(jsonb_build_object('start',n,'end',null,'paid',true))
        where id=s.id returning * into s;
    elsif p_action='end_break' and s.id is not null and b is not null and b->>'end' is null then
      update public.staff_shifts set breaks=jsonb_set(breaks,array[(jsonb_array_length(breaks)-1)::text,'end'],to_jsonb(n))
        where id=s.id returning * into s;
    elsif p_action<>'status' then
      return jsonb_build_object('error','Invalid shift action.');
    end if;
    if p_action<>'status' then
      insert into public.staff_audit(actor_id,employee_id,shift_id,action,before_data,after_data)
      values(a.id,a.id,s.id,p_action,old_s,to_jsonb(s)) returning id into receipt_event;
    end if;
    return jsonb_build_object('name',a.name,'status',case when s.id is null or s.ended_at is not null then 'Clocked out'
      when s.breaks->-1 is not null and (s.breaks->-1)->>'end' is null then 'On break' else 'Clocked in' end,
      'at',n) || case when a.email_receipts and a.contact_email is not null and p_action in ('clock_in','clock_out')
      then jsonb_build_object('receipt_event_id',receipt_event::text) else '{}'::jsonb end;
  end if;

  if p_action='save_employee' then
    if coalesce(p_data->>'name','') !~ '[^[:space:]]' or length(p_data->>'name')>100
      or coalesce(p_data->>'code','') !~ '^[a-z0-9_-]{2,32}$'
      or coalesce(p_data->>'hourly_cents','') !~ '^[0-9]{1,7}$'
      or (p_data->>'hourly_cents')::int > 1000000
      or coalesce(p_data->>'pin','') !~ '^([0-9]{6,8})?$'
      or coalesce(p_data->>'active','') not in ('true','false') then
      return jsonb_build_object('error','Invalid employee details.');
    end if;
    select * into target from public.staff_accounts where code=p_data->>'code' for update;
    if target.id is not null and target.role<>'employee' then return jsonb_build_object('error','Invalid employee details.'); end if;
    if target.id is null and coalesce(p_data->>'pin','')='' then return jsonb_build_object('error','Invalid employee details.'); end if;
    if p_data ?| array['contact_email','email_receipts','receipt_language'] then
      if jsonb_typeof(p_data->'contact_email') is distinct from 'string'
        or jsonb_typeof(p_data->'email_receipts') is distinct from 'boolean'
        or coalesce(p_data->>'receipt_language','') not in ('en','es')
        or length(p_data->>'contact_email')>254
        or (trim(p_data->>'contact_email')<>'' and trim(p_data->>'contact_email') !~ '^[^[:space:]@,<>]+@[^[:space:]@,<>]+[.][^[:space:]@,<>]+$')
        or ((p_data->>'email_receipts')::boolean and trim(p_data->>'contact_email')='') then
        return jsonb_build_object('error','Invalid employee email or notification preference.');
      end if;
    end if;
    contact_before := target.contact_email;
    account_before := case when target.id is null then null else to_jsonb(target)-'credential_hash'-'contact_email' end;
    if target.id is null then
      insert into public.staff_accounts(code,name,credential_hash,hourly_cents,active)
      values(p_data->>'code',trim(p_data->>'name'),extensions.crypt(p_data->>'pin',extensions.gen_salt('bf',10)),
        (p_data->>'hourly_cents')::int,(p_data->>'active')::boolean) returning * into target;
    else
      if not (p_data->>'active')::boolean and exists(select 1 from public.staff_shifts where employee_id=target.id and ended_at is null) then
        return jsonb_build_object('error','Close the open shift first.');
      end if;
      update public.staff_accounts set name=trim(p_data->>'name'),hourly_cents=(p_data->>'hourly_cents')::int,
        active=(p_data->>'active')::boolean,credential_hash=case when coalesce(p_data->>'pin','')='' then credential_hash
        else extensions.crypt(p_data->>'pin',extensions.gen_salt('bf',10)) end where id=target.id returning * into target;
    end if;
    if p_data ? 'contact_email' then
      update public.staff_accounts set contact_email=nullif(trim(p_data->>'contact_email'),''),
        email_receipts=(p_data->>'email_receipts')::boolean,
        receipt_language=p_data->>'receipt_language' where id=target.id returning * into target;
    end if;
    insert into public.staff_audit(actor_id,employee_id,action,before_data,after_data)
      values(a.id,target.id,'save_employee',account_before,(to_jsonb(target)-'credential_hash'-'contact_email') ||
        jsonb_build_object('pin_reset',coalesce(p_data->>'pin','')<>'','email_changed',contact_before is distinct from target.contact_email));
    return jsonb_build_object('ok',true);
  elsif p_action='correct_shift' then
    reason := trim(coalesce(p_data->>'reason',''));
    if length(reason) not between 3 and 500 then return jsonb_build_object('error','A correction reason is required.'); end if;
    select * into target from public.staff_accounts where code=p_data->>'code' and role='employee' for update;
    if target.id is null then return jsonb_build_object('error','Invalid employee details.'); end if;
    if coalesce(p_data->>'shift_id','')<>'' then
      select * into s from public.staff_shifts where id=(p_data->>'shift_id')::uuid and employee_id=target.id for update;
      if s.id is null then return jsonb_build_object('error','Invalid shift action.'); end if;
      -- Detect stale manager edits, including a punch after the report was loaded.
      if to_jsonb(s) is distinct from p_data->'original' then return jsonb_build_object('error','Shift changed. Reload the report.'); end if;
    end if;
    old_s := case when s.id is null then null else to_jsonb(s) end;
    start_at := (p_data->>'started_at')::timestamptz;
    end_at := (p_data->>'ended_at')::timestamptz;
    b := p_data->'breaks';
    if start_at is null or end_at is null or end_at<=start_at or end_at>n or end_at-start_at>interval '7 days'
      or b is null or jsonb_typeof(b)<>'array' or jsonb_array_length(b)>100 then
      return jsonb_build_object('error','Invalid shift times.');
    end if;
    previous_end := start_at;
    for br in select value from jsonb_array_elements(b) loop
      break_start := (br->>'start')::timestamptz;
      break_end := (br->>'end')::timestamptz;
      if break_start is null or break_end is null or break_start<previous_end or break_end<=break_start or break_end>end_at
        or coalesce(jsonb_typeof(br->'paid'),'')<>'boolean' then
        return jsonb_build_object('error','Invalid shift times.');
      end if;
      previous_end := break_end;
    end loop;
    if exists(select 1 from public.staff_shifts x where x.employee_id=target.id and x.id is distinct from s.id
      and x.started_at<end_at and (x.ended_at is null or x.ended_at>start_at)) then
      return jsonb_build_object('error','Shift overlaps another shift.');
    end if;
    if s.id is null then
      insert into public.staff_shifts(employee_id,started_at,ended_at,hourly_cents,breaks)
      values(target.id,start_at,end_at,target.hourly_cents,b) returning * into s;
    else
      update public.staff_shifts set started_at=start_at,ended_at=end_at,breaks=b where id=s.id returning * into s;
    end if;
    insert into public.staff_audit(actor_id,employee_id,shift_id,action,reason,before_data,after_data)
      values(a.id,target.id,s.id,p_action,reason,old_s,to_jsonb(s));
    return jsonb_build_object('ok',true);
  elsif p_action='report' then
    week_date := (p_data->>'week')::date;
    if week_date is null or extract(isodow from week_date)<>1 then return jsonb_build_object('error','Choose a Monday.'); end if;
    week_start := week_date::timestamp at time zone 'America/New_York';
    week_end := (week_date+7)::timestamp at time zone 'America/New_York';
    select coalesce(jsonb_agg(to_jsonb(e)-'credential_hash' order by e.name),'[]') into employee_rows
      from public.staff_accounts e where e.role='employee';
    select coalesce(jsonb_agg(to_jsonb(x) order by x.started_at),'[]') into shift_rows from public.staff_shifts x
      where x.started_at<week_end and (x.ended_at is null or x.ended_at>week_start);
    select coalesce(jsonb_agg(to_jsonb(q) order by q.occurred_at desc),'[]') into audit_rows
      from (select h.*, actor.code as actor_code, employee.code as employee_code
        from public.staff_audit h join public.staff_accounts actor on actor.id=h.actor_id
        join public.staff_accounts employee on employee.id=h.employee_id
        where (h.occurred_at>=week_start and h.occurred_at<week_end)
          or h.shift_id in (select x.id from public.staff_shifts x where x.started_at<week_end and (x.ended_at is null or x.ended_at>week_start))
        order by h.occurred_at desc) q;
    return jsonb_build_object('employees',employee_rows,'shifts',shift_rows,'audit',audit_rows,
      'start',week_start,'end',week_end,'asOf',n,'email_contacts_supported',true);
  end if;
  return jsonb_build_object('error','Invalid shift action.');
end;
$$;
revoke all on function public.staff_command(text,text,text,text,jsonb) from public, anon, authenticated;
grant execute on function public.staff_command(text,text,text,text,jsonb) to service_role;

commit;
