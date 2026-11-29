/**
 * Format a timestamp into a Threads-style compact relative time (e.g., 2m, 4h, 3d, Nov 12).
 */
export function formatRelativeTime(dateInput) {
  if (!dateInput) return '';
  const date = new Date(dateInput);
  const now = new Date();
  const diffSeconds = Math.floor((now.getTime() - date.getTime()) / 1000);

  if (diffSeconds < 10) return 'now';
  if (diffSeconds < 60) return `${diffSeconds}s`;

  const diffMinutes = Math.floor(diffSeconds / 60);
  if (diffMinutes < 60) return `${diffMinutes}m`;

  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours}h`;

  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 7) return `${diffDays}d`;

  const diffWeeks = Math.floor(diffDays / 7);
  if (diffWeeks < 4) return `${diffWeeks}w`;

  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: date.getFullYear() !== now.getFullYear() ? 'numeric' : undefined,
  });
}

/**
 * Format numbers compactly (e.g., 1240 -> 1.2K).
 */
export function formatCount(count) {
  const num = Number(count) || 0;
  if (num < 1000) return String(num);
  if (num < 1_000_000) return `${(num / 1000).toFixed(1).replace(/\.0$/, '')}K`;
  return `${(num / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
}

/**
 * Format full join date (e.g., "Joined November 2026").
 */
export function formatJoinDate(dateInput) {
  if (!dateInput) return '';
  return new Date(dateInput).toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  });
}

/**
 * Format message timestamp (e.g., "10:42 AM").
 */
export function formatMessageTime(dateInput) {
  if (!dateInput) return '';
  return new Date(dateInput).toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
  });
}

/**
 * Extract unique hashtags (#topic) and mentions (@username) from post content.
 */
export function extractEntities(text = '') {
  const hashtagMatches = text.match(/#([a-zA-Z0-9_]{2,40})/g) || [];
  const mentionMatches = text.match(/@([a-zA-Z0-9_.]{3,30})/g) || [];

  const hashtags = [...new Set(hashtagMatches.map((h) => h.slice(1).toLowerCase()))];
  const mentions = [...new Set(mentionMatches.map((m) => m.slice(1).toLowerCase()))];

  return { hashtags, mentions };
}

/**
 * Generate initials fallback for avatars.
 */
export function getInitials(name = '', username = '') {
  const source = (name || username || 'U').trim();
  const parts = source.split(/\s+/);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}
