# Wikific database design (v1)

Status: reviewed, decisions applied · Target: PostgreSQL 14.20, shared with the Slimcrust app · Updated 2026-11-28

This covers sign-in with LinkedIn, profiles and their visibility, stories with AI checks, AI usage limits, sharing published stories to LinkedIn, the recruiter waitlist and account deletion. It starts with the product decisions the schema is built on, then the tables, then how the main flows use them.

## 1. Product decisions

Each table below traces back to one of these. If a decision changes, the affected tables are listed with it.

| # | Decision | Shapes |
|---|---|---|
| H1 | **LinkedIn is the only sign-in method** in v1. Sign-in methods still live in their own table, so email or Google can be added later without changing `ft_users`. | `ft_identities` |
| H2 | **A name (handle) is reserved when sign-in finishes** (wizard step 1). Claiming on the homepage only checks availability. | `ft_handles`, `ft_profiles` |
| H3 | **Names don't change in v1.** A name stays taken for ever, even after the account is deleted, so shared links never point at someone else. A typo is fixed by support for now; changing your name may come later. | `ft_handles` |
| H4 | **Profiles are public by default, and the owner can switch at any time** between public and private. A private profile can also be opened through a **share link**: the profile URL plus a random hash (`wikific.com/<name>?share=<hash>`), so only people given the link can view it. The owner can turn the link on or off, and can generate a new hash to cut off everyone holding the old link. There is no anonymous mode. | `ft_profiles.visibility`, `share_link_enabled`, `share_token` |
| H5 | **A story must pass both AI checks to be published:** a confidentiality check (company names, internal systems, exact numbers) and a depth check (follow-up questions the author answers, then a grade). | `ft_story_checks`, `ft_stories` |
| H6 | **Editing a published story takes it offline** until the new text passes both checks again. Its URL keeps working and shows "being updated". | `ft_stories.status`, `content_hash` |
| H7 | **Stories start from a theme** (e.g. "A build vs buy decision you helped clear"). Themes live in the database with the seniority levels and domains they suit, so each person is shown the most relevant ones; their profile's seniority and domains drive the choice. | `ft_story_themes`, `ft_stories.template_key`, `ft_profiles.seniority`, `domains` |
| H8 | **AI checks call the Claude API, with limits:** checks per story per day, checks per user per month, a token budget per user per month, a cooldown between runs, and a monthly spend cap. **The cap defaults to US$30 a month and is set by the `FORTE_AI_MONTHLY_CAP_USD` environment variable when present;** the environment variable always wins. **Once 70% of the month's cap is used, new checks switch from Claude Opus 5.5 to Claude Sonnet 5.5** for the rest of the month. When the cap is reached, new checks **queue** until the next month or until the cap is raised. Drafts still save. | `ft_ai_runs`, `ft_ai_user_months`, `ft_ai_spend_months`, `ft_ai_model_prices`, `ft_app_settings` |
| H9 | **Published stories follow their profile's visibility.** On a public profile they're public and indexed by search engines. On a private profile only the owner sees them, or anyone with the share link (not indexed). | `ft_profiles`, `ft_stories` indexes |
| H10 | **Sharing to LinkedIn is offered after publishing**, the author writes the post text, and a story can be shared again later. Every share is recorded. Only stories on a **public** profile can be shared, since a LinkedIn post makes the link public anyway. | `ft_linkedin_shares` |
| H11 | **Recruiters: waitlist only.** "Request recruiter access" saves a lead; no recruiter accounts or search. | `ft_recruiter_leads` |
| H12 | **Founding members are the first 500 people to publish** a story. They get a permanent number from 1 to 500, never reused. | `ft_profiles.founding_number`, `ft_counters` |
| H13 | **Deleting an account** takes it offline straight away (stories hidden, sessions ended, LinkedIn tokens removed) and permanently deletes it after 30 days. The name stays retired. AI usage records are kept without the user link, for cost accounting. | `ft_users.status`, `purge_after` |
| H14 | **App pages live under `/app`.** The homepage is the only top-level route, so `wikific.com/<name>` can serve profiles without clashing with a page. `app` is a reserved name. | `ft_handles` (reserved rows) |

