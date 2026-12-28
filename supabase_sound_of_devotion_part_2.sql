-- Sound of Devotion, website changes part 2.
-- Run once in Supabase -> SQL Editor, BEFORE the new website goes live, and after:
--   supabase_level_1_launch.sql, then supabase_level_1_kirtans.sql
-- It only adds. No order, account, progress or review is deleted, and it can be run again safely.

begin;

-- ---------------------------------------------------------------------------
-- 1. Settings the team changes in admin
-- ---------------------------------------------------------------------------
create table if not exists public.academy_settings (
  key text primary key,
  value jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- 2. Courses: Level 2 and the book are things a student can own
-- ---------------------------------------------------------------------------
insert into public.courses (id, slug, title, subtitle, description, price_eur, total_modules, total_lessons, is_published)
values
  ('2-months-bhakti-foundation', 'sound-of-devotion-level-2', 'Bhāva', 'Sound of Devotion, Level 2', '', 850, 0, 0, false),
  ('level-1-book', 'just-play-sing-prem-level-one', 'Just Play Sing Prem · Level One', 'Digital book', '', 10, 0, 0, false)
on conflict (id) do nothing;

-- A place for the Level 2 PDFs, so they can be added on the Resources page in admin.
insert into public.course_modules (id, course_id, module_number, title, subtitle, sort_order, is_published)
values ('level-2-kirtans', '2-months-bhakti-foundation', '01', 'Level 2 kirtans', '', 1, true)
on conflict (id) do nothing;

-- ---------------------------------------------------------------------------
-- 3. Who has a course, how they came, and the welcome email
-- ---------------------------------------------------------------------------
alter table public.course_enrollments
  add column if not exists all_lessons_open boolean not null default false,
  add column if not exists source text,
  add column if not exists reason text,
  add column if not exists granted_by text,
  add column if not exists order_id uuid,
  add column if not exists welcome_sent_at timestamptz,
  add column if not exists welcome_claimed_at timestamptz,
  add column if not exists signed_in_at timestamptz,
  add column if not exists review_email_sent_at timestamptz;

update public.course_enrollments set source = 'paid' where source is null and payment_reference is not null;

-- One-tap links in emails. Only a fingerprint of the link is kept here, never the link.
create table if not exists public.course_access_links (
  token_hash text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  course_id text not null references public.courses(id) on delete cascade,
  expires_at timestamptz not null,
  last_used_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists idx_course_access_links_user on public.course_access_links (user_id);

-- ---------------------------------------------------------------------------
-- 4. Lessons open one after the other
-- ---------------------------------------------------------------------------
alter table public.lesson_progress
  add column if not exists played_ranges jsonb not null default '[]'::jsonb,
  add column if not exists played_at timestamptz;

-- Names and order of the book. The id of a lesson never changes, so the progress stays with its kirtan.
update public.course_modules as m set title = v.title
from (values
  ('module-1', 'The Awakening of Sound'), ('module-2', 'Meet Your Harmonium'), ('module-3', 'Find Your Voice'),
  ('module-4', 'The Language of Music'), ('module-5', 'Your First Kirtans')
) as v(id, title)
where m.id = v.id and m.course_id = 'recorded-bhakti-foundation' and m.title is distinct from v.title;

update public.lessons as l set title = v.title, lesson_number = v.number, sort_order = v.place
from (values
  ('4.1', '4.1', 'Scales', 15), ('4.2', '4.2', 'Minor Scales', 16),
  ('4.3', '4.3', 'Chords: Major & Minor', 17), ('4.4', '4.4', 'Chord Families', 18),
  ('5.8', '5.1', 'Om Gan Ganpataye', 19), ('5.9', '5.2', 'Shri Ram Jai Ram', 20), ('5.10', '5.3', 'Jagadambe Maa', 21),
  ('5.6', '5.4', 'Om Namo Gurudev Namo', 22), ('5.2', '5.5', 'Shiva Shiva Shambho', 23), ('5.7', '5.6', 'Om Mata Kali', 24),
  ('5.5', '5.7', 'Om Namo Narayani', 25), ('5.1', '5.8', 'Sri Vitthala Giridhari', 26), ('5.3', '5.9', 'Radhe Radhe Govinda', 27),
  ('5.4', '5.10', 'Siddhi Buddhi', 28), ('5.11', '5.11', 'Hare Krishna', 29)
) as v(id, number, title, place)
where l.id = v.id and l.course_id = 'recorded-bhakti-foundation';

-- Students who already started: everything they watched stays open, plus the next lesson. Done only once.
do $$
begin
  if not exists (select 1 from public.academy_settings where key = 'opened_next_lesson') then
    insert into public.lesson_progress (user_id, course_id, lesson_id, status)
    select furthest.user_id, l.course_id, l.id, 'not_started'
    from (
      select p.user_id, p.course_id, max(l.sort_order) as place
      from public.lesson_progress p join public.lessons l on l.id = p.lesson_id
      group by p.user_id, p.course_id
    ) as furthest
    join lateral (
      select id, course_id from public.lessons
      where course_id = furthest.course_id and is_published and sort_order > furthest.place
      order by sort_order limit 1
    ) as l on true
    on conflict (user_id, lesson_id) do nothing;
    insert into public.academy_settings (key, value) values ('opened_next_lesson', 'true'::jsonb);
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- 5. Orders: opened, refunded
-- ---------------------------------------------------------------------------
alter table public.checkout_orders
  add column if not exists opened_at timestamptz,
  add column if not exists refunded_at timestamptz;

-- ---------------------------------------------------------------------------
-- 6. Access codes
-- ---------------------------------------------------------------------------
create table if not exists public.course_codes (
  code text primary key check (code ~ '^[A-Z0-9]{3,40}$'),
  course_id text not null references public.courses(id) on delete cascade,
  percent_off integer not null check (percent_off between 1 and 100),
  max_uses integer not null check (max_uses between 1 and 100000),
  last_day date,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.course_code_uses (
  id uuid primary key default gen_random_uuid(),
  code text not null references public.course_codes(code) on delete cascade,
  email text not null check (email = lower(btrim(email))),
  user_id uuid references auth.users(id) on delete set null,
  order_id uuid,
  created_at timestamptz not null default now(),
  unique (code, email)
);

insert into public.course_codes (code, course_id, percent_off, max_uses)
values ('SOUNDOFDEVOTION108', 'recorded-bhakti-foundation', 100, 100)
on conflict (code) do nothing;

-- 'ok', 'closed' (unknown, off, too old or used up) or 'used' (this person had it already).
create or replace function public.check_course_code(p_code text, p_email text)
returns text language sql stable security definer set search_path = public as $$
  select case
    when c.code is null or not c.is_active then 'closed'
    when exists (select 1 from course_code_uses u where u.code = c.code and u.email = lower(btrim(p_email))) then 'used'
    when c.last_day is not null and (now() at time zone 'Europe/Berlin')::date > c.last_day then 'closed'
    when (select count(*) from course_code_uses u where u.code = c.code) >= c.max_uses then 'closed'
    else 'ok'
  end
  from (select 1) as one left join course_codes c on c.code = p_code;
$$;

-- Counts one use. The lock means that two people can never take the last place together.
-- After a payment the use is always written down, because the discount was already given.
create or replace function public.use_course_code(p_code text, p_email text, p_user_id uuid, p_order_id uuid default null)
returns text language plpgsql security definer set search_path = public as $$
declare v_state text;
begin
  perform 1 from course_codes where code = p_code for update;
  v_state := check_course_code(p_code, p_email);
  if v_state = 'ok' or (p_order_id is not null and v_state <> 'used' and exists (select 1 from course_codes where code = p_code)) then
    insert into course_code_uses (code, email, user_id, order_id) values (p_code, lower(btrim(p_email)), p_user_id, p_order_id);
    return 'ok';
  end if;
  return v_state;
end $$;

-- ---------------------------------------------------------------------------
-- 7. Theme colour, and questions that were already asked
-- ---------------------------------------------------------------------------
alter table public.student_settings
  add column if not exists colour text not null default 'sage';

create table if not exists public.student_prompts (
  user_id uuid not null references auth.users(id) on delete cascade,
  key text not null check (char_length(key) between 1 and 120),
  created_at timestamptz not null default now(),
  primary key (user_id, key)
);

-- ---------------------------------------------------------------------------
-- 8. My Notebook (only the student reads it) and closing a module with practice
-- ---------------------------------------------------------------------------
create table if not exists public.student_notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  course_id text references public.courses(id) on delete set null,
  module_id text references public.course_modules(id) on delete set null,
  lesson_id text references public.lessons(id) on delete set null,
  video_seconds integer check (video_seconds is null or video_seconds between 0 and 86400),
  body text not null default '' check (char_length(body) <= 20000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_student_notes_user on public.student_notes (user_id, created_at desc);

create table if not exists public.student_module_closings (
  user_id uuid not null references auth.users(id) on delete cascade,
  module_id text not null references public.course_modules(id) on delete cascade,
  course_id text not null references public.courses(id) on delete cascade,
  closed_at timestamptz not null default now(),
  primary key (user_id, module_id)
);

-- ---------------------------------------------------------------------------
-- 9. Ask & Share
-- ---------------------------------------------------------------------------
create table if not exists public.lesson_posts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  course_id text not null references public.courses(id) on delete cascade,
  module_id text references public.course_modules(id) on delete set null,
  lesson_id text references public.lessons(id) on delete set null,
  -- 'module' is the answer to the two questions after a module. Only the team reads it.
  kind text not null check (kind in ('love', 'confused', 'idea', 'module')),
  body text not null default '' check (char_length(body) <= 4000),
  video_seconds integer check (video_seconds is null or video_seconds between 0 and 86400),
  teacher_only boolean not null default false,
  answer text check (answer is null or char_length(answer) <= 8000),
  answered_at timestamptz,
  is_pinned boolean not null default false,
  is_hidden boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists idx_lesson_posts_course on public.lesson_posts (course_id, kind, created_at desc);
create unique index if not exists idx_lesson_posts_one_heart on public.lesson_posts (user_id, lesson_id) where kind = 'love';

-- ---------------------------------------------------------------------------
-- 10. My Library: pinned songs, playlists with links, asking for chords
-- ---------------------------------------------------------------------------
alter table public.student_library_songs add column if not exists is_pinned boolean not null default false;

alter table public.student_library_setlist_items alter column song_id drop not null;
alter table public.student_library_setlist_items
  add column if not exists link_url text check (link_url is null or char_length(link_url) <= 1000),
  add column if not exists link_title text check (link_title is null or char_length(link_title) <= 300),
  add column if not exists link_image text check (link_image is null or char_length(link_image) <= 1000);
alter table public.student_library_setlist_items drop constraint if exists setlist_item_song_or_link;
alter table public.student_library_setlist_items
  add constraint setlist_item_song_or_link check ((song_id is null) <> (link_url is null));

create table if not exists public.chord_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 200),
  -- [{ "name": "...", "link": "..." }], one for a song, more for a playlist
  songs jsonb not null default '[]'::jsonb check (jsonb_typeof(songs) = 'array'),
  is_playlist boolean not null default false,
  musical_key text check (musical_key is null or char_length(musical_key) <= 20),
  note text not null default '' check (char_length(note) <= 2000),
  status text not null default 'new' check (status in ('new', 'working', 'sent')),
  pdf_path text,
  pdf_name text,
  sent_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists idx_chord_requests_user on public.chord_requests (user_id, created_at desc);
create index if not exists idx_chord_requests_status on public.chord_requests (status, created_at desc);

-- ---------------------------------------------------------------------------
-- 11. Reviews: from inside the course, and published by the team
-- ---------------------------------------------------------------------------
alter table public.reviews
  add column if not exists user_id uuid references auth.users(id) on delete set null,
  add column if not exists course_id text,
  add column if not exists show_name boolean not null default true,
  add column if not exists reply text check (reply is null or char_length(reply) <= 2000),
  add column if not exists featured_place integer check (featured_place is null or featured_place between 1 and 3),
  add column if not exists decided_at timestamptz,
  add column if not exists updated_at timestamptz;
-- Reviews from before were published at once. Only new ones wait.
update public.reviews set decided_at = created_at where decided_at is null and user_id is null and is_visible;
create unique index if not exists idx_reviews_one_per_student on public.reviews (user_id, course_id) where user_id is not null;

-- Visitors keep reading published reviews, but no longer the email addresses, and a new review goes through the website.
drop policy if exists "Public can submit reviews" on public.reviews;
revoke all on public.reviews from anon, authenticated;
grant select (id, name, rating, message, avatar_url, is_visible, created_at) on public.reviews to anon, authenticated;
grant all on public.reviews to service_role;

-- ---------------------------------------------------------------------------
-- 12. Loves, and the gift
-- ---------------------------------------------------------------------------
-- One row for each step. The key means that one step can never give loves twice.
create table if not exists public.student_loves (
  user_id uuid not null references auth.users(id) on delete cascade,
  course_id text not null references public.courses(id) on delete cascade,
  kind text not null check (kind in ('lesson', 'module', 'kirtan')),
  ref text not null,
  loves integer not null check (loves >= 0),
  created_at timestamptz not null default now(),
  primary key (user_id, course_id, kind, ref)
);

create table if not exists public.student_gifts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  course_id text references public.courses(id) on delete set null,
  loves integer not null check (loves between 1 and 100000),
  -- 'course' when a teacher completed the course, 'team' when added by hand
  source text not null check (source in ('course', 'team')),
  reason text,
  expires_at timestamptz not null,
  reminder_sent_at timestamptz,
  created_at timestamptz not null default now()
);
create unique index if not exists idx_student_gifts_once on public.student_gifts (user_id, course_id) where source = 'course';
create index if not exists idx_student_gifts_user on public.student_gifts (user_id, expires_at);

create table if not exists public.student_gift_uses (
  id uuid primary key default gen_random_uuid(),
  gift_id uuid not null references public.student_gifts(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  order_id uuid not null,
  loves integer not null check (loves > 0),
  status text not null default 'reserved' check (status in ('reserved', 'used', 'returned')),
  updated_at timestamptz not null default now(),
  unique (gift_id, order_id)
);
create index if not exists idx_student_gift_uses_order on public.student_gift_uses (order_id);

-- What is left of each gift. Loves held for an open payment count for one hour.
create or replace view public.student_gift_balances with (security_invoker = true) as
select g.*, g.loves - coalesce((
  select sum(u.loves) from public.student_gift_uses u
  where u.gift_id = g.id and (u.status = 'used' or (u.status = 'reserved' and u.updated_at > now() - interval '1 hour'))
), 0)::integer as loves_left
from public.student_gifts g;

-- Holds loves for one order while it is being paid. False when there are not enough.
create or replace function public.reserve_loves(p_user_id uuid, p_order_id uuid, p_loves integer)
returns boolean language plpgsql security definer set search_path = public as $$
declare v_gift record; v_open integer := p_loves; v_take integer;
begin
  if p_loves <= 0 then return false; end if;
  -- One payment at a time for each student.
  perform pg_advisory_xact_lock(hashtextextended(p_user_id::text, 108));
  if exists (select 1 from student_gift_uses where order_id = p_order_id and status = 'used') then return true; end if;
  delete from student_gift_uses where user_id = p_user_id and status = 'reserved' and order_id = p_order_id;
  -- An earlier payment that was left half-way gives its loves back.
  update student_gift_uses set status = 'returned', updated_at = now() where user_id = p_user_id and status = 'reserved';
  if (select coalesce(sum(loves_left), 0) from student_gift_balances where user_id = p_user_id and expires_at > now()) < p_loves then
    return false;
  end if;
  for v_gift in
    select id, loves_left from student_gift_balances
    where user_id = p_user_id and expires_at > now() and loves_left > 0 order by expires_at, created_at
  loop
    v_take := least(v_gift.loves_left, v_open);
    insert into student_gift_uses (gift_id, user_id, order_id, loves) values (v_gift.id, p_user_id, p_order_id, v_take)
    on conflict (gift_id, order_id) do update set loves = excluded.loves, status = 'reserved', updated_at = now();
    v_open := v_open - v_take;
    exit when v_open = 0;
  end loop;
  return true;
end $$;

-- ---------------------------------------------------------------------------
-- 13. Sing for your teachers, and the certificate
-- ---------------------------------------------------------------------------
create table if not exists public.student_kirtans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  course_id text not null references public.courses(id) on delete cascade,
  kirtan_id text not null,
  storage_path text,
  mime_type text not null default '',
  words text not null default '' check (char_length(words) <= 2000),
  may_share boolean not null default false,
  status text not null default 'waiting' check (status in ('waiting', 'again', 'complete')),
  teacher_words text check (teacher_words is null or char_length(teacher_words) <= 4000),
  answered_at timestamptz,
  reminder_sent_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists idx_student_kirtans_status on public.student_kirtans (status, created_at);
create index if not exists idx_student_kirtans_user on public.student_kirtans (user_id, course_id, created_at desc);

create table if not exists public.student_certificates (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  course_id text not null references public.courses(id) on delete cascade,
  student_name text not null check (char_length(btrim(student_name)) between 1 and 120),
  name_confirmed_at timestamptz,
  issued_on date not null default (now() at time zone 'Europe/Berlin')::date,
  note text not null default '' check (char_length(note) <= 400),
  created_at timestamptz not null default now(),
  unique (user_id, course_id)
);

insert into storage.buckets (id, name, public, file_size_limit)
values ('student-kirtans', 'student-kirtans', false, 262144000), ('chord-pdfs', 'chord-pdfs', false, 52428800)
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit;

-- ---------------------------------------------------------------------------
-- 14. Level 2 kirtans, and quizzes that can change
-- ---------------------------------------------------------------------------
alter table public.kirtans
  add column if not exists course_id text not null default 'recorded-bhakti-foundation';
create index if not exists idx_kirtans_course on public.kirtans (course_id, sort_order);

alter table public.quizzes
  add column if not exists draft jsonb;
alter table public.quiz_questions
  add column if not exists source_text text not null default '',
  add column if not exists lesson_id text references public.lessons(id) on delete set null;

-- Puts the prepared questions online in one go. The results of students are kept.
create or replace function public.publish_quiz(p_quiz_id text, p_questions jsonb)
returns void language plpgsql security definer set search_path = public as $$
begin
  delete from quiz_questions where quiz_id = p_quiz_id
    and id not in (select (q->>'id')::uuid from jsonb_array_elements(p_questions) q);
  insert into quiz_questions (id, quiz_id, question_type, prompt, options, correct_options, explanation, source_text, lesson_id, sort_order)
  select (q->>'id')::uuid, p_quiz_id, q->>'question_type', q->>'prompt', q->'options', q->'correct_options',
    coalesce(q->>'explanation', ''), coalesce(q->>'source_text', ''), nullif(q->>'lesson_id', ''), place
  from jsonb_array_elements(p_questions) with ordinality as t(q, place)
  on conflict (id) do update set
    question_type = excluded.question_type, prompt = excluded.prompt, options = excluded.options,
    correct_options = excluded.correct_options, explanation = excluded.explanation, source_text = excluded.source_text,
    lesson_id = excluded.lesson_id, sort_order = excluded.sort_order
  where quiz_questions.quiz_id = p_quiz_id;
  update quizzes set draft = null, is_published = true where id = p_quiz_id;
end $$;

-- ---------------------------------------------------------------------------
-- 15. Only the website's server reads and writes the new tables
-- ---------------------------------------------------------------------------
do $$
declare v_table text;
begin
  foreach v_table in array array[
    'academy_settings', 'course_access_links', 'course_codes', 'course_code_uses', 'student_prompts', 'student_notes',
    'student_module_closings', 'lesson_posts', 'chord_requests', 'student_loves', 'student_gifts', 'student_gift_uses',
    'student_kirtans', 'student_certificates'
  ] loop
    execute format('alter table public.%I enable row level security', v_table);
    execute format('revoke all on public.%I from anon, authenticated', v_table);
    execute format('grant all on public.%I to service_role', v_table);
  end loop;
end $$;
revoke all on public.student_gift_balances from anon, authenticated;
grant select on public.student_gift_balances to service_role;

revoke all on function public.check_course_code(text, text) from public, anon, authenticated;
revoke all on function public.use_course_code(text, text, uuid, uuid) from public, anon, authenticated;
revoke all on function public.reserve_loves(uuid, uuid, integer) from public, anon, authenticated;
revoke all on function public.publish_quiz(text, jsonb) from public, anon, authenticated;
grant execute on function public.check_course_code(text, text), public.use_course_code(text, text, uuid, uuid),
  public.reserve_loves(uuid, uuid, integer), public.publish_quiz(text, jsonb) to service_role;

commit;

-- Tell the API about the new tables at once.
notify pgrst, 'reload schema';
