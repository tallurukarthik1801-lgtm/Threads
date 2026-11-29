import { useRef, useState } from 'react';
import { ImagePlus, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { createPost } from '../services/postService';
import { validateImageFile } from '../utils/validators';
import Avatar from './Avatar';
import { Spinner } from './SkeletonLoader';

const MAX_CHARS = 500;

export default function CreatePost({
  onPostCreated,
  onCancel,
  placeholder = "What's new?",
  compact = false,
  autoFocus = false,
}) {
  const { user, profile } = useAuth();
  const { toast } = useToast();
  const fileInputRef = useRef(null);

  const [content, setContent] = useState('');
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const remaining = MAX_CHARS - content.length;
  const canPost = (content.trim().length > 0 || Boolean(imageFile)) && remaining >= 0 && !submitting;

  const handleImageSelect = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const err = validateImageFile(file, 'post');
    if (err) {
      toast.error(err);
      e.target.value = '';
      return;
    }

    setImageFile(file);
    const reader = new FileReader();
    reader.onload = () => setImagePreview(reader.result);
    reader.readAsDataURL(file);
  };

  const handleRemoveImage = () => {
    setImageFile(null);
    setImagePreview(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleCancel = () => {
    setContent('');
    handleRemoveImage();
    if (onCancel) onCancel();
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!canPost || !user) return;

    setSubmitting(true);
    try {
      const created = await createPost({
        userId: user.id,
        content,
        imageFile,
      });
      setContent('');
      handleRemoveImage();
      toast.success('Thread posted');
      if (onPostCreated) onPostCreated(created);
    } catch (err) {
      toast.error(err.message || 'Failed to publish thread.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className={compact ? 'p-4' : 'p-5'}>
      <div className="flex gap-3.5">
        <div className="flex flex-col items-center">
          <Avatar
            src={profile?.avatar_url}
            name={profile?.full_name}
            username={profile?.username}
            size="md"
          />
          <div className="w-0.5 flex-1 bg-neutral-200 dark:bg-neutral-800 mt-2 rounded-full min-h-[20px]" />
        </div>

        <div className="flex-1 min-w-0">
          <p className="text-sm font-semibold text-neutral-900 dark:text-white mb-1">
            {profile?.username || 'you'}
          </p>

          <textarea
            value={content}
            onChange={(e) => setContent(e.target.value.slice(0, MAX_CHARS))}
            placeholder={placeholder}
            rows={compact ? 2 : 4}
            autoFocus={autoFocus}
            className="w-full resize-none bg-transparent text-[15px] text-neutral-900 dark:text-neutral-100 placeholder:text-neutral-400 dark:placeholder:text-neutral-500 focus:outline-none leading-relaxed"
          />

          {imagePreview && (
            <div className="relative mt-2 mb-3 inline-block rounded-2xl overflow-hidden border thread-border max-h-80">
              <img
                src={imagePreview}
                alt="Upload preview"
                className="max-h-80 w-auto object-cover rounded-2xl"
              />
              <button
                type="button"
                onClick={handleRemoveImage}
                className="absolute top-2 right-2 p-1.5 rounded-full bg-black/75 text-white hover:bg-black transition-colors"
                aria-label="Remove uploaded image"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          <div className="flex items-center justify-between pt-3 mt-1 border-t border-neutral-100 dark:border-neutral-800/70">
            <div className="flex items-center gap-3">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                onChange={handleImageSelect}
                className="hidden"
                id={`post-image-input-${compact ? 'inline' : 'modal'}`}
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-neutral-500 hover:text-neutral-900 dark:hover:text-white px-2.5 py-1.5 rounded-full hover:bg-neutral-100 dark:hover:bg-neutral-900 transition-colors"
              >
                <ImagePlus className="w-4 h-4" />
                <span>Add photo</span>
              </button>

              <span
                className={`text-xs font-medium tabular-nums ${
                  remaining <= 40
                    ? remaining <= 10
                      ? 'text-red-500'
                      : 'text-amber-500'
                    : 'text-neutral-400 dark:text-neutral-500'
                }`}
              >
                {content.length}/{MAX_CHARS}
              </span>
            </div>

            <div className="flex items-center gap-2">
              {(onCancel || content.length > 0 || imageFile) && (
                <button
                  type="button"
                  onClick={handleCancel}
                  disabled={submitting}
                  className="thread-btn-secondary py-1.5 px-3.5 text-xs"
                >
                  Cancel
                </button>
              )}
              <button
                type="submit"
                disabled={!canPost}
                className="thread-btn-primary py-1.5 px-4 text-xs"
              >
                {submitting ? (
                  <>
                    <Spinner size="sm" />
                    <span>Posting</span>
                  </>
                ) : (
                  'Post'
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    </form>
  );
}
