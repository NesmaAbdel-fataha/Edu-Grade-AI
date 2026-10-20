import React, { useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { User, Mail, Shield, Award } from 'lucide-react';
import Card from '../../components/ui/Card';
import StatusBadge from '../../components/ui/StatusBadge';
import LoadingState from '../../components/ui/LoadingState';
import ErrorAlert from '../../components/ui/ErrorAlert';
import ChangePasswordForm from './ChangePasswordForm';
import { authApi } from '../../api/auth.api';
import { useAuthStore } from '../../store/authStore';

export default function ProfilePage() {
  const setUser = useAuthStore((state) => state.setUser);
  const localUser = useAuthStore((state) => state.user);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['currentUser'],
    queryFn: async () => {
      const response = await authApi.getMe();
      return response.data?.user || response.data || response.user;
    },
    staleTime: 1000 * 60 * 5, // 5 minutes
  });

  const user = data || localUser;

  useEffect(() => {
    if (data) {
      setUser(data);
    }
  }, [data, setUser]);

  if (isLoading && !localUser) {
    return <LoadingState message="Loading profile details..." />;
  }

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">User Profile</h1>
        <p className="text-sm text-slate-500 mt-1">
          Manage your account settings and security preferences
        </p>
      </div>

      {isError && (
        <ErrorAlert
          title="Could not refresh profile"
          message={error?.message || 'Failed to fetch the latest profile data from server.'}
          onRetry={refetch}
        />
      )}

      {/* Profile Overview Card */}
      <Card
        title="Personal Information"
        description="Your educator identity and system credentials"
      >
        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-6 pb-2">
          <div className="w-20 h-20 rounded-2xl bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600 font-bold text-2xl shadow-inner shrink-0">
            {user?.firstName?.[0]?.toUpperCase()}
            {user?.lastName?.[0]?.toUpperCase()}
          </div>

          <div className="space-y-1 flex-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="text-xl font-bold text-slate-900 truncate" data-user-content>
                {user?.firstName} {user?.lastName}
              </h2>
              <StatusBadge
                status={user?.role === 'admin' ? 'Published' : 'Reviewed'}
                label={user?.role ? user.role.toUpperCase() : 'TEACHER'}
              />
            </div>
            <p className="text-sm text-slate-500 flex items-center gap-1.5 pt-0.5">
              <Mail className="w-4 h-4 text-slate-400" />
              <span data-user-content>{user?.email}</span>
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-6 pt-6 border-t border-slate-100">
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-100">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">
              <Shield className="w-4 h-4 text-indigo-500" />
              Account Role
            </div>
            <p className="text-sm font-medium text-slate-800 capitalize">
              {user?.role || 'Teacher'}
            </p>
          </div>

          <div className="p-4 rounded-xl bg-slate-50 border border-slate-100">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">
              <Award className="w-4 h-4 text-indigo-500" />
              Account ID
            </div>
            <p className="text-xs font-mono text-slate-600 truncate" data-user-content>
              {user?.id || user?._id || 'N/A'}
            </p>
          </div>
        </div>
      </Card>

      {/* Password Management */}
      <ChangePasswordForm />
    </div>
  );
}
