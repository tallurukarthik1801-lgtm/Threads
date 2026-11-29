import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  Calendar,
  Share2,
  MessageCircle,
  Edit3,
  Camera,
  Link as LinkIcon,
  Lock,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  fetchFollowList,
  fetchProfileByUsername,
  toggleFollowUser,
  updateProfile,
  uploadAvatar,
} from '../services/userService';
import {
  fetchBookmarkedPosts,
  fetchUserMediaPosts,
  fetchUserPosts,
  fetchUserReplies,
  fetchUserReposts,
} from '../services/postService';
import { formatCount, formatJoinDate, formatRelativeTime } from '../utils/formatters';
import Navbar from '../components/Navbar';
import Avatar from '../components/Avatar';
import PostCard from '../components/PostCard';
import UserCard from '../components/UserCard';
import Modal from '../components/Modal';
import { FeedSkeleton, Spinner } from '../components/SkeletonLoader';

export default function Profile() {
  const { username } = useParams();
  const navigate = useNavigate();
  const { user, profile: myProfile, refreshProfile } = useAuth();
  const { toast } = useToast();

  const targetUsername = username || myProfile?.username;

  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('posts'); // posts | replies | reposts | media | saved
  const [tabItems, setTabItems] = useState([]);
  const [tabLoading, setTabLoading] = useState(true);
  const [followBusy, setFollowBusy] = useState(false);

  // Edit profile modal
  const [editOpen, setEditOpen] = useState(false);
  const [editForm, setEditForm] = useState({
    full_name: '',
    username: '',
    bio: '',
    website: '',
  });
  const [avatarFile, setAvatarFile] = useState(null);
  const [avatarPreview, setAvatarPreview] = useState(null);
  const [savingEdit, setSavingEdit] = useState(false);
  const avatarInputRef = useRef(null);

  // Followers / Following modal
  const [followModalType, setFollowModalType] = useState(null); // 'followers' | 'following' | null
  const [followList, setFollowList] = useState([]);
  const [followListLoading, setFollowListLoading] = useState(false);

  const isOwnProfile = Boolean(user && profile && user.id === profile.id);

  const loadProfile = useCallback(async () => {
    if (!targetUsername) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const data = await fetchProfileByUsername(targetUsername, user?.id);
      setProfile(data);
      setEditForm({
        full_name: data.full_name || '',
        username: data.username || '',
        bio: data.bio || '',
        website: data.website || '',
      });
    } catch {
      setProfile(null);
    } finally {
      setLoading(false);
    }
  }, [targetUsername, user?.id]);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  const loadTabContent = useCallback(async () => {
    if (!profile) return;
    setTabLoading(true);
    try {
      if (activeTab === 'posts') {
        const { posts } = await fetchUserPosts(profile.id, user?.id);
        setTabItems(posts);
      } else if (activeTab === 'replies') {
        const replies = await fetchUserReplies(profile.id);
        setTabItems(replies);
      } else if (activeTab === 'reposts') {
        const reposts = await fetchUserReposts(profile.id, user?.id);
        setTabItems(reposts);
      } else if (activeTab === 'media') {
        const media = await fetchUserMediaPosts(profile.id, user?.id);
        setTabItems(media);
      } else if (activeTab === 'saved' && isOwnProfile) {
        const saved = await fetchBookmarkedPosts(user.id);
        setTabItems(saved);
      }
    } catch (err) {
      toast.error(err.message || 'Could not load profile content.');
    } finally {
      setTabLoading(false);
    }
  }, [profile, activeTab, user?.id, isOwnProfile, toast]);

  useEffect(() => {
    loadTabContent();
  }, [loadTabContent]);

  const handleToggleFollow = async () => {
    if (!user || !profile || followBusy) return;
    const prevFollowing = profile.isFollowing;
    const prevCount = profile.followers_count || 0;

    setFollowBusy(true);
    setProfile((prev) => ({
      ...prev,
      isFollowing: !prevFollowing,
      followers_count: prevFollowing ? Math.max(0, prevCount - 1) : prevCount + 1,
    }));

    try {
      await toggleFollowUser(profile.id, user.id, prevFollowing);
    } catch (err) {
      setProfile((prev) => ({
        ...prev,
        isFollowing: prevFollowing,
        followers_count: prevCount,
      }));
      toast.error(err.message || 'Failed to update follow status.');
    } finally {
      setFollowBusy(false);
    }
  };

  const handleShareProfile = async () => {
    const url = `${window.location.origin}/profile/${profile.username}`;
    try {
      if (navigator.share) {
        await navigator.share({
          title: `${profile.full_name || profile.username} (@${profile.username}) on THREADLY`,
          url,
        });
        return;
      }
    } catch {
      // Fallback
    }
    try {
      await navigator.clipboard.writeText(url);
      toast.success('Profile link copied');
    } catch {
      toast.error('Failed to copy profile link');
    }
  };

  const openFollowModal = async (type) => {
    if (!profile) return;
    setFollowModalType(type);
    setFollowListLoading(true);
    try {
      const users = await fetchFollowList(profile.id, type, user?.id);
      setFollowList(users);
    } catch (err) {
      toast.error(err.message || 'Could not load users.');
    } finally {
      setFollowListLoading(false);
    }
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    if (!user || savingEdit) return;
    setSavingEdit(true);

    try {
      let avatarUrl = profile.avatar_url;
      if (avatarFile) {
        avatarUrl = await uploadAvatar(avatarFile, user.id);
      }

      const updated = await updateProfile(user.id, {
        full_name: editForm.full_name.trim(),
        username: editForm.username.trim().toLowerCase(),
        bio: editForm.bio.trim(),
        website: editForm.website.trim(),
        avatar_url: avatarUrl,
      });

      setProfile((prev) => ({ ...prev, ...updated }));
      await refreshProfile();
      setEditOpen(false);
      setAvatarFile(null);
      setAvatarPreview(null);
      toast.success('Profile updated');

      if (updated.username !== targetUsername) {
        navigate(`/profile/${updated.username}`, { replace: true });
      }
    } catch (err) {
      toast.error(err.message || 'Could not update profile.');
    } finally {
      setSavingEdit(false);
    }
  };

  if (loading) {
    return (
      <div>
        <Navbar title="Profile" showBack />
        <div className="p-12 flex justify-center">
          <Spinner size="md" />
        </div>
      </div>
    );
  }

  if (!profile) {
    return (
      <div>
        <Navbar title="Profile" showBack />
        <div className="p-12 text-center space-y-2">
          <p className="text-base font-bold">User not found</p>
          <p className="text-xs text-neutral-500">
            The account @{targetUsername} does not exist.
          </p>
        </div>
      </div>
    );
  }

  const tabs = [
    { key: 'posts', label: 'Posts' },
    { key: 'replies', label: 'Replies' },
    { key: 'reposts', label: 'Reposts' },
    { key: 'media', label: 'Media' },
    ...(isOwnProfile ? [{ key: 'saved', label: 'Saved' }] : []),
  ];

  return (
    <div>
      <Navbar title={`@${profile.username}`} showBack={Boolean(username)} />

      {/* Profile Header */}
      <section className="p-5 space-y-4 border-b thread-border">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="text-xl font-extrabold tracking-tight text-neutral-900 dark:text-white truncate">
                {profile.full_name || profile.username}
              </h2>
              {profile.is_private && <Lock className="w-4 h-4 text-neutral-500 shrink-0" />}
            </div>
            <p className="text-sm text-neutral-500">@{profile.username}</p>
          </div>

          <Avatar
            src={profile.avatar_url}
            name={profile.full_name}
            username={profile.username}
            size="xl"
          />
        </div>

        {profile.bio && (
          <p className="text-sm text-neutral-800 dark:text-neutral-200 whitespace-pre-wrap leading-relaxed">
            {profile.bio}
          </p>
        )}

        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-neutral-500">
          {profile.website && (
            <a
              href={
                profile.website.startsWith('http')
                  ? profile.website
                  : `https://${profile.website}`
              }
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 hover:underline text-neutral-700 dark:text-neutral-300"
            >
              <LinkIcon className="w-3.5 h-3.5" />
              <span>{profile.website.replace(/^https?:\/\//, '')}</span>
            </a>
          )}
          <span className="inline-flex items-center gap-1">
            <Calendar className="w-3.5 h-3.5" />
            <span>Joined {formatJoinDate(profile.created_at)}</span>
          </span>
        </div>

        {/* Stats */}
        <div className="flex items-center gap-5 text-sm pt-1">
          <button
            type="button"
            onClick={() => openFollowModal('followers')}
            className="hover:underline"
          >
            <span className="font-bold text-neutral-900 dark:text-white">
              {formatCount(profile.followers_count)}
            </span>{' '}
            <span className="text-neutral-500">followers</span>
          </button>
          <button
            type="button"
            onClick={() => openFollowModal('following')}
            className="hover:underline"
          >
            <span className="font-bold text-neutral-900 dark:text-white">
              {formatCount(profile.following_count)}
            </span>{' '}
            <span className="text-neutral-500">following</span>
          </button>
          <span>
            <span className="font-bold text-neutral-900 dark:text-white">
              {formatCount(profile.posts_count)}
            </span>{' '}
            <span className="text-neutral-500">posts</span>
          </span>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-2 pt-1">
          {isOwnProfile ? (
            <button
              type="button"
              onClick={() => {
                setAvatarPreview(profile.avatar_url);
                setEditOpen(true);
              }}
              className="thread-btn-secondary flex-1 py-2"
            >
              <Edit3 className="w-4 h-4" />
              <span>Edit profile</span>
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={handleToggleFollow}
                disabled={followBusy}
                className={`flex-1 py-2 rounded-full text-sm font-semibold transition-all ${
                  profile.isFollowing
                    ? 'thread-btn-secondary'
                    : 'thread-btn-primary'
                }`}
              >
                {profile.isFollowing ? 'Following' : 'Follow'}
              </button>
              <button
                type="button"
                onClick={() => navigate(`/messages?to=${profile.id}`)}
                className="thread-btn-secondary py-2 px-4"
              >
                <MessageCircle className="w-4 h-4" />
                <span>Message</span>
              </button>
            </>
          )}

          <button
            type="button"
            onClick={handleShareProfile}
            className="thread-btn-secondary p-2.5"
            title="Share profile"
            aria-label="Share profile"
          >
            <Share2 className="w-4 h-4" />
          </button>
        </div>
      </section>

      {/* Profile Tabs */}
      <div className="flex border-b thread-border overflow-x-auto">
        {tabs.map((tab) => {
          const active = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key)}
              className={`relative flex-1 min-w-[75px] py-3.5 text-sm font-semibold transition-colors ${
                active
                  ? 'text-neutral-900 dark:text-white'
                  : 'text-neutral-400 dark:text-neutral-500 hover:text-neutral-700 dark:hover:text-neutral-300'
              }`}
            >
              {tab.label}
              {active && (
                <span className="absolute bottom-0 left-1/2 -translate-x-1/2 w-12 h-0.5 rounded-full bg-neutral-900 dark:bg-white" />
              )}
            </button>
          );
        })}
      </div>

      {/* Tab Content */}
      {tabLoading ? (
        <FeedSkeleton count={3} />
      ) : tabItems.length === 0 ? (
        <div className="p-12 text-center">
          <p className="text-sm font-semibold">Nothing here yet</p>
          <p className="text-xs text-neutral-500 mt-1">
            {activeTab === 'posts' && 'No threads posted yet.'}
            {activeTab === 'replies' && 'No replies posted yet.'}
            {activeTab === 'reposts' && 'No reposts yet.'}
            {activeTab === 'media' && 'No image posts shared yet.'}
            {activeTab === 'saved' && 'Your bookmarked threads will appear here.'}
          </p>
        </div>
      ) : activeTab === 'replies' ? (
        <div className="divide-y thread-border">
          {tabItems.map((reply) => (
            <Link
              key={reply.id}
              to={`/post/${reply.post_id}`}
              className="block p-4 hover:bg-neutral-50 dark:hover:bg-neutral-900/40 transition-colors"
            >
              {reply.post && (
                <p className="text-xs text-neutral-500 mb-1.5 line-clamp-1">
                  Replying to @{reply.post.author?.username}: &ldquo;{reply.post.content}&rdquo;
                </p>
              )}
              <div className="flex items-start gap-3">
                <Avatar
                  src={reply.author?.avatar_url}
                  name={reply.author?.full_name}
                  username={reply.author?.username}
                  size="sm"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold">@{reply.author?.username}</span>
                    <span className="text-xs text-neutral-400">
                      {formatRelativeTime(reply.created_at)}
                    </span>
                  </div>
                  <p className="text-sm text-neutral-800 dark:text-neutral-200 mt-0.5">
                    {reply.content}
                  </p>
                </div>
              </div>
            </Link>
          ))}
        </div>
      ) : activeTab === 'media' ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-1 p-1">
          {tabItems.map((post) => (
            <Link
              key={post.id}
              to={`/post/${post.id}`}
              className="aspect-square overflow-hidden bg-neutral-100 dark:bg-neutral-900 rounded-lg group"
            >
              <img
                src={post.image_url}
                alt={post.content || 'Media post'}
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
              />
            </Link>
          ))}
        </div>
      ) : (
        <div>
          {tabItems.map((post) => (
            <PostCard
              key={post.id}
              post={post}
              onDelete={(id) => setTabItems((prev) => prev.filter((p) => p.id !== id))}
            />
          ))}
        </div>
      )}

      {/* Edit Profile Modal */}
      <Modal
        isOpen={editOpen}
        onClose={() => setEditOpen(false)}
        title="Edit profile"
        maxWidth="max-w-md"
      >
        <form onSubmit={handleSaveProfile} className="p-5 space-y-4">
          <div className="flex items-center gap-4">
            <div className="relative">
              <Avatar
                src={avatarPreview || profile.avatar_url}
                name={editForm.full_name}
                username={editForm.username}
                size="lg"
              />
              <button
                type="button"
                onClick={() => avatarInputRef.current?.click()}
                className="absolute -bottom-1 -right-1 p-1.5 rounded-full bg-neutral-900 text-white dark:bg-white dark:text-black shadow-md"
                aria-label="Change avatar"
              >
                <Camera className="w-3.5 h-3.5" />
              </button>
              <input
                ref={avatarInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  setAvatarFile(file);
                  const reader = new FileReader();
                  reader.onload = () => setAvatarPreview(reader.result);
                  reader.readAsDataURL(file);
                }}
              />
            </div>
            <div>
              <p className="text-sm font-semibold">Profile photo</p>
              <p className="text-xs text-neutral-500">JPG, PNG, WebP or GIF up to 5MB</p>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1.5">Full name</label>
            <input
              type="text"
              value={editForm.full_name}
              onChange={(e) => setEditForm({ ...editForm, full_name: e.target.value })}
              className="thread-input"
              maxLength={60}
            />
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1.5">Username</label>
            <input
              type="text"
              value={editForm.username}
              onChange={(e) =>
                setEditForm({ ...editForm, username: e.target.value.toLowerCase() })
              }
              className="thread-input"
              maxLength={30}
            />
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1.5">Bio</label>
            <textarea
              rows={3}
              value={editForm.bio}
              onChange={(e) => setEditForm({ ...editForm, bio: e.target.value.slice(0, 200) })}
              className="thread-input resize-none"
              placeholder="Tell people about yourself..."
            />
            <p className="text-[11px] text-neutral-400 text-right mt-1">
              {editForm.bio.length}/200
            </p>
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1.5">Website</label>
            <input
              type="text"
              value={editForm.website}
              onChange={(e) => setEditForm({ ...editForm, website: e.target.value })}
              placeholder="https://example.com"
              className="thread-input"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setEditOpen(false)}
              className="thread-btn-secondary"
            >
              Cancel
            </button>
            <button type="submit" disabled={savingEdit} className="thread-btn-primary">
              {savingEdit ? <Spinner size="sm" /> : 'Save changes'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Followers / Following Modal */}
      <Modal
        isOpen={Boolean(followModalType)}
        onClose={() => setFollowModalType(null)}
        title={followModalType === 'followers' ? 'Followers' : 'Following'}
        maxWidth="max-w-md"
      >
        <div className="p-4">
          {followListLoading ? (
            <div className="py-8 flex justify-center">
              <Spinner size="sm" />
            </div>
          ) : followList.length === 0 ? (
            <p className="text-xs text-neutral-500 text-center py-8">
              No {followModalType} yet.
            </p>
          ) : (
            <div className="divide-y divide-neutral-100 dark:divide-neutral-800/70">
              {followList.map((u) => (
                <UserCard key={u.id} user={u} />
              ))}
            </div>
          )}
        </div>
      </Modal>
    </div>
  );
}
