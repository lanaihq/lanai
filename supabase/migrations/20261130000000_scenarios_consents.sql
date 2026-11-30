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

-- At most 50 saved scenarios per user.
create function public.scenarios_cap() returns trigger language plpgsql set search_path = '' as $$
begin
  if (select count(*) from public.scenarios where user_id = new.user_id) >= 50 then
    raise exception 'scenario limit reached' using errcode = '54000';
  end if;
  return new;
end;
$$;
create trigger scenarios_cap_trg before insert on public.scenarios for each row execute function public.scenarios_cap();

-- The wording people consent to, by version. Written by migrations only (owner), read by anyone signed in, so a caller
-- cannot invent text for a version. Change the wording: add a new row with a new version, never edit an old one.
create table public.consent_texts (
  version    text primary key check (char_length(version) between 1 and 40),
  text       text not null check (char_length(text) between 1 and 5000),
  created_at timestamptz not null default now()
);
alter table public.consent_texts enable row level security;
alter table public.consent_texts force row level security;
revoke all on public.consent_texts from anon, authenticated, public;
grant select on public.consent_texts to authenticated;
create policy consent_texts_select on public.consent_texts for select to authenticated using (auth.uid() is not null);

-- Must equal CONSENT in apps/florida-calculator/gate.js; `npm run check:auth` compares them.
insert into public.consent_texts (version, text) values (
  '2026-11-30.2',
  $consent$I agree that Lanai may email me about my scenarios and related home-buying services. Consent is not required to see my report or to buy anything, and it is not a condition of using Lanai. I can withdraw it at any time. This does not cover calls or text messages; Lanai will ask separately, with my number, before using those.$consent$
);

-- Append-only proof of consent. A withdrawal is a new row with granted = false. Rows are written only by
-- record_consent(), so the text, time, IP and user agent come from the server. No cascade: the record outlives the account
-- (user_id is kept as a plain id), and a trigger refuses update and delete.
create table public.consents (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null,
  granted      boolean not null,
  text         text not null check (char_length(text) between 1 and 5000),
  text_version text not null references public.consent_texts (version),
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

create function public.consents_append_only() returns trigger language plpgsql set search_path = '' as $$
begin
  raise exception 'consents are append-only' using errcode = '42501';
end;
$$;
create trigger consents_no_update_delete before update or delete on public.consents
  for each row execute function public.consents_append_only();

create or replace function public.record_consent(p_version text, p_granted boolean default true)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_headers jsonb := coalesce(nullif(current_setting('request.headers', true), '')::jsonb, '{}'::jsonb);
  -- cf-connecting-ip is set by Cloudflare in front of Supabase; a client cannot forge it. No x-forwarded-for fallback: its
  -- first element is client-supplied.
  v_ip_raw  text := coalesce(v_headers ->> 'cf-connecting-ip', v_headers ->> 'x-real-ip');
  v_ip      inet;
  v_text    text;
  v_id      uuid;
begin
  if auth.uid() is null then
    raise exception 'sign in first' using errcode = '28000';
  end if;
  select t.text into v_text from public.consent_texts t where t.version = p_version;
  if v_text is null then
    raise exception 'unknown consent version' using errcode = '22023';
  end if;
  begin
    v_ip := nullif(btrim(v_ip_raw), '')::inet;
  exception when others then
    v_ip := null;
  end;
  insert into public.consents (user_id, granted, text, text_version, ip, user_agent)
  values (auth.uid(), p_granted, v_text, p_version, v_ip, left(v_headers ->> 'user-agent', 500))
  returning id into v_id;
  return v_id;
end;
$$;

revoke execute on function public.record_consent(text, boolean) from anon, public;
grant execute on function public.record_consent(text, boolean) to authenticated;
