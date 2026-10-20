import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Menu, X, LogOut, User, GraduationCap } from 'lucide-react';
import { useAuthStore } from '../../store/authStore';
import { authApi } from '../../api/auth.api';
import Button from '../ui/Button';
import { useLocale } from '../../i18n/LocaleProvider';
import LanguageSwitcher from './LanguageSwitcher';
import ThemeSwitcher from './ThemeSwitcher';

export default function Header({ onMobileMenuToggle, isMobileMenuOpen }) {
  const { user, clearAuth } = useAuthStore();
  const navigate = useNavigate();
  const { t } = useLocale();

  const handleLogout = async () => {
    try {
      await authApi.logout();
    } catch (err) {
      console.error('Logout error on backend', err);
    } finally {
      clearAuth();
      navigate('/login', { replace: true });
    }
  };

  const fullName = user?.firstName
    ? `${user.firstName} ${user.lastName || ''}`.trim()
    : user?.email || 'Educator';

  return (
    <header className="workspace-header">
      <div className="workspace-header__inner">
        <div className="workspace-header__leading">
          <button
            type="button"
            onClick={onMobileMenuToggle}
            className="workspace-menu-toggle"
            aria-label={t(isMobileMenuOpen ? 'Close navigation' : 'Open navigation')}
            aria-expanded={isMobileMenuOpen}
            aria-controls="workspace-navigation"
          >
            {isMobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>

          <Link to="/dashboard" className="workspace-brand">
            <div className="workspace-brand__mark">
              <GraduationCap className="w-5 h-5" />
            </div>
            <span>
              <span className="workspace-brand__name">EduGrade<span>-AI</span></span>
              <span className="workspace-brand__descriptor">{t('Assessment Studio')}</span>
            </span>
          </Link>
        </div>

        <div className="workspace-header__actions">
          <Link
            to="/profile"
            className="workspace-user"
          >
            <div className="workspace-user__avatar">
              {user?.firstName?.[0]?.toUpperCase() || <User className="w-4 h-4" />}
            </div>
            <div className="workspace-user__details">
              <span className="workspace-user__name">
                <span data-user-content>{fullName}</span>
              </span>
              <span className="workspace-user__role">
                {t(user?.role || 'Teacher')}
              </span>
            </div>
          </Link>

          <LanguageSwitcher />

          <ThemeSwitcher />

          <Button
            variant="ghost"
            size="sm"
            onClick={handleLogout}
            icon={LogOut}
          >
            <span className="hidden sm:inline">{t('Sign Out')}</span>
          </Button>
        </div>
      </div>
    </header>
  );
}
