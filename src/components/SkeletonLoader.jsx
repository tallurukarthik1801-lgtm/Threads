export function PostSkeleton() {
  return (
    <div className="p-4 border-b thread-border animate-pulse">
      <div className="flex gap-3">
        <div className="w-10 h-10 rounded-full bg-neutral-200 dark:bg-neutral-800 shrink-0" />
        <div className="flex-1 space-y-2.5">
          <div className="flex items-center gap-2">
            <div className="h-3.5 w-28 bg-neutral-200 dark:bg-neutral-800 rounded-full" />
            <div className="h-3 w-12 bg-neutral-200 dark:bg-neutral-800 rounded-full" />
          </div>
          <div className="h-3.5 w-full bg-neutral-200 dark:bg-neutral-800 rounded-full" />
          <div className="h-3.5 w-4/5 bg-neutral-200 dark:bg-neutral-800 rounded-full" />
          <div className="flex gap-6 pt-2">
            <div className="h-4 w-10 bg-neutral-200 dark:bg-neutral-800 rounded-full" />
            <div className="h-4 w-10 bg-neutral-200 dark:bg-neutral-800 rounded-full" />
            <div className="h-4 w-10 bg-neutral-200 dark:bg-neutral-800 rounded-full" />
          </div>
        </div>
      </div>
    </div>
  );
}

export function FeedSkeleton({ count = 4 }) {
  return (
    <div>
      {Array.from({ length: count }).map((_, idx) => (
        <PostSkeleton key={idx} />
      ))}
    </div>
  );
}

export function UserRowSkeleton() {
  return (
    <div className="flex items-center justify-between gap-3 py-3 animate-pulse">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-full bg-neutral-200 dark:bg-neutral-800" />
        <div className="space-y-2">
          <div className="h-3.5 w-24 bg-neutral-200 dark:bg-neutral-800 rounded-full" />
          <div className="h-3 w-16 bg-neutral-200 dark:bg-neutral-800 rounded-full" />
        </div>
      </div>
      <div className="h-8 w-20 bg-neutral-200 dark:bg-neutral-800 rounded-full" />
    </div>
  );
}

export function Spinner({ size = 'md', className = '' }) {
  const sizes = {
    sm: 'w-4 h-4 border-2',
    md: 'w-6 h-6 border-2',
    lg: 'w-9 h-9 border-[3px]',
  };
  return (
    <div
      className={`${sizes[size] || sizes.md} rounded-full border-neutral-300 dark:border-neutral-700 border-t-neutral-900 dark:border-t-white animate-spin ${className}`}
      role="status"
      aria-label="Loading"
    />
  );
}