### Review decisions (2026-11-28)

| Topic | Decision | Done |
|---|---|---|
| Founding copy | Homepage says the first 500 founding builders to publish. | Homepage closing banner updated. |
| Anonymity copy | Remove the anonymity promise; add public/private visibility with a share link instead (H4). | Trust card and recruiter bullet updated. Visibility toggle comes with sign-in and profiles. |
| Route names vs. handles | Move every page except the homepage under `/app` (H14). | `/app/create-profile`, `/app/v1`, `/app/v2`, `/app/test`. |
| LinkedIn data | Keep the step 1 copy as is. | No change. |
| Name typos | Accept for now; a name-change feature may come later. | No change. |
| Shared database | Prefix every Wikific object with `ft_`, since the database is shared with Slimcrust. | Applied throughout this doc. |
| AI spend cap | Default US$30 a month as the initial limit, overridden by an environment variable set on Render. At 70% of the cap, switch new checks to Claude Sonnet 5.5. | H8, sections 4 and 5. |
| Share link | A random hash in the profile URL; only people with the link can view a private profile. | H4, section 4. |
| Postgres version | Plan the upgrade next month together with Slimcrust. | Section 6. |

## 2. Conventions

- **Every Wikific database object starts with `ft_`.** That covers tables, indexes, constraints, functions, triggers and sequences, so Wikific never collides with Slimcrust's objects in the shared database.
- **Wikific connects as its own database role** (for example `forte_app`). That role owns the `ft_` tables and has no rights on Slimcrust's tables, so a bug in one app can't touch the other's data. Migrations run as the same role.
- Primary keys are `uuid` from `gen_random_uuid()` (built in since Postgres 13).
- Every timestamp is `timestamptz`. Tables that change get `created_at` and `updated_at`, kept current by one trigger.
- Fixed value sets are `text` with a `check` constraint rather than Postgres enums, which are awkward to change.
- Money is stored as integer **micro-dollars** (`bigint`, 1 USD = 1,000,000). That avoids floating-point rounding when adding up many small API calls.
- Secrets (LinkedIn tokens) are encrypted **in the app** with AES-256-GCM before they reach the database, using a key from the environment. The database never sees the key, so it can't leak through SQL logs or backups. `token_key_version` allows key rotation.
- The migration tool's own bookkeeping table must also be prefixed (for example `ft_migrations`), so it doesn't share Slimcrust's.

## 3. Entity overview

```
ft_users 1──* ft_identities          (LinkedIn sign-in; tokens for posting)
ft_users 1──* ft_sessions
ft_users 1──1 ft_profiles *──1 ft_handles (handles outlive users: retired, never reused)
ft_users 1──* ft_stories 1──* ft_story_checks
ft_story_themes 1──* ft_stories      (template_key; migration 002)
                         1──* ft_linkedin_shares *──1 ft_identities
ft_users 1──* ft_ai_runs *──1 ft_story_checks (ledger of every Claude API call)
ft_users 1──* ft_ai_user_months      (per-user monthly counters)
ft_ai_spend_months, ft_ai_model_prices, ft_app_settings, ft_counters, ft_recruiter_leads (standalone)
```

## 4. Tables

### Accounts and sign-in

