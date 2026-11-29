import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Hash, TrendingUp, ArrowUpRight } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { getSuggestedUsers } from '../services/userService';
import { getTrendingTopics } from '../services/postService';
import UserCard from './UserCard';
import { UserRowSkeleton } from './SkeletonLoader';

export default function RightSidebar() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [suggested, setSuggested] = useState([]);
  const [topics, setTopics] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    setLoading(true);
    Promise.all([
      getSuggestedUsers(user?.id, 4).catch(() => []),
      getTrendingTopics(5).catch(() => []),
    ]).then(([usersData, topicsData]) => {
      if (!mounted) return;
      setSuggested(usersData);
      setTopics(topicsData);
      setLoading(false);
    });
    return () => {
      mounted = false;
    };
  }, [user?.id]);

  return (
    <aside className="hidden lg:block w-80 shrink-0 sticky top-0 h-screen overflow-y-auto px-5 py-6 space-y-6">
      {/* Suggested Accounts */}
      <section className="thread-card p-4">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-bold text-neutral-900 dark:text-white">
            Suggested for you
          </h2>
          <Link
            to="/search"
            className="text-xs font-medium text-neutral-500 hover:text-neutral-900 dark:hover:text-white transition-colors"
          >
            See all
          </Link>
        </div>

        {loading ? (
          <div className="space-y-1">
            <UserRowSkeleton />
            <UserRowSkeleton />
            <UserRowSkeleton />
          </div>
        ) : suggested.length === 0 ? (
          <p className="text-xs text-neutral-500 py-3">
            No suggestions right now. Invite friends to join THREADLY!
          </p>
        ) : (
          <div className="divide-y divide-neutral-100 dark:divide-neutral-800/70">
            {suggested.map((account) => (
              <UserCard key={account.id} user={account} compact />
            ))}
          </div>
        )}
      </section>

      {/* Trending Topics */}
      <section className="thread-card p-4">
        <div className="flex items-center gap-2 mb-3">
          <TrendingUp className="w-4 h-4 text-neutral-500" />
          <h2 className="text-sm font-bold text-neutral-900 dark:text-white">
            Trending topics
          </h2>
        </div>

        {loading ? (
          <div className="space-y-3 animate-pulse">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-9 bg-neutral-100 dark:bg-neutral-800 rounded-xl" />
            ))}
          </div>
        ) : topics.length === 0 ? (
          <p className="text-xs text-neutral-500 py-2">
            Use #hashtags in your threads to start a trend.
          </p>
        ) : (
          <div className="space-y-1">
            {topics.map((topic) => (
              <button
                key={topic.tag}
                type="button"
                onClick={() => navigate(`/search?q=${encodeURIComponent('#' + topic.tag)}`)}
                className="w-full flex items-center justify-between px-2.5 py-2 rounded-xl hover:bg-neutral-100 dark:hover:bg-neutral-900 transition-colors text-left group"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-7 h-7 rounded-lg bg-neutral-100 dark:bg-neutral-800 flex items-center justify-center shrink-0">
                    <Hash className="w-3.5 h-3.5 text-neutral-500" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-neutral-900 dark:text-white truncate">
                      #{topic.tag}
                    </p>
                    <p className="text-xs text-neutral-500">
                      {topic.count} {topic.count === 1 ? 'thread' : 'threads'}
                    </p>
                  </div>
                </div>
                <ArrowUpRight className="w-4 h-4 text-neutral-400 opacity-0 group-hover:opacity-100 transition-opacity" />
              </button>
            ))}
          </div>
        )}
      </section>

      <footer className="px-2 text-[11px] text-neutral-500 leading-relaxed">
        <p>THREADLY &copy; {new Date().getFullYear()} &middot; Minimal conversations</p>
      </footer>
    </aside>
  );
}
