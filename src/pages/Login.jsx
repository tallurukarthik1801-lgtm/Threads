
import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, Sun, Moon } from 'lucide-react';

import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';
import { validateEmail } from '../utils/validators';
import ThreadlyLogo from '../components/ThreadlyLogo';
import { Spinner } from '../components/SkeletonLoader';

export default function Login() {
  const { isAuthenticated, signInWithEmail, signInWithGoogle } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const { toast } = useToast();

  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);

  const from = location.state?.from?.pathname || '/';

  if (isAuthenticated) {
    return <Navigate to={from} replace />;
  }

  // EMAIL AND PASSWORD LOGIN
  const handleSubmit = async (e) => {
    e.preventDefault();

    if (submitting || googleBusy) return;

    const cleanEmail = email.trim().toLowerCase();

    const emailError = validateEmail(cleanEmail);

    if (emailError) {
      toast.error(emailError);
      return;
    }

    if (!password) {
      toast.error('Please enter your password.');
      return;
    }

    setSubmitting(true);

    try {
      await signInWithEmail({
        email: cleanEmail,
        password,
      });

      toast.success('Welcome back to THREADLY!');

      navigate(from, { replace: true });
    } catch (error) {
      console.error('THREADLY login error:', error);

      const message = error?.message || '';

      if (
        message.toLowerCase().includes('invalid login credentials')
      ) {
        toast.error(
          'Incorrect email or password. Please check your details or reset your password.'
        );
      } else if (
        message.toLowerCase().includes('email not confirmed')
      ) {
        toast.error('Please confirm your email before logging in.');
      } else if (
        message.toLowerCase().includes('too many requests')
      ) {
        toast.error('Too many login attempts. Please try again later.');
      } else {
        toast.error(message || 'Unable to log in. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  // GOOGLE LOGIN
  const handleGoogleLogin = async () => {
    if (googleBusy || submitting) return;

    setGoogleBusy(true);

    try {
      await signInWithGoogle();
    } catch (error) {
      console.error('THREADLY Google login error:', error);

      toast.error(
        error?.message || 'Could not start Google sign-in.'
      );

      setGoogleBusy(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col justify-between bg-white dark:bg-[#0a0a0a] px-4 py-8">

      {/* THEME BUTTON */}
      <div className="flex justify-end max-w-md w-full mx-auto">
        <button
          type="button"
          onClick={toggleTheme}
          className="p-2 rounded-full border thread-border text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-900 transition-colors"
          aria-label="Toggle color theme"
        >
          {isDark ? (
            <Sun className="w-4 h-4" />
          ) : (
            <Moon className="w-4 h-4" />
          )}
        </button>
      </div>

      {/* LOGIN FORM */}
      <div className="w-full max-w-sm mx-auto space-y-6 animate-fade-in">

        {/* LOGO */}
        <div className="text-center space-y-3">
          <ThreadlyLogo
            size={48}
            className="mx-auto"
          />

          <h1 className="text-2xl font-extrabold tracking-tight text-neutral-900 dark:text-white">
            Log in to THREADLY
          </h1>

          <p className="text-sm text-neutral-500">
            Join real-time conversations with a minimal, noise-free feed.
          </p>
        </div>

        {/* EMAIL LOGIN */}
        <form
          onSubmit={handleSubmit}
          className="space-y-3.5"
        >

          {/* EMAIL */}
          <div>
            <label
              htmlFor="login-email"
              className="block text-xs font-semibold mb-1.5"
            >
              Email
            </label>

            <input
              id="login-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              autoComplete="email"
              autoCapitalize="none"
              spellCheck={false}
              className="thread-input"
              required
            />
          </div>

          {/* PASSWORD */}
          <div>
            <div className="flex items-center justify-between mb-1.5">

              <label
                htmlFor="login-password"
                className="block text-xs font-semibold"
              >
                Password
              </label>

              <Link
                to="/forgot-password"
                className="text-xs text-neutral-500 hover:text-neutral-900 dark:hover:text-white hover:underline"
              >
                Forgot password?
              </Link>

            </div>

            <div className="relative">

              <input
                id="login-password"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                autoComplete="current-password"
                className="thread-input pr-10"
                required
              />

              <button
                type="button"
                onClick={() =>
                  setShowPassword((previous) => !previous)
                }
                className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200"
                aria-label={
                  showPassword ? 'Hide password' : 'Show password'
                }
              >
                {showPassword ? (
                  <EyeOff className="w-4 h-4" />
                ) : (
                  <Eye className="w-4 h-4" />
                )}
              </button>

            </div>
          </div>

          {/* LOGIN BUTTON */}
          <button
            type="submit"
            disabled={submitting || googleBusy}
            className="w-full thread-btn-primary py-3 mt-1 disabled:opacity-60"
          >
            {submitting ? (
              <Spinner size="sm" />
            ) : (
              'Log in'
            )}
          </button>

        </form>

        {/* DIVIDER */}
        <div className="relative flex items-center py-1">

          <div className="flex-1 border-t thread-border" />

          <span className="px-3 text-xs text-neutral-400 uppercase tracking-wider">
            OR
          </span>

          <div className="flex-1 border-t thread-border" />

        </div>

        {/* GOOGLE LOGIN */}
        <button
          type="button"
          onClick={handleGoogleLogin}
          disabled={googleBusy || submitting}
          className="w-full thread-btn-secondary py-3 disabled:opacity-60"
        >
          {googleBusy ? (
            <Spinner size="sm" />
          ) : (
            <>
              <svg
                className="w-4 h-4"
                viewBox="0 0 24 24"
                aria-hidden="true"
              >
                <path
                  fill="currentColor"
                  d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27 3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10 5.35 0 9.25-3.67 9.25-9.09 0-1.15-.15-1.81-.15-1.81Z"
                />
              </svg>

              <span>Continue with Google</span>
            </>
          )}
        </button>

        {/* REGISTER LINK */}
        <p className="text-center text-sm text-neutral-500">

          Don't have an account?{' '}

          <Link
            to="/register"
            className="font-semibold text-neutral-900 dark:text-white hover:underline"
          >
            Sign up
          </Link>

        </p>

      </div>

      {/* FOOTER */}
      <p className="text-center text-xs text-neutral-400">
        THREADLY &copy; {new Date().getFullYear()}
      </p>

    </div>
  );
}
