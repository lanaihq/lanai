-- History of public Data source reads (intent 26). Append-only; refresh.yml inserts one row per source per run.
-- Git holds the accepted state (rules/refresh-state.json); this table only keeps the history. Nothing here is read
-- back into an issue. Private `lanai` schema, RLS on with no policy, no grant to anon or authenticated: only the
-- limited role Ofri creates for LANAI_REFRESH_DB_URL (insert and select on this table) reaches it.
create schema if not exists lanai;

create table lanai.source_snapshots (
  id         bigint generated always as identity primary key,
  source_id  text not null check (source_id ~ '^[a-z0-9][a-z0-9-]*$'),
  fetched_on date not null,
  sha256     text not null check (sha256 ~ '^[0-9a-f]{64}$'),
  value      text check (char_length(value) <= 2000),
  run_url    text check (run_url ~ '^https://'),
  created_at timestamptz not null default now()
);
create index lanai_source_snapshots_source_idx on lanai.source_snapshots (source_id, fetched_on desc);

alter table lanai.source_snapshots enable row level security;
alter table lanai.source_snapshots force row level security;
revoke all on lanai.source_snapshots from anon, authenticated, public;

create function lanai.source_snapshots_append_only() returns trigger language plpgsql set search_path = '' as $$
begin
  raise exception 'source snapshots are append-only' using errcode = '42501';
end;
$$;
revoke all on function lanai.source_snapshots_append_only() from anon, authenticated, public;
create trigger lanai_source_snapshots_no_update_delete before update or delete on lanai.source_snapshots
  for each row execute function lanai.source_snapshots_append_only();
