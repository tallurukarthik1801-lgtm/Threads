import { NavLink } from 'react-router-dom';
import { Home, Search, PlusSquare, Heart, MessageCircle, User } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function BottomNavigation({ unreadCount = 0, onOpenCreatePost }) {
  const { profile } = useAuth();
  const profilePath = profile?.username ? `/profile/${profile.username}` : '/profile';

  return (
    <nav
      aria-label="Mobile Navigation"
      className="md:hidden fixed bottom-0 inset-x-0 z-40 h-16 bg-white/95 dark:bg-[#0a0a0a]/95 backdrop-blur-md border-t thread-border flex items-center justify-around px-2"
    >
      <NavLink
        to="/"
        end
        className={({ isActive }) =>
          `p-2.5 rounded-xl transition-colors ${
            isActive ? 'text-neutral-900 dark:text-white' : 'text-neutral-400 dark:text-neutral-500'
          }`
        }
        aria-label="Home"
      >
        <Home className="w-6 h-6" />
      </NavLink>

      <NavLink
        to="/search"
        className={({ isActive }) =>
          `p-2.5 rounded-xl transition-colors ${
            isActive ? 'text-neutral-900 dark:text-white' : 'text-neutral-400 dark:text-neutral-500'
          }`
        }
        aria-label="Search"
      >
        <Search className="w-6 h-6" />
      </NavLink>

      <button
        type="button"
        onClick={onOpenCreatePost}
        className="p-2.5 rounded-xl text-neutral-900 dark:text-white hover:bg-neutral-100 dark:hover:bg-neutral-900 transition-colors"
        aria-label="Create Post"
      >
        <PlusSquare className="w-6 h-6" />
      </button>

      <NavLink
        to="/notifications"
        className={({ isActive }) =>
          `relative p-2.5 rounded-xl transition-colors ${
            isActive ? 'text-neutral-900 dark:text-white' : 'text-neutral-400 dark:text-neutral-500'
          }`
        }
        aria-label="Notifications"
      >
        <Heart className="w-6 h-6" />
        {unreadCount > 0 && (
          <span className="absolute top-1.5 right-1.5 w-2.5 h-2.5 rounded-full bg-neutral-900 dark:bg-white ring-2 ring-white dark:ring-[#0a0a0a]" />
        )}
      </NavLink>

      <NavLink
        to="/messages"
        className={({ isActive }) =>
          `p-2.5 rounded-xl transition-colors ${
            isActive ? 'text-neutral-900 dark:text-white' : 'text-neutral-400 dark:text-neutral-500'
          }`
        }
        aria-label="Messages"
      >
        <MessageCircle className="w-6 h-6" />
      </NavLink>

      <NavLink
        to={profilePath}
        className={({ isActive }) =>
          `p-2.5 rounded-xl transition-colors ${
            isActive ? 'text-neutral-900 dark:text-white' : 'text-neutral-400 dark:text-neutral-500'
          }`
        }
        aria-label="Profile"
      >
        <User className="w-6 h-6" />
      </NavLink>
    </nav>
  );
}
