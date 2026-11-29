import { useCallback, useState } from 'react';
import { Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useRealtimeNotifications } from '../hooks/useRealtimeNotifications';
import { isSupabaseConfigured } from '../services/supabase';
import Sidebar from './Sidebar';
import BottomNavigation from './BottomNavigation';
import RightSidebar from './RightSidebar';
import Modal from './Modal';
import CreatePost from './CreatePost';

export default function AppLayout() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [createOpen, setCreateOpen] = useState(false);
  const [newlyCreatedPost, setNewlyCreatedPost] = useState(null);

  const handleNewRealtimeNotif = useCallback(
    (notif) => {
      const labelMap = {
        like: 'Someone liked your post',
        comment: 'Someone replied to your post',
        follow: 'Someone followed you',
        mention: 'Someone mentioned you in a thread',
        repost: 'Someone reposted your thread',
      };
      toast.info(labelMap[notif.type] || 'New notification');
    },
    [toast]
  );

  const { unreadCount, setUnreadCount } = useRealtimeNotifications(
    user?.id,
    handleNewRealtimeNotif
  );

  return (
    <div className="min-h-screen bg-white dark:bg-[#0a0a0a] text-neutral-900 dark:text-neutral-100">
      {!isSupabaseConfigured && (
        <div className="bg-amber-500/15 border-b border-amber-500/30 text-amber-700 dark:text-amber-300 text-xs px-4 py-2 text-center font-medium">
          Supabase is not configured yet. Copy <code>.env.example</code> to <code>.env</code> and
          add your <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_ANON_KEY</code>.
        </div>
      )}

      <div className="max-w-7xl mx-auto flex justify-center">
        {/* Left Navigation Sidebar */}
        <Sidebar
          unreadCount={unreadCount}
          onOpenCreatePost={() => setCreateOpen(true)}
        />

        {/* Center Main Content */}
        <main className="flex-1 min-w-0 max-w-2xl border-r thread-border min-h-screen pb-20 md:pb-8">
          <Outlet
            context={{
              unreadCount,
              setUnreadCount,
              openCreatePost: () => setCreateOpen(true),
              newlyCreatedPost,
              clearNewlyCreatedPost: () => setNewlyCreatedPost(null),
            }}
          />
        </main>

        {/* Desktop Right Sidebar */}
        <RightSidebar />
      </div>

      {/* Mobile Bottom Navigation */}
      <BottomNavigation
        unreadCount={unreadCount}
        onOpenCreatePost={() => setCreateOpen(true)}
      />

      {/* Global Create Post Modal */}
      <Modal
        isOpen={createOpen}
        onClose={() => setCreateOpen(false)}
        title="New Thread"
        maxWidth="max-w-xl"
      >
        <CreatePost
          autoFocus
          onCancel={() => setCreateOpen(false)}
          onPostCreated={(created) => {
            setNewlyCreatedPost(created);
            setCreateOpen(false);
          }}
        />
      </Modal>
    </div>
  );
}
