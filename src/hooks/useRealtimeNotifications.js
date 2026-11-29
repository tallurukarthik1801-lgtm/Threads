import { useEffect, useState } from 'react';
import { supabase, isSupabaseConfigured } from '../services/supabase';
import { fetchUnreadNotificationCount } from '../services/notificationService';

export function useRealtimeNotifications(userId, onNewNotification) {
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    if (!userId || !isSupabaseConfigured) {
      setUnreadCount(0);
      return;
    }

    fetchUnreadNotificationCount(userId).then(setUnreadCount);

    const channel = supabase
      .channel(`notifications:${userId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'notifications',
          filter: `recipient_id=eq.${userId}`,
        },
        (payload) => {
          setUnreadCount((c) => c + 1);
          if (onNewNotification) {
            onNewNotification(payload.new);
          }
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'notifications',
          filter: `recipient_id=eq.${userId}`,
        },
        () => {
          fetchUnreadNotificationCount(userId).then(setUnreadCount);
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [userId, onNewNotification]);

  return { unreadCount, setUnreadCount };
}