```sql
create function ft_set_updated_at() returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

create table ft_users (
  id             uuid primary key default gen_random_uuid(),
  email          text,                       -- from LinkedIn; may be missing
  display_name   text not null,
  avatar_url     text,
  status         text not null default 'active'
                   check (status in ('active', 'deactivated')),
  deactivated_at timestamptz,
  purge_after    timestamptz,                -- deactivated_at + 30 days
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  constraint ft_users_deactivation_chk
    check ((status = 'deactivated') = (deactivated_at is not null and purge_after is not null))
);
create index ft_users_email_idx on ft_users (lower(email));
create index ft_users_purge_idx on ft_users (purge_after) where status = 'deactivated';

-- One row per sign-in method. v1: LinkedIn only (H1).
create table ft_identities (
  id                        uuid primary key default gen_random_uuid(),
  user_id                   uuid not null references ft_users (id) on delete cascade,
  provider                  text not null check (provider in ('linkedin')),
  provider_subject          text not null,   -- LinkedIn's stable member ID ("sub")
  scopes                    text[] not null default '{}',  -- e.g. {openid,profile,email,w_member_social}
  access_token_ciphertext   bytea,           -- null once removed (deletion)
  access_token_expires_at   timestamptz,
  refresh_token_ciphertext  bytea,           -- usually null: LinkedIn issues these only to some apps
  refresh_token_expires_at  timestamptz,
  token_key_version         smallint not null default 1,
  last_sign_in_at           timestamptz not null default now(),
  created_at                timestamptz not null default now(),
  updated_at                timestamptz not null default now(),
  constraint ft_identities_subject_key unique (provider, provider_subject),
  constraint ft_identities_user_provider_key unique (user_id, provider)
);

-- Database-backed sessions, so logging out or deleting an account ends
-- every session at once. The cookie holds a random token; only its hash is stored.
create table ft_sessions (
  token_hash   bytea primary key,            -- sha256(cookie token)
  user_id      uuid not null references ft_users (id) on delete cascade,
  created_at   timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  expires_at   timestamptz not null,
  user_agent   text
);
create index ft_sessions_user_idx on ft_sessions (user_id);
create index ft_sessions_expiry_idx on ft_sessions (expires_at);
```

### Names and profiles

```sql
-- Every name ever taken, plus reserved words. The primary key is what keeps
-- a name unique for ever (H3); rows are never deleted.
create table ft_handles (
  handle     text primary key check (handle ~ '^[a-z0-9]{1,28}$'),  -- same rule as app/lib/profile-name.ts
  status     text not null default 'active'
               check (status in ('active', 'retired', 'reserved')),
  user_id    uuid unique references ft_users (id),  -- no cascade: the purge job retires the handle first
  claimed_at timestamptz not null default now(),
  retired_at timestamptz,
  constraint ft_handles_owner_chk   check ((status = 'active') = (user_id is not null)),
  constraint ft_handles_retired_chk check ((status = 'retired') = (retired_at is not null))
);

-- Reserved names. Pages live under /app (H14), so only top-level paths need
-- reserving: "app", the static folders in public/ and build/client/, and words
-- likely to become top-level pages or that would mislead as a profile name.
insert into ft_handles (handle, status) values
  ('app', 'reserved'), ('assets', 'reserved'), ('avatars', 'reserved'),
  ('api', 'reserved'), ('admin', 'reserved'), ('login', 'reserved'),
  ('logout', 'reserved'), ('signup', 'reserved'), ('settings', 'reserved'),
  ('about', 'reserved'), ('privacy', 'reserved'), ('terms', 'reserved'),
  ('help', 'reserved'), ('support', 'reserved'), ('forte', 'reserved'),
  ('recruiters', 'reserved'), ('stories', 'reserved');

create table ft_profiles (
  user_id            uuid primary key references ft_users (id) on delete cascade,
  handle             text not null unique references ft_handles (handle),
  display_name       text not null,
  headline           text check (char_length(headline) <= 120),
  -- H4: public by default; the owner can switch any time.
  visibility         text not null default 'public' check (visibility in ('public', 'private')),
  share_link_enabled boolean not null default false,
  share_token        text unique,            -- the hash in the share link: 22 random base62 characters (~131 bits)
                                             -- from a cryptographic random source, so it can't be guessed;
                                             -- replaced to cut off old links
  founding_number    smallint unique check (founding_number between 1 and 500),  -- H12
  onboarding_step    smallint not null default 1 check (onboarding_step between 1 and 4),  -- 4 = finished
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  constraint ft_profiles_share_link_chk check (not share_link_enabled or share_token is not null)
);

-- Small named counters, incremented atomically. Used for founding numbers.
create table ft_counters (
  name      text primary key,
  value     integer not null default 0,
  max_value integer
);
insert into ft_counters (name, value, max_value) values ('founding_member', 0, 500);
```

