-- Forte schema, migration 001: initial tables.
-- Target: PostgreSQL 14+. Design and reasoning: docs/database-design.md.
--
-- The database is shared with Slimcrust, so every object Forte creates starts
-- with ft_. Run this as the role that should own Forte's tables. It runs in one
-- transaction: if any statement fails, nothing is created. It is not meant to
-- be run twice; a second run stops at the first table that already exists.

begin;

-- ---------------------------------------------------------------------------
-- Shared trigger: keeps updated_at current on every update.
-- ---------------------------------------------------------------------------

create function ft_set_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

-- ---------------------------------------------------------------------------
-- Accounts and sign-in
-- ---------------------------------------------------------------------------

create table ft_users (
  id             uuid primary key default gen_random_uuid(),
  email          text,                          -- from LinkedIn; may be missing
  display_name   text not null,
  avatar_url     text,
  status         text not null default 'active'
                   check (status in ('active', 'deactivated')),
  deactivated_at timestamptz,
  purge_after    timestamptz,                   -- deactivated_at + 30 days
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  constraint ft_users_deactivation_chk
    check ((status = 'deactivated') = (deactivated_at is not null and purge_after is not null))
);
create index ft_users_email_idx on ft_users (lower(email));
create index ft_users_purge_idx on ft_users (purge_after) where status = 'deactivated';

-- One row per sign-in method. v1: LinkedIn only.
-- Tokens are encrypted by the app (AES-256-GCM) before they are stored.
create table ft_identities (
  id                       uuid primary key default gen_random_uuid(),
  user_id                  uuid not null references ft_users (id) on delete cascade,
  provider                 text not null check (provider in ('linkedin')),
  provider_subject         text not null,       -- LinkedIn's stable member ID ("sub")
  scopes                   text[] not null default '{}',
  access_token_ciphertext  bytea,
  access_token_expires_at  timestamptz,
  refresh_token_ciphertext bytea,
  refresh_token_expires_at timestamptz,
  token_key_version        smallint not null default 1,
  last_sign_in_at          timestamptz not null default now(),
  created_at               timestamptz not null default now(),
  updated_at               timestamptz not null default now(),
  constraint ft_identities_subject_key unique (provider, provider_subject),
  constraint ft_identities_user_provider_key unique (user_id, provider)
);

-- The session cookie holds a random token; only its SHA-256 hash is stored.
create table ft_sessions (
  token_hash   bytea primary key,
  user_id      uuid not null references ft_users (id) on delete cascade,
  created_at   timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  expires_at   timestamptz not null,
  user_agent   text
);
create index ft_sessions_user_idx on ft_sessions (user_id);
create index ft_sessions_expiry_idx on ft_sessions (expires_at);

-- ---------------------------------------------------------------------------
-- Names and profiles
-- ---------------------------------------------------------------------------

-- Every name ever taken, plus reserved words. Rows are never deleted, so a
-- name is never reused. Same rule as app/lib/profile-name.ts.
create table ft_handles (
  handle     text primary key check (handle ~ '^[a-z0-9]{1,28}$'),
  status     text not null default 'active'
               check (status in ('active', 'retired', 'reserved')),
  user_id    uuid unique references ft_users (id),  -- no cascade: the purge job retires the handle first
  claimed_at timestamptz not null default now(),
  retired_at timestamptz,
  constraint ft_handles_owner_chk   check ((status = 'active') = (user_id is not null)),
  constraint ft_handles_retired_chk check ((status = 'retired') = (retired_at is not null))
);

create table ft_profiles (
  user_id            uuid primary key references ft_users (id) on delete cascade,
  handle             text not null unique references ft_handles (handle),
  display_name       text not null,
  headline           text check (char_length(headline) <= 120),
  visibility         text not null default 'public' check (visibility in ('public', 'private')),
  share_link_enabled boolean not null default false,
  share_token        text unique,                -- the share-link hash: 22 random base62 characters
  founding_number    smallint unique check (founding_number between 1 and 500),
  onboarding_step    smallint not null default 1 check (onboarding_step between 1 and 4),  -- 4 = finished
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  constraint ft_profiles_share_link_chk check (not share_link_enabled or share_token is not null)
);

-- Named counters, incremented atomically (founding member numbers).
create table ft_counters (
  name      text primary key,
  value     integer not null default 0,
  max_value integer
);

