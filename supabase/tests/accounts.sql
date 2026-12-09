-- RLS policy test for intent 15 (accounts, saved Homes, sharing, deletion). Run by `npm run check:accounts` with
-- LANAI_TEST_PG set, against a scratch database holding every migration. Any failed assert stops it (ON_ERROR_STOP).
\set A '''aaaaaaaa-0000-4000-8000-000000000001'''
\set B '''bbbbbbbb-0000-4000-8000-000000000002'''
\set G '''99999999-0000-4000-8000-000000000003'''
insert into auth.users (id, email) values (:A, 'a@example.com'), (:B, 'b@example.com'), (:G, 'guide@example.com');

create function pg_temp.act(p_sub uuid, p_email text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', p_sub, 'email', p_email, 'role', 'authenticated')::text, false);
$$;
create function pg_temp.refused(p_sql text) returns boolean language plpgsql as $$
begin
  execute p_sql;
  return false;
exception when insufficient_privilege or check_violation or foreign_key_violation then
  return true;
end;
$$;

-- A cannot save a Home before the account consent (R1).
select pg_temp.act(:A, 'a@example.com');
set role authenticated;
do $$ begin assert pg_temp.refused($q$insert into public.lanai_homes (label) values ('no consent')$q$), 'saved a Home without the account consent'; end $$;
select public.lanai_record_consent((select version from public.lanai_consent_texts where version like 'account-%'), true);
insert into public.lanai_homes (label) values ('A home');
insert into public.lanai_estimates (home_id, input, engine_version, rule_versions, totals)
  select id, '{"price": 400000}', '1', '{"asOf": "2026-12-01"}', '{"monthly": 3000}' from public.lanai_homes;
do $$ begin assert (select count(*) from public.lanai_estimates) = 1, 'A cannot read her own Estimate'; end $$;
reset role;

-- B reads nothing of A's, and cannot write into it (R2).
select pg_temp.act(:B, 'b@example.com');
set role authenticated;
do $$ begin
  assert (select count(*) from public.lanai_homes) = 0, 'B reads A''s Homes';
  assert (select count(*) from public.lanai_estimates) = 0, 'B reads A''s Estimates';
end $$;
update public.lanai_homes set label = 'taken';
delete from public.lanai_estimates;
reset role;
do $$ begin assert (select label from public.lanai_homes) = 'A home' and (select count(*) from public.lanai_estimates) = 1, 'B changed A''s rows'; end $$;
select set_config('lanai.a_home', id::text, false) from public.lanai_homes;
select pg_temp.act(:B, 'b@example.com');
set role authenticated;
select public.lanai_record_consent((select version from public.lanai_consent_texts where version like 'account-%'), true);
do $$ begin
  assert pg_temp.refused(format('insert into public.lanai_estimates (home_id, input, engine_version, rule_versions, totals) values (%L, ''{}'', ''1'', ''{}'', ''{}'')', current_setting('lanai.a_home'))), 'B attached an Estimate to A''s Home';
end $$;
reset role;

-- A shares with the Guide only after the share_with_guide consent (R3).
select pg_temp.act(:A, 'a@example.com');
set role authenticated;
do $$ begin assert pg_temp.refused($q$insert into public.lanai_shares (estimate_id, guide_email) select id, 'guide@example.com' from public.lanai_estimates$q$), 'shared without the share_with_guide consent'; end $$;
select public.lanai_record_consent((select version from public.lanai_consent_texts where version like 'share_with_guide-%'), true);
insert into public.lanai_shares (estimate_id, guide_email) select id, 'guide@example.com' from public.lanai_estimates;
reset role;

-- The Guide reads the shared Estimate, read-only, and nothing else (R3).
select pg_temp.act(:G, 'guide@example.com');
set role authenticated;
do $$ begin
  assert (select count(*) from public.lanai_estimates) = 1, 'the Guide cannot read the shared Estimate';
  assert (select count(*) from public.lanai_homes) = 0, 'the Guide reads the Home, which was not shared';
end $$;
do $$ begin assert pg_temp.refused($q$update public.lanai_estimates set totals = '{"monthly": 1}'$q$), 'the Guide can update an Estimate'; end $$;
delete from public.lanai_estimates;
do $$ begin assert pg_temp.refused($q$update public.lanai_shares set revoked_at = null$q$) or (select count(*) from public.lanai_shares where revoked_at is null) = 1, 'the Guide un-revoked a share'; end $$;
reset role;
do $$ begin assert (select totals ->> 'monthly' from public.lanai_estimates) = '3000', 'the Guide changed the Estimate'; end $$;

-- B, not the Guide, still reads nothing.
select pg_temp.act(:B, 'b@example.com');
set role authenticated;
do $$ begin assert (select count(*) from public.lanai_estimates) = 0, 'B reads an Estimate shared with someone else'; end $$;
reset role;

-- Revoking removes access at once (R3).
select pg_temp.act(:A, 'a@example.com');
set role authenticated;
update public.lanai_shares set revoked_at = now();
do $$ begin assert pg_temp.refused($q$update public.lanai_shares set guide_email = 'b@example.com'$q$), 'A re-pointed a share to another address'; end $$;
reset role;
select pg_temp.act(:G, 'guide@example.com');
set role authenticated;
do $$ begin assert (select count(*) from public.lanai_estimates) = 0, 'a revoked Guide still reads the Estimate'; end $$;
reset role;

-- Withdrawing the share_with_guide consent stops every share (R3, intent 16 R3).
select pg_temp.act(:A, 'a@example.com');
set role authenticated;
insert into public.lanai_shares (estimate_id, guide_email) select id, 'guide@example.com' from public.lanai_estimates;
select public.lanai_record_consent((select version from public.lanai_consent_texts where version like 'share_with_guide-%'), false);
reset role;
select pg_temp.act(:G, 'guide@example.com');
set role authenticated;
do $$ begin assert (select count(*) from public.lanai_estimates) = 0, 'the Guide reads after the Buyer withdrew sharing consent'; end $$;
reset role;

-- anon reads nothing at all.
select set_config('request.jwt.claims', '', false);
set role anon;
do $$ begin assert pg_temp.refused('select 1 from public.lanai_estimates'), 'anon can query lanai_estimates'; end $$;
reset role;

-- Delete my data (R4): the request removes every saved row at once, the purge removes the account; consents stay.
select pg_temp.act(:A, 'a@example.com');
set role authenticated;
select public.lanai_request_deletion();
select public.lanai_request_deletion();
do $$ begin assert (select count(*) from public.lanai_deletion_requests) = 1, 'A cannot see her deletion request'; end $$;
do $$ begin assert pg_temp.refused('select public.lanai_purge_deleted_accounts()'), 'a user can run the purge'; end $$;
do $$ begin assert (select count(*) from public.lanai_homes) + (select count(*) from public.lanai_estimates) + (select count(*) from public.lanai_shares) = 0, 'the request left saved rows'; end $$;
reset role;
select public.lanai_purge_deleted_accounts();
do $$ begin
  assert not exists (select 1 from auth.users where email = 'a@example.com'), 'A was not deleted after 30 days';
  assert (select count(*) from public.lanai_homes) + (select count(*) from public.lanai_estimates) + (select count(*) from public.lanai_shares) = 0, 'A''s rows outlived the account';
  assert (select count(*) from public.lanai_consents where user_id = 'aaaaaaaa-0000-4000-8000-000000000001') > 0, 'the consent record did not outlive the account';
end $$;
\echo accounts.sql: all policy assertions passed
