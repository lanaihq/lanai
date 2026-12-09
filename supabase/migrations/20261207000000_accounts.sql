-- Accounts and saved Homes (intent 15): Homes, the Estimates saved under them, read-only shares with a Guide, and
-- account deletion. RLS on every table; a Buyer reaches only their own rows, a Guide only the Estimates shared with them.
-- ponytail: consent by text version (account-…, share_with_guide-…) through lanai_record_consent(); intent 16 moves these
-- to purposes.

-- Must equal ACCOUNT_CONSENT and SHARE_CONSENT in apps/florida-calculator/account.js; `npm run check:accounts` compares them.
insert into public.lanai_consent_texts (version, text) values (
  'account-2026-12-07',
  $consent$Save my Homes and Estimates to my Lanai account so I can see them on any device. I can delete them, or my whole account, at any time.$consent$
);
insert into public.lanai_consent_texts (version, text) values (
  'share_with_guide-2026-12-07',
  $consent$Show the Estimate I share to the Guide whose email I enter, read-only, until I revoke it. Lanai shares nothing else about me.$consent$
);

-- True when the signed-in user's latest answer for this consent version is a grant.
create function public.lanai_has_consent(p_version text) returns boolean language sql stable set search_path = '' as $$
  select coalesce((select c.granted from public.lanai_consents c
                   where c.user_id = auth.uid() and c.text_version = p_version
                   order by c.created_at desc limit 1), false)
$$;
revoke execute on function public.lanai_has_consent(text) from anon, public;
grant execute on function public.lanai_has_consent(text) to authenticated;

create table public.lanai_homes (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  label      text not null check (char_length(label) between 1 and 120),
  created_at timestamptz not null default now()
);
create index lanai_homes_user_idx on public.lanai_homes (user_id, created_at desc);

alter table public.lanai_homes enable row level security;
alter table public.lanai_homes force row level security;
revoke all on public.lanai_homes from anon, public;
grant select, insert, update, delete on public.lanai_homes to authenticated;

create policy lanai_homes_select on public.lanai_homes for select to authenticated using (user_id = (select auth.uid()));
create policy lanai_homes_insert on public.lanai_homes for insert to authenticated
  with check (user_id = (select auth.uid()) and public.lanai_has_consent('account-2026-12-07'));
create policy lanai_homes_update on public.lanai_homes for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy lanai_homes_delete on public.lanai_homes for delete to authenticated using (user_id = (select auth.uid()));

-- An Estimate keeps what reproduces it (inputs, engine and rule versions) and its totals; never a file.
create table public.lanai_estimates (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null default auth.uid() references auth.users (id) on delete cascade,
  home_id        uuid not null references public.lanai_homes (id) on delete cascade,
  input          jsonb not null check (pg_column_size(input) < 20000),
  engine_version text not null check (char_length(engine_version) between 1 and 40),
  rule_versions  jsonb not null check (pg_column_size(rule_versions) < 20000),
  totals         jsonb not null check (pg_column_size(totals) < 20000),
  created_at     timestamptz not null default now()
);
create index lanai_estimates_home_idx on public.lanai_estimates (home_id, created_at desc);
create index lanai_estimates_user_idx on public.lanai_estimates (user_id);

alter table public.lanai_estimates enable row level security;
alter table public.lanai_estimates force row level security;
revoke all on public.lanai_estimates from anon, public;
grant select, insert, delete on public.lanai_estimates to authenticated;

create policy lanai_estimates_insert on public.lanai_estimates for insert to authenticated
  with check (user_id = (select auth.uid()) and public.lanai_has_consent('account-2026-12-07')
              and exists (select 1 from public.lanai_homes h where h.id = home_id and h.user_id = (select auth.uid())));
create policy lanai_estimates_delete on public.lanai_estimates for delete to authenticated using (user_id = (select auth.uid()));

-- At most 50 Homes and 500 Estimates per user.
create function public.lanai_homes_cap() returns trigger language plpgsql set search_path = '' as $$
begin
  if (select count(*) from public.lanai_homes where user_id = new.user_id) >= 50 then
    raise exception 'home limit reached' using errcode = '54000';
  end if;
  return new;
end;
$$;
create trigger lanai_homes_cap_trg before insert on public.lanai_homes for each row execute function public.lanai_homes_cap();
create function public.lanai_estimates_cap() returns trigger language plpgsql set search_path = '' as $$
begin
  if (select count(*) from public.lanai_estimates where user_id = new.user_id) >= 500 then
    raise exception 'estimate limit reached' using errcode = '54000';
  end if;
  return new;
