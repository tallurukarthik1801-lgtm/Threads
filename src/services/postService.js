import { supabase } from './supabase';
import { extractEntities } from '../utils/formatters';
import { validateImageFile, validatePostContent } from '../utils/validators';

const POST_SELECT = `
  id,
  user_id,
  content,
  image_url,
  hashtags,
  mentions,
  likes_count,
  comments_count,
  reposts_count,
  created_at,
  updated_at,
  author:profiles!posts_user_id_fkey (
    id,
    username,
    full_name,
    avatar_url,
    is_private
  )
`;

async function getBlockedUserIds(currentUserId) {
  if (!currentUserId) return new Set();
  const { data } = await supabase
    .from('blocked_users')
    .select('blocked_id')
    .eq('blocker_id', currentUserId);
  return new Set((data || []).map((row) => row.blocked_id));
}

async function hydratePostInteractions(posts, currentUserId) {
  if (!posts || posts.length === 0) return [];
  if (!currentUserId) {
    return posts.map((post) => ({
      ...post,
      isLiked: false,
      isReposted: false,
      isBookmarked: false,
    }));
  }

  const postIds = posts.map((p) => p.id);

  const [likesRes, repostsRes, bookmarksRes] = await Promise.all([
    supabase
      .from('likes')
      .select('post_id')
      .eq('user_id', currentUserId)
      .in('post_id', postIds),
    supabase
      .from('reposts')
      .select('post_id')
      .eq('user_id', currentUserId)
      .in('post_id', postIds),
    supabase
      .from('bookmarks')
      .select('post_id')
      .eq('user_id', currentUserId)
      .in('post_id', postIds),
  ]);

  const likedIds = new Set((likesRes.data || []).map((r) => r.post_id));
  const repostedIds = new Set((repostsRes.data || []).map((r) => r.post_id));
  const bookmarkedIds = new Set((bookmarksRes.data || []).map((r) => r.post_id));

  return posts.map((post) => ({
    ...post,
    isLiked: likedIds.has(post.id),
    isReposted: repostedIds.has(post.id),
    isBookmarked: bookmarkedIds.has(post.id),
  }));
}

