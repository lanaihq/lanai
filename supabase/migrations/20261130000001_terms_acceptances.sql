-- Which Terms version each user accepted, and when (intent 08, part A). The Privacy Notice promises this record.
-- Same shape as consents: append-only, written only by a function, kept after the account is deleted (a record of the contract).

-- Versions of legal/terms.md. Written by migrations only, so a caller cannot invent one. Publish a new Terms version:
-- add a row here and bump TERMS.version in gate.js; `npm run check:auth` compares both with legal/terms.md.
create table public.lanai_terms_versions (
  version    text primary key check (char_length(version) between 1 and 40),
  created_at timestamptz not null default now()
);
alter table public.lanai_terms_versions enable row level security;
alter table public.lanai_terms_versions force row level security;
revoke all on public.lanai_terms_versions from anon, authenticated, public;
grant select on public.lanai_terms_versions to authenticated;
create policy lanai_terms_versions_select on public.lanai_terms_versions for select to authenticated using (auth.uid() is not null);

insert into public.lanai_terms_versions (version) values ('0.1');

create table public.lanai_terms_acceptances (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null,
  terms_version text not null references public.lanai_terms_versions (version),
  accepted_at   timestamptz not null default now()
);
create index lanai_terms_acceptances_user_idx on public.lanai_terms_acceptances (user_id, accepted_at desc);

alter table public.lanai_terms_acceptances enable row level security;
alter table public.lanai_terms_acceptances force row level security;
revoke all on public.lanai_terms_acceptances from anon, authenticated, public;
grant select on public.lanai_terms_acceptances to authenticated;
create policy lanai_terms_acceptances_select on public.lanai_terms_acceptances for select to authenticated using (user_id = (select auth.uid()));

create function public.lanai_terms_acceptances_append_only() returns trigger language plpgsql set search_path = '' as $$
begin
  raise exception 'terms acceptances are append-only' using errcode = '42501';
end;
$$;
create trigger lanai_terms_acceptances_no_update_delete before update or delete on public.lanai_terms_acceptances
  for each row execute function public.lanai_terms_acceptances_append_only();

-- Records acceptance of p_version unless the user's latest record already is that version (so repeat calls add no rows).
create function public.lanai_record_terms_acceptance(p_version text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  if auth.uid() is null then
    raise exception 'sign in first' using errcode = '28000';
  end if;
  if not exists (select 1 from public.lanai_terms_versions v where v.version = p_version) then
    raise exception 'unknown terms version' using errcode = '22023';
  end if;
  -- Serialise concurrent first sign-ins from two tabs.
  perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text, 0));
  select a.id into v_id from public.lanai_terms_acceptances a
    where a.user_id = auth.uid() and a.terms_version = p_version
      and a.accepted_at = (select max(b.accepted_at) from public.lanai_terms_acceptances b where b.user_id = auth.uid());
  if v_id is not null then
    return v_id;
  end if;
  insert into public.lanai_terms_acceptances (user_id, terms_version) values (auth.uid(), p_version) returning id into v_id;
  return v_id;
end;
$$;

revoke execute on function public.lanai_record_terms_acceptance(text) from anon, public;
grant execute on function public.lanai_record_terms_acceptance(text) to authenticated;
