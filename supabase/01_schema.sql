-- ============================================================================
-- THREADLY DATABASE SCHEMA (Supabase PostgreSQL)
-- Run this script FIRST in the Supabase SQL Editor.
-- ============================================================================

-- Enable required extensions
create extension if not exists "pgcrypto";
create extension if not exists "pg_trgm";

-- ============================================================================
-- 1. PROFILES
-- ============================================================================
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text not null unique,
  full_name text not null default '',
  bio text not null default '',
  avatar_url text,
  website text default '',
  is_private boolean not null default false,
  is_online boolean not null default false,
  last_seen timestamptz not null default now(),
  notification_settings jsonb not null default '{
    "likes": true,
    "comments": true,
    "follows": true,
    "mentions": true,
    "reposts": true
  }'::jsonb,
  privacy_settings jsonb not null default '{
    "allow_messages_from": "everyone",
    "show_online_status": true
  }'::jsonb,
  followers_count integer not null default 0,
  following_count integer not null default 0,
  posts_count integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint profiles_username_format check (username ~ '^[a-z0-9_.]{3,30}$'),
  constraint profiles_bio_length check (char_length(bio) <= 200)
);

-- ============================================================================
-- 2. POSTS
-- ============================================================================
create table if not exists public.posts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  content text not null default '',
  image_url text,
  hashtags text[] not null default '{}',
  mentions text[] not null default '{}',
  likes_count integer not null default 0,
  comments_count integer not null default 0,
  reposts_count integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint posts_content_length check (char_length(content) <= 500),
  constraint posts_not_empty check (char_length(trim(content)) > 0 or image_url is not null)
);

-- ============================================================================
-- 3. COMMENTS (supports threaded replies via parent_id)
-- ============================================================================
create table if not exists public.comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  parent_id uuid references public.comments(id) on delete cascade,
  content text not null,
  likes_count integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint comments_not_empty check (char_length(trim(content)) > 0 and char_length(content) <= 500)
);

-- ============================================================================
-- 4. LIKES (for both posts and comments)
-- ============================================================================
create table if not exists public.likes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  post_id uuid references public.posts(id) on delete cascade,
  comment_id uuid references public.comments(id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint likes_target_check check (
    (post_id is not null and comment_id is null) or
    (post_id is null and comment_id is not null)
  )
);

create unique index if not exists likes_user_post_unique
  on public.likes (user_id, post_id) where post_id is not null;

create unique index if not exists likes_user_comment_unique
  on public.likes (user_id, comment_id) where comment_id is not null;

-- ============================================================================
-- 5. FOLLOWS
-- ============================================================================
create table if not exists public.follows (
  id uuid primary key default gen_random_uuid(),
  follower_id uuid not null references public.profiles(id) on delete cascade,
  following_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint follows_no_self check (follower_id <> following_id),
  constraint follows_unique unique (follower_id, following_id)
);

-- ============================================================================
-- 6. REPOSTS
-- ============================================================================
create table if not exists public.reposts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  post_id uuid not null references public.posts(id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint reposts_unique unique (user_id, post_id)
);

-- ============================================================================
-- 7. BOOKMARKS
-- ============================================================================
create table if not exists public.bookmarks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  post_id uuid not null references public.posts(id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint bookmarks_unique unique (user_id, post_id)
);

-- ============================================================================
-- 8. NOTIFICATIONS
-- ============================================================================
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  recipient_id uuid not null references public.profiles(id) on delete cascade,
  actor_id uuid not null references public.profiles(id) on delete cascade,
  type text not null check (type in ('like', 'comment', 'follow', 'mention', 'repost')),
  post_id uuid references public.posts(id) on delete cascade,
  comment_id uuid references public.comments(id) on delete cascade,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

-- ============================================================================
-- 9. CONVERSATIONS (1-to-1 canonical ordering: participant_one < participant_two)
-- ============================================================================
create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  participant_one uuid not null references public.profiles(id) on delete cascade,
  participant_two uuid not null references public.profiles(id) on delete cascade,
  last_message_text text,
  last_message_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  constraint conversations_distinct_users check (participant_one < participant_two),
  constraint conversations_unique_pair unique (participant_one, participant_two)
);

