import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Heart,
  MessageCircle,
  Repeat2,
  Share,
  Bookmark,
  MoreHorizontal,
  Link2,
  Trash2,
  Flag,
  Ban,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  deletePost,
  reportPost,
  toggleBookmark,
  toggleLikePost,
  toggleRepost,
} from '../services/postService';
import { blockUser } from '../services/userService';
import { formatCount, formatRelativeTime } from '../utils/formatters';
import Avatar from './Avatar';
import CommentSection from './CommentSection';
import Modal from './Modal';

function renderFormattedText(text, navigate) {
  if (!text) return null;
  const tokens = text.split(/(\s+)/);
  return tokens.map((token, idx) => {
    if (/^#[a-zA-Z0-9_]{2,40}$/.test(token)) {
      return (
        <button
          key={idx}
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            navigate(`/search?q=${encodeURIComponent(token)}`);
          }}
          className="font-medium text-neutral-900 dark:text-white underline decoration-neutral-300 dark:decoration-neutral-700 hover:decoration-neutral-900 dark:hover:decoration-white underline-offset-2"
        >
          {token}
        </button>
      );
    }
    if (/^@[a-zA-Z0-9_.]{3,30}$/.test(token)) {
      const username = token.slice(1).toLowerCase();
      return (
        <Link
          key={idx}
          to={`/profile/${username}`}
          onClick={(e) => e.stopPropagation()}
          className="font-semibold text-neutral-900 dark:text-white hover:underline"
        >
          {token}
        </Link>
      );
    }
    return token;
  });
}

