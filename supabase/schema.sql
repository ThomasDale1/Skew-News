-- Skew News core schema.
-- Apply manually: Supabase Dashboard → SQL Editor → paste and run this whole file.
-- oxylabs_schedules / oxylabs_schedule_runs: added by the Oxylabs Scheduler prompt.
-- article_analyses.embedding (pgvector): IVFFlat cosine similarity, added by prompt 008.

-- pgvector: also enable it in the Dashboard (Database → Extensions). This statement makes
-- a fresh paste-run self-sufficient; Supabase keeps the vector type in `extensions`.
create extension if not exists vector with schema extensions;

create table if not exists sources (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  listing_url text not null unique,
  parser_strategy text,
  active boolean not null default true,
  logo_url text,
  created_at timestamptz not null default now()
);

create table if not exists articles (
  id uuid primary key default gen_random_uuid(),
  source_id uuid not null references sources(id),
  original_url text not null unique,
  canonical_url text not null unique,
  title text not null,
  category text,
  location text,
  image_url text not null,
  published_date timestamptz not null,
  raw_text text not null,
  scraped_at timestamptz not null default now(),
  analyzed_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists articles_source_id_idx on articles (source_id);
create index if not exists articles_published_date_idx on articles (published_date desc);
create index if not exists articles_category_idx on articles (category);

create table if not exists article_analyses (
  id uuid primary key default gen_random_uuid(),
  article_id uuid not null unique references articles(id),
  summary text not null,
  sentiment_score double precision not null
    check (sentiment_score >= -1 and sentiment_score <= 1),
  sentiment_label text not null
    check (sentiment_label in ('positive', 'neutral', 'negative')),
  bias_score double precision not null
    check (bias_score >= -1 and bias_score <= 1),
  bias_label text not null
    check (bias_label in ('left', 'center', 'right', 'mixed', 'unclear')),
  left_percentage smallint not null check (left_percentage between 0 and 100),
  center_percentage smallint not null check (center_percentage between 0 and 100),
  right_percentage smallint not null check (right_percentage between 0 and 100),
  confidence double precision not null check (confidence >= 0 and confidence <= 1),
  framing_notes text not null,
  loaded_terms text[] not null default '{}',
  disclaimer text not null,
  model text not null,
  embedding extensions.vector(1536),
  created_at timestamptz not null default now(),
  constraint article_analyses_percentages_sum_100
    check (left_percentage + center_percentage + right_percentage = 100)
);

-- Existing databases: the `create table if not exists` above won't add the column, so
-- also run this. Idempotent; a no-op on a fresh run.
alter table article_analyses
  add column if not exists embedding extensions.vector(1536);

-- IVFFlat cosine index. lists = 10 suits the current tiny dataset (pgvector guidance is
-- ~rows/1000); rebuild with a larger `lists` once article_analyses holds real volume.
-- IVFFlat clusters are best built after data is loaded.
create index if not exists article_analyses_embedding_idx
  on article_analyses using ivfflat (embedding extensions.vector_cosine_ops) with (lists = 10);

-- Cosine-similarity search for the Related Articles feature (AGENTS.md §20). SECURITY
-- INVOKER (the default); only ever called with the service-role key, which bypasses RLS.
create or replace function match_articles(
  query_embedding extensions.vector(1536),
  match_count int,
  exclude_id uuid
)
returns table (
  id uuid,
  title text,
  category text,
  location text,
  image_url text,
  published_date timestamptz,
  source_name text,
  bias_label text,
  similarity double precision
)
language sql
stable
as $$
  select
    a.id, a.title, a.category, a.location, a.image_url, a.published_date,
    s.name as source_name, an.bias_label,
    1 - (an.embedding <=> query_embedding) as similarity
  from article_analyses an
  join articles a on a.id = an.article_id
  join sources s on s.id = a.source_id
  where an.embedding is not null
    and a.id <> exclude_id
  order by an.embedding <=> query_embedding
  limit match_count
$$;

-- Defense in depth: the RPC is auto-exposed via PostgREST. anon/authenticated hold
-- EXECUTE only through the PUBLIC default, so revoke from PUBLIC (revoking from the roles
-- directly would not remove the inherited privilege) and grant it back to service_role,
-- the only caller.
revoke execute on function match_articles(extensions.vector, int, uuid) from public;
grant execute on function match_articles(extensions.vector, int, uuid) to service_role;

create table if not exists logs (
  id uuid primary key default gen_random_uuid(),
  type text not null check (type in ('scrape', 'analyze')),
  status text not null check (status in ('success', 'partial', 'failed')),
  summary jsonb not null default '{}'::jsonb,
  message text,
  created_at timestamptz not null default now()
);

create index if not exists logs_created_at_idx on logs (created_at desc);
create index if not exists logs_type_idx on logs (type);

-- RLS: enabled everywhere, no policies. Only the service_role key (used exclusively by
-- lib/supabase/client.ts, server-side only) can read or write any of these tables.
alter table sources enable row level security;
alter table articles enable row level security;
alter table article_analyses enable row level security;
alter table logs enable row level security;

-- Seed: sources
insert into sources (name, listing_url, active) values
  ('Reuters', 'https://www.reuters.com', true),
  ('Associated Press', 'https://apnews.com', true),
  ('BBC News', 'https://www.bbc.com/news', true),
  ('NPR', 'https://www.npr.org', true)
on conflict (listing_url) do nothing;

-- Seed: sample articles + analyses (dev/testing fixtures, not real scraped data)
with seed_sources as (
  select id, name from sources
  where listing_url in (
    'https://www.reuters.com', 'https://apnews.com',
    'https://www.bbc.com/news', 'https://www.npr.org'
  )
),
seed_articles as (
  insert into articles (
    source_id, original_url, canonical_url, title, category, location,
    image_url, published_date, raw_text
  )
  select s.id, v.original_url, v.original_url, v.title, v.category, v.location,
    v.image_url, v.published_date::timestamptz, v.raw_text
  from (values
    (
      'Reuters',
      'https://www.reuters.com/world/us/skew-seed-1',
      'Trump Sends Iran Revised Peace Proposal With Tougher Terms',
      'Politics', 'United States',
      'https://picsum.photos/seed/skew-01/1200/800',
      '2026-05-31',
      E'The Trump administration has sent Iran a revised nuclear deal proposal that includes tougher terms on uranium enrichment and stronger verification measures, according to a report published Saturday.\n\nThe new proposal, delivered through intermediaries in Oman, requires Iran to halt all uranium enrichment on its soil and ship its stockpile of enriched uranium out of the country. It also demands unrestricted access for international inspectors to all Iranian nuclear facilities, including military sites.\n\nIran has not yet officially responded to the proposal. Iranian officials have said any deal must respect the country''s right to peaceful nuclear energy and include the lifting of sanctions.\n\nEuropean allies have urged both sides to continue negotiations, saying diplomacy remains the best path forward.'
    ),
    (
      'Associated Press',
      'https://apnews.com/article/skew-seed-2',
      'Bipartisan Group Urges Diplomacy With Iran',
      'Politics', 'United States',
      'https://picsum.photos/seed/skew-02/1200/800',
      '2026-05-26',
      E'A bipartisan group of lawmakers is urging the administration to prioritize diplomacy in ongoing talks with Iran over its nuclear program.\n\nIn a joint statement, the lawmakers said a negotiated agreement remains the most durable path to preventing Iran from acquiring a nuclear weapon.\n\nThe group includes members from both parties who have previously supported different approaches to Iran policy.\n\nThe statement comes as the administration weighs its next steps following Iran''s response to a revised proposal.'
    ),
    (
      'BBC News',
      'https://www.bbc.com/news/skew-seed-3',
      'SpaceX Launches Starship Test Flight in Milestone for Mars Program',
      'Technology', 'United States',
      'https://picsum.photos/seed/skew-03/1200/800',
      '2026-05-27',
      E'SpaceX launched its latest Starship test flight Wednesday, marking a milestone in the company''s push toward a crewed mission to Mars.\n\nThe vehicle completed key flight objectives, including a controlled ascent and a successful separation of its booster stage, according to the company.\n\nSpaceX said data from the flight would inform design changes ahead of future test launches.\n\nThe mission is part of a broader development program that has drawn both government contracts and private investment.'
    ),
    (
      'NPR',
      'https://www.npr.org/skew-seed-4',
      'Apple Unveils AI-Powered Features Across iPhone, iPad and Mac',
      'Technology', 'United States',
      'https://picsum.photos/seed/skew-04/1200/800',
      '2026-05-26',
      E'Apple unveiled a suite of new AI-powered features across the iPhone, iPad, and Mac lineup during its latest product event.\n\nThe features include on-device generative tools for writing, image editing, and personalized assistant capabilities, the company said.\n\nApple emphasized that most processing would happen on-device, framing the update around privacy compared with cloud-based competitors.\n\nThe rollout is expected to arrive in a software update later this year, pending final testing.'
    ),
    (
      'Reuters',
      'https://www.reuters.com/science/skew-seed-5',
      'CERN Finds High-Significance Hint of Physics Beyond Standard Model',
      'Science', 'Switzerland',
      'https://picsum.photos/seed/skew-05/1200/800',
      '2026-05-29',
      E'Physicists at CERN say new data from the Large Hadron Collider shows a high-significance anomaly that could point to physics beyond the Standard Model.\n\nThe result, drawn from an analysis of particle collision data, has not yet reached the statistical threshold required to be classified as a formal discovery, researchers cautioned.\n\nIf confirmed by further experiments, the finding could open new avenues in the search for particles and forces not accounted for by current theory.\n\nThe collaboration plans additional data collection runs to determine whether the anomaly persists or fades with a larger sample size.'
    ),
    (
      'Associated Press',
      'https://apnews.com/article/skew-seed-6',
      '2025 on Track to Be Among Top 3 Hottest Years, EU Climate Service Says',
      'Science', 'Global',
      'https://picsum.photos/seed/skew-06/1200/800',
      '2026-05-25',
      E'2025 is on track to rank among the three hottest years on record, according to preliminary data from the EU''s climate monitoring service.\n\nScientists point to a combination of long-term warming trends and short-term weather patterns as contributing factors.\n\nThe findings continue a pattern observed over the past decade, with recent years consistently ranking among the warmest since record-keeping began.\n\nResearchers say the data underscores the urgency of emissions reduction efforts ahead of upcoming international climate talks.'
    )
  ) as v(source_name, original_url, title, category, location, image_url, published_date, raw_text)
  join seed_sources s on s.name = v.source_name
  on conflict (original_url) do nothing
  returning id, original_url
)
insert into article_analyses (
  article_id, summary, sentiment_score, sentiment_label, bias_score, bias_label,
  left_percentage, center_percentage, right_percentage, confidence,
  framing_notes, loaded_terms, disclaimer, model
)
select a.id, v.summary, v.sentiment_score, v.sentiment_label, v.bias_score, v.bias_label,
  v.left_percentage, v.center_percentage, v.right_percentage, v.confidence,
  v.framing_notes, v.loaded_terms, v.disclaimer, 'seed-data'
from (values
  (
    'https://www.reuters.com/world/us/skew-seed-1',
    'The Trump administration sent Iran a revised nuclear proposal with tougher enrichment and inspection terms. Iran has not officially responded; European allies are urging continued diplomacy.',
    0.0, 'neutral', 0.18, 'right', 27, 40, 33, 0.74,
    'The article reports administration and Iranian officials'' statements with attributed quotes from both sides; language leans slightly toward framing the tougher terms as reasonable without extensively presenting counterarguments.',
    array['take-it-or-leave-it', 'tougher stance'], 'This is an AI-estimated political framing, not an objective fact.'
  ),
  (
    'https://apnews.com/article/skew-seed-2',
    'A bipartisan group of lawmakers is urging continued diplomacy with Iran, saying a negotiated deal remains the most durable way to prevent a nuclear-armed Iran.',
    0.1, 'neutral', -0.12, 'left', 34, 44, 22, 0.61,
    'The article centers a diplomacy-focused framing and features a bipartisan coalition, giving modest weight to a negotiation-first perspective over a pressure-first one.',
    array['most durable path'], 'This is an AI-estimated political framing, not an objective fact.'
  ),
  (
    'https://www.bbc.com/news/skew-seed-3',
    'SpaceX completed a Starship test flight with a controlled ascent and booster separation, a milestone the company frames as progress toward its Mars program.',
    0.4, 'positive', 0.02, 'center', 30, 46, 24, 0.68,
    'Largely factual reporting on a technical milestone with no significant partisan framing detected.',
    array[]::text[], 'This is an AI-estimated political framing, not an objective fact.'
  ),
  (
    'https://www.npr.org/skew-seed-4',
    'Apple introduced new on-device AI features across its product line, emphasizing privacy as a differentiator from cloud-based competitors.',
    0.3, 'positive', -0.05, 'center', 32, 45, 23, 0.6,
    'Product-announcement coverage with a neutral tone; slight framing emphasis on privacy positioning reflects the company''s own messaging.',
    array['privacy'], 'This is an AI-estimated political framing, not an objective fact.'
  ),
  (
    'https://www.reuters.com/science/skew-seed-5',
    'CERN researchers report a high-significance anomaly in collision data that may hint at physics beyond the Standard Model, though it has not yet met the bar for a formal discovery.',
    0.2, 'neutral', 0.0, 'center', 30, 55, 15, 0.7,
    'Straightforward science reporting with appropriately cautious framing of preliminary results; no political framing detected.',
    array[]::text[], 'This is an AI-estimated political framing, not an objective fact.'
  ),
  (
    'https://apnews.com/article/skew-seed-6',
    '2025 is projected to be among the three hottest years on record per EU climate data, with researchers citing both long-term warming trends and short-term weather patterns.',
    -0.2, 'neutral', -0.22, 'left', 39, 41, 20, 0.65,
    'Reporting presents climate data and scientist framing of urgency around emissions reduction without presenting a competing skeptical viewpoint.',
    array['urgency'], 'This is an AI-estimated political framing, not an objective fact.'
  )
) as v(
  original_url, summary, sentiment_score, sentiment_label, bias_score, bias_label,
  left_percentage, center_percentage, right_percentage, confidence, framing_notes,
  loaded_terms, disclaimer
)
join seed_articles a on a.original_url = v.original_url;
