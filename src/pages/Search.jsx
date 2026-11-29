import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search as SearchIcon, X, Hash, Clock, TrendingUp, Flame } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useDebounce } from '../hooks/useDebounce';
import { searchUsers, getSuggestedUsers } from '../services/userService';
import { getTrendingPosts, getTrendingTopics, searchPosts } from '../services/postService';
import Navbar from '../components/Navbar';
import UserCard from '../components/UserCard';
import PostCard from '../components/PostCard';
import { FeedSkeleton, UserRowSkeleton } from '../components/SkeletonLoader';

const RECENT_KEY = 'threadly_recent_searches';

export default function Search() {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialQuery = searchParams.get('q') || '';

  const [query, setQuery] = useState(initialQuery);
  const debouncedQuery = useDebounce(query, 350);
  const [activeTab, setActiveTab] = useState('all'); // 'all' | 'users' | 'posts'

  const [userResults, setUserResults] = useState([]);
  const [postResults, setPostResults] = useState([]);
  const [suggested, setSuggested] = useState([]);
  const [topics, setTopics] = useState([]);
  const [trendingPosts, setTrendingPosts] = useState([]);
  const [loading, setLoading] = useState(false);
  const [discoveryLoading, setDiscoveryLoading] = useState(true);

  const [recentSearches, setRecentSearches] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(RECENT_KEY) || '[]');
    } catch {
      return [];
    }
  });

  useEffect(() => {
    const paramQ = searchParams.get('q') || '';
    if (paramQ !== query) {
      setQuery(paramQ);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  useEffect(() => {
    let mounted = true;
    setDiscoveryLoading(true);
    Promise.all([
      getSuggestedUsers(user?.id, 6).catch(() => []),
      getTrendingTopics(8).catch(() => []),
      getTrendingPosts(user?.id, 4).catch(() => []),
    ]).then(([usersData, topicsData, trendingData]) => {
      if (!mounted) return;
      setSuggested(usersData);
      setTopics(topicsData);
      setTrendingPosts(trendingData);
      setDiscoveryLoading(false);
    });
    return () => {
      mounted = false;
    };
  }, [user?.id]);

  const saveRecentSearch = (term) => {
    const clean = term.trim();
    if (!clean) return;
    setRecentSearches((prev) => {
      const updated = [clean, ...prev.filter((item) => item !== clean)].slice(0, 6);
      localStorage.setItem(RECENT_KEY, JSON.stringify(updated));
      return updated;
    });
  };

  useEffect(() => {
    const clean = debouncedQuery.trim();
    if (!clean) {
      setUserResults([]);
      setPostResults([]);
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);

    Promise.all([
      searchUsers(clean, user?.id).catch(() => []),
      searchPosts(clean, user?.id).catch(() => []),
    ]).then(([users, posts]) => {
      if (cancelled) return;
      setUserResults(users);
      setPostResults(posts);
      setLoading(false);
      saveRecentSearch(clean);
    });

    return () => {
      cancelled = true;
    };
  }, [debouncedQuery, user?.id]);

  const handleClearSearch = () => {
    setQuery('');
    setSearchParams({});
  };

  const removeRecentItem = (item) => {
    setRecentSearches((prev) => {
      const next = prev.filter((x) => x !== item);
      localStorage.setItem(RECENT_KEY, JSON.stringify(next));
      return next;
    });
  };

  const clearAllRecent = () => {
    setRecentSearches([]);
    localStorage.removeItem(RECENT_KEY);
  };

  const hasQuery = query.trim().length > 0;

  return (
    <div>
      <Navbar title="Search" />

      {/* Search Input Bar */}
      <div className="p-4 border-b thread-border sticky top-14 z-10 bg-white/95 dark:bg-[#0a0a0a]/95 backdrop-blur-md">
        <div className="relative flex items-center">
          <SearchIcon className="w-4 h-4 text-neutral-400 absolute left-3.5 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search people, @usernames, or #topics..."
            className="thread-input pl-10 pr-10 rounded-full"
          />
          {query && (
            <button
              type="button"
              onClick={handleClearSearch}
              className="absolute right-3 p-1 rounded-full text-neutral-400 hover:text-neutral-900 dark:hover:text-white"
              aria-label="Clear search"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {hasQuery && (
          <div className="flex items-center gap-2 mt-3">
            {[
              { key: 'all', label: 'All' },
              { key: 'users', label: `People (${userResults.length})` },
              { key: 'posts', label: `Threads (${postResults.length})` },
            ].map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveTab(tab.key)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors ${
                  activeTab === tab.key
                    ? 'bg-neutral-900 text-white dark:bg-white dark:text-black'
                    : 'bg-neutral-100 dark:bg-neutral-900 text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Results View */}
      {hasQuery ? (
        loading ? (
          <FeedSkeleton count={3} />
        ) : (
          <div>
            {(activeTab === 'all' || activeTab === 'users') && userResults.length > 0 && (
              <section className="px-4 py-3 border-b thread-border">
                <h2 className="text-xs font-bold uppercase tracking-wider text-neutral-500 mb-1">
                  People
                </h2>
                <div className="divide-y divide-neutral-100 dark:divide-neutral-800/70">
                  {userResults.map((account) => (
                    <UserCard key={account.id} user={account} />
                  ))}
                </div>
              </section>
            )}

            {(activeTab === 'all' || activeTab === 'posts') && postResults.length > 0 && (
              <section>
                <div className="px-4 py-2.5 border-b thread-border">
                  <h2 className="text-xs font-bold uppercase tracking-wider text-neutral-500">
                    Threads
                  </h2>
                </div>
                {postResults.map((post) => (
                  <PostCard
                    key={post.id}
                    post={post}
                    onDelete={(id) => setPostResults((prev) => prev.filter((p) => p.id !== id))}
                  />
                ))}
              </section>
            )}

            {((activeTab === 'all' && userResults.length === 0 && postResults.length === 0) ||
              (activeTab === 'users' && userResults.length === 0) ||
              (activeTab === 'posts' && postResults.length === 0)) && (
              <div className="p-10 text-center">
                <p className="text-sm font-semibold text-neutral-900 dark:text-white">
                  No results for &ldquo;{query}&rdquo;
                </p>
                <p className="text-xs text-neutral-500 mt-1">
                  Try searching another username, keyword, or hashtag.
                </p>
              </div>
            )}
          </div>
        )
      ) : (
        /* Discovery View */
        <div className="divide-y thread-border">
          {/* Recent Searches */}
          {recentSearches.length > 0 && (
            <section className="p-4">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <Clock className="w-4 h-4 text-neutral-500" />
                  <h2 className="text-sm font-bold">Recent searches</h2>
                </div>
                <button
                  type="button"
                  onClick={clearAllRecent}
                  className="text-xs text-neutral-500 hover:text-neutral-900 dark:hover:text-white"
                >
                  Clear all
                </button>
              </div>
              <div className="flex flex-wrap gap-2">
                {recentSearches.map((item) => (
                  <div
                    key={item}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-neutral-100 dark:bg-neutral-900 text-xs font-medium"
                  >
                    <button
                      type="button"
                      onClick={() => setQuery(item)}
                      className="hover:underline"
                    >
                      {item}
                    </button>
                    <button
                      type="button"
                      onClick={() => removeRecentItem(item)}
                      className="text-neutral-400 hover:text-neutral-900 dark:hover:text-white"
                      aria-label={`Remove ${item}`}
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Trending Topics */}
          <section className="p-4">
            <div className="flex items-center gap-2 mb-3">
              <TrendingUp className="w-4 h-4 text-neutral-500" />
              <h2 className="text-sm font-bold">Trending topics</h2>
            </div>

            {discoveryLoading ? (
              <div className="flex flex-wrap gap-2 animate-pulse">
                {[1, 2, 3, 4].map((i) => (
                  <div key={i} className="h-8 w-24 bg-neutral-100 dark:bg-neutral-800 rounded-full" />
                ))}
              </div>
            ) : topics.length === 0 ? (
              <p className="text-xs text-neutral-500">No trending hashtags yet.</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {topics.map((topic) => (
                  <button
                    key={topic.tag}
                    type="button"
                    onClick={() => setQuery(`#${topic.tag}`)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border thread-border hover:bg-neutral-100 dark:hover:bg-neutral-900 transition-colors text-xs font-semibold"
                  >
                    <Hash className="w-3.5 h-3.5 text-neutral-500" />
                    <span>{topic.tag}</span>
                    <span className="text-neutral-400 font-normal">&middot; {topic.count}</span>
                  </button>
                ))}
              </div>
            )}
          </section>

          {/* Suggested Accounts */}
          <section className="p-4">
            <h2 className="text-sm font-bold mb-2">Suggested accounts</h2>
            {discoveryLoading ? (
              <div>
                <UserRowSkeleton />
                <UserRowSkeleton />
                <UserRowSkeleton />
              </div>
            ) : suggested.length === 0 ? (
              <p className="text-xs text-neutral-500">You&apos;re following everyone!</p>
            ) : (
              <div className="divide-y divide-neutral-100 dark:divide-neutral-800/70">
                {suggested.map((account) => (
                  <UserCard key={account.id} user={account} />
                ))}
              </div>
            )}
          </section>

          {/* Trending Posts */}
          <section>
            <div className="px-4 py-3 flex items-center gap-2 border-b thread-border">
              <Flame className="w-4 h-4 text-neutral-500" />
              <h2 className="text-sm font-bold">Trending threads</h2>
            </div>
            {discoveryLoading ? (
              <FeedSkeleton count={2} />
            ) : trendingPosts.length === 0 ? (
              <p className="p-4 text-xs text-neutral-500">No trending threads yet.</p>
            ) : (
              trendingPosts.map((post) => <PostCard key={post.id} post={post} />)
            )}
          </section>
        </div>
      )}
    </div>
  );
}
