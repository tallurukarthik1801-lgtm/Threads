-- THREADLY: fix "permission denied for table posts"
-- Run this file in Supabase Dashboard > SQL Editor > New query.
-- This grants API roles table privileges. Existing RLS policies still decide
-- which rows each user can read or change.

grant usage on schema public to anon, authenticated;

-- Public-readable tables. RLS policies continue to protect private rows.
grant select on table
  public.profiles,
  public.posts,
  public.comments,
  public.likes,
  public.follows,
  public.reposts
to anon, authenticated;

-- Authenticated app operations. These grants do NOT bypass RLS.
grant select, insert, update, delete on table
  public.profiles,
  public.posts,
  public.comments,
  public.likes,
  public.follows,
  public.reposts,
  public.bookmarks,
  public.notifications,
  public.conversations,
  public.messages,
  public.blocked_users,
  public.reports
to authenticated;

-- Ensure future app queries can use sequences if any tables use serial IDs.
grant usage, select on all sequences in schema public to authenticated;

-- Verify posts privileges for the API roles.
select
  grantee,
  privilege_type
from information_schema.role_table_grants
where table_schema = 'public'
  and table_name = 'posts'
  and grantee in ('anon', 'authenticated')
order by grantee, privilege_type;
