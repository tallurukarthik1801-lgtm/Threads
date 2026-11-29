import { NavLink, Link } from 'react-router-dom';
import {
  Home,
  Search,
  PlusSquare,
  Heart,
  MessageCircle,
  User,
  Settings,
  Sun,
  Moon,
  LogOut,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import ThreadlyLogo from './ThreadlyLogo';
import Avatar from './Avatar';

export default function Sidebar({ unreadCount = 0, onOpenCreatePost }) {
  const { profile, signOut } = useAuth();
  const { isDark, toggleTheme } = useTheme();

  const profilePath = profile?.username ? `/profile/${profile.username}` : '/profile';

  const navItems = [
    { to: '/', label: 'Home', icon: Home, end: true },
    { to: '/search', label: 'Search', icon: Search },
    {
      action: onOpenCreatePost,
      label: 'Create Post',
      icon: PlusSquare,
    },
    {
      to: '/notifications',
      label: 'Notifications',
      icon: Heart,
      badge: unreadCount > 0 ? unreadCount : null,
    },
    { to: '/messages', label: 'Messages', icon: MessageCircle },
    { to: profilePath, label: 'Profile', icon: User },
    { to: '/settings', label: 'Settings', icon: Settings },
  ];

  return (
    <aside className="hidden md:flex flex-col justify-between sticky top-0 h-screen w-20 xl:w-64 shrink-0 border-r thread-border px-3 xl:px-5 py-6 bg-white/95 dark:bg-[#0a0a0a]/95 backdrop-blur-md z-30">
      <div className="space-y-7">
        {/* Top Brand Logo */}
        <Link
          to="/"
          className="flex items-center justify-center xl:justify-start px-2 py-1 rounded-xl hover:opacity-85 transition-opacity"
        >
          <ThreadlyLogo size={34} showWordmark={false} className="xl:hidden" />
          <ThreadlyLogo size={34} showWordmark={true} className="hidden xl:inline-flex" />
        </Link>

        {/* Main Navigation */}
        <nav className="space-y-1.5" aria-label="Primary Navigation">
          {navItems.map((item) => {
            const Icon = item.icon;

            if (item.action) {
              return (
                <button
                  key={item.label}
                  type="button"
                  onClick={item.action}
                  className="w-full flex items-center justify-center xl:justify-start gap-3.5 px-3 py-3 rounded-2xl text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-900 hover:text-neutral-900 dark:hover:text-white transition-all group"
                >
                  <Icon className="w-6 h-6 shrink-0 group-hover:scale-105 transition-transform" />
                  <span className="hidden xl:inline text-[15px] font-medium">
                    {item.label}
                  </span>
                </button>
              );
            }

            return (
              <NavLink
                key={item.label}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `relative flex items-center justify-center xl:justify-start gap-3.5 px-3 py-3 rounded-2xl transition-all group ${
                    isActive
                      ? 'bg-neutral-100 dark:bg-neutral-900 text-neutral-900 dark:text-white font-semibold'
                      : 'text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100/80 dark:hover:bg-neutral-900/70 hover:text-neutral-900 dark:hover:text-white font-medium'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    <div className="relative">
                      <Icon
                        className={`w-6 h-6 shrink-0 transition-transform group-hover:scale-105 ${
                          isActive ? 'stroke-[2.4]' : 'stroke-[1.9]'
                        }`}
                      />
                      {item.badge && (
                        <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-neutral-900 dark:bg-white text-white dark:text-black text-[10px] font-bold flex items-center justify-center">
                          {item.badge > 99 ? '99+' : item.badge}
                        </span>
                      )}
                    </div>
                    <span className="hidden xl:inline text-[15px]">{item.label}</span>
                  </>
                )}
              </NavLink>
            );
          })}
        </nav>
      </div>

      {/* Bottom Controls */}
      <div className="space-y-2">
        <button
          type="button"
          onClick={toggleTheme}
          className="w-full flex items-center justify-center xl:justify-start gap-3.5 px-3 py-2.5 rounded-2xl text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-900 hover:text-neutral-900 dark:hover:text-white transition-all"
          aria-label="Toggle theme"
        >
          {isDark ? <Sun className="w-5 h-5 shrink-0" /> : <Moon className="w-5 h-5 shrink-0" />}
          <span className="hidden xl:inline text-sm font-medium">
            {isDark ? 'Light mode' : 'Dark mode'}
          </span>
        </button>

        {profile && (
          <div className="flex items-center justify-center xl:justify-between gap-2 p-2 rounded-2xl border border-transparent xl:border-neutral-200 xl:dark:border-neutral-800/80">
            <Link
              to={profilePath}
              className="flex items-center gap-2.5 min-w-0"
              title={profile.username}
            >
              <Avatar
                src={profile.avatar_url}
                name={profile.full_name}
                username={profile.username}
                size="sm"
              />
              <div className="hidden xl:block min-w-0">
                <p className="text-sm font-semibold text-neutral-900 dark:text-white truncate">
                  {profile.full_name || profile.username}
                </p>
                <p className="text-xs text-neutral-500 truncate">@{profile.username}</p>
              </div>
            </Link>
            <button
              type="button"
              onClick={signOut}
              title="Log out"
              className="hidden xl:inline-flex p-2 rounded-full text-neutral-500 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    </aside>
  );
}