-- ============================================================================
-- 10. MESSAGES
-- ============================================================================
create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  sender_id uuid not null references public.profiles(id) on delete cascade,
  content text not null,
  is_read boolean not null default false,
  created_at timestamptz not null default now(),
  constraint messages_not_empty check (char_length(trim(content)) > 0 and char_length(content) <= 2000)
);

-- ============================================================================
-- SUPPORTING TABLES: BLOCKED USERS & REPORTS
-- ============================================================================
create table if not exists public.blocked_users (
  id uuid primary key default gen_random_uuid(),
  blocker_id uuid not null references public.profiles(id) on delete cascade,
  blocked_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint blocked_no_self check (blocker_id <> blocked_id),
  constraint blocked_unique unique (blocker_id, blocked_id)
);

create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles(id) on delete cascade,
  post_id uuid references public.posts(id) on delete cascade,
  reported_user_id uuid references public.profiles(id) on delete cascade,
  reason text not null,
  created_at timestamptz not null default now()
);

-- ============================================================================
-- INDEXES FOR PERFORMANCE
-- ============================================================================
create index if not exists idx_profiles_username_trgm on public.profiles using gin (username gin_trgm_ops);
create index if not exists idx_profiles_full_name_trgm on public.profiles using gin (full_name gin_trgm_ops);

create index if not exists idx_posts_user_id_created on public.posts (user_id, created_at desc);
create index if not exists idx_posts_created_at on public.posts (created_at desc);
create index if not exists idx_posts_hashtags on public.posts using gin (hashtags);
create index if not exists idx_posts_content_trgm on public.posts using gin (content gin_trgm_ops);

create index if not exists idx_comments_post_id_created on public.comments (post_id, created_at asc);
create index if not exists idx_comments_parent_id on public.comments (parent_id);

create index if not exists idx_likes_post_id on public.likes (post_id);
create index if not exists idx_likes_comment_id on public.likes (comment_id);

create index if not exists idx_follows_follower on public.follows (follower_id);
create index if not exists idx_follows_following on public.follows (following_id);

create index if not exists idx_reposts_user_id_created on public.reposts (user_id, created_at desc);
create index if not exists idx_reposts_post_id on public.reposts (post_id);

create index if not exists idx_bookmarks_user_id_created on public.bookmarks (user_id, created_at desc);

create index if not exists idx_notifications_recipient on public.notifications (recipient_id, created_at desc);
create index if not exists idx_notifications_unread on public.notifications (recipient_id) where is_read = false;

create index if not exists idx_conversations_p1 on public.conversations (participant_one, last_message_at desc);
create index if not exists idx_conversations_p2 on public.conversations (participant_two, last_message_at desc);

create index if not exists idx_messages_conversation_created on public.messages (conversation_id, created_at asc);
create index if not exists idx_blocked_users_blocker on public.blocked_users (blocker_id);

-- ============================================================================
-- FUNCTIONS & TRIGGERS
-- ============================================================================

-- Generic updated_at trigger
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

drop trigger if exists trg_posts_updated_at on public.posts;
create trigger trg_posts_updated_at
  before update on public.posts
  for each row execute function public.set_updated_at();

drop trigger if exists trg_comments_updated_at on public.comments;
create trigger trg_comments_updated_at
  before update on public.comments
  for each row execute function public.set_updated_at();

-- Auto-create profile on auth.users signup (supports Email & Google OAuth)
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  raw_username text;
  clean_username text;
  candidate_username text;
  suffix_num integer := 0;