Who can see a profile and its published stories (H4, H9):

| Visibility | Share link | Owner | Anyone | Anyone with the link (`wikific.com/<name>?share=<token>`) | Search engines |
|---|---|---|---|---|---|
| public | (ignored) | yes | yes | yes | indexed |
| private | off | yes | no (404) | no (404) | no |
| private | on | yes | no (404) | yes | `noindex` |

A private profile answers with 404 rather than "this profile is private", so a private profile doesn't reveal that the name is in use beyond what the homepage's availability check already shows.

Keeping the hash secret:

- **Request logs.** `server.js` logs every request URL, which would write the hash into the logs. Strip the `share` parameter from logged URLs.
- **Referer header.** Pages opened through a share link send `Referrer-Policy: no-referrer`, so clicking an outside link from them doesn't pass the hash to another site.
- **Comparison.** Compare the hash with a constant-time comparison.
- **Turning the link off** blocks the hash straight away. Generating a new one invalidates every copy of the old link.

### Stories and checks

```sql
create table ft_stories (
  id                 uuid primary key default gen_random_uuid(),
  user_id            uuid not null references ft_users (id) on delete cascade,
  slug               text not null
                       check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 80),
  template_key       text not null,          -- 'pushed_back' | 'killed' | 'bug_lesson' (defined in code, H7)
  template_version   smallint not null default 1,
  title              text not null default '' check (char_length(title) <= 120),
  sections           jsonb not null default '{}',  -- {"context": "...", "call": "...", "rejected": "...", "outcome": "..."}
  content_hash       bytea not null,         -- sha256 of title + sections, set by the app on every save
  status             text not null default 'draft'
                       check (status in ('draft', 'in_review', 'published', 'withdrawn')),
  published_hash     bytea,                  -- the content_hash that passed and went live
  published_at       timestamptz,
  first_published_at timestamptz,            -- set once; "being updated" page when not currently published
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  constraint ft_stories_slug_key unique (user_id, slug),
  -- H6 enforced by the database: changing the text of a published story fails
  -- unless the same update also takes it out of 'published'.
  constraint ft_stories_published_chk check (
    status <> 'published' or (published_at is not null and published_hash = content_hash)
  )
);
create index ft_stories_published_idx on ft_stories (published_at desc) where status = 'published';

-- One row per check of one version of a story. A story can be published only
-- when its latest 'confidentiality' and 'depth' checks both passed for its
-- current content_hash.
create table ft_story_checks (
  id           uuid primary key default gen_random_uuid(),
  story_id     uuid not null references ft_stories (id) on delete cascade,
  kind         text not null check (kind in ('confidentiality', 'depth')),
  content_hash bytea not null,
  status       text not null default 'queued'
                 check (status in ('queued', 'running', 'awaiting_answers', 'passed', 'failed', 'error')),
  findings     jsonb not null default '[]',  -- confidentiality: flagged spans and suggestions;
                                             -- depth: questions, the author's answers, feedback
  score        smallint check (score between 0 and 100),
  model        text,                         -- set when the check starts; every AI call in this check uses it
  created_at   timestamptz not null default now(),
  completed_at timestamptz
);
create index ft_story_checks_latest_idx on ft_story_checks (story_id, kind, created_at desc);
```

Notes:

- **Slugs are fixed after first publishing**, because LinkedIn posts link to them. The app enforces this; a trigger can be added if it proves necessary.
- **Depth-check answers are stored in `findings`.** The homepage promises readers can "read the follow-up highlights behind every badge", so the public story page reads the passing depth check's questions and answers from there.
- **Story pages check the profile's visibility** (table above) as well as the story's status. The published-stories index serves the sitemap, filtered to public profiles.

### Story themes (migration 002)

