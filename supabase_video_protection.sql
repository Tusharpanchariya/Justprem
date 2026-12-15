-- ============================================================================
-- JUSTPREM – ADVANCED VIDEO CONTENT PROTECTION & ANTI-SHARING SECURITY
-- Safe, additive, idempotent migration.
-- Run once in Supabase Dashboard -> SQL Editor.
-- ============================================================================

-- ============================================================================
-- 1. PLAYBACK SESSIONS (Simultaneous stream detection & active playback heartbeats)
-- ============================================================================
create table if not exists public.playback_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  device_session_id text not null,
  course_id text not null references public.courses(id) on delete cascade,
  lesson_id text not null references public.lessons(id) on delete cascade,
  ip_prefix text,
  user_agent_hash text,
  is_active boolean not null default true,
  last_heartbeat_at timestamptz not null default timezone('utc', now()),
  created_at timestamptz not null default timezone('utc', now()),
  unique (user_id, device_session_id)
);

create index if not exists idx_playback_sessions_user_active_hb
  on public.playback_sessions (user_id, is_active, last_heartbeat_at desc);

alter table public.playback_sessions enable row level security;
revoke all on public.playback_sessions from anon;
grant select on public.playback_sessions to authenticated;
grant all on public.playback_sessions to service_role;

drop policy if exists "Students read own playback sessions" on public.playback_sessions;
create policy "Students read own playback sessions"
  on public.playback_sessions
  for select
  to authenticated
  using (auth.uid() = user_id);

-- ============================================================================
-- 2. VIDEO SECURITY EVENTS (Audit trail for concurrent streams & unusual access bursts)
-- ============================================================================
create table if not exists public.video_security_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  event_type text not null check (
    event_type in ('token_issued', 'simultaneous_playback', 'unusual_access_pattern', 'playback_takeover')
  ),
  severity text not null default 'info' check (severity in ('info', 'warning', 'high')),
  course_id text,
  lesson_id text,
  device_session_id text,
  ip_prefix text,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_video_security_events_user_created
  on public.video_security_events (user_id, created_at desc);

create index if not exists idx_video_security_events_user_type_created
  on public.video_security_events (user_id, event_type, created_at desc);

alter table public.video_security_events enable row level security;
revoke all on public.video_security_events from anon;
grant select on public.video_security_events to authenticated;
grant all on public.video_security_events to service_role;

drop policy if exists "Students read own video security alerts" on public.video_security_events;
create policy "Students read own video security alerts"
  on public.video_security_events
  for select
  to authenticated
  using (auth.uid() = user_id);

-- ============================================================================
-- 3. CONFIGURABLE DEVICE LIMIT RPC (Backward-compatible 10-arg overload + 11-arg overload)
-- ============================================================================
create or replace function public.register_or_validate_device_session(
  p_user_id uuid,
  p_session_identifier text,
  p_device_name text,
  p_device_type text,
  p_browser text,
  p_operating_system text,
  p_ip_prefix text,
  p_country_hint text,
  p_user_agent_hash text,
  p_idle_expiry_days integer default 30,
  p_max_devices integer default 2
)
returns table (
  allowed boolean,
  reason text,
  session_id uuid,
  active_count integer
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_existing public.user_device_sessions%rowtype;
  v_active_count integer;
  v_new_id uuid;
  v_limit integer := greatest(1, least(coalesce(p_max_devices, 2), 10));
begin
  perform pg_advisory_xact_lock(hashtext('device_limit:' || p_user_id::text));

  update public.user_device_sessions
  set status = 'expired'
  where user_id = p_user_id
    and status = 'active'
    and last_active_at < timezone('utc', now()) - make_interval(days => greatest(p_idle_expiry_days, 1));

  select *
  into v_existing
  from public.user_device_sessions
  where user_id = p_user_id
    and session_identifier = p_session_identifier
  limit 1;

  if found then
    if v_existing.status = 'active' then
      update public.user_device_sessions
      set
        last_active_at = timezone('utc', now()),
        device_name = coalesce(nullif(trim(p_device_name), ''), device_name),
        browser = coalesce(nullif(trim(p_browser), ''), browser),
        operating_system = coalesce(nullif(trim(p_operating_system), ''), operating_system),
        ip_prefix = coalesce(nullif(trim(p_ip_prefix), ''), ip_prefix),
        country_hint = coalesce(nullif(trim(p_country_hint), ''), country_hint)
      where id = v_existing.id;

      select count(*) into v_active_count
      from public.user_device_sessions
      where user_id = p_user_id and status = 'active';

      return query select true, 'existing_active', v_existing.id, v_active_count;
      return;
    end if;

    if v_existing.status = 'revoked' then
      select count(*) into v_active_count
      from public.user_device_sessions
      where user_id = p_user_id and status = 'active';

      return query select false, 'session_revoked', v_existing.id, v_active_count;
      return;
    end if;
  end if;

  select count(*) into v_active_count
  from public.user_device_sessions
  where user_id = p_user_id and status = 'active';

  if v_active_count >= v_limit then
    return query select false, 'device_limit_reached', null::uuid, v_active_count;
    return;
  end if;

  insert into public.user_device_sessions (
    user_id,
    session_identifier,
    device_name,
    device_type,
    browser,
    operating_system,
    ip_prefix,
    country_hint,
    user_agent_hash,
    status
  )
  values (
    p_user_id,
    p_session_identifier,
    coalesce(nullif(trim(p_device_name), ''), 'Web Browser'),
    case when p_device_type in ('desktop', 'mobile', 'tablet', 'unknown') then p_device_type else 'unknown' end,
    coalesce(nullif(trim(p_browser), ''), 'Unknown'),
    coalesce(nullif(trim(p_operating_system), ''), 'Unknown'),
    p_ip_prefix,
    p_country_hint,
    p_user_agent_hash,
    'active'
  )
  on conflict (user_id, session_identifier) do update
  set
    status = 'active',
    revoked_at = null,
    last_active_at = timezone('utc', now()),
    device_name = excluded.device_name,
    device_type = excluded.device_type,
    browser = excluded.browser,
    operating_system = excluded.operating_system,
    ip_prefix = excluded.ip_prefix,
    country_hint = excluded.country_hint,
    user_agent_hash = excluded.user_agent_hash
  returning id into v_new_id;

  select count(*) into v_active_count
  from public.user_device_sessions
  where user_id = p_user_id and status = 'active';

  return query select true, 'registered', v_new_id, v_active_count;
end;
$$;

revoke all on function public.register_or_validate_device_session(uuid, text, text, text, text, text, text, text, text, integer, integer) from public, anon, authenticated;
grant execute on function public.register_or_validate_device_session(uuid, text, text, text, text, text, text, text, text, integer, integer) to service_role;