end;
$$;
create trigger lanai_estimates_cap_trg before insert on public.lanai_estimates for each row execute function public.lanai_estimates_cap();

-- A share: one Estimate, one Guide email, read-only. Revoking sets revoked_at and takes effect on the Guide's next read.
create table public.lanai_shares (
  id          uuid primary key default gen_random_uuid(),
  estimate_id uuid not null references public.lanai_estimates (id) on delete cascade,
  owner_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  guide_email text not null check (guide_email = lower(guide_email) and guide_email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'
                                   and char_length(guide_email) <= 254),
  created_at  timestamptz not null default now(),
  revoked_at  timestamptz
);
create unique index lanai_shares_active_idx on public.lanai_shares (estimate_id, guide_email) where revoked_at is null;
create index lanai_shares_guide_idx on public.lanai_shares (guide_email) where revoked_at is null;

alter table public.lanai_shares enable row level security;
alter table public.lanai_shares force row level security;
revoke all on public.lanai_shares from anon, public;
grant select, insert on public.lanai_shares to authenticated;
grant update (revoked_at) on public.lanai_shares to authenticated;

create policy lanai_shares_select on public.lanai_shares for select to authenticated
  using (owner_id = (select auth.uid()) or (revoked_at is null and guide_email = lower((select auth.jwt()) ->> 'email')));
create policy lanai_shares_insert on public.lanai_shares for insert to authenticated
  with check (owner_id = (select auth.uid()) and public.lanai_has_consent('share_with_guide-2026-12-07')
              and exists (select 1 from public.lanai_estimates e where e.id = estimate_id and e.user_id = (select auth.uid())));
create policy lanai_shares_revoke on public.lanai_shares for update to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()) and revoked_at is not null);

-- The Guide's read path: an active share to the caller's email, while the owner's share_with_guide consent stands.
-- Security definer so it can read the owner's share and consent rows; it returns only a yes or no.
create function public.lanai_shared_with_me(p_estimate uuid) returns boolean language sql stable security definer
set search_path = '' as $$
  select exists (
    select 1 from public.lanai_shares s
    where s.estimate_id = p_estimate and s.revoked_at is null
      and s.guide_email = lower(auth.jwt() ->> 'email')
      and coalesce((select c.granted from public.lanai_consents c
                    where c.user_id = s.owner_id and c.text_version = 'share_with_guide-2026-12-07'
                    order by c.created_at desc limit 1), false))
$$;

create policy lanai_estimates_select on public.lanai_estimates for select to authenticated
  using (user_id = (select auth.uid()) or public.lanai_shared_with_me(id));

-- Delete my account (R4). The request removes every saved row at once; the daily purge deletes the account itself, which
-- cascades. Consent records outlive the account (no foreign key), as the law that asks for them expects.
create table public.lanai_deletion_requests (
  user_id      uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  requested_at timestamptz not null default now()
);
alter table public.lanai_deletion_requests enable row level security;
alter table public.lanai_deletion_requests force row level security;
revoke all on public.lanai_deletion_requests from anon, authenticated, public;
grant select on public.lanai_deletion_requests to authenticated;
create policy lanai_deletion_requests_select on public.lanai_deletion_requests for select to authenticated
  using (user_id = (select auth.uid()));

create function public.lanai_request_deletion() returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then
    raise exception 'sign in first' using errcode = '28000';
  end if;
  insert into public.lanai_deletion_requests (user_id) values (auth.uid()) on conflict (user_id) do nothing;
  delete from public.lanai_homes where user_id = auth.uid();
  delete from public.lanai_shares where owner_id = auth.uid();
end;
$$;
revoke execute on function public.lanai_request_deletion() from anon, public;
grant execute on function public.lanai_request_deletion() to authenticated;

create function public.lanai_purge_deleted_accounts() returns integer language plpgsql security definer set search_path = '' as $$
declare
  v_count integer;
begin
  delete from auth.users u using public.lanai_deletion_requests d where u.id = d.user_id;
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;
revoke execute on function public.lanai_purge_deleted_accounts() from anon, authenticated, public;

-- Daily purge, well inside the 30 days the privacy policy promises. Needs pg_cron enabled in the Supabase dashboard
-- (a human step); without it the schedule is skipped here and must be added once pg_cron is on.
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('lanai-purge-deleted-accounts', '17 3 * * *', 'select public.lanai_purge_deleted_accounts()');
  end if;
end;
$$;