`db/002_story_themes.sql` adds:

- **`ft_story_themes`**: key, title, `seniorities` (early, mid, senior, staff), `domains` (empty means any domain), an optional tag, an example title and brief, `sort_order` and `active`. It's loaded from `db/seed/story-themes.csv`, the reviewed list of 102 themes. Themes are never deleted; set `active = false` to stop offering one.
- **A foreign key** from `ft_stories.template_key` to `ft_story_themes.key`, so every story's theme exists.
- **`ft_profiles.seniority`** (one of the four levels) and **`ft_profiles.domains`** (up to three), both optional, set in wizard step 2.

Choosing themes for a person: keep active themes that include their seniority, rank those whose domains overlap theirs above any-domain ones, then by `sort_order`. Show the best 10–12. "A custom theme of my own" always comes last. Without seniority or domains, show a balanced default set.

### AI usage and limits

Every Claude API call is one `ft_ai_runs` row. The monthly tables are counters that the limit checks update atomically, so two requests at the same moment can't both slip under a limit.

```sql
-- Prices per model, by date, so cost is calculated from data rather than code.
create table ft_ai_model_prices (
  model                         text not null,
  effective_from                date not null,
  input_microusd_per_mtok       bigint not null,
  output_microusd_per_mtok      bigint not null,
  cache_write_microusd_per_mtok bigint not null,
  cache_read_microusd_per_mtok  bigint not null,
  constraint ft_ai_model_prices_pkey primary key (model, effective_from)
);
-- List prices per million tokens. Cache writes are about 1.25x the input price.
-- Confirm every figure against Anthropic's pricing page before launch; the
-- Haiku cache prices are estimates (0.1x and 1.25x input), and Haiku costs
-- more for prompts over 100K tokens, which Wikific's checks don't reach.
insert into ft_ai_model_prices values
  ('claude-opus-5-5',   '2026-11-01', 4000000, 20000000, 5000000, 200000),  -- $4 / $20, cache read $0.20
  ('claude-sonnet-5-5', '2026-11-01', 2000000, 10000000, 2500000, 100000),  -- $2 / $10, cache read $0.10
  ('claude-haiku-5-5',  '2026-11-01',  100000,   500000,  125000,  10000);  -- $0.10 / $0.50

create table ft_ai_runs (
  id                          uuid primary key default gen_random_uuid(),
  user_id                     uuid references ft_users (id) on delete set null,   -- kept for accounting after deletion (H13)
  story_id                    uuid references ft_stories (id) on delete set null,
  check_id                    uuid references ft_story_checks (id) on delete set null,
  purpose                     text not null
                                check (purpose in ('confidentiality', 'depth_questions', 'depth_grade')),
  status                      text not null default 'queued'
                                check (status in ('queued', 'running', 'succeeded', 'failed', 'refused')),
  queued_reason               text check (queued_reason in ('spend_cap')),
  model                       text not null,
  api_request_id              text,          -- Anthropic's request ID, for support
  -- Copied from the Messages API response's usage object:
  input_tokens                integer not null default 0,
  cache_creation_input_tokens integer not null default 0,
  cache_read_input_tokens     integer not null default 0,
  output_tokens               integer not null default 0,  -- includes thinking tokens
  reserved_microusd           bigint not null default 0,   -- estimate held against the monthly cap
  cost_microusd               bigint not null default 0,   -- actual, from ft_ai_model_prices
  error                       text,
  requested_at                timestamptz not null default now(),
  started_at                  timestamptz,
  finished_at                 timestamptz
);
create index ft_ai_runs_user_idx  on ft_ai_runs (user_id, requested_at);
create index ft_ai_runs_story_idx on ft_ai_runs (story_id, requested_at);
create index ft_ai_runs_queue_idx on ft_ai_runs (requested_at) where status = 'queued';

-- Per-user monthly counters (H8: runs per month, token budget).
create table ft_ai_user_months (
  user_id       uuid not null references ft_users (id) on delete cascade,
  month         date not null check (extract(day from month) = 1),
  runs          integer not null default 0,
  tokens        bigint  not null default 0,
  cost_microusd bigint  not null default 0,
  constraint ft_ai_user_months_pkey primary key (user_id, month)
);

-- What has been spent and held against the cap each month. The cap itself
-- isn't stored: it comes from the environment on every check (H8), so
-- changing it on Render takes effect without touching the database.
create table ft_ai_spend_months (
  month             date primary key check (extract(day from month) = 1),
  reserved_microusd bigint not null default 0,
  spent_microusd    bigint not null default 0
);

-- Tunable limits, changed without a deploy. The spend cap is not here.
create table ft_app_settings (
  key        text primary key,
  value      jsonb not null,
  updated_at timestamptz not null default now()
);
insert into ft_app_settings (key, value) values ('ai.limits', '{
  "model": "claude-opus-5-5",
  "budgetModel": "claude-sonnet-5-5",
  "budgetModelAtPercent": 70,
  "perStoryPerDay": 5,
  "perUserPerMonth": 40,
  "perUserMonthlyTokens": 400000,
  "cooldownSeconds": 60
}');
```

