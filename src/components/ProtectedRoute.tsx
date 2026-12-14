import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { UserRole } from '../types/models';

interface ProtectedRouteProps {
  allowedRoles: UserRole[];
  children: React.ReactNode;
}

export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({ allowedRoles, children }) => {
  const { authReady, firebaseUser, isEmailVerified, role, resendVerificationEmail, refreshUserProfile, logout } = useAuth();
  const location = useLocation();

  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="text-center space-y-2">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-[#0891B2] border-t-transparent mx-auto" />
          <p className="text-sm text-slate-600">Verifying portal session...</p>
        </div>
      </div>
    );
  }

  if (!firebaseUser) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  if (!isEmailVerified) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-slate-200 rounded-xl p-8 space-y-4">
          <h1 className="text-xl font-bold text-[#0B1D39]">Verify your email address</h1>
          <p className="text-sm text-slate-600 leading-relaxed">
            A verification link was sent to <strong>{firebaseUser.email}</strong>. Please verify your email before accessing portal records.
          </p>
          <div className="flex flex-col gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => void refreshUserProfile()}
              className="w-full rounded-lg bg-[#0891B2] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#0E7490]"
            >
              I&apos;ve Verified — Continue
            </button>
            <button
              type="button"
              onClick={() => void resendVerificationEmail()}
              className="w-full rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Resend Verification Email
            </button>
            <button
              type="button"
              onClick={() => void logout()}
              className="w-full rounded-lg px-4 py-2 text-xs font-medium text-slate-500 hover:text-slate-900"
            >
              Sign Out
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!role || !allowedRoles.includes(role)) {
    const fallback =
      role === UserRole.ADMIN
        ? '/admin'
        : role === UserRole.TECHNICIAN
          ? '/technician'
          : '/customer';
    return <Navigate to={fallback} replace />;
  }

  return <>{children}</>;
};
