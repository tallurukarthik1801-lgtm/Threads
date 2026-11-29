import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { toggleFollowUser } from '../services/userService';
import Avatar from './Avatar';

export default function UserCard({ user, compact = false, onFollowChange }) {
  const { user: currentUser } = useAuth();
  const { toast } = useToast();
  const [isFollowing, setIsFollowing] = useState(Boolean(user.isFollowing));
  const [busy, setBusy] = useState(false);

  const isOwnAccount = currentUser?.id === user.id;

  const handleFollow = async (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (!currentUser || busy || isOwnAccount) return;

    const nextState = !isFollowing;
    setIsFollowing(nextState);
    setBusy(true);

    try {
      await toggleFollowUser(user.id, currentUser.id, isFollowing);
      if (onFollowChange) onFollowChange(user.id, nextState);
    } catch (err) {
      setIsFollowing(isFollowing);
      toast.error(err.message || 'Could not update follow status.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex items-start justify-between gap-3 py-3">
      <Link to={`/profile/${user.username}`} className="flex items-start gap-3 min-w-0 flex-1 group">
        <Avatar
          src={user.avatar_url}
          name={user.full_name}
          username={user.username}
          size={compact ? 'sm' : 'md'}
        />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-neutral-900 dark:text-white truncate group-hover:underline">
            {user.full_name || user.username}
          </p>
          <p className="text-xs text-neutral-500 truncate">@{user.username}</p>
          {!compact && user.bio && (
            <p className="text-xs text-neutral-600 dark:text-neutral-400 mt-1 line-clamp-2">
              {user.bio}
            </p>
          )}
        </div>
      </Link>

      {!isOwnAccount && currentUser && (
        <button
          type="button"
          onClick={handleFollow}
          disabled={busy}
          className={`shrink-0 px-4 py-1.5 rounded-full text-xs font-semibold transition-all ${
            isFollowing
              ? 'border border-neutral-300 dark:border-neutral-700 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-900'
              : 'bg-neutral-900 text-white dark:bg-white dark:text-black hover:opacity-90'
          }`}
        >
          {isFollowing ? 'Following' : 'Follow'}
        </button>
      )}
    </div>
  );
}