-- ---------------------------------------------------------------------------
-- Stories and AI checks
-- ---------------------------------------------------------------------------

create table ft_stories (
  id                 uuid primary key default gen_random_uuid(),
  user_id            uuid not null references ft_users (id) on delete cascade,
  slug               text not null
                       check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 80),
  template_key       text not null,
  template_version   smallint not null default 1,
  title              text not null default '' check (char_length(title) <= 120),
  sections           jsonb not null default '{}',
  content_hash       bytea not null,            -- SHA-256 of title + sections, set on every save
  status             text not null default 'draft'
                       check (status in ('draft', 'in_review', 'published', 'withdrawn')),
  published_hash     bytea,
  published_at       timestamptz,
  first_published_at timestamptz,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  constraint ft_stories_slug_key unique (user_id, slug),
  -- Changing the text of a published story fails unless the same update
  -- also takes it out of 'published'.
  constraint ft_stories_published_chk check (
    status <> 'published' or (published_at is not null and published_hash = content_hash)
  )
);
create index ft_stories_published_idx on ft_stories (published_at desc) where status = 'published';

create table ft_story_checks (
  id           uuid primary key default gen_random_uuid(),
  story_id     uuid not null references ft_stories (id) on delete cascade,
  kind         text not null check (kind in ('confidentiality', 'depth')),
  content_hash bytea not null,
  status       text not null default 'queued'
                 check (status in ('queued', 'running', 'awaiting_answers', 'passed', 'failed', 'error')),
  findings     jsonb not null default '[]',
  score        smallint check (score between 0 and 100),
  model        text,                            -- every AI call in one check uses this model
  created_at   timestamptz not null default now(),
  completed_at timestamptz
);
create index ft_story_checks_latest_idx on ft_story_checks (story_id, kind, created_at desc);

-- ---------------------------------------------------------------------------
-- AI usage and limits (money in micro-dollars: 1 USD = 1,000,000)
-- ---------------------------------------------------------------------------

create table ft_ai_model_prices (
  model                         text not null,
  effective_from                date not null,
  input_microusd_per_mtok       bigint not null,
  output_microusd_per_mtok      bigint not null,
  cache_write_microusd_per_mtok bigint not null,
  cache_read_microusd_per_mtok  bigint not null,
  constraint ft_ai_model_prices_pkey primary key (model, effective_from)
);

create table ft_ai_runs (
  id                          uuid primary key default gen_random_uuid(),
  user_id                     uuid references ft_users (id) on delete set null,
  story_id                    uuid references ft_stories (id) on delete set null,
  check_id                    uuid references ft_story_checks (id) on delete set null,
  purpose                     text not null
                                check (purpose in ('confidentiality', 'depth_questions', 'depth_grade')),
  status                      text not null default 'queued'
                                check (status in ('queued', 'running', 'succeeded', 'failed', 'refused')),
  queued_reason               text check (queued_reason in ('spend_cap')),
  model                       text not null,
  api_request_id              text,
  input_tokens                integer not null default 0,
  cache_creation_input_tokens integer not null default 0,
  cache_read_input_tokens     integer not null default 0,
  output_tokens               integer not null default 0,
  reserved_microusd           bigint not null default 0,
  cost_microusd               bigint not null default 0,
  error                       text,
  requested_at                timestamptz not null default now(),
  started_at                  timestamptz,
  finished_at                 timestamptz
);
create index ft_ai_runs_user_idx  on ft_ai_runs (user_id, requested_at);
create index ft_ai_runs_story_idx on ft_ai_runs (story_id, requested_at);
create index ft_ai_runs_queue_idx on ft_ai_runs (requested_at) where status = 'queued';

create table ft_ai_user_months (
  user_id       uuid not null references ft_users (id) on delete cascade,
  month         date not null check (extract(day from month) = 1),
  runs          integer not null default 0,
  tokens        bigint not null default 0,
  cost_microusd bigint not null default 0,
  constraint ft_ai_user_months_pkey primary key (user_id, month)
);

-- The cap itself comes from FORTE_AI_MONTHLY_CAP_USD (default US$30), not the database.
create table ft_ai_spend_months (
  month             date primary key check (extract(day from month) = 1),
  reserved_microusd bigint not null default 0,
  spent_microusd    bigint not null default 0
);

