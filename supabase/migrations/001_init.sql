-- Slice schema. Run in the Supabase SQL editor (or `supabase db push`).
-- Auth: enable Anonymous sign-ins (Authentication → Providers → Anonymous).

create extension if not exists pgcrypto;

-- ---------- tables ----------

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 40),
  age int not null check (age >= 18 and age < 100),
  city text not null,                      -- city only, never exact location
  gender text not null check (gender in ('woman', 'man', 'nonbinary', 'self')),
  gender_label text,
  orientation text not null,
  meet text[] not null default '{}',
  looking_for text not null check (looking_for in ('long-term', 'short-term', 'open')),
  quiz jsonb not null,
  interests text[] not null default '{}',
  right_now_photo_url text,
  right_now_inset_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.slices (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  slot text not null check (slot in ('morning', 'midday', 'evening')),
  media_url text not null,
  kind text not null default 'photo' check (kind in ('photo', 'video')),
  late_by_min int not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.likes (
  from_id uuid not null references public.profiles (id) on delete cascade,
  to_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (from_id, to_id),
  check (from_id <> to_id)
);

create table if not exists public.matches (
  id uuid primary key default gen_random_uuid(),
  user_a uuid not null references public.profiles (id) on delete cascade,
  user_b uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (user_a, user_b),
  check (user_a < user_b)
);

create table if not exists public.game_sessions (
  id uuid primary key default gen_random_uuid(),
  match_id uuid not null references public.matches (id) on delete cascade,
  game_type text not null check (game_type in ('guess', 'otherside', 'story')),
  state jsonb not null default '{}',
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  ratings jsonb not null default '{}'
);

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  match_id uuid not null references public.matches (id) on delete cascade,
  from_id uuid not null references public.profiles (id) on delete cascade,
  text text not null check (char_length(text) <= 1000),
  source text not null default 'chat',
  flagged boolean not null default false,
  created_at timestamptz not null default now()
);

-- Only explicitly stated answers and shared interests. Never personality labels.
create table if not exists public.learned_facts (
  id uuid primary key default gen_random_uuid(),
  match_id uuid not null references public.matches (id) on delete cascade,
  about_user_id uuid references public.profiles (id) on delete cascade, -- null = both
  fact text not null,
  source text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles (id) on delete cascade,
  target_ref text not null,
  reason text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.blocks (
  blocker_id uuid not null references public.profiles (id) on delete cascade,
  blocked_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id)
);

-- ---------- helpers ----------

create or replace function public.is_match_member(m uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from matches where id = m and auth.uid() in (user_a, user_b));
$$;

create or replace function public.is_blocked(a uuid, b uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from blocks where (blocker_id = a and blocked_id = b) or (blocker_id = b and blocked_id = a));
$$;

-- Slices unlock only after a match AND one completed game together (enforced server-side too).
create or replace function public.slices_unlocked(viewer uuid, owner uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from matches m
    join game_sessions g on g.match_id = m.id and g.ended_at is not null
    where (m.user_a = least(viewer, owner) and m.user_b = greatest(viewer, owner))
  ) and not is_blocked(viewer, owner);
$$;

-- Mutual like → match.
create or replace function public.handle_like()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from likes where from_id = new.to_id and to_id = new.from_id)
     and not is_blocked(new.from_id, new.to_id) then
    insert into matches (user_a, user_b)
    values (least(new.from_id, new.to_id), greatest(new.from_id, new.to_id))
    on conflict do nothing;
  end if;
  return new;
end;
$$;

drop trigger if exists on_like on public.likes;
create trigger on_like after insert on public.likes for each row execute function public.handle_like();

-- ---------- row level security ----------

alter table public.profiles enable row level security;
alter table public.slices enable row level security;
alter table public.likes enable row level security;
alter table public.matches enable row level security;
alter table public.game_sessions enable row level security;
alter table public.messages enable row level security;
alter table public.learned_facts enable row level security;
alter table public.reports enable row level security;
alter table public.blocks enable row level security;

-- profiles: your own, plus profiles you can be shown (anyone signed in who hasn't blocked / been blocked)
create policy "read own or shown profiles" on public.profiles for select to authenticated
  using (id = auth.uid() or not public.is_blocked(auth.uid(), id));
create policy "insert own profile" on public.profiles for insert to authenticated with check (id = auth.uid());
create policy "update own profile" on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

-- slices: your own, or a match's after you've played together
create policy "read own or unlocked slices" on public.slices for select to authenticated
  using (user_id = auth.uid() or public.slices_unlocked(auth.uid(), user_id));
create policy "insert own slices" on public.slices for insert to authenticated with check (user_id = auth.uid());

-- likes
create policy "read likes involving me" on public.likes for select to authenticated using (auth.uid() in (from_id, to_id));
create policy "like as myself" on public.likes for insert to authenticated with check (from_id = auth.uid());

-- matches (created only by the trigger)
create policy "read my matches" on public.matches for select to authenticated
  using (auth.uid() in (user_a, user_b) and not public.is_blocked(user_a, user_b));

-- game sessions
create policy "read my games" on public.game_sessions for select to authenticated using (public.is_match_member(match_id));
create policy "create my games" on public.game_sessions for insert to authenticated with check (public.is_match_member(match_id));
create policy "update my games" on public.game_sessions for update to authenticated using (public.is_match_member(match_id));

-- messages
create policy "read my messages" on public.messages for select to authenticated using (public.is_match_member(match_id));
create policy "send as myself" on public.messages for insert to authenticated
  with check (from_id = auth.uid() and public.is_match_member(match_id));

-- learned facts
create policy "read my facts" on public.learned_facts for select to authenticated using (public.is_match_member(match_id));
create policy "write my facts" on public.learned_facts for insert to authenticated with check (public.is_match_member(match_id));

-- reports: write-only for users (moderators use the service role)
create policy "file reports" on public.reports for insert to authenticated with check (reporter_id = auth.uid());

-- blocks
create policy "read my blocks" on public.blocks for select to authenticated using (blocker_id = auth.uid());
create policy "block as myself" on public.blocks for insert to authenticated with check (blocker_id = auth.uid());
create policy "unblock" on public.blocks for delete to authenticated using (blocker_id = auth.uid());

-- ---------- storage ----------
-- Public-read bucket for media; users can only write inside their own folder.
-- (A production build would use signed URLs so locked slices can't be fetched directly.)
insert into storage.buckets (id, name, public) values ('media', 'media', true) on conflict do nothing;

create policy "upload own media" on storage.objects for insert to authenticated
  with check (bucket_id = 'media' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "update own media" on storage.objects for update to authenticated
  using (bucket_id = 'media' and (storage.foldername(name))[1] = auth.uid()::text);
