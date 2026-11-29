import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Heart, Reply, Trash2, Send } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  createComment,
  deleteComment,
  fetchComments,
  toggleLikeComment,
} from '../services/postService';
import { formatRelativeTime } from '../utils/formatters';
import Avatar from './Avatar';
import { Spinner } from './SkeletonLoader';

function CommentItem({ comment, depth = 0, onReply, onDelete, onToggleLike, currentUserId }) {
  const [replyOpen, setReplyOpen] = useState(false);
  const [replyText, setReplyText] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleReplySubmit = async (e) => {
    e.preventDefault();
    if (!replyText.trim() || submitting) return;
    setSubmitting(true);
    try {
      await onReply(comment.id, replyText);
      setReplyText('');
      setReplyOpen(false);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className={`${depth > 0 ? 'ml-8 pl-3 border-l thread-border' : ''}`}>
      <div className="flex gap-3 py-3">
        <Link to={`/profile/${comment.author?.username}`} className="shrink-0">
          <Avatar
            src={comment.author?.avatar_url}
            name={comment.author?.full_name}
            username={comment.author?.username}
            size="sm"
          />
        </Link>

        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 min-w-0">
              <Link
                to={`/profile/${comment.author?.username}`}
                className="text-sm font-semibold text-neutral-900 dark:text-white hover:underline truncate"
              >
                {comment.author?.username}
              </Link>
              <span className="text-xs text-neutral-400">
                {formatRelativeTime(comment.created_at)}
              </span>
            </div>

            {currentUserId === comment.user_id && (
              <button
                type="button"
                onClick={() => onDelete(comment.id)}
                className="p-1 rounded-full text-neutral-400 hover:text-red-500 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
                title="Delete comment"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <p className="text-sm text-neutral-800 dark:text-neutral-200 mt-0.5 whitespace-pre-wrap break-words">
            {comment.content}
          </p>

          <div className="flex items-center gap-4 mt-2">
            <button
              type="button"
              onClick={() => onToggleLike(comment)}
              className={`inline-flex items-center gap-1 text-xs transition-colors ${
                comment.isLiked
                  ? 'text-red-500 font-semibold'
                  : 'text-neutral-500 hover:text-neutral-900 dark:hover:text-white'
              }`}
            >
              <Heart className={`w-3.5 h-3.5 ${comment.isLiked ? 'fill-red-500' : ''}`} />
              {comment.likes_count > 0 && <span>{comment.likes_count}</span>}
            </button>

            {currentUserId && depth < 2 && (
              <button
                type="button"
                onClick={() => setReplyOpen((prev) => !prev)}
                className="inline-flex items-center gap-1 text-xs text-neutral-500 hover:text-neutral-900 dark:hover:text-white transition-colors"
              >
                <Reply className="w-3.5 h-3.5" />
                <span>Reply</span>
              </button>
            )}
          </div>

          {replyOpen && (
            <form onSubmit={handleReplySubmit} className="mt-2.5 flex items-center gap-2">
              <input
                type="text"
                value={replyText}
                onChange={(e) => setReplyText(e.target.value.slice(0, 500))}
                placeholder={`Reply to @${comment.author?.username}...`}
                className="thread-input py-1.5 text-xs"
                autoFocus
              />
              <button
                type="submit"
                disabled={!replyText.trim() || submitting}
                className="thread-btn-primary py-1.5 px-3 text-xs shrink-0"
              >
                {submitting ? <Spinner size="sm" /> : 'Reply'}
              </button>
            </form>
          )}
        </div>
      </div>

      {comment.replies?.length > 0 && (
        <div>
          {comment.replies.map((reply) => (
            <CommentItem
              key={reply.id}
              comment={reply}
              depth={depth + 1}
              onReply={onReply}
              onDelete={onDelete}
              onToggleLike={onToggleLike}
              currentUserId={currentUserId}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export default function CommentSection({ postId, onCountChange }) {
  const { user, profile } = useAuth();
  const { toast } = useToast();

  const [comments, setComments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [newComment, setNewComment] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadComments = useCallback(async () => {
    try {
      const data = await fetchComments(postId, user?.id);
      setComments(data);
    } catch (err) {
      toast.error(err.message || 'Failed to load comments.');
    } finally {
      setLoading(false);
    }
  }, [postId, user?.id, toast]);

  useEffect(() => {
    loadComments();
  }, [loadComments]);

  const handleAddComment = async (e) => {
    e.preventDefault();
    if (!user || !newComment.trim() || submitting) return;

    setSubmitting(true);
    try {
      await createComment({
        postId,
        userId: user.id,
        content: newComment,
      });
      setNewComment('');
      await loadComments();
      if (onCountChange) onCountChange(1);
    } catch (err) {
      toast.error(err.message || 'Could not post comment.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleReply = async (parentId, content) => {
    if (!user) return;
    try {
      await createComment({
        postId,
        userId: user.id,
        content,
        parentId,
      });
      await loadComments();
      if (onCountChange) onCountChange(1);
    } catch (err) {
      toast.error(err.message || 'Could not post reply.');
    }
  };

  const handleDelete = async (commentId) => {
    if (!user) return;
    try {
      await deleteComment(commentId, user.id);
      await loadComments();
      if (onCountChange) onCountChange(-1);
      toast.info('Comment deleted');
    } catch (err) {
      toast.error(err.message || 'Could not delete comment.');
    }
  };

  const handleToggleLike = async (comment) => {
    if (!user) return;
    try {
      await toggleLikeComment(comment.id, user.id, comment.isLiked);
      await loadComments();
    } catch (err) {
      toast.error(err.message || 'Could not update like.');
    }
  };

  return (
    <div className="border-t thread-border bg-neutral-50/50 dark:bg-[#0e0e0e] px-4 py-3">
      {user && (
        <form onSubmit={handleAddComment} className="flex items-center gap-2.5 pb-3 border-b thread-border">
          <Avatar
            src={profile?.avatar_url}
            name={profile?.full_name}
            username={profile?.username}
            size="xs"
          />
          <input
            type="text"
            value={newComment}
            onChange={(e) => setNewComment(e.target.value.slice(0, 500))}
            placeholder="Write a reply..."
            className="thread-input py-2 text-sm flex-1"
          />
          <button
            type="submit"
            disabled={!newComment.trim() || submitting}
            className="thread-btn-primary p-2.5"
            aria-label="Send reply"
          >
            {submitting ? <Spinner size="sm" /> : <Send className="w-4 h-4" />}
          </button>
        </form>
      )}

      {loading ? (
        <div className="py-6 flex justify-center">
          <Spinner size="sm" />
        </div>
      ) : comments.length === 0 ? (
        <p className="text-xs text-neutral-500 text-center py-4">
          No replies yet. Start the conversation.
        </p>
      ) : (
        <div className="divide-y divide-neutral-100 dark:divide-neutral-800/60">
          {comments.map((comment) => (
            <CommentItem
              key={comment.id}
              comment={comment}
              onReply={handleReply}
              onDelete={handleDelete}
              onToggleLike={handleToggleLike}
              currentUserId={user?.id}
            />
          ))}
        </div>
      )}
    </div>
  );
}
