import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, MailCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { validateEmail } from '../utils/validators';
import ThreadlyLogo from '../components/ThreadlyLogo';
import { Spinner } from '../components/SkeletonLoader';

export default function ForgotPassword() {
  const { resetPasswordRequest } = useAuth();
  const { toast } = useToast();

  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const err = validateEmail(email);
    if (err) {
      toast.error(err);
      return;
    }

    setSubmitting(true);
    try {
      await resetPasswordRequest(email);
      setSent(true);
      toast.success('Password reset email sent');
    } catch (err) {
      toast.error(err.message || 'Could not send reset email.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-white dark:bg-[#0a0a0a] px-4 py-8">
      <div className="w-full max-w-sm space-y-6 animate-fade-in">
        <div className="text-center space-y-3">
          <ThreadlyLogo size={44} className="mx-auto" />
          <h1 className="text-2xl font-extrabold tracking-tight">Reset your password</h1>
          <p className="text-sm text-neutral-500">
            Enter your account email and we&apos;ll send you a reset link.
          </p>
        </div>

        {sent ? (
          <div className="thread-card p-6 text-center space-y-3">
            <MailCheck className="w-8 h-8 mx-auto text-neutral-900 dark:text-white" />
            <p className="text-sm font-semibold">Check your inbox</p>
            <p className="text-xs text-neutral-500">
              We sent a password reset link to <span className="font-medium">{email}</span>.
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold mb-1.5">Email address</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="thread-input"
                required
              />
            </div>

            <button type="submit" disabled={submitting} className="w-full thread-btn-primary py-3">
              {submitting ? <Spinner size="sm" /> : 'Send reset link'}
            </button>
          </form>
        )}

        <div className="text-center">
          <Link
            to="/login"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-neutral-500 hover:text-neutral-900 dark:hover:text-white"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to login</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