export async function uploadPostImage(file, userId) {
  const fileError = validateImageFile(file, 'post');
  if (fileError) throw new Error(fileError);

  const ext = file.name.split('.').pop()?.toLowerCase() || 'jpg';
  const fileName = `${userId}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;

  const { error: uploadError } = await supabase.storage
    .from('post-images')
    .upload(fileName, file, {
      cacheControl: '3600',
      upsert: false,
    });

  if (uploadError) throw uploadError;

  const { data } = supabase.storage.from('post-images').getPublicUrl(fileName);
  return data.publicUrl;
}

export async function createPost({ userId, content, imageFile }) {
  const validationError = validatePostContent(content, Boolean(imageFile));
  if (validationError) throw new Error(validationError);

  let imageUrl = null;
  if (imageFile) {
    imageUrl = await uploadPostImage(imageFile, userId);
  }

  const trimmedContent = (content || '').trim();
  const { hashtags, mentions } = extractEntities(trimmedContent);

  const { data, error } = await supabase
    .from('posts')
    .insert({
      user_id: userId,
      content: trimmedContent,
      image_url: imageUrl,
      hashtags,
      mentions,
    })
    .select(POST_SELECT)
    .single();

  if (error) throw error;

  return {
    ...data,
    isLiked: false,
    isReposted: false,
    isBookmarked: false,
  };
}

export async function deletePost(postId, userId) {
  const { error } = await supabase
    .from('posts')
    .delete()
    .eq('id', postId)
    .eq('user_id', userId);
  if (error) throw error;
}

export async function fetchFeed({ tab = 'for_you', userId, page = 0, pageSize = 15 }) {
  const from = page * pageSize;
  const to = from + pageSize - 1;
  const blockedIds = await getBlockedUserIds(userId);

  if (tab === 'following') {
    if (!userId) return { posts: [], hasMore: false };
    const { data: followRows, error: followError } = await supabase
      .from('follows')
      .select('following_id')
      .eq('follower_id', userId);

    if (followError) throw followError;

    const followingIds = (followRows || []).map((r) => r.following_id);
    if (followingIds.length === 0) {
      return { posts: [], hasMore: false };
    }

    const { data, error } = await supabase
      .from('posts')
      .select(POST_SELECT)
      .in('user_id', followingIds)
      .order('created_at', { ascending: false })
      .range(from, to);

    if (error) throw error;

    const visible = (data || []).filter((p) => !blockedIds.has(p.user_id));
    const hydrated = await hydratePostInteractions(visible, userId);
    return {
      posts: hydrated,
      hasMore: (data || []).length === pageSize,
    };
  }

  // 'for_you' feed
  const { data, error } = await supabase
    .from('posts')
    .select(POST_SELECT)
    .order('created_at', { ascending: false })
    .range(from, to);

  if (error) throw error;

  const visible = (data || []).filter((p) => !blockedIds.has(p.user_id));
  const hydrated = await hydratePostInteractions(visible, userId);

  return {
    posts: hydrated,
    hasMore: (data || []).length === pageSize,
  };
}

export async function fetchPostById(postId, currentUserId) {
  const { data, error } = await supabase
    .from('posts')
    .select(POST_SELECT)
    .eq('id', postId)
    .single();

  if (error) throw error;
  const [hydrated] = await hydratePostInteractions([data], currentUserId);
  return hydrated;
}

export async function fetchUserPosts(profileId, currentUserId, { page = 0, pageSize = 20 } = {}) {
  const from = page * pageSize;
  const to = from + pageSize - 1;

  const { data, error } = await supabase
    .from('posts')
    .select(POST_SELECT)
    .eq('user_id', profileId)
    .order('created_at', { ascending: false })
    .range(from, to);

  if (error) throw error;
  const hydrated = await hydratePostInteractions(data || [], currentUserId);
  return {
    posts: hydrated,
    hasMore: (data || []).length === pageSize,
  };
}

export async function fetchUserMediaPosts(profileId, currentUserId) {
  const { data, error } = await supabase
    .from('posts')
    .select(POST_SELECT)
    .eq('user_id', profileId)
    .not('image_url', 'is', null)
    .order('created_at', { ascending: false })
    .limit(40);

  if (error) throw error;
  return hydratePostInteractions(data || [], currentUserId);
}

export async function fetchUserReposts(profileId, currentUserId) {
  const { data, error } = await supabase
    .from('reposts')
    .select(`
      created_at,
      post:posts!reposts_post_id_fkey (${POST_SELECT})
    `)
    .eq('user_id', profileId)
    .order('created_at', { ascending: false })
    .limit(30);

  if (error) throw error;
  const posts = (data || []).map((row) => row.post).filter(Boolean);
  return hydratePostInteractions(posts, currentUserId);
}

export async function fetchUserReplies(profileId) {
  const { data, error } = await supabase
    .from('comments')
    .select(`
      id,
      content,
      created_at,
      likes_count,
      post_id,
      author:profiles!comments_user_id_fkey (
        id,
        username,
        full_name,
        avatar_url
      ),
      post:posts!comments_post_id_fkey (
        id,
        content,
        created_at,
        author:profiles!posts_user_id_fkey (
          id,
          username,
          full_name,
          avatar_url
        )
      )
    `)
    .eq('user_id', profileId)
    .order('created_at', { ascending: false })
    .limit(30);

  if (error) throw error;
  return data || [];
}

export async function fetchBookmarkedPosts(currentUserId) {
  const { data, error } = await supabase
    .from('bookmarks')
    .select(`
      created_at,
      post:posts!bookmarks_post_id_fkey (${POST_SELECT})
    `)
    .eq('user_id', currentUserId)
    .order('created_at', { ascending: false })
    .limit(40);

  if (error) throw error;
  const posts = (data || []).map((row) => row.post).filter(Boolean);
  return hydratePostInteractions(posts, currentUserId);
}

export async function searchPosts(query, currentUserId) {
  const clean = (query || '').trim();
  if (!clean) return [];

  const blockedIds = await getBlockedUserIds(currentUserId);
  const tagCandidate = clean.startsWith('#') ? clean.slice(1).toLowerCase() : null;

  let req = supabase
    .from('posts')
    .select(POST_SELECT)
    .order('created_at', { ascending: false })
    .limit(30);

  if (tagCandidate) {
    req = req.contains('hashtags', [tagCandidate]);
  } else {
    req = req.ilike('content', `%${clean}%`);
  }

  const { data, error } = await req;
  if (error) throw error;

  const visible = (data || []).filter((p) => !blockedIds.has(p.user_id));
  return hydratePostInteractions(visible, currentUserId);
}

export async function getTrendingTopics(limit = 6) {
  const { data, error } = await supabase
    .from('posts')
    .select('hashtags')
    .order('created_at', { ascending: false })
    .limit(120);

  if (error) throw error;

  const counts = new Map();
  for (const row of data || []) {
    for (const tag of row.hashtags || []) {
      counts.set(tag, (counts.get(tag) || 0) + 1);
    }
  }

  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([tag, count]) => ({ tag, count }));
}

export async function getTrendingPosts(currentUserId, limit = 5) {
  const blockedIds = await getBlockedUserIds(currentUserId);
  const { data, error } = await supabase
    .from('posts')
    .select(POST_SELECT)
    .order('likes_count', { ascending: false })
    .order('created_at', { ascending: false })
    .limit(limit + 5);

  if (error) throw error;
  const visible = (data || []).filter((p) => !blockedIds.has(p.user_id)).slice(0, limit);
  return hydratePostInteractions(visible, currentUserId);
}

export async function toggleLikePost(postId, userId, currentlyLiked) {
  if (currentlyLiked) {
    const { error } = await supabase
      .from('likes')
      .delete()
      .eq('user_id', userId)
      .eq('post_id', postId);
    if (error) throw error;
    return false;
  }

  const { error } = await supabase.from('likes').insert({
    user_id: userId,
    post_id: postId,
  });
  if (error && error.code !== '23505') throw error;
  return true;
}

export async function toggleRepost(postId, userId, currentlyReposted) {
  if (currentlyReposted) {
    const { error } = await supabase
      .from('reposts')
      .delete()
      .eq('user_id', userId)
      .eq('post_id', postId);
    if (error) throw error;
    return false;
  }

  const { error } = await supabase.from('reposts').insert({
    user_id: userId,
    post_id: postId,
  });
  if (error && error.code !== '23505') throw error;
  return true;
}

export async function toggleBookmark(postId, userId, currentlyBookmarked) {
  if (currentlyBookmarked) {
    const { error } = await supabase
      .from('bookmarks')
      .delete()
      .eq('user_id', userId)
      .eq('post_id', postId);
    if (error) throw error;
    return false;
  }

  const { error } = await supabase.from('bookmarks').insert({
    user_id: userId,
    post_id: postId,
  });
  if (error && error.code !== '23505') throw error;
  return true;
}

export async function fetchComments(postId, currentUserId) {
  const { data, error } = await supabase
    .from('comments')
    .select(`
      id,
      post_id,
      user_id,
      parent_id,
      content,
      likes_count,
      created_at,
      author:profiles!comments_user_id_fkey (
        id,
        username,
        full_name,
        avatar_url
      )
    `)
    .eq('post_id', postId)
    .order('created_at', { ascending: true });

  if (error) throw error;

  let likedIds = new Set();
  if (currentUserId && data && data.length > 0) {
    const commentIds = data.map((c) => c.id);
    const { data: likeRows } = await supabase
      .from('likes')
      .select('comment_id')
      .eq('user_id', currentUserId)
      .in('comment_id', commentIds);
    likedIds = new Set((likeRows || []).map((r) => r.comment_id));
  }

  const map = new Map();
  const roots = [];

  for (const item of data || []) {
    map.set(item.id, {
      ...item,
      isLiked: likedIds.has(item.id),
      replies: [],
    });
  }

  for (const node of map.values()) {
    if (node.parent_id && map.has(node.parent_id)) {
      map.get(node.parent_id).replies.push(node);
    } else {
      roots.push(node);
    }
  }

  return roots;
}

export async function createComment({ postId, userId, content, parentId = null }) {
  const trimmed = (content || '').trim();
  if (!trimmed) throw new Error('Comment cannot be empty.');
  if (trimmed.length > 500) throw new Error('Comment cannot exceed 500 characters.');

  const { data, error } = await supabase
    .from('comments')
    .insert({
      post_id: postId,
      user_id: userId,
      parent_id: parentId,
      content: trimmed,
    })
    .select(`
      id,
      post_id,
      user_id,
      parent_id,
      content,
      likes_count,
      created_at,
      author:profiles!comments_user_id_fkey (
        id,
        username,
        full_name,
        avatar_url
      )
    `)
    .single();

  if (error) throw error;

  return {
    ...data,
    isLiked: false,
    replies: [],
  };
}

export async function deleteComment(commentId, userId) {
  const { error } = await supabase
    .from('comments')
    .delete()
    .eq('id', commentId)
    .eq('user_id', userId);
  if (error) throw error;
}

export async function toggleLikeComment(commentId, userId, currentlyLiked) {
  if (currentlyLiked) {
    const { error } = await supabase
      .from('likes')
      .delete()
      .eq('user_id', userId)
      .eq('comment_id', commentId);
    if (error) throw error;
    return false;
  }

  const { error } = await supabase.from('likes').insert({
    user_id: userId,
    comment_id: commentId,
  });
  if (error && error.code !== '23505') throw error;
  return true;
}

export async function reportPost({ reporterId, postId, reportedUserId, reason }) {
  const { error } = await supabase.from('reports').insert({
    reporter_id: reporterId,
    post_id: postId,
    reported_user_id: reportedUserId,
    reason,
  });
  if (error) throw error;
}
