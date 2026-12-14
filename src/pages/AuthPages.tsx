import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { CheckCircle2, Lock, Mail } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { UserRole } from '../types/models';
import { isValidIndianPhone } from '../utils/formatters';

function getPortalForRole(role: UserRole): string {
  if (role === UserRole.ADMIN) return '/admin';
  if (role === UserRole.TECHNICIAN) return '/technician';
  return '/customer';
}

function mapFirebaseAuthError(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err);
  if (msg.includes('EMAIL_NOT_VERIFIED')) {
    return 'Please verify your email address using the link sent to your inbox before accessing the portal.';
  }
  if (msg.includes('auth/operation-not-allowed')) {
    return 'Configuration required: Enable Email/Password Sign-in in Firebase Console -> Authentication -> Sign-in method.';
  }
  if (msg.includes('auth/invalid-credential') || msg.includes('auth/wrong-password')) {
    return 'Invalid email or password. Please check your credentials or use Forgot Password.';
  }
  if (msg.includes('auth/user-not-found')) {
    return 'No account found with this email address.';
  }
  if (msg.includes('auth/email-already-in-use')) {
    return 'An account with this email already exists. Please sign in instead.';
  }
  if (msg.includes('auth/popup-closed-by-user')) {
    return 'Google sign-in popup was closed before completing authentication.';
  }
  return msg;
}