**The spend cap in the app.** One function reads it, so every check uses the same value:

```ts
// US$30 a month unless FORTE_AI_MONTHLY_CAP_USD is set (on Render).
// The environment variable always wins; an invalid value fails at startup
// rather than silently falling back to the default.
const DEFAULT_CAP_USD = 30;
export function aiMonthlyCapMicrousd(env = process.env): bigint {
  const raw = env.FORTE_AI_MONTHLY_CAP_USD;
  if (raw === undefined || raw === "") return BigInt(DEFAULT_CAP_USD * 1_000_000);
  const usd = Number(raw);
  if (!Number.isFinite(usd) || usd < 0) throw new Error(`Invalid FORTE_AI_MONTHLY_CAP_USD: ${raw}`);
  return BigInt(Math.round(usd * 1_000_000));
}
```

Setting it to `0` pauses all AI checks: they queue until the cap is raised.

### Sharing to LinkedIn

```sql
create table ft_linkedin_shares (
  id                uuid primary key default gen_random_uuid(),
  story_id          uuid not null references ft_stories (id) on delete cascade,
  user_id           uuid not null references ft_users (id) on delete cascade,
  identity_id       uuid references ft_identities (id) on delete set null,
  commentary        text not null check (char_length(commentary) between 1 and 3000),  -- the author's own words
  status            text not null default 'pending' check (status in ('pending', 'posted', 'failed')),
  linkedin_post_urn text unique,             -- returned by LinkedIn when posted
  attempts          smallint not null default 0,
  last_error        text,
  created_at        timestamptz not null default now(),
  posted_at         timestamptz
);
create index ft_linkedin_shares_story_idx   on ft_linkedin_shares (story_id, created_at desc);
create index ft_linkedin_shares_pending_idx on ft_linkedin_shares (created_at) where status = 'pending';
```

A share may be created only while its story is `published` **and** its profile is `public` (H10). The app checks both in the same transaction that inserts the row, holding the story row with `select … for share`. Confirm the 3,000-character limit against LinkedIn's Posts API docs.

If a profile with LinkedIn shares is switched to private, the links in those posts stop working for LinkedIn readers. The visibility switch should warn about this before applying it.

### Recruiter waitlist

```sql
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
create unique index ft_recruiter_leads_email_idx on ft_recruiter_leads (lower(email));  -- resubmitting updates the row
```

Every table with `updated_at` gets the trigger:

```sql
create trigger ft_users_set_updated_at before update on ft_users
  for each row execute function ft_set_updated_at();
-- …and the same for ft_identities, ft_profiles, ft_stories, ft_recruiter_leads.
```

## 5. How the main flows use the tables

**Claim and sign in (H2).**
1. The homepage form checks that the name is valid and not already in `ft_handles`.
2. On LinkedIn callback, one transaction does everything: find or create the user by `ft_identities (provider, provider_subject)`, insert into `ft_handles`, insert into `ft_profiles` (public by default), and create the session.
3. If the `ft_handles` insert hits the primary key, someone took the name meanwhile. The wizard then asks for another name; nothing else changes.

