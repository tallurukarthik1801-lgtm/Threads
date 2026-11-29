import { getInitials } from '../utils/formatters';

const SIZE_CLASSES = {
  xs: 'w-7 h-7 text-[11px]',
  sm: 'w-9 h-9 text-xs',
  md: 'w-10 h-10 text-sm',
  lg: 'w-14 h-14 text-base',
  xl: 'w-20 h-20 text-xl',
};

export default function Avatar({
  src,
  name,
  username,
  size = 'md',
  isOnline = false,
  showStatus = false,
  className = '',
}) {
  const sizeClass = SIZE_CLASSES[size] || SIZE_CLASSES.md;
  const initials = getInitials(name, username);

  return (
    <div className={`relative inline-flex shrink-0 ${className}`}>
      {src ? (
        <img
          src={src}
          alt={name || username || 'User avatar'}
          className={`${sizeClass} rounded-full object-cover bg-neutral-200 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-800`}
        />
      ) : (
        <div
          className={`${sizeClass} rounded-full bg-neutral-900 dark:bg-neutral-200 text-white dark:text-neutral-900 font-bold flex items-center justify-center border border-neutral-200 dark:border-neutral-800 select-none`}
        >
          {initials}
        </div>
      )}
      {showStatus && (
        <span
          title={isOnline ? 'Online' : 'Offline'}
          className={`absolute bottom-0 right-0 block w-3 h-3 rounded-full ring-2 ring-white dark:ring-[#0a0a0a] ${
            isOnline ? 'bg-emerald-500' : 'bg-neutral-400 dark:bg-neutral-600'
          }`}
        />
      )}
    </div>
  );
}
