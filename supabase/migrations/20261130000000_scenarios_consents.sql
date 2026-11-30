-- Saved scenarios and contact-consent records for the signed-in full report (intent 05).
-- Every table has RLS on; a user reaches only their own rows.

create table public.scenarios (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name       text not null check (char_length(name) between 1 and 120),
  input      jsonb not null check (pg_column_size(input) < 20000),
  created_at timestamptz not null default now()
);
create index scenarios_user_idx on public.scenarios (user_id, created_at desc);

alter table public.scenarios enable row level security;
alter table public.scenarios force row level security;
revoke all on public.scenarios from anon, public;
grant select, insert, update, delete on public.scenarios to authenticated;

create policy scenarios_select on public.scenarios for select to authenticated using (user_id = (select auth.uid()));
create policy scenarios_insert on public.scenarios for insert to authenticated with check (user_id = (select auth.uid()));
create policy scenarios_update on public.scenarios for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy scenarios_delete on public.scenarios for delete to authenticated using (user_id = (select auth.uid()));

-- Append-only: a withdrawal is a new row with granted = false. Rows are written only by record_consent(), so the
-- time, IP and user agent come from the request, never from the browser.
create table public.consents (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references auth.users (id) on delete cascade,
  granted      boolean not null,
  text         text not null check (char_length(text) between 1 and 5000),
  text_version text not null check (char_length(text_version) between 1 and 40),
  created_at   timestamptz not null default now(),
  ip           inet,
  user_agent   text
);
create index consents_user_idx on public.consents (user_id, created_at desc);

alter table public.consents enable row level security;
alter table public.consents force row level security;
revoke all on public.consents from anon, authenticated, public;
grant select on public.consents to authenticated;

create policy consents_select on public.consents for select to authenticated using (user_id = (select auth.uid()));

create or replace function public.record_consent(p_text text, p_version text, p_granted boolean default true)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_headers jsonb := coalesce(nullif(current_setting('request.headers', true), '')::jsonb, '{}'::jsonb);
  v_ip_raw  text := coalesce(v_headers ->> 'cf-connecting-ip', v_headers ->> 'x-real-ip', split_part(v_headers ->> 'x-forwarded-for', ',', 1));
  v_ip      inet;
  v_id      uuid;
begin
  if auth.uid() is null then
    raise exception 'sign in first' using errcode = '28000';
  end if;
  begin
    v_ip := nullif(btrim(v_ip_raw), '')::inet;
  exception when others then
    v_ip := null;
  end;
  insert into public.consents (user_id, granted, text, text_version, ip, user_agent)
  values (auth.uid(), p_granted, p_text, p_version, v_ip, left(v_headers ->> 'user-agent', 500))
  returning id into v_id;
  return v_id;
end;
$$;

revoke execute on function public.record_consent(text, text, boolean) from anon, public;
grant execute on function public.record_consent(text, text, boolean) to authenticated;
