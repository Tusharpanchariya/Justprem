-- Personal music library for the student portal.
-- Additive migration: does not modify or delete existing course, payment, or student data.

create table if not exists public.student_library_songs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 160),
  song_kind text not null default 'personal' check (song_kind in ('personal', 'arrangement')),
  source_kirtan_id text references public.kirtans(id) on delete set null,
  musical_key text not null default 'C' check (char_length(musical_key) <= 40),
  lyrics text not null default '' check (char_length(lyrics) <= 30000),
  melody_notes text not null default '' check (char_length(melody_notes) <= 20000),
  chord_cues jsonb not null default '[]'::jsonb check (jsonb_typeof(chord_cues) = 'array'),
  tags text[] not null default '{}',
  notes text not null default '' check (char_length(notes) <= 5000),
  source_url text check (source_url is null or char_length(source_url) <= 1000),
  archived_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  unique (id, user_id)
);

alter table public.student_library_songs
  add column if not exists melody_notes text not null default '';

create index if not exists idx_student_library_songs_owner_active
  on public.student_library_songs (user_id, updated_at desc)
  where archived_at is null;
create index if not exists idx_student_library_songs_source
  on public.student_library_songs (user_id, source_kirtan_id)
  where source_kirtan_id is not null;

create table if not exists public.student_library_setlists (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 120),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  unique (id, user_id)
);

create index if not exists idx_student_library_setlists_owner
  on public.student_library_setlists (user_id, updated_at desc);

create table if not exists public.student_library_setlist_items (
  id uuid primary key default gen_random_uuid(),
  setlist_id uuid not null,
  user_id uuid not null,
  song_id uuid not null,
  sort_order integer not null default 0 check (sort_order >= 0),
  created_at timestamptz not null default timezone('utc', now()),
  foreign key (setlist_id, user_id)
    references public.student_library_setlists(id, user_id) on delete cascade,
  foreign key (song_id, user_id)
    references public.student_library_songs(id, user_id) on delete cascade,
  unique (setlist_id, song_id)
);

create index if not exists idx_student_library_setlist_items_order
  on public.student_library_setlist_items (setlist_id, sort_order, created_at);

alter table public.student_library_songs enable row level security;
alter table public.student_library_setlists enable row level security;
alter table public.student_library_setlist_items enable row level security;

drop policy if exists "Students manage own library songs" on public.student_library_songs;
create policy "Students manage own library songs"
  on public.student_library_songs for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Students manage own library setlists" on public.student_library_setlists;
create policy "Students manage own library setlists"
  on public.student_library_setlists for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Students manage own library setlist items" on public.student_library_setlist_items;
create policy "Students manage own library setlist items"
  on public.student_library_setlist_items for all to authenticated
  using (auth.uid() = user_id)
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.student_library_setlists s
      where s.id = setlist_id and s.user_id = auth.uid()
    )
    and exists (
      select 1 from public.student_library_songs s
      where s.id = song_id and s.user_id = auth.uid()
    )
  );

grant select, insert, update, delete on public.student_library_songs to authenticated;
grant select, insert, update, delete on public.student_library_setlists to authenticated;
grant select, insert, update, delete on public.student_library_setlist_items to authenticated;
