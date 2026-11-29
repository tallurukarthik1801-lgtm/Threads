import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { validatePassword } from '../utils/validators';
import ThreadlyLogo from '../components/ThreadlyLogo';
import { Spinner } from '../components/SkeletonLoader';

export default function ResetPassword() {
  const { updatePassword } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const err = validatePassword(password);
    if (err) {
      toast.error(err);
      return;
    }
    if (password !== confirmPassword) {
      toast.error('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      await updatePassword(password);
      toast.success('Password updated! Redirecting...');
      navigate('/', { replace: true });
    } catch (err) {
      toast.error(err.message || 'Could not update password.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-white dark:bg-[#0a0a0a] px-4 py-8">
      <div className="w-full max-w-sm space-y-6 animate-fade-in">
        <div className="text-center space-y-3">
          <ThreadlyLogo size={44} className="mx-auto" />
          <h1 className="text-2xl font-extrabold tracking-tight">Choose a new password</h1>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold mb-1.5">New password</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 8 characters"
              className="thread-input"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1.5">Confirm new password</label>
            <input
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Re-enter new password"
              className="thread-input"
              required
            />
          </div>

          <button type="submit" disabled={submitting} className="w-full thread-btn-primary py-3">
            {submitting ? <Spinner size="sm" /> : 'Update password'}
          </button>
        </form>
      </div>
    </div>
  );
}
