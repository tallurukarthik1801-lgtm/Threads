import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Settings, Sun, Moon } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import ThreadlyLogo from './ThreadlyLogo';

export default function Navbar({ title, showBack = false, rightContent = null }) {
  const navigate = useNavigate();
  const { isDark, toggleTheme } = useTheme();

  return (
    <header className="sticky top-0 z-20 bg-white/90 dark:bg-[#0a0a0a]/90 backdrop-blur-md border-b thread-border">
      <div className="flex items-center justify-between h-14 px-4">
        <div className="flex items-center gap-3 min-w-0">
          {showBack ? (
            <button
              type="button"
              onClick={() => navigate(-1)}
              className="p-1.5 -ml-1.5 rounded-full hover:bg-neutral-100 dark:hover:bg-neutral-900 transition-colors"
              aria-label="Go back"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
          ) : (
            <Link to="/" className="md:hidden">
              <ThreadlyLogo size={28} />
            </Link>
          )}
          <h1 className="text-base font-bold tracking-tight text-neutral-900 dark:text-white truncate">
            {title}
          </h1>
        </div>

        <div className="flex items-center gap-1.5">
          {rightContent}
          <button
            type="button"
            onClick={toggleTheme}
            className="md:hidden p-2 rounded-full text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-900 transition-colors"
            aria-label="Toggle color theme"
          >
            {isDark ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
          </button>
          <Link
            to="/settings"
            className="md:hidden p-2 rounded-full text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-900 transition-colors"
            aria-label="Settings"
          >
            <Settings className="w-5 h-5" />
          </Link>
        </div>
      </div>
    </header>
  );
}
