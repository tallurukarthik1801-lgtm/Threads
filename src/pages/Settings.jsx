import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  User,
  Lock,
  Sun,
  Moon,
  Shield,
  Bell,
  Ban,
  LogOut,
  Trash2,
  Link2,
  Unlink,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';
import {
  deleteOwnAccount,
  fetchBlockedUsers,
  unblockUser,
  updateProfile,
} from '../services/userService';
import { validatePassword } from '../utils/validators';
import Navbar from '../components/Navbar';
import Avatar from '../components/Avatar';
import Modal from '../components/Modal';
import { Spinner } from '../components/SkeletonLoader';

export default function Settings() {
  const { user, profile, refreshProfile, signOut, updatePassword, linkGoogleAccount, unlinkGoogleAccount } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const { toast } = useToast();
  const navigate = useNavigate();

  // Account info
  const [fullName, setFullName] = useState(profile?.full_name || '');
  const [username, setUsername] = useState(profile?.username || '');
  const [bio, setBio] = useState(profile?.bio || '');
  const [savingAccount, setSavingAccount] = useState(false);

  // Password
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);

  // Privacy & Notification settings
  const [isPrivate, setIsPrivate] = useState(Boolean(profile?.is_private));
  const [showOnline, setShowOnline] = useState(
    profile?.privacy_settings?.show_online_status !== false
  );
  const [notifSettings, setNotifSettings] = useState({
    likes: profile?.notification_settings?.likes !== false,
    comments: profile?.notification_settings?.comments !== false,
    follows: profile?.notification_settings?.follows !== false,
    mentions: profile?.notification_settings?.mentions !== false,
    reposts: profile?.notification_settings?.reposts !== false,
  });

  // Blocked users
  const [blockedUsers, setBlockedUsers] = useState([]);
  const [loadingBlocked, setLoadingBlocked] = useState(true);

  // Delete account modal
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [deletingAccount, setDeletingAccount] = useState(false);

  useEffect(() => {
    if (profile) {
      setFullName(profile.full_name || '');
      setUsername(profile.username || '');
      setBio(profile.bio || '');
      setIsPrivate(Boolean(profile.is_private));
      setShowOnline(profile.privacy_settings?.show_online_status !== false);
      setNotifSettings({
        likes: profile.notification_settings?.likes !== false,
        comments: profile.notification_settings?.comments !== false,
        follows: profile.notification_settings?.follows !== false,
        mentions: profile.notification_settings?.mentions !== false,
        reposts: profile.notification_settings?.reposts !== false,
      });
    }
  }, [profile]);

  useEffect(() => {
    if (!user) return;
    fetchBlockedUsers(user.id)
      .then(setBlockedUsers)
      .catch(() => {})
      .finally(() => setLoadingBlocked(false));
  }, [user]);

  const handleSaveAccount = async (e) => {
    e.preventDefault();
    if (!user) return;
    setSavingAccount(true);
    try {
      await updateProfile(user.id, {
        full_name: fullName.trim(),
        username: username.trim().toLowerCase(),
        bio: bio.trim(),
      });
      await refreshProfile();
      toast.success('Account details updated');
    } catch (err) {
      toast.error(err.message || 'Could not update account details.');
    } finally {
      setSavingAccount(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    const err = validatePassword(newPassword);
    if (err) {
      toast.error(err);
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error('Passwords do not match.');
      return;
    }
    setSavingPassword(true);
    try {
      await updatePassword(newPassword);
      setNewPassword('');
      setConfirmPassword('');
      toast.success('Password updated');
    } catch (err) {
      toast.error(err.message || 'Failed to update password.');
    } finally {
      setSavingPassword(false);
    }
  };

  const handleTogglePrivacy = async (field, nextVal) => {
    if (!user) return;
    try {
      if (field === 'is_private') {
        setIsPrivate(nextVal);
        await updateProfile(user.id, { is_private: nextVal });
      } else if (field === 'show_online_status') {
        setShowOnline(nextVal);
        await updateProfile(user.id, {
          privacy_settings: {
            ...(profile?.privacy_settings || {}),
            show_online_status: nextVal,
          },
        });
      }
      await refreshProfile();
      toast.success('Privacy preference saved');
    } catch (err) {
      toast.error(err.message || 'Failed to save privacy preference.');
    }
  };

  const handleToggleNotification = async (key) => {
    if (!user) return;
    const updated = { ...notifSettings, [key]: !notifSettings[key] };
    setNotifSettings(updated);
    try {
      await updateProfile(user.id, { notification_settings: updated });
      await refreshProfile();
    } catch (err) {
      toast.error(err.message || 'Could not update notification settings.');
    }
  };

  const handleUnblock = async (blockedId) => {
    if (!user) return;
    try {
      await unblockUser(user.id, blockedId);
      setBlockedUsers((prev) => prev.filter((u) => u.id !== blockedId));
      toast.info('User unblocked');
    } catch (err) {
      toast.error(err.message || 'Could not unblock user.');
    }
  };

  const handleLogout = async () => {
    await signOut();
    navigate('/login');
  };

  const handleDeleteAccount = async () => {
    if (deleteConfirmText !== 'DELETE') {
      toast.error('Please type DELETE to confirm.');
      return;
    }
    setDeletingAccount(true);
    try {
      await deleteOwnAccount();
      await signOut().catch(() => {});
      toast.info('Your account has been permanently deleted.');
      navigate('/register');
    } catch (err) {
      toast.error(err.message || 'Could not delete account.');
    } finally {
      setDeletingAccount(false);
    }
  };

  return (
    <div>
      <Navbar title="Settings" />

      <div className="p-4 sm:p-6 space-y-6">
        {/* 1. Edit Account Information */}
        <section className="thread-card p-5 space-y-4">
          <div className="flex items-center gap-2.5">
            <User className="w-4 h-4 text-neutral-500" />
            <h2 className="text-sm font-bold">Account Information</h2>
          </div>

          <form onSubmit={handleSaveAccount} className="space-y-3.5">
            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">Full name</label>
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="thread-input"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Username</label>
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value.toLowerCase())}
                  className="thread-input"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">Email</label>
              <input
                type="email"
                value={user?.email || ''}
                disabled
                className="thread-input opacity-60 cursor-not-allowed"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">Bio</label>
              <textarea
                rows={2}
                value={bio}
                onChange={(e) => setBio(e.target.value.slice(0, 200))}
                className="thread-input resize-none"
              />
            </div>

            <div className="flex justify-end">
              <button type="submit" disabled={savingAccount} className="thread-btn-primary">
                {savingAccount ? <Spinner size="sm" /> : 'Save account'}
              </button>
            </div>
          </form>
        </section>

        {/* 2. Appearance (Light/Dark Mode) */}
        <section className="thread-card p-5 space-y-3">
          <div className="flex items-center gap-2.5">
            <Link2 className="w-4 h-4 text-neutral-500" />
            <h2 className="text-sm font-bold">Connected accounts</h2>
          </div>
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-sm font-semibold">Google</p>
              <p className="text-xs text-neutral-500">
                {(user?.identities || []).some((identity) => identity.provider === 'google')
                  ? 'Google account is connected to this THREADLY account.'
                  : 'Connect Google to sign in with Google using this account.'}
              </p>
            </div>
            {(user?.identities || []).some((identity) => identity.provider === 'google') ? (
              <button
                type="button"
                disabled={googleBusy || (user?.identities || []).length <= 1}
                onClick={async () => {
                  setGoogleBusy(true);
                  try {
                    await unlinkGoogleAccount();
                    toast.success('Google account disconnected.');
                  } catch (err) {
                    toast.error(err.message || 'Could not disconnect Google.');
                  } finally {
                    setGoogleBusy(false);
                  }
                }}
                className="thread-btn-secondary px-3 py-2 text-xs"
              >
                <Unlink className="w-3.5 h-3.5 mr-1.5" /> Disconnect
              </button>
            ) : (
              <button
                type="button"
                disabled={googleBusy}
                onClick={async () => {
                  setGoogleBusy(true);
                  try {
                    await linkGoogleAccount();
                  } catch (err) {
                    toast.error(err.message || 'Could not connect Google.');
                    setGoogleBusy(false);
                  }
                }}
                className="thread-btn-primary px-3 py-2 text-xs"
              >
                {googleBusy ? <Spinner size="sm" /> : 'Connect Google'}
              </button>
            )}
          </div>
          <p className="text-xs text-neutral-400">
            You must configure Google OAuth in Supabase and Google Cloud before connecting.
          </p>
        </section>

        <section className="thread-card p-5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            {isDark ? <Moon className="w-4 h-4 text-neutral-400" /> : <Sun className="w-4 h-4 text-neutral-500" />}
            <div>
              <h2 className="text-sm font-bold">Appearance</h2>
              <p className="text-xs text-neutral-500">
                Currently using {isDark ? 'Dark' : 'Light'} mode
              </p>
            </div>
          </div>

          <button type="button" onClick={toggleTheme} className="thread-btn-secondary">
            Switch to {isDark ? 'Light' : 'Dark'}
          </button>
        </section>

        {/* 3. Change Password */}
        <section className="thread-card p-5 space-y-4">
          <div className="flex items-center gap-2.5">
            <Lock className="w-4 h-4 text-neutral-500" />
            <h2 className="text-sm font-bold">Change Password</h2>
          </div>

          <form onSubmit={handleChangePassword} className="space-y-3">
            <div className="grid sm:grid-cols-2 gap-3">
              <input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="New password (min 8 chars)"
                className="thread-input"
              />
              <input
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Confirm new password"
                className="thread-input"
              />
            </div>
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={savingPassword || !newPassword}
                className="thread-btn-secondary"
              >
                {savingPassword ? <Spinner size="sm" /> : 'Update password'}
              </button>
            </div>
          </form>
        </section>

        {/* 4. Privacy Settings */}
        <section className="thread-card p-5 space-y-4">
          <div className="flex items-center gap-2.5">
            <Shield className="w-4 h-4 text-neutral-500" />
            <h2 className="text-sm font-bold">Privacy</h2>
          </div>

          <div className="space-y-3">
            <label className="flex items-center justify-between gap-4 cursor-pointer">
              <div>
                <p className="text-sm font-medium">Private profile</p>
                <p className="text-xs text-neutral-500">
                  Only approved followers can see your posts
                </p>
              </div>
              <input
                type="checkbox"
                checked={isPrivate}
                onChange={(e) => handleTogglePrivacy('is_private', e.target.checked)}
                className="w-4 h-4 accent-neutral-900 dark:accent-white"
              />
            </label>

            <label className="flex items-center justify-between gap-4 cursor-pointer pt-2 border-t thread-border">
              <div>
                <p className="text-sm font-medium">Show online status</p>
                <p className="text-xs text-neutral-500">
                  Display an active indicator in direct messages
                </p>
              </div>
              <input
                type="checkbox"
                checked={showOnline}
                onChange={(e) => handleTogglePrivacy('show_online_status', e.target.checked)}
                className="w-4 h-4 accent-neutral-900 dark:accent-white"
              />
            </label>
          </div>
        </section>

        {/* 5. Notification Settings */}
        <section className="thread-card p-5 space-y-4">
          <div className="flex items-center gap-2.5">
            <Bell className="w-4 h-4 text-neutral-500" />
            <h2 className="text-sm font-bold">Notifications</h2>
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            {[
              { key: 'likes', label: 'Likes' },
              { key: 'comments', label: 'Comments & replies' },
              { key: 'follows', label: 'New followers' },
              { key: 'mentions', label: 'Mentions (@username)' },
              { key: 'reposts', label: 'Reposts' },
            ].map((item) => (
              <label
                key={item.key}
                className="flex items-center justify-between gap-3 p-3 rounded-xl border thread-border cursor-pointer"
              >
                <span className="text-sm font-medium">{item.label}</span>
                <input
                  type="checkbox"
                  checked={notifSettings[item.key]}
                  onChange={() => handleToggleNotification(item.key)}
                  className="w-4 h-4 accent-neutral-900 dark:accent-white"
                />
              </label>
            ))}
          </div>
        </section>

        {/* 6. Blocked Users */}
        <section className="thread-card p-5 space-y-4">
          <div className="flex items-center gap-2.5">
            <Ban className="w-4 h-4 text-neutral-500" />
            <h2 className="text-sm font-bold">Blocked Accounts</h2>
          </div>

          {loadingBlocked ? (
            <Spinner size="sm" />
          ) : blockedUsers.length === 0 ? (
            <p className="text-xs text-neutral-500">You haven&apos;t blocked anyone.</p>
          ) : (
            <div className="divide-y divide-neutral-100 dark:divide-neutral-800/70">
              {blockedUsers.map((blocked) => (
                <div key={blocked.id} className="flex items-center justify-between py-2.5">
                  <div className="flex items-center gap-3 min-w-0">
                    <Avatar
                      src={blocked.avatar_url}
                      name={blocked.full_name}
                      username={blocked.username}
                      size="sm"
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold truncate">
                        {blocked.full_name || blocked.username}
                      </p>
                      <p className="text-xs text-neutral-500 truncate">@{blocked.username}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleUnblock(blocked.id)}
                    className="thread-btn-secondary py-1.5 px-3 text-xs"
                  >
                    Unblock
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* 7. Session & Danger Zone */}
        <section className="thread-card p-5 space-y-3">
          <button
            type="button"
            onClick={handleLogout}
            className="w-full thread-btn-secondary justify-center py-2.5"
          >
            <LogOut className="w-4 h-4" />
            <span>Log out</span>
          </button>

          <button
            type="button"
            onClick={() => setDeleteModalOpen(true)}
            className="w-full inline-flex items-center justify-center gap-2 rounded-full border border-red-500/40 text-red-600 dark:text-red-400 font-semibold px-4 py-2.5 text-sm hover:bg-red-500/10 transition-colors"
          >
            <Trash2 className="w-4 h-4" />
            <span>Delete account</span>
          </button>
        </section>
      </div>

      {/* Delete Account Confirmation Modal */}
      <Modal
        isOpen={deleteModalOpen}
        onClose={() => setDeleteModalOpen(false)}
        title="Delete Account"
        maxWidth="max-w-md"
      >
        <div className="p-5 space-y-4">
          <p className="text-sm text-neutral-600 dark:text-neutral-300">
            This permanently deletes your profile, posts, comments, likes, and messages. This action
            cannot be undone.
          </p>
          <div>
            <label className="block text-xs font-semibold mb-1.5">
              Type <code>DELETE</code> to confirm
            </label>
            <input
              type="text"
              value={deleteConfirmText}
              onChange={(e) => setDeleteConfirmText(e.target.value)}
              placeholder="DELETE"
              className="thread-input"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setDeleteModalOpen(false)}
              className="thread-btn-secondary"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleDeleteAccount}
              disabled={deletingAccount || deleteConfirmText !== 'DELETE'}
              className="inline-flex items-center justify-center gap-2 rounded-full bg-red-600 text-white font-semibold px-4 py-2 text-sm hover:bg-red-700 disabled:opacity-40"
            >
              {deletingAccount ? <Spinner size="sm" /> : 'Permanently delete'}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
