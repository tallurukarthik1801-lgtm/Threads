const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
const MAX_POST_IMAGE_BYTES = 10 * 1024 * 1024; // 10MB
const MAX_AVATAR_BYTES = 5 * 1024 * 1024; // 5MB

export function validateUsername(username) {
  if (!username || typeof username !== 'string') {
    return 'Username is required.';
  }
  const normalized = username.trim().toLowerCase();
  if (!/^[a-z0-9_.]{3,30}$/.test(normalized)) {
    return 'Username must be 3–30 characters using lowercase letters, numbers, underscores, or periods.';
  }
  return null;
}

export function validateEmail(email) {
  if (!email || typeof email !== 'string') {
    return 'Email is required.';
  }
  const ok = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
  return ok ? null : 'Please enter a valid email address.';
}

export function validatePassword(password) {
  if (!password || password.length < 8) {
    return 'Password must be at least 8 characters long.';
  }
  return null;
}

export function validatePostContent(content, hasImage = false) {
  const trimmed = (content || '').trim();
  if (!trimmed && !hasImage) {
    return 'Write something or attach an image to post.';
  }
  if ((content || '').length > 500) {
    return 'Post cannot exceed 500 characters.';
  }
  return null;
}

export function validateImageFile(file, kind = 'post') {
  if (!file) return null;
  if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
    return 'Unsupported file format. Please upload JPG, PNG, WebP, or GIF.';
  }
  const limit = kind === 'avatar' ? MAX_AVATAR_BYTES : MAX_POST_IMAGE_BYTES;
  if (file.size > limit) {
    const mb = Math.round(limit / (1024 * 1024));
    return `Image is too large. Maximum allowed size is ${mb}MB.`;
  }
  return null;
}
