begin;
create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;
-- No browser role may read workforce records or execute the RPC.
create table public.staff_accounts (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[a-z0-9_-]{2,32}$'),
  name text not null check (length(name) between 1 and 100),
  credential_hash text not null,
  role text not null default 'employee' check (role in ('employee','manager')),
  active boolean not null default true,
  hourly_cents integer not null default 0 check (hourly_cents between 0 and 1000000)
);
create table public.staff_shifts (
  id uuid primary key default gen_random_uuid(),
  employee_id uuid not null references public.staff_accounts(id),
  started_at timestamptz not null,
  ended_at timestamptz,
  hourly_cents integer not null check (hourly_cents between 0 and 1000000),
  breaks jsonb not null default '[]' check (jsonb_typeof(breaks) = 'array'),
  check (ended_at is null or ended_at > started_at)
);
create unique index staff_one_open_shift on public.staff_shifts(employee_id) where ended_at is null;
create index staff_shift_lookup on public.staff_shifts(employee_id, started_at);
create table public.staff_audit (
  id bigint generated always as identity primary key,
  actor_id uuid not null references public.staff_accounts(id),
  employee_id uuid not null references public.staff_accounts(id),
  shift_id uuid references public.staff_shifts(id),
  action text not null,
  occurred_at timestamptz not null default clock_timestamp(),
  reason text,
  before_data jsonb,
  after_data jsonb
);
create index staff_audit_time on public.staff_audit(occurred_at);
create table public.staff_attempts (
  bucket text primary key check (bucket in ('employee','manager')),
  window_at timestamptz not null default clock_timestamp(),
  failures int not null default 0
);
insert into public.staff_attempts(bucket) values ('employee'), ('manager');
alter table public.staff_accounts enable row level security;
alter table public.staff_shifts enable row level security;
alter table public.staff_audit enable row level security;
alter table public.staff_attempts enable row level security;
revoke all on public.staff_accounts, public.staff_shifts, public.staff_audit, public.staff_attempts from public, anon, authenticated;
revoke all on sequence public.staff_audit_id_seq from public, anon, authenticated;

-- All authorization, throttling, timestamps, shift transitions and audit writes
-- happen in one transaction. Never grant this function to anon/authenticated.
create function public.staff_command(p_role text, p_code text, p_credential text, p_action text, p_data jsonb)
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
    elsif p_action in ('paid_break','meal_break') and s.id is not null and (b is null or b->>'end' is not null) then
      update public.staff_shifts set breaks=breaks || jsonb_build_array(jsonb_build_object('start',n,'end',null,'paid',p_action='paid_break'))
        where id=s.id returning * into s;
    elsif p_action='end_break' and s.id is not null and b is not null and b->>'end' is null then
      update public.staff_shifts set breaks=jsonb_set(breaks,array[(jsonb_array_length(breaks)-1)::text,'end'],to_jsonb(n))
        where id=s.id returning * into s;
    elsif p_action<>'status' then
      return jsonb_build_object('error','Invalid shift action.');
    end if;
    if p_action<>'status' then
      insert into public.staff_audit(actor_id,employee_id,shift_id,action,before_data,after_data)
      values(a.id,a.id,s.id,p_action,old_s,to_jsonb(s));
    end if;
    return jsonb_build_object('name',a.name,'status',case when s.id is null or s.ended_at is not null then 'Clocked out'
      when s.breaks->-1 is not null and (s.breaks->-1)->>'end' is null then 'On break' else 'Clocked in' end,
      'at',n);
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
    account_before := case when target.id is null then null else to_jsonb(target)-'credential_hash' end;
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
    insert into public.staff_audit(actor_id,employee_id,action,before_data,after_data)
      values(a.id,target.id,'save_employee',account_before,(to_jsonb(target)-'credential_hash') || jsonb_build_object('pin_reset',coalesce(p_data->>'pin','')<>''));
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
      'start',week_start,'end',week_end,'asOf',n);
  end if;
  return jsonb_build_object('error','Invalid shift action.');
end;
$$;
revoke all on function public.staff_command(text,text,text,text,jsonb) from public, anon, authenticated;
grant execute on function public.staff_command(text,text,text,text,jsonb) to service_role;
commit;