create table ft_app_settings (
  key        text primary key,
  value      jsonb not null,
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Sharing to LinkedIn
-- ---------------------------------------------------------------------------

create table ft_linkedin_shares (
  id                uuid primary key default gen_random_uuid(),
  story_id          uuid not null references ft_stories (id) on delete cascade,
  user_id           uuid not null references ft_users (id) on delete cascade,
  identity_id       uuid references ft_identities (id) on delete set null,
  commentary        text not null check (char_length(commentary) between 1 and 3000),
  status            text not null default 'pending' check (status in ('pending', 'posted', 'failed')),
  linkedin_post_urn text unique,
  attempts          smallint not null default 0,
  last_error        text,
  created_at        timestamptz not null default now(),
  posted_at         timestamptz
);
create index ft_linkedin_shares_story_idx   on ft_linkedin_shares (story_id, created_at desc);
create index ft_linkedin_shares_pending_idx on ft_linkedin_shares (created_at) where status = 'pending';

-- ---------------------------------------------------------------------------
-- Recruiter waitlist
-- ---------------------------------------------------------------------------

create table ft_recruiter_leads (
  id         uuid primary key default gen_random_uuid(),
  name       text not null,
  email      text not null,
  company    text,
  role       text,
  message    text check (char_length(message) <= 2000),
  status     text not null default 'new' check (status in ('new', 'contacted', 'declined')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index ft_recruiter_leads_email_idx on ft_recruiter_leads (lower(email));

-- ---------------------------------------------------------------------------
-- updated_at triggers
-- ---------------------------------------------------------------------------

create trigger ft_users_set_updated_at before update on ft_users
  for each row execute function ft_set_updated_at();
create trigger ft_identities_set_updated_at before update on ft_identities
  for each row execute function ft_set_updated_at();
create trigger ft_profiles_set_updated_at before update on ft_profiles
  for each row execute function ft_set_updated_at();
create trigger ft_stories_set_updated_at before update on ft_stories
  for each row execute function ft_set_updated_at();
create trigger ft_app_settings_set_updated_at before update on ft_app_settings
  for each row execute function ft_set_updated_at();
create trigger ft_recruiter_leads_set_updated_at before update on ft_recruiter_leads
  for each row execute function ft_set_updated_at();

-- ---------------------------------------------------------------------------
-- Starting data
-- ---------------------------------------------------------------------------

-- Names that can never be claimed: "app" (all pages live under /app), the
-- static folders, and words likely to become top-level pages.
insert into ft_handles (handle, status) values
  ('app', 'reserved'), ('assets', 'reserved'), ('avatars', 'reserved'),
  ('api', 'reserved'), ('admin', 'reserved'), ('login', 'reserved'),
  ('logout', 'reserved'), ('signup', 'reserved'), ('settings', 'reserved'),
  ('about', 'reserved'), ('privacy', 'reserved'), ('terms', 'reserved'),
  ('help', 'reserved'), ('support', 'reserved'), ('forte', 'reserved'),
  ('recruiters', 'reserved'), ('stories', 'reserved');

insert into ft_counters (name, value, max_value) values ('founding_member', 0, 500);

-- List prices per million tokens, in micro-dollars. Confirm against Anthropic's
-- pricing page; the Haiku cache prices are estimates.
insert into ft_ai_model_prices
  (model, effective_from, input_microusd_per_mtok, output_microusd_per_mtok,
   cache_write_microusd_per_mtok, cache_read_microusd_per_mtok)
values
  ('claude-opus-5-5',   '2026-11-01', 4000000, 20000000, 5000000, 200000),
  ('claude-sonnet-5-5', '2026-11-01', 2000000, 10000000, 2500000, 100000),
  ('claude-haiku-5-5',  '2026-11-01',  100000,   500000,  125000,  10000);

insert into ft_app_settings (key, value) values ('ai.limits', '{
  "model": "claude-opus-5-5",
  "budgetModel": "claude-sonnet-5-5",
  "budgetModelAtPercent": 70,
  "perStoryPerDay": 5,
  "perUserPerMonth": 40,
  "perUserMonthlyTokens": 400000,
  "cooldownSeconds": 60
}');

commit;
