import React, { useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { evaluateAdminGuardAccess } from '../lib/storeLogic';

interface AdminGuardProps {
  children: React.ReactNode;
  onUnauthorized: () => void | Promise<void>;
}

// [3] Protect all admin routes/screens: redirect immediately to login if unverified or non-admin
export const AdminGuard: React.FC<AdminGuardProps> = ({ children, onUnauthorized }) => {
  const { profile, loading } = useAuth();
  const access = evaluateAdminGuardAccess(profile);

  useEffect(() => {
    if (!loading && !access.allowed) {
      void onUnauthorized();
    }
  }, [loading, access.allowed, onUnauthorized]);

  if (loading || !access.allowed) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-6 gap-2 bg-[#F4F8F5]">
        <div className="w-8 h-8 rounded-full border-2 border-[#10B981] border-t-transparent animate-spin" />
        <p className="text-xs text-[#374B43]">Verifying access...</p>
      </div>
    );
  }

  return <>{children}</>;
};