**Change profile visibility (H4).**
- **Public ↔ private:** update `visibility`. Switching to private warns if the profile has LinkedIn shares.
- **Turning the share link on:** create `share_token` if there isn't one, then set `share_link_enabled = true`.
- **Turning it off:** set `share_link_enabled = false` and keep the token, so turning it back on restores the same link.
- **"Reset link":** replace `share_token` with a new random value, which cuts off everyone holding the old link.

**Write, check and publish (H5, H6).**
1. Each save recomputes `content_hash`.
2. Running a check creates a `ft_story_checks` row and one or more `ft_ai_runs` rows, after the limit checks below.
3. Publishing runs in one transaction. It locks the story, confirms the latest passing confidentiality and depth checks both match `content_hash`, then sets `status = 'published'`, `published_hash`, `published_at`, and `first_published_at` if not set yet.
4. On the author's first publish, it also takes a founding number:
   ```sql
   update ft_counters set value = value + 1
   where name = 'founding_member' and value < max_value
   returning value;   -- no row = all 500 taken
   ```
5. Saving new text on a published story sets `status = 'draft'` in the same update. The check constraint makes forgetting this impossible.

**AI limits (H8).** Before each Claude API call, the app takes these steps in one transaction, with the story row locked:
1. **Cooldown and per-story limit.** Count the story's `ft_ai_runs` in the last `cooldownSeconds` and the last 24 hours.
2. **Per-user limits.** Increment the user's month row, only while it is under both limits:
   ```sql
   insert into ft_ai_user_months as m (user_id, month, runs) values ($1, $2, 1)
   on conflict (user_id, month) do update set runs = m.runs + 1
   where m.runs < $limitRuns and m.tokens < $limitTokens
   returning runs;   -- no row = limit reached
   ```
