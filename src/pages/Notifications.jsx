import { useCallback, useEffect, useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import {
  Heart,
  MessageCircle,
  UserPlus,
  AtSign,
  Repeat2,
  CheckCheck,
  Bell,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  fetchNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '../services/notificationService';
import { supabase } from '../services/supabase';
import { formatRelativeTime } from '../utils/formatters';
import Navbar from '../components/Navbar';
import Avatar from '../components/Avatar';
import { UserRowSkeleton } from '../components/SkeletonLoader';

const TYPE_META = {
  like: { icon: Heart, label: 'liked your thread', color: 'text-red-500' },
  comment: { icon: MessageCircle, label: 'replied to your thread', color: 'text-neutral-900 dark:text-white' },
  follow: { icon: UserPlus, label: 'started following you', color: 'text-neutral-900 dark:text-white' },
  mention: { icon: AtSign, label: 'mentioned you in a thread', color: 'text-neutral-900 dark:text-white' },
  repost: { icon: Repeat2, label: 'reposted your thread', color: 'text-emerald-500' },
};

export default function Notifications() {
  const { user } = useAuth();
  const { toast } = useToast();
  const { setUnreadCount } = useOutletContext() || {};

  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all'); // 'all' | 'unread'

  const loadNotifications = useCallback(async () => {
    if (!user) return;
    try {
      const data = await fetchNotifications(user.id);
      setNotifications(data);
      const unread = data.filter((n) => !n.is_read).length;
      if (setUnreadCount) setUnreadCount(unread);
    } catch (err) {
      toast.error(err.message || 'Could not load notifications.');
    } finally {
      setLoading(false);
    }
  }, [user, toast, setUnreadCount]);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  // Real-time refresh when new notification arrives
  useEffect(() => {
    if (!user) return;
    const channel = supabase
      .channel(`notif-page:${user.id}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'notifications',
          filter: `recipient_id=eq.${user.id}`,
        },
        () => {
          loadNotifications();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user, loadNotifications]);

  const handleMarkAllRead = async () => {
    if (!user) return;
    try {
      await markAllNotificationsRead(user.id);
      setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
      if (setUnreadCount) setUnreadCount(0);
      toast.success('All notifications marked as read');
    } catch (err) {
      toast.error(err.message || 'Could not mark notifications read.');
    }
  };

  const handleOpenNotification = async (notif) => {
    if (!notif.is_read && user) {
      setNotifications((prev) =>
        prev.map((n) => (n.id === notif.id ? { ...n, is_read: true } : n))
      );
      if (setUnreadCount) setUnreadCount((c) => Math.max(0, c - 1));
      markNotificationRead(notif.id, user.id).catch(() => {});
    }
  };

  const displayed =
    filter === 'unread' ? notifications.filter((n) => !n.is_read) : notifications;

  const hasUnread = notifications.some((n) => !n.is_read);

  return (
    <div>
      <Navbar
        title="Notifications"
        rightContent={
          hasUnread && (
            <button
              type="button"
              onClick={handleMarkAllRead}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold bg-neutral-100 dark:bg-neutral-900 hover:bg-neutral-200 dark:hover:bg-neutral-800 transition-colors"
            >
              <CheckCheck className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Mark all read</span>
            </button>
          )
        }
      />

      {/* Filter Pills */}
      <div className="flex items-center gap-2 px-4 py-3 border-b thread-border">
        {[
          { key: 'all', label: 'All' },
          { key: 'unread', label: 'Unread' },
        ].map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setFilter(tab.key)}
            className={`px-4 py-1.5 rounded-full text-xs font-semibold transition-colors ${
              filter === tab.key
                ? 'bg-neutral-900 text-white dark:bg-white dark:text-black'
                : 'bg-neutral-100 dark:bg-neutral-900 text-neutral-600 dark:text-neutral-400'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="p-4 space-y-2">
          <UserRowSkeleton />
          <UserRowSkeleton />
          <UserRowSkeleton />
          <UserRowSkeleton />
        </div>
      ) : displayed.length === 0 ? (
        <div className="p-12 text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-neutral-100 dark:bg-neutral-900 flex items-center justify-center mx-auto">
            <Bell className="w-6 h-6 text-neutral-500" />
          </div>
          <p className="text-sm font-semibold">
            {filter === 'unread' ? 'No unread notifications' : 'No activity yet'}
          </p>
          <p className="text-xs text-neutral-500">
            Likes, replies, mentions, reposts, and new followers will appear here in real time.
          </p>
        </div>
      ) : (
        <div className="divide-y thread-border">
          {displayed.map((notif) => {
            const meta = TYPE_META[notif.type] || TYPE_META.like;
            const Icon = meta.icon;
            const targetLink =
              notif.type === 'follow'
                ? `/profile/${notif.actor?.username}`
                : notif.post_id
                  ? `/post/${notif.post_id}`
                  : `/profile/${notif.actor?.username}`;

            return (
              <Link
                key={notif.id}
                to={targetLink}
                onClick={() => handleOpenNotification(notif)}
                className={`flex items-start gap-3.5 p-4 hover:bg-neutral-50 dark:hover:bg-neutral-900/50 transition-colors ${
                  !notif.is_read ? 'bg-neutral-50/90 dark:bg-neutral-900/35' : ''
                }`}
              >
                <div className="relative shrink-0">
                  <Avatar
                    src={notif.actor?.avatar_url}
                    name={notif.actor?.full_name}
                    username={notif.actor?.username}
                    size="md"
                  />
                  <span className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-white dark:bg-[#0a0a0a] border thread-border flex items-center justify-center">
                    <Icon className={`w-3 h-3 ${meta.color}`} />
                  </span>
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm text-neutral-800 dark:text-neutral-200">
                      <span className="font-semibold text-neutral-900 dark:text-white">
                        @{notif.actor?.username}
                      </span>{' '}
                      {meta.label}
                    </p>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-xs text-neutral-400">
                        {formatRelativeTime(notif.created_at)}
                      </span>
                      {!notif.is_read && (
                        <span className="w-2 h-2 rounded-full bg-neutral-900 dark:bg-white" />
                      )}
                    </div>
                  </div>

                  {notif.post?.content && (
                    <p className="text-xs text-neutral-500 mt-1 line-clamp-2">
                      &ldquo;{notif.post.content}&rdquo;
                    </p>
                  )}
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
