import { useCallback, useEffect, useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { RefreshCw, Users } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { fetchFeed } from '../services/postService';
import { getSuggestedUsers } from '../services/userService';
import { useInfiniteScroll } from '../hooks/useInfiniteScroll';
import Navbar from '../components/Navbar';
import CreatePost from '../components/CreatePost';
import PostCard from '../components/PostCard';
import UserCard from '../components/UserCard';
import { FeedSkeleton, Spinner } from '../components/SkeletonLoader';

const PAGE_SIZE = 12;

export default function Home() {
  const { user } = useAuth();
  const { toast } = useToast();
  const outletCtx = useOutletContext() || {};
  const { newlyCreatedPost, clearNewlyCreatedPost } = outletCtx;

  const [activeTab, setActiveTab] = useState('for_you');
  const [posts, setPosts] = useState([]);
  const [suggested, setSuggested] = useState([]);
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(true);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);

  const loadInitialFeed = useCallback(
    async (tab) => {
      setLoading(true);
      setPage(0);
      try {
        const { posts: fetched, hasMore: more } = await fetchFeed({
          tab,
          userId: user?.id,
          page: 0,
          pageSize: PAGE_SIZE,
        });
        setPosts(fetched);
        setHasMore(more);

        if (tab === 'following' && fetched.length === 0) {
          const recs = await getSuggestedUsers(user?.id, 5).catch(() => []);
          setSuggested(recs);
        }
      } catch (err) {
        toast.error(err.message || 'Could not load feed.');
      } finally {
        setLoading(false);
      }
    },
    [user?.id, toast]
  );

  useEffect(() => {
    loadInitialFeed(activeTab);
  }, [activeTab, loadInitialFeed]);

  // Prepend posts created from the global sidebar/modal
  useEffect(() => {
    if (newlyCreatedPost) {
      setPosts((prev) => [newlyCreatedPost, ...prev.filter((p) => p.id !== newlyCreatedPost.id)]);
      if (clearNewlyCreatedPost) clearNewlyCreatedPost();
    }
  }, [newlyCreatedPost, clearNewlyCreatedPost]);

  const loadMore = useCallback(async () => {
    if (loadingMore || !hasMore) return;
    const nextPage = page + 1;
    setLoadingMore(true);
    try {
      const { posts: nextPosts, hasMore: more } = await fetchFeed({
        tab: activeTab,
        userId: user?.id,
        page: nextPage,
        pageSize: PAGE_SIZE,
      });
      setPosts((prev) => {
        const seen = new Set(prev.map((p) => p.id));
        return [...prev, ...nextPosts.filter((p) => !seen.has(p.id))];
      });
      setPage(nextPage);
      setHasMore(more);
    } catch (err) {
      toast.error(err.message || 'Failed to load more posts.');
    } finally {
      setLoadingMore(false);
    }
  }, [activeTab, hasMore, loadingMore, page, toast, user?.id]);

  const sentinelRef = useInfiniteScroll({
    hasMore,
    loading: loading || loadingMore,
    onLoadMore: loadMore,
  });

  const handlePostCreated = (created) => {
    setPosts((prev) => [created, ...prev]);
  };

  const handlePostDelete = (postId) => {
    setPosts((prev) => prev.filter((p) => p.id !== postId));
  };

  const handleBlockUser = (blockedUserId) => {
    setPosts((prev) => prev.filter((p) => p.user_id !== blockedUserId));
  };

  return (
    <div>
      <Navbar
        title="Home"
        rightContent={
          <button
            type="button"
            onClick={() => loadInitialFeed(activeTab)}
            className="p-2 rounded-full text-neutral-500 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-neutral-900 transition-colors"
            title="Refresh feed"
            aria-label="Refresh feed"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        }
      />

      {/* Feed Tabs: For You / Following */}
      <div className="grid grid-cols-2 border-b thread-border sticky top-14 z-10 bg-white/95 dark:bg-[#0a0a0a]/95 backdrop-blur-md">
        {[
          { key: 'for_you', label: 'For You' },
          { key: 'following', label: 'Following' },
        ].map((tab) => {
          const active = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key)}
              className={`relative py-3.5 text-sm font-semibold transition-colors ${
                active
                  ? 'text-neutral-900 dark:text-white'
                  : 'text-neutral-400 dark:text-neutral-500 hover:text-neutral-700 dark:hover:text-neutral-300'
              }`}
            >
              {tab.label}
              {active && (
                <span className="absolute bottom-0 left-1/2 -translate-x-1/2 w-16 h-0.5 rounded-full bg-neutral-900 dark:bg-white" />
              )}
            </button>
          );
        })}
      </div>

      {/* Inline Post Composer */}
      {user && (
        <div className="border-b thread-border">
          <CreatePost compact onPostCreated={handlePostCreated} placeholder="Start a thread..." />
        </div>
      )}

      {/* Feed Posts */}
      {loading ? (
        <FeedSkeleton count={5} />
      ) : posts.length === 0 ? (
        <div className="p-8 text-center space-y-5">
          <div className="w-12 h-12 rounded-2xl bg-neutral-100 dark:bg-neutral-900 flex items-center justify-center mx-auto">
            <Users className="w-6 h-6 text-neutral-500" />
          </div>
          <div className="space-y-1.5">
            <h3 className="text-base font-bold text-neutral-900 dark:text-white">
              {activeTab === 'following' ? 'Your Following feed is quiet' : 'No threads yet'}
            </h3>
            <p className="text-sm text-neutral-500 max-w-sm mx-auto">
              {activeTab === 'following'
                ? 'Follow people on THREADLY to see their latest posts and photos here.'
                : 'Be the first to share a thought, photo, or conversation starter.'}
            </p>
          </div>

          {activeTab === 'following' && suggested.length > 0 && (
            <div className="thread-card p-4 text-left max-w-md mx-auto mt-6">
              <div className="flex items-center justify-between mb-2">
                <h4 className="text-sm font-bold">Recommended accounts</h4>
                <Link to="/search" className="text-xs text-neutral-500 hover:underline">
                  Explore
                </Link>
              </div>
              <div className="divide-y divide-neutral-100 dark:divide-neutral-800/70">
                {suggested.map((account) => (
                  <UserCard key={account.id} user={account} />
                ))}
              </div>
            </div>
          )}
        </div>
      ) : (
        <>
          <div>
            {posts.map((post) => (
              <PostCard
                key={post.id}
                post={post}
                onDelete={handlePostDelete}
                onBlockUser={handleBlockUser}
              />
            ))}
          </div>

          {/* Infinite Scroll Sentinel */}
          <div ref={sentinelRef} className="py-6 flex justify-center">
            {loadingMore ? (
              <Spinner size="sm" />
            ) : !hasMore ? (
              <p className="text-xs text-neutral-400 dark:text-neutral-600">
                You&apos;re all caught up
              </p>
            ) : null}
          </div>
        </>
      )}
    </div>
  );
}
