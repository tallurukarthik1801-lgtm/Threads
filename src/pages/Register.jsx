import { useRef, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { Camera, Eye, EyeOff, Moon, Sun, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';
import {
  validateEmail,
  validateImageFile,
  validatePassword,
  validateUsername,
} from '../utils/validators';
import ThreadlyLogo from '../components/ThreadlyLogo';
import { Spinner } from '../components/SkeletonLoader';

export default function Register() {
  const { isAuthenticated, registerWithEmail } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const { toast } = useToast();
  const navigate = useNavigate();
  const fileInputRef = useRef(null);

  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [avatarFile, setAvatarFile] = useState(null);
  const [avatarPreview, setAvatarPreview] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  if (isAuthenticated) {
    return <Navigate to="/" replace />;
  }

  const handleAvatarChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const err = validateImageFile(file, 'avatar');
    if (err) {
      toast.error(err);
      e.target.value = '';
      return;
    }
    setAvatarFile(file);
    const reader = new FileReader();
    reader.onload = () => setAvatarPreview(reader.result);
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!fullName.trim()) {
      toast.error('Full name is required.');
      return;
    }

    const userErr = validateUsername(username);
    if (userErr) {
      toast.error(userErr);
      return;
    }

    const emailErr = validateEmail(email);
    if (emailErr) {
      toast.error(emailErr);
      return;
    }

    const passErr = validatePassword(password);
    if (passErr) {
      toast.error(passErr);
      return;
    }

    if (password !== confirmPassword) {
      toast.error('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const data = await registerWithEmail({
        email,
        password,
        fullName,
        username,
        avatarFile,
      });

      if (data?.session) {
        toast.success('Account created! Welcome to THREADLY.');
        navigate('/', { replace: true });
      } else {
        toast.success('Account created! Check your email to verify your account.');
        navigate('/login');
      }
    } catch (err) {
      toast.error(err.message || 'Registration failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col justify-between bg-white dark:bg-[#0a0a0a] px-4 py-8">
      <div className="flex justify-end max-w-md w-full mx-auto">
        <button
          type="button"
          onClick={toggleTheme}
          className="p-2 rounded-full border thread-border text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-900 transition-colors"
          aria-label="Toggle color theme"
        >
          {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>
      </div>

      <div className="w-full max-w-sm mx-auto space-y-6 animate-fade-in my-6">
        <div className="text-center space-y-2.5">
          <ThreadlyLogo size={44} className="mx-auto" />
          <h1 className="text-2xl font-extrabold tracking-tight text-neutral-900 dark:text-white">
            Create your account
          </h1>
          <p className="text-sm text-neutral-500">Join THREADLY in seconds.</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          {/* Profile Picture Upload */}
          <div className="flex flex-col items-center gap-2 pb-1">
            <div className="relative">
              {avatarPreview ? (
                <>
                  <img
                    src={avatarPreview}
                    alt="Avatar preview"
                    className="w-20 h-20 rounded-full object-cover border thread-border"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setAvatarFile(null);
                      setAvatarPreview(null);
                    }}
                    className="absolute -top-1 -right-1 p-1 rounded-full bg-neutral-900 text-white dark:bg-white dark:text-black"
                    aria-label="Remove profile photo"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="w-20 h-20 rounded-full border-2 border-dashed border-neutral-300 dark:border-neutral-700 flex flex-col items-center justify-center gap-1 text-neutral-400 hover:text-neutral-900 dark:hover:text-white hover:border-neutral-500 transition-colors"
                >
                  <Camera className="w-5 h-5" />
                  <span className="text-[10px] font-semibold">Photo</span>
                </button>
              )}
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                onChange={handleAvatarChange}
                className="hidden"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1">Full name</label>
            <input
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Alex Rivera"
              className="thread-input"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1">Username</label>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/\s/g, ''))}
              placeholder="alex.rivera"
              className="thread-input"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1">Email</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="alex@example.com"
              autoComplete="email"
              className="thread-input"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1">Password</label>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 8 characters"
                autoComplete="new-password"
                className="thread-input pr-10"
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-400"
                aria-label="Toggle password visibility"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1">Confirm password</label>
            <input
              type={showPassword ? 'text' : 'password'}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Re-enter password"
              autoComplete="new-password"
              className="thread-input"
              required
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full thread-btn-primary py-3 mt-1"
          >
            {submitting ? <Spinner size="sm" /> : 'Create account'}
          </button>
        </form>

        <p className="text-center text-sm text-neutral-500">
          Already have an account?{' '}
          <Link
            to="/login"
            className="font-semibold text-neutral-900 dark:text-white hover:underline"
          >
            Log in
          </Link>
        </p>
      </div>

      <p className="text-center text-xs text-neutral-400">THREADLY &copy; {new Date().getFullYear()}</p>
    </div>
  );
}