export const LoginPage: React.FC = () => {
  const { firebaseUser, isEmailVerified, role, loginWithEmail, loginWithGoogle, sendPasswordReset } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from;

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [forgotMode, setForgotMode] = useState(false);
  const [resetSent, setResetSent] = useState(false);

  useEffect(() => {
    if (firebaseUser && isEmailVerified && role) {
      navigate(from || getPortalForRole(role), { replace: true });
    }
  }, [firebaseUser, isEmailVerified, role, navigate, from]);

  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const userRole = await loginWithEmail(email, password);
      navigate(from || getPortalForRole(userRole), { replace: true });
    } catch (err) {
      setError(mapFirebaseAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleGoogle = async () => {
    setError('');
    setLoading(true);
    try {
      const userRole = await loginWithGoogle();
      navigate(from || getPortalForRole(userRole), { replace: true });
    } catch (err) {
      setError(mapFirebaseAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!email.trim()) {
      setError('Enter your registered email address.');
      return;
    }
    setLoading(true);
    try {
      await sendPasswordReset(email);
      setResetSent(true);
    } catch (err) {
      setError(mapFirebaseAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[75vh] bg-slate-50 flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-8">
        <div className="flex items-center gap-2 text-xs font-semibold text-[#0891B2]">
          <Lock className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Anam Networks Portal</span>
        </div>
        <h1 className="mt-2 text-2xl font-bold text-[#0B1D39]">
          {forgotMode ? 'Reset Your Password' : 'Sign In to Service Portal'}
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          {forgotMode
            ? 'Enter your email address to receive a password reset link.'
            : 'Access your customer broadband dashboard, technician jobs, or admin console.'}
        </p>

        {error && (
          <div role="alert" className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
            {error}
          </div>
        )}

        {forgotMode ? (
          resetSent ? (
            <div className="mt-6 rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-xs text-emerald-800 space-y-2">
              <div className="flex items-center gap-2 font-bold">
                <CheckCircle2 className="h-4 w-4" /> Password reset email sent
              </div>
              <p>Check your inbox for a link to set a new password.</p>
              <button
                type="button"
                onClick={() => {
                  setForgotMode(false);
                  setResetSent(false);
                }}
                className="font-semibold text-[#0B1D39] underline"
              >
                Return to Sign In
              </button>
            </div>
          ) : (
            <form onSubmit={handleReset} className="mt-6 space-y-4">
              <div>
                <label htmlFor="reset-email" className="block text-xs font-semibold text-slate-700 mb-1">
                  Email Address
                </label>
                <input
                  id="reset-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#0891B2] focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-lg bg-[#0B1D39] py-2.5 px-4 text-sm font-semibold text-white hover:bg-[#142F59] disabled:opacity-60"
              >
                {loading ? 'Sending...' : 'Send Reset Link'}
              </button>
              <button
                type="button"
                onClick={() => setForgotMode(false)}
                className="w-full text-center text-xs font-semibold text-slate-600 hover:text-slate-900"
              >
                Back to Sign In
              </button>
            </form>
          )
        ) : (
          <>
            <div className="mt-6">
              <button
                type="button"
                disabled={loading}
                onClick={() => void handleGoogle()}
                className="w-full flex items-center justify-center gap-2.5 rounded-lg border border-slate-300 bg-white py-2.5 px-4 text-sm font-semibold text-slate-800 hover:bg-slate-50 transition-colors"
              >
                <Mail className="h-4 w-4 text-[#0891B2]" aria-hidden="true" />
                Continue with Google
              </button>
            </div>

            <div className="my-5 flex items-center gap-3 text-xs text-slate-400">
              <div className="h-px flex-1 bg-slate-200" />
              <span>or sign in with email</span>
              <div className="h-px flex-1 bg-slate-200" />
            </div>

            <form onSubmit={handleEmailLogin} className="space-y-4">
              <div>
                <label htmlFor="login-email" className="block text-xs font-semibold text-slate-700 mb-1">
                  Email Address
                </label>
                <input
                  id="login-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#0891B2] focus:outline-none"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label htmlFor="login-password" className="block text-xs font-semibold text-slate-700">
                    Password
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setError('');
                      setForgotMode(true);
                    }}
                    className="text-xs font-semibold text-[#0891B2] hover:underline"
                  >
                    Forgot password?
                  </button>
                </div>
                <input
                  id="login-password"
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#0891B2] focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-lg bg-[#0B1D39] py-2.5 px-4 text-sm font-semibold text-white hover:bg-[#142F59] disabled:opacity-60 transition-colors"
              >
                {loading ? 'Signing In...' : 'Sign In'}
              </button>
            </form>

            <p className="mt-6 text-center text-xs text-slate-600">
              New customer?{' '}
              <Link to="/register" className="font-semibold text-[#0891B2] hover:underline">
                Create a Customer Account
              </Link>
            </p>
          </>
        )}
      </div>
    </div>
  );
};

export const RegisterPage: React.FC = () => {
  const { registerWithEmail, loginWithGoogle, resendVerificationEmail, refreshUserProfile, firebaseUser, isEmailVerified, role } = useAuth();
  const navigate = useNavigate();

  const [displayName, setDisplayName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [verificationPending, setVerificationPending] = useState(false);

  useEffect(() => {
    if (firebaseUser && isEmailVerified && role) {
      navigate(getPortalForRole(role), { replace: true });
    }
  }, [firebaseUser, isEmailVerified, role, navigate]);

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (displayName.trim().length < 2) {
      setError('Enter your full name.');
      return;
    }
    if (!isValidIndianPhone(phone)) {
      setError('Enter a valid 10-digit Indian mobile number.');
      return;
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }
    setLoading(true);
    try {
      await registerWithEmail({ displayName, email, password, phone });
      setVerificationPending(true);
    } catch (err) {
      setError(mapFirebaseAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[75vh] bg-slate-50 flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-8">
        <h1 className="text-2xl font-bold text-[#0B1D39]">Create Customer Account</h1>
        <p className="mt-1 text-sm text-slate-600">
          Manage broadband plans, CCTV requests, GST invoices, and hardware orders.
        </p>

        {error && (
          <div role="alert" className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
            {error}
          </div>
        )}

        {verificationPending ? (
          <div className="mt-6 space-y-4 rounded-lg border border-cyan-200 bg-cyan-50/40 p-5">
            <h2 className="text-base font-bold text-[#0B1D39]">Verification Email Sent</h2>
            <p className="text-xs text-slate-700 leading-relaxed">
              We sent a verification link to <strong>{email}</strong>. Click the link in your inbox, then press Continue below.
            </p>
            <button
              type="button"
              onClick={() => void refreshUserProfile()}
              className="w-full rounded-lg bg-[#0891B2] py-2.5 text-xs font-semibold text-white hover:bg-[#0E7490]"
            >
              I&apos;ve Verified — Continue to Portal
            </button>
            <button
              type="button"
              onClick={() => void resendVerificationEmail()}
              className="w-full rounded-lg border border-slate-300 bg-white py-2 text-xs font-semibold text-slate-700"
            >
              Resend Verification Email
            </button>
          </div>
        ) : (
          <>
            <div className="mt-6">
              <button
                type="button"
                disabled={loading}
                onClick={() =>
                  void loginWithGoogle().catch((err) => setError(mapFirebaseAuthError(err)))
                }
                className="w-full flex items-center justify-center gap-2.5 rounded-lg border border-slate-300 bg-white py-2.5 px-4 text-sm font-semibold text-slate-800 hover:bg-slate-50"
              >
                <Mail className="h-4 w-4 text-[#0891B2]" aria-hidden="true" />
                Sign up with Google
              </button>
            </div>

            <div className="my-5 flex items-center gap-3 text-xs text-slate-400">
              <div className="h-px flex-1 bg-slate-200" />
              <span>or register with email</span>
              <div className="h-px flex-1 bg-slate-200" />
            </div>

            <form onSubmit={handleRegister} className="space-y-4">
              <div>
                <label htmlFor="reg-name" className="block text-xs font-semibold text-slate-700 mb-1">
                  Full Name
                </label>
                <input
                  id="reg-name"
                  type="text"
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Priya Nair"
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#0891B2] focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="reg-phone" className="block text-xs font-semibold text-slate-700 mb-1">
                  Mobile Number (India)
                </label>
                <input
                  id="reg-phone"
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="9820411220"
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm font-mono focus:border-[#0891B2] focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="reg-email" className="block text-xs font-semibold text-slate-700 mb-1">
                  Email Address
                </label>
                <input
                  id="reg-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="priya@example.com"
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#0891B2] focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="reg-pass" className="block text-xs font-semibold text-slate-700 mb-1">
                  Password (min 8 characters)
                </label>
                <input
                  id="reg-pass"
                  type="password"
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#0891B2] focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-lg bg-[#0891B2] py-2.5 px-4 text-sm font-semibold text-white hover:bg-[#0E7490] disabled:opacity-60"
              >
                {loading ? 'Creating Account...' : 'Create Account'}
              </button>
            </form>

            <p className="mt-6 text-center text-xs text-slate-600">
              Already registered?{' '}
              <Link to="/login" className="font-semibold text-[#0891B2] hover:underline">
                Sign In
              </Link>
            </p>
          </>
        )}
      </div>
    </div>
  );
};
