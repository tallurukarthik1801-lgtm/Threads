import { supabase } from './supabase';
import { validateImageFile, validateUsername } from '../utils/validators';

export async function uploadAvatar(file, userId) {
  const fileError = validateImageFile(file, 'avatar');
  if (fileError) throw new Error(fileError);

  const ext = file.name.split('.').pop()?.toLowerCase() || 'jpg';
  const fileName = `${userId}/avatar-${Date.now()}.${ext}`;

  const { error: uploadError } = await supabase.storage
    .from('avatars')
    .upload(fileName, file, {
      cacheControl: '3600',
      upsert: true,
    });

  if (uploadError) throw uploadError;

  const { data } = supabase.storage.from('avatars').getPublicUrl(fileName);
  return data.publicUrl;
}

export async function fetchProfileByUsername(username, currentUserId) {
  const { data: profile, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('username', username.toLowerCase())
    .single();

  if (error) throw error;

  let isFollowing = false;
  let isBlocked = false;

  if (currentUserId && currentUserId !== profile.id) {
    const [followRes, blockRes] = await Promise.all([
      supabase
        .from('follows')
        .select('id')
        .eq('follower_id', currentUserId)
        .eq('following_id', profile.id)
        .maybeSingle(),
      supabase
        .from('blocked_users')
        .select('id')
        .eq('blocker_id', currentUserId)
        .eq('blocked_id', profile.id)
        .maybeSingle(),
    ]);
    isFollowing = Boolean(followRes.data);
    isBlocked = Boolean(blockRes.data);
  }

  return { ...profile, isFollowing, isBlocked };
}

export async function fetchProfileById(userId) {
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .single();

  if (error) throw error;
  return data;
}

export async function updateProfile(userId, updates) {
  const payload = { ...updates };

  if (payload.username !== undefined) {
    const normalized = payload.username.trim().toLowerCase();
    const err = validateUsername(normalized);
    if (err) throw new Error(err);
    payload.username = normalized;
  }

  if (payload.bio !== undefined && payload.bio.length > 200) {
    throw new Error('Bio cannot exceed 200 characters.');
  }

  const { data, error } = await supabase
    .from('profiles')
    .update(payload)
    .eq('id', userId)
    .select('*')
    .single();

  if (error) {
    if (error.code === '23505') {
      throw new Error('That username is already taken.');
    }
    throw error;
  }

  return data;
}

export async function searchUsers(query, currentUserId, limit = 20) {
  const clean = (query || '').trim().replace(/^@/, '');
  if (!clean) return [];

  const { data, error } = await supabase
    .from('profiles')
    .select('id, username, full_name, bio, avatar_url, followers_count, is_online')
    .or(`username.ilike.%${clean}%,full_name.ilike.%${clean}%`)
    .order('followers_count', { ascending: false })
    .limit(limit);

  if (error) throw error;

  if (!currentUserId || !data || data.length === 0) return data || [];

  const targetIds = data.map((u) => u.id);
  const { data: followRows } = await supabase
    .from('follows')
    .select('following_id')
    .eq('follower_id', currentUserId)
    .in('following_id', targetIds);

  const followingSet = new Set((followRows || []).map((r) => r.following_id));

  return data.map((user) => ({
    ...user,
    isFollowing: followingSet.has(user.id),
  }));
}

export async function getSuggestedUsers(currentUserId, limit = 5) {
  let followingIds = [];
  let blockedIds = [];

  if (currentUserId) {
    const [followsRes, blockedRes] = await Promise.all([
      supabase.from('follows').select('following_id').eq('follower_id', currentUserId),
      supabase.from('blocked_users').select('blocked_id').eq('blocker_id', currentUserId),
    ]);
    followingIds = (followsRes.data || []).map((r) => r.following_id);
    blockedIds = (blockedRes.data || []).map((r) => r.blocked_id);
  }

  const excluded = new Set([currentUserId, ...followingIds, ...blockedIds].filter(Boolean));

  const { data, error } = await supabase
    .from('profiles')
    .select('id, username, full_name, bio, avatar_url, followers_count, is_online')
    .order('followers_count', { ascending: false })
    .limit(limit + 12);

  if (error) throw error;

  return (data || [])
    .filter((u) => !excluded.has(u.id))
    .slice(0, limit)
    .map((u) => ({ ...u, isFollowing: false }));
}

export async function toggleFollowUser(targetUserId, currentUserId, currentlyFollowing) {
  if (currentlyFollowing) {
    const { error } = await supabase
      .from('follows')
      .delete()
      .eq('follower_id', currentUserId)
      .eq('following_id', targetUserId);
    if (error) throw error;
    return false;
  }

  const { error } = await supabase.from('follows').insert({
    follower_id: currentUserId,
    following_id: targetUserId,
  });
  if (error && error.code !== '23505') throw error;
  return true;
}

export async function fetchFollowList(profileId, type = 'followers', currentUserId) {
  const isFollowers = type === 'followers';
  const selectCol = isFollowers
    ? 'user:profiles!follows_follower_id_fkey(id, username, full_name, bio, avatar_url, followers_count)'
    : 'user:profiles!follows_following_id_fkey(id, username, full_name, bio, avatar_url, followers_count)';

  const filterCol = isFollowers ? 'following_id' : 'follower_id';

  const { data, error } = await supabase
    .from('follows')
    .select(selectCol)
    .eq(filterCol, profileId)
    .limit(60);

  if (error) throw error;

  const users = (data || []).map((r) => r.user).filter(Boolean);
  if (!currentUserId || users.length === 0) return users;

  const { data: myFollows } = await supabase
    .from('follows')
    .select('following_id')
    .eq('follower_id', currentUserId)
    .in(
      'following_id',
      users.map((u) => u.id)
    );

  const followingSet = new Set((myFollows || []).map((r) => r.following_id));
  return users.map((u) => ({ ...u, isFollowing: followingSet.has(u.id) }));
}

export async function blockUser(blockerId, blockedId) {
  const { error } = await supabase.from('blocked_users').insert({
    blocker_id: blockerId,
    blocked_id: blockedId,
  });
  if (error && error.code !== '23505') throw error;

  // Also unfollow in both directions
  await Promise.all([
    supabase
      .from('follows')
      .delete()
      .eq('follower_id', blockerId)
      .eq('following_id', blockedId),
    supabase
      .from('follows')
      .delete()
      .eq('follower_id', blockedId)
      .eq('following_id', blockerId),
  ]);
}

export async function unblockUser(blockerId, blockedId) {
  const { error } = await supabase
    .from('blocked_users')
    .delete()
    .eq('blocker_id', blockerId)
    .eq('blocked_id', blockedId);
  if (error) throw error;
}

export async function fetchBlockedUsers(userId) {
  const { data, error } = await supabase
    .from('blocked_users')
    .select(`
      id,
      created_at,
      blocked:profiles!blocked_users_blocked_id_fkey (
        id,
        username,
        full_name,
        avatar_url
      )
    `)
    .eq('blocker_id', userId)
    .order('created_at', { ascending: false });

  if (error) throw error;
  return (data || []).map((row) => ({ ...row.blocked, blockId: row.id })).filter((u) => u.id);
}

export async function setOnlineStatus(userId, isOnline) {
  if (!userId) return;
  await supabase
    .from('profiles')
    .update({
      is_online: isOnline,
      last_seen: new Date().toISOString(),
    })
    .eq('id', userId);
}

export async function deleteOwnAccount() {
  const { error } = await supabase.rpc('delete_own_account');
  if (error) throw error;
}