3. **Model and spend cap.** Lock the month's row, pick the model, then hold an estimate against the cap from `aiMonthlyCapMicrousd()`:
   ```sql
   insert into ft_ai_spend_months (month) values ($month) on conflict do nothing;
   select spent_microusd, reserved_microusd from ft_ai_spend_months
   where month = $month for update;
   ```
   - **Pick the model.** If the check already has a `model` (a depth check's grading call after its questions), use it. That way one check is never asked by one model and graded by another. Otherwise, use `budgetModel` once `spent + reserved` has reached `budgetModelAtPercent` (70%) of the cap, and `model` before that. Save the choice on `ft_story_checks.model`.
   - **Hold the estimate.** Estimate the call's cost with that model's prices. If `spent + reserved + estimate` is over the cap, insert the run as queued (`queued_reason = 'spend_cap'`). Otherwise add the estimate to `reserved_microusd`.

   Locking the month row means two simultaneous checks can't both slip past the 70% switch or the cap.
4. **After the call.** Copy the response's `usage` fields onto the run. Compute `cost_microusd` from `ft_ai_model_prices`. Move the estimate from `reserved_microusd` to `spent_microusd`, and add tokens and cost to `ft_ai_user_months`.

A worker picks up queued runs with `select … for update skip locked` once there is room under the cap, at the start of the month or after the cap is raised.

**What US$30 a month buys.** Suppose a check uses about 6,000 input and 2,000 output tokens:

| Model | Cost per check | Checks per month at $30 |
|---|---|---|
| Claude Opus 5.5 ($4 / $20 per M tokens) | ≈ $0.064 | ≈ 470 |
| Claude Sonnet 5.5 ($2 / $10) | ≈ $0.032 | ≈ 940 |
| Claude Haiku 5.5 ($0.10 / $0.50) | ≈ $0.0016 | ≈ 18,750 |

Publishing one story takes at least two checks (confidentiality, then depth questions and grading), and edits add more.

**With the 70% switch, the US$30 month splits into two parts:**

| Part of the month | Model | Budget | Checks |
|---|---|---|---|
| Up to 70% | Claude Opus 5.5 | $21 | ≈ 330 |
| 70–100% | Claude Sonnet 5.5 (`budgetModel`) | $9 | ≈ 280 |

So a month holds about 610 checks, roughly 200–300 published stories. (Haiku 5.5 as the budget model would give about 5,950 checks, if that's ever needed.) The cap, not the per-user limits, is still what will stop checks at first. Raise `FORTE_AI_MONTHLY_CAP_USD` as usage grows.

**The badge should mean the same thing whichever model graded it.** Before launch, run the same set of sample stories through both models and compare their depth scores and confidentiality flags. If the budget model passes stories the main model would fail, adjust its pass threshold or choose the other budget model. `ft_story_checks.model` records which model checked each story, so this can also be audited later.

Measure real token counts in `ft_ai_runs` during the first weeks; prompt caching of the fixed instructions will lower every figure here.

**Share to LinkedIn (H10).**
1. Insert a `pending` share.
2. The server posts it with the author's token. On success, set `posted`, `linkedin_post_urn` and `posted_at`.
3. If the token has expired or been revoked, set `failed` with the reason, and ask the author to reconnect LinkedIn, which updates `ft_identities`, then retry.

**Delete an account (H13).**
1. **Deactivate** (immediately): set `status = 'deactivated'` and `purge_after = now() + 30 days`, delete the user's sessions, and clear the token columns in `ft_identities`. Public pages check `ft_users.status`, so the profile and stories go offline at once. Signing in during the 30 days could restore the account if you want that.
2. **Purge** (daily job, for users past `purge_after`): set the handle to `status = 'retired'`, `user_id = null`, `retired_at = now()`, then `delete from ft_users`. Everything else cascades, and `ft_ai_runs.user_id` becomes null.

Open question: should posts already made on LinkedIn be deleted too? LinkedIn's API can delete posts made by the app while the token is still valid. That would have to happen at deactivation, before the tokens are cleared.

## 6. Postgres version

**Deferred to next month**, to plan with Slimcrust. Until then the design targets 14.20.

PostgreSQL 14 reaches end of life in November 2026, and 14.20 is expected to be its final release with security fixes. Nothing here depends on a newer version, so the upgrade won't change the schema:

- `gen_random_uuid()` is built in from 13, so no extension is needed.
- `UNIQUE NULLS NOT DISTINCT` (15) isn't needed; nullable unique columns here rely on standard behaviour.
- `MERGE` (15) isn't used; upserts use `insert … on conflict`.
- UUID v7 (18) would give better index locality, but random v4 IDs are fine at this scale.

## 7. Deferred to the next iteration

- **Profile details:** company, job title, location, international exposure. These are user-entered, since LinkedIn sign-in doesn't provide them, with a choice to hide the employer.
- **Full LinkedIn profile snapshot:** `profile_claims jsonb` on `ft_identities` (first and last name, locale), and `email_verified` on `ft_users`.
- **Our own copy of the profile photo.** LinkedIn photo URLs are signed and expire. Until this is built, `avatar_url` is refreshed on every sign-in, and pages fall back to initials when the image fails to load.
- **One source of truth for the name:** keep `ft_profiles.display_name` as the user's editable name, and let sign-in update only `ft_users`.

## 8. Next steps

1. Pick the migration tool (Drizzle or Kysely; both are TypeScript-first and light), configured to keep its bookkeeping in an `ft_`-prefixed table. Run Postgres locally in Docker.
2. Create the `forte_app` role in the shared database, with rights only on its own objects.
3. Write migration 001 from section 4. Make the database client available to loaders through `getLoadContext` in `server/app.ts` and `app/context.ts`.
4. Build LinkedIn sign-in and wizard step 1 against `ft_users`, `ft_identities`, `ft_sessions`, `ft_handles` and `ft_profiles`, including the visibility switch.
5. Add stories, checks and AI limits, then public story pages, then sharing.
