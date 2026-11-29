import { supabase } from './supabase';

export async function fetchNotifications(userId, limit = 50) {
  const { data, error } = await supabase
    .from('notifications')
    .select(`
      id,
      type,
      post_id,
      comment_id,
      is_read,
      created_at,
      actor:profiles!notifications_actor_id_fkey (
        id,
        username,
        full_name,
        avatar_url
      ),
      post:posts!notifications_post_id_fkey (
        id,
        content,
        image_url
      )
    `)
    .eq('recipient_id', userId)
    .order('created_at', { ascending: false })
    .limit(limit);

  if (error) throw error;
  return data || [];
}

export async function fetchUnreadNotificationCount(userId) {
  if (!userId) return 0;
  const { count, error } = await supabase
    .from('notifications')
    .select('id', { count: 'exact', head: true })
    .eq('recipient_id', userId)
    .eq('is_read', false);

  if (error) return 0;
  return count || 0;
}

export async function markNotificationRead(notificationId, userId) {
  const { error } = await supabase
    .from('notifications')
    .update({ is_read: true })
    .eq('id', notificationId)
    .eq('recipient_id', userId);
  if (error) throw error;
}

export async function markAllNotificationsRead(userId) {
  const { error } = await supabase
    .from('notifications')
    .update({ is_read: true })
    .eq('recipient_id', userId)
    .eq('is_read', false);
  if (error) throw error;
}
