import React from 'react';
import { Link } from 'react-router-dom';
import { ShieldAlert, ArrowLeft, Home } from 'lucide-react';
import Button from '../../components/ui/Button';
import LanguageSwitcher from '../../components/layout/LanguageSwitcher';
import ThemeSwitcher from '../../components/layout/ThemeSwitcher';

export default function UnauthorizedPage() {
  return (
    <div className="min-h-[70vh] flex flex-col items-center justify-center text-center px-4 relative">
      <div className="absolute top-4 right-4 flex items-center gap-2">
        <LanguageSwitcher className="bg-white" />
        <ThemeSwitcher />
      </div>
      <div className="w-16 h-16 rounded-2xl bg-rose-50 border border-rose-100 flex items-center justify-center text-rose-600 mb-6 shadow-sm">
        <ShieldAlert className="w-8 h-8" />
      </div>

      <h1 className="text-2xl font-bold text-slate-900">Access Restricted</h1>
      <p className="text-sm text-slate-500 mt-2 max-w-md">
        You do not have the required permissions to access this page or resource. Please contact your administrator if you believe this is an error.
      </p>

      <div className="flex flex-wrap gap-3 mt-6">
        <Link to="/dashboard">
          <Button variant="primary" size="md" icon={Home}>
            Return to Dashboard
          </Button>
        </Link>
      </div>
    </div>
  );
}
