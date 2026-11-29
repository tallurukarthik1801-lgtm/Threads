export default function ThreadlyLogo({ size = 32, showWordmark = false, className = '' }) {
  return (
    <div className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      <svg
        width={size}
        height={size}
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="shrink-0"
      >
        <rect
          width="64"
          height="64"
          rx="16"
          className="fill-neutral-900 dark:fill-white transition-colors"
        />
        <path
          d="M32 14C21.5 14 14 21.2 14 31.5C14 42.2 21.8 50 32.5 50C39.2 50 44.5 47.2 47.4 42.8L42.8 39.6C40.7 42.6 37.1 44.4 32.6 44.4C25.2 44.4 19.8 39.2 19.8 31.6C19.8 24.3 25.1 19.5 32 19.5C38.6 19.5 43.2 23.6 43.2 29.8C43.2 33.4 41.2 35.6 38.6 35.6C36.5 35.6 35.4 34.3 35.4 31.9V24.5H30.2V26.5C28.8 24.9 26.8 24.1 24.6 24.1C20.2 24.1 17 27.6 17 32.1C17 36.6 20.2 40.1 24.7 40.1C27.5 40.1 29.7 38.8 31.1 36.6C32.2 39 34.6 40.3 37.9 40.3C44.1 40.3 48.6 35.8 48.6 29.4C48.6 20.2 41.6 14 32 14ZM25.8 35.3C23.5 35.3 22.1 33.9 22.1 32.1C22.1 30.2 23.5 28.8 25.8 28.8C28.2 28.8 29.8 30.2 29.8 32.1C29.8 33.9 28.2 35.3 25.8 35.3Z"
          className="fill-white dark:fill-[#0a0a0a] transition-colors"
        />
      </svg>
      {showWordmark && (
        <span className="text-lg font-extrabold tracking-tight text-neutral-900 dark:text-white">
          THREADLY
        </span>
      )}
    </div>
  );
}