begin
  raw_username := coalesce(
    new.raw_user_meta_data ->> 'username',
    split_part(coalesce(new.email, 'user'), '@', 1)
  );
  clean_username := lower(regexp_replace(raw_username, '[^a-z0-9_.]', '', 'g'));
  if char_length(clean_username) < 3 then
    clean_username := 'user_' || substr(replace(new.id::text, '-', ''), 1, 8);
  end if;
  clean_username := substr(clean_username, 1, 24);
  candidate_username := clean_username;

  while exists (select 1 from public.profiles where username = candidate_username) loop
    suffix_num := suffix_num + 1;
    candidate_username := substr(clean_username, 1, 20) || '_' || suffix_num::text;
  end loop;

  insert into public.profiles (id, username, full_name, avatar_url)
  values (
    new.id,
    candidate_username,
    coalesce(
      new.raw_user_meta_data ->> 'full_name',
      new.raw_user_meta_data ->> 'name',
      candidate_username
    ),
    coalesce(
      new.raw_user_meta_data ->> 'avatar_url',
      new.raw_user_meta_data ->> 'picture'
    )
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Post counter triggers
create or replace function public.handle_post_count()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    update public.profiles set posts_count = posts_count + 1 where id = new.user_id;
    return new;
  elsif tg_op = 'DELETE' then
    update public.profiles set posts_count = greatest(0, posts_count - 1) where id = old.user_id;
    return old;
  end if;
  return null;
end;
$$;

drop trigger if exists trg_post_count on public.posts;
create trigger trg_post_count
  after insert or delete on public.posts
  for each row execute function public.handle_post_count();

-- Follow counter + notification trigger
create or replace function public.handle_follow_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  allow_notif boolean;
begin
  if tg_op = 'INSERT' then
    update public.profiles set following_count = following_count + 1 where id = new.follower_id;
    update public.profiles set followers_count = followers_count + 1 where id = new.following_id;

    select coalesce((notification_settings ->> 'follows')::boolean, true)
      into allow_notif
      from public.profiles where id = new.following_id;

    if allow_notif and new.follower_id <> new.following_id then
      insert into public.notifications (recipient_id, actor_id, type)
      values (new.following_id, new.follower_id, 'follow');
    end if;
    return new;
  elsif tg_op = 'DELETE' then
    update public.profiles set following_count = greatest(0, following_count - 1) where id = old.follower_id;
    update public.profiles set followers_count = greatest(0, followers_count - 1) where id = old.following_id;
    return old;
  end if;
  return null;
end;
$$;

drop trigger if exists trg_follow_change on public.follows;
create trigger trg_follow_change
  after insert or delete on public.follows
  for each row execute function public.handle_follow_change();

-- Like counter + notification trigger
create or replace function public.handle_like_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  target_owner uuid;
  allow_notif boolean;
begin
  if tg_op = 'INSERT' then
    if new.post_id is not null then
      update public.posts set likes_count = likes_count + 1 where id = new.post_id
        returning user_id into target_owner;

      if target_owner is not null and target_owner <> new.user_id then
        select coalesce((notification_settings ->> 'likes')::boolean, true)
          into allow_notif
          from public.profiles where id = target_owner;

        if allow_notif then
          insert into public.notifications (recipient_id, actor_id, type, post_id)
          values (target_owner, new.user_id, 'like', new.post_id);
        end if;
      end if;
    elsif new.comment_id is not null then
      update public.comments set likes_count = likes_count + 1 where id = new.comment_id;
    end if;
    return new;
  elsif tg_op = 'DELETE' then
    if old.post_id is not null then
      update public.posts set likes_count = greatest(0, likes_count - 1) where id = old.post_id;
    elsif old.comment_id is not null then
      update public.comments set likes_count = greatest(0, likes_count - 1) where id = old.comment_id;
    end if;
    return old;
  end if;
  return null;
end;
$$;

drop trigger if exists trg_like_change on public.likes;
create trigger trg_like_change
  after insert or delete on public.likes
  for each row execute function public.handle_like_change();

-- Comment counter + notification trigger
create or replace function public.handle_comment_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  post_owner uuid;
  allow_notif boolean;
begin
  if tg_op = 'INSERT' then
    update public.posts set comments_count = comments_count + 1 where id = new.post_id
      returning user_id into post_owner;

    if post_owner is not null and post_owner <> new.user_id then
      select coalesce((notification_settings ->> 'comments')::boolean, true)
        into allow_notif
        from public.profiles where id = post_owner;

      if allow_notif then
        insert into public.notifications (recipient_id, actor_id, type, post_id, comment_id)
        values (post_owner, new.user_id, 'comment', new.post_id, new.id);
      end if;
    end if;
    return new;
  elsif tg_op = 'DELETE' then
    update public.posts set comments_count = greatest(0, comments_count - 1) where id = old.post_id;
    return old;
  end if;
  return null;
end;
$$;

drop trigger if exists trg_comment_change on public.comments;
create trigger trg_comment_change
  after insert or delete on public.comments
  for each row execute function public.handle_comment_change();

-- Repost counter + notification trigger
create or replace function public.handle_repost_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  post_owner uuid;
  allow_notif boolean;
begin
  if tg_op = 'INSERT' then
    update public.posts set reposts_count = reposts_count + 1 where id = new.post_id
      returning user_id into post_owner;

    if post_owner is not null and post_owner <> new.user_id then
      select coalesce((notification_settings ->> 'reposts')::boolean, true)
        into allow_notif
        from public.profiles where id = post_owner;

      if allow_notif then
        insert into public.notifications (recipient_id, actor_id, type, post_id)
        values (post_owner, new.user_id, 'repost', new.post_id);
      end if;
    end if;
    return new;
  elsif tg_op = 'DELETE' then
    update public.posts set reposts_count = greatest(0, reposts_count - 1) where id = old.post_id;
    return old;
  end if;
  return null;
end;
$$;

drop trigger if exists trg_repost_change on public.reposts;
create trigger trg_repost_change
  after insert or delete on public.reposts
  for each row execute function public.handle_repost_change();

-- Mention notification trigger on post creation
create or replace function public.handle_post_mentions()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  mentioned_username text;
  mentioned_user_id uuid;
  allow_notif boolean;
begin
  if new.mentions is not null and array_length(new.mentions, 1) > 0 then
    foreach mentioned_username in array new.mentions loop
      select id, coalesce((notification_settings ->> 'mentions')::boolean, true)
        into mentioned_user_id, allow_notif
        from public.profiles
        where username = lower(mentioned_username)
        limit 1;

      if mentioned_user_id is not null and mentioned_user_id <> new.user_id and allow_notif then
        insert into public.notifications (recipient_id, actor_id, type, post_id)
        values (mentioned_user_id, new.user_id, 'mention', new.id);
      end if;
    end loop;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_post_mentions on public.posts;
create trigger trg_post_mentions
  after insert on public.posts
  for each row execute function public.handle_post_mentions();

-- Update conversation last_message metadata when a message is inserted
create or replace function public.handle_new_message()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.conversations
  set last_message_text = left(new.content, 120),
      last_message_at = new.created_at
  where id = new.conversation_id;
  return new;
end;
$$;

drop trigger if exists trg_new_message on public.messages;
create trigger trg_new_message
  after insert on public.messages
  for each row execute function public.handle_new_message();

-- RPC: Get or create a 1-to-1 conversation safely
create or replace function public.get_or_create_conversation(other_user_id uuid)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  me uuid := auth.uid();
  p1 uuid;
  p2 uuid;
  conv_id uuid;
begin
  if me is null then
    raise exception 'Not authenticated';
  end if;
  if me = other_user_id then
    raise exception 'Cannot message yourself';
  end if;

  if me < other_user_id then
    p1 := me;
    p2 := other_user_id;
  else
    p1 := other_user_id;
    p2 := me;
  end if;

  select id into conv_id
  from public.conversations
  where participant_one = p1 and participant_two = p2;

  if conv_id is null then
    insert into public.conversations (participant_one, participant_two)
    values (p1, p2)
    on conflict (participant_one, participant_two) do update
      set participant_one = excluded.participant_one
    returning id into conv_id;
  end if;

  return conv_id;
end;
$$;

-- RPC: Delete own account (deletes auth.users row, cascading profile and data)
create or replace function public.delete_own_account()
returns void
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  me uuid := auth.uid();
begin
  if me is null then
    raise exception 'Not authenticated';
  end if;
  delete from auth.users where id = me;
end;
$$;

-- ============================================================================
-- ENABLE SUPABASE REALTIME
-- ============================================================================
do $$
begin
  alter publication supabase_realtime add table public.notifications;
exception when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.messages;
exception when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.conversations;
exception when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.posts;
exception when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.profiles;
exception when duplicate_object then null;
end $$;