export default function PostCard({
  post,
  onDelete,
  onBlockUser,
  defaultCommentsOpen = false,
}) {
  const { user } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();

  const [isLiked, setIsLiked] = useState(Boolean(post.isLiked));
  const [likesCount, setLikesCount] = useState(post.likes_count || 0);
  const [isReposted, setIsReposted] = useState(Boolean(post.isReposted));
  const [repostsCount, setRepostsCount] = useState(post.reposts_count || 0);
  const [isBookmarked, setIsBookmarked] = useState(Boolean(post.isBookmarked));
  const [commentsCount, setCommentsCount] = useState(post.comments_count || 0);
  const [commentsOpen, setCommentsOpen] = useState(defaultCommentsOpen);
  const [menuOpen, setMenuOpen] = useState(false);
  const [imageModalOpen, setImageModalOpen] = useState(false);
  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [reportReason, setReportReason] = useState('Spam or misleading');
  const [heartAnimating, setHeartAnimating] = useState(false);

  const menuRef = useRef(null);
  const isOwner = user?.id === post.user_id;

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setMenuOpen(false);
      }
    };
    if (menuOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [menuOpen]);

  const handleLike = async () => {
    if (!user) return navigate('/login');
    const prevLiked = isLiked;
    const prevCount = likesCount;

    setIsLiked(!prevLiked);
    setLikesCount(prevLiked ? Math.max(0, prevCount - 1) : prevCount + 1);
    if (!prevLiked) {
      setHeartAnimating(true);
      setTimeout(() => setHeartAnimating(false), 300);
    }

    try {
      await toggleLikePost(post.id, user.id, prevLiked);
    } catch (err) {
      setIsLiked(prevLiked);
      setLikesCount(prevCount);
      toast.error(err.message || 'Could not update like.');
    }
  };

  const handleRepost = async () => {
    if (!user) return navigate('/login');
    const prevReposted = isReposted;
    const prevCount = repostsCount;

    setIsReposted(!prevReposted);
    setRepostsCount(prevReposted ? Math.max(0, prevCount - 1) : prevCount + 1);

    try {
      const nowReposted = await toggleRepost(post.id, user.id, prevReposted);
      toast.success(nowReposted ? 'Reposted to your profile' : 'Removed repost');
    } catch (err) {
      setIsReposted(prevReposted);
      setRepostsCount(prevCount);
      toast.error(err.message || 'Could not update repost.');
    }
  };

  const handleBookmark = async () => {
    if (!user) return navigate('/login');
    const prevBookmarked = isBookmarked;
    setIsBookmarked(!prevBookmarked);

    try {
      const saved = await toggleBookmark(post.id, user.id, prevBookmarked);
      toast.success(saved ? 'Saved to bookmarks' : 'Removed from bookmarks');
    } catch (err) {
      setIsBookmarked(prevBookmarked);
      toast.error(err.message || 'Could not update bookmark.');
    }
  };

  const getPostUrl = () => `${window.location.origin}/post/${post.id}`;

  const handleCopyLink = async () => {
    setMenuOpen(false);
    try {
      await navigator.clipboard.writeText(getPostUrl());
      toast.success('Post link copied');
    } catch {
      toast.error('Failed to copy link');
    }
  };

  const handleShare = async () => {
    const url = getPostUrl();
    if (navigator.share) {
      try {
        await navigator.share({
          title: `@${post.author?.username} on THREADLY`,
          text: post.content?.slice(0, 120) || 'Check out this thread on THREADLY',
          url,
        });
        return;
      } catch {
        // Fallback to clipboard copy
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      toast.success('Post link copied to share');
    } catch {
      toast.error('Could not share post');
    }
  };

  const handleDelete = async () => {
    setMenuOpen(false);
    if (!user || !isOwner) return;
    try {
      await deletePost(post.id, user.id);
      toast.info('Post deleted');
      if (onDelete) onDelete(post.id);
    } catch (err) {
      toast.error(err.message || 'Failed to delete post.');
    }
  };

  const handleBlock = async () => {
    setMenuOpen(false);
    if (!user || isOwner) return;
    try {
      await blockUser(user.id, post.user_id);
      toast.info(`Blocked @${post.author?.username}`);
      if (onBlockUser) onBlockUser(post.user_id);
    } catch (err) {
      toast.error(err.message || 'Failed to block user.');
    }
  };

  const handleReportSubmit = async (e) => {
    e.preventDefault();
    if (!user) return;
    try {
      await reportPost({
        reporterId: user.id,
        postId: post.id,
        reportedUserId: post.user_id,
        reason: reportReason,
      });
      setReportModalOpen(false);
      toast.success('Report submitted. Thank you for keeping THREADLY safe.');
    } catch (err) {
      toast.error(err.message || 'Failed to submit report.');
    }
  };

  return (
    <article className="border-b thread-border animate-fade-in">
      <div className="p-4 flex gap-3.5">
        {/* Left Avatar + Thread Line */}
        <div className="flex flex-col items-center">
          <Link to={`/profile/${post.author?.username}`} className="shrink-0">
            <Avatar
              src={post.author?.avatar_url}
              name={post.author?.full_name}
              username={post.author?.username}
              size="md"
            />
          </Link>
          {commentsOpen && (
            <div className="w-0.5 flex-1 bg-neutral-200 dark:bg-neutral-800 mt-2 rounded-full" />
          )}
        </div>

        {/* Right Body */}
        <div className="flex-1 min-w-0">
          {/* Header Row */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 min-w-0">
              <Link
                to={`/profile/${post.author?.username}`}
                className="text-sm font-semibold text-neutral-900 dark:text-white hover:underline truncate"
              >
                {post.author?.username || 'unknown'}
              </Link>
              {post.author?.full_name && (
                <span className="hidden sm:inline text-xs text-neutral-500 truncate">
                  &middot; {post.author.full_name}
                </span>
              )}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <Link
                to={`/post/${post.id}`}
                className="text-xs text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-300"
              >
                {formatRelativeTime(post.created_at)}
              </Link>

              {/* Three-Dot Menu */}
              <div className="relative" ref={menuRef}>
                <button
                  type="button"
                  onClick={() => setMenuOpen((prev) => !prev)}
                  className="p-1.5 rounded-full text-neutral-400 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-neutral-900 transition-colors"
                  aria-label="More options"
                >
                  <MoreHorizontal className="w-4 h-4" />
                </button>

                {menuOpen && (
                  <div className="absolute right-0 mt-1 w-48 rounded-2xl bg-white dark:bg-[#181818] border thread-border shadow-xl py-1.5 z-30 animate-scale-in">
                    <button
                      type="button"
                      onClick={handleCopyLink}
                      className="w-full flex items-center gap-2.5 px-3.5 py-2 text-sm text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800"
                    >
                      <Link2 className="w-4 h-4" />
                      <span>Copy link</span>
                    </button>

                    {isOwner ? (
                      <button
                        type="button"
                        onClick={handleDelete}
                        className="w-full flex items-center gap-2.5 px-3.5 py-2 text-sm text-red-600 dark:text-red-400 hover:bg-neutral-100 dark:hover:bg-neutral-800"
                      >
                        <Trash2 className="w-4 h-4" />
                        <span>Delete post</span>
                      </button>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setMenuOpen(false);
                            setReportModalOpen(true);
                          }}
                          className="w-full flex items-center gap-2.5 px-3.5 py-2 text-sm text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800"
                        >
                          <Flag className="w-4 h-4" />
                          <span>Report post</span>
                        </button>
                        <button
                          type="button"
                          onClick={handleBlock}
                          className="w-full flex items-center gap-2.5 px-3.5 py-2 text-sm text-red-600 dark:text-red-400 hover:bg-neutral-100 dark:hover:bg-neutral-800"
                        >
                          <Ban className="w-4 h-4" />
                          <span>Block @{post.author?.username}</span>
                        </button>
                      </>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Content */}
          {post.content && (
            <div className="mt-1 text-[15px] leading-relaxed text-neutral-900 dark:text-neutral-100 whitespace-pre-wrap break-words">
              {renderFormattedText(post.content, navigate)}
            </div>
          )}

          {/* Image Attachment */}
          {post.image_url && (
            <div className="mt-3">
              <button
                type="button"
                onClick={() => setImageModalOpen(true)}
                className="block rounded-2xl overflow-hidden border thread-border max-h-[460px] w-full text-left focus:outline-none"
              >
                <img
                  src={post.image_url}
                  alt="Post media"
                  loading="lazy"
                  className="w-full max-h-[460px] object-cover hover:scale-[1.01] transition-transform duration-300"
                />
              </button>
            </div>
          )}

          {/* Action Bar */}
          <div className="flex items-center justify-between mt-3 -ml-2">
            <div className="flex items-center gap-1 sm:gap-2">
              <button
                type="button"
                onClick={handleLike}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-xs font-medium transition-colors hover:bg-neutral-100 dark:hover:bg-neutral-900 ${
                  isLiked
                    ? 'text-red-500'
                    : 'text-neutral-500 hover:text-neutral-900 dark:hover:text-white'
                }`}
                aria-label="Like"
              >
                <Heart
                  className={`w-[18px] h-[18px] ${
                    isLiked ? 'fill-red-500 text-red-500' : ''
                  } ${heartAnimating ? 'animate-heart-pop' : ''}`}
                />
                {likesCount > 0 && <span>{formatCount(likesCount)}</span>}
              </button>

              <button
                type="button"
                onClick={() => setCommentsOpen((prev) => !prev)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-xs font-medium transition-colors hover:bg-neutral-100 dark:hover:bg-neutral-900 ${
                  commentsOpen
                    ? 'text-neutral-900 dark:text-white'
                    : 'text-neutral-500 hover:text-neutral-900 dark:hover:text-white'
                }`}
                aria-label="Comment"
              >
                <MessageCircle className="w-[18px] h-[18px]" />
                {commentsCount > 0 && <span>{formatCount(commentsCount)}</span>}
              </button>

              <button
                type="button"
                onClick={handleRepost}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-xs font-medium transition-colors hover:bg-neutral-100 dark:hover:bg-neutral-900 ${
                  isReposted
                    ? 'text-emerald-500'
                    : 'text-neutral-500 hover:text-neutral-900 dark:hover:text-white'
                }`}
                aria-label="Repost"
              >
                <Repeat2 className="w-[18px] h-[18px]" />
                {repostsCount > 0 && <span>{formatCount(repostsCount)}</span>}
              </button>

              <button
                type="button"
                onClick={handleShare}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-xs font-medium text-neutral-500 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-neutral-900 transition-colors"
                aria-label="Share"
              >
                <Share className="w-[17px] h-[17px]" />
              </button>
            </div>

            <button
              type="button"
              onClick={handleBookmark}
              className={`p-2 rounded-full transition-colors hover:bg-neutral-100 dark:hover:bg-neutral-900 ${
                isBookmarked
                  ? 'text-neutral-900 dark:text-white'
                  : 'text-neutral-500 hover:text-neutral-900 dark:hover:text-white'
              }`}
              aria-label="Bookmark"
            >
              <Bookmark className={`w-[18px] h-[18px] ${isBookmarked ? 'fill-current' : ''}`} />
            </button>
          </div>
        </div>
      </div>

      {/* Expandable Comments Section */}
      {commentsOpen && (
        <CommentSection
          postId={post.id}
          onCountChange={(delta) => setCommentsCount((c) => Math.max(0, c + delta))}
        />
      )}

      {/* Fullscreen Image Lightbox */}
      <Modal
        isOpen={imageModalOpen}
        onClose={() => setImageModalOpen(false)}
        maxWidth="max-w-3xl"
      >
        <div className="bg-black flex items-center justify-center p-2">
          <img
            src={post.image_url}
            alt="Full view"
            className="max-h-[82vh] w-auto object-contain rounded-xl"
          />
        </div>
      </Modal>

      {/* Report Modal */}
      <Modal
        isOpen={reportModalOpen}
        onClose={() => setReportModalOpen(false)}
        title="Report Thread"
        maxWidth="max-w-md"
      >
        <form onSubmit={handleReportSubmit} className="p-5 space-y-4">
          <p className="text-sm text-neutral-600 dark:text-neutral-400">
            Why are you reporting this thread by @{post.author?.username}?
          </p>
          <div className="space-y-2">
            {[
              'Spam or misleading',
              'Harassment or hate speech',
              'Inappropriate or sensitive media',
              'Impersonation',
            ].map((reason) => (
              <label
                key={reason}
                className="flex items-center gap-3 p-3 rounded-xl border thread-border cursor-pointer hover:bg-neutral-50 dark:hover:bg-neutral-900"
              >
                <input
                  type="radio"
                  name="reportReason"
                  value={reason}
                  checked={reportReason === reason}
                  onChange={(e) => setReportReason(e.target.value)}
                  className="accent-neutral-900 dark:accent-white"
                />
                <span className="text-sm font-medium">{reason}</span>
              </label>
            ))}
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setReportModalOpen(false)}
              className="thread-btn-secondary"
            >
              Cancel
            </button>
            <button type="submit" className="thread-btn-primary">
              Submit report
            </button>
          </div>
        </form>
      </Modal>
    </article>
  );
}
