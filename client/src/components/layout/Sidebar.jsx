import React, { useEffect } from 'react';
import { NavLink } from 'react-router-dom';
import {
  BookOpen,
  BrainCircuit,
  FileCheck,
  FileText,
  GraduationCap,
  LayoutDashboard,
  User,
  Users,
  X,
} from 'lucide-react';
import { useLocale } from '../../i18n/LocaleProvider';

const navigationItems = [
  { name: 'Dashboard', to: '/dashboard', icon: LayoutDashboard },
  { name: 'Classrooms', to: '/classes', icon: BookOpen },
  { name: 'Students', to: '/students', icon: Users },
  { name: 'Assessments', to: '/assessments', icon: FileCheck },
  { name: 'Student Papers', to: '/papers', icon: FileText },
  { name: 'Learning Outcomes', to: '/learning-outcomes', icon: GraduationCap },
  { name: 'Profile & Security', to: '/profile', icon: User },
];

function NavigationLinks({ onNavigate }) {
  const { t } = useLocale();

  return (
    <nav className="workspace-nav" aria-label={t('Main Navigation')}>
      {navigationItems.map(({ name, to, icon: Icon }) => (
        <NavLink
          key={to}
          to={to}
          onClick={onNavigate}
          className="workspace-nav-link"
        >
          <Icon className="h-4 w-4" aria-hidden="true" />
          <span>{t(name)}</span>
        </NavLink>
      ))}
    </nav>
  );
}

export default function Sidebar({ isOpen, onClose }) {
  const { t } = useLocale();

  useEffect(() => {
    if (!isOpen) return undefined;

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (!isOpen) return undefined;

    const closeAtDesktop = () => {
      if (window.matchMedia('(min-width: 768px)').matches) onClose?.();
    };
    window.addEventListener('resize', closeAtDesktop);
    return () => window.removeEventListener('resize', closeAtDesktop);
  }, [isOpen, onClose]);

  return (
    <div id="workspace-navigation" className="workspace-nav-shell">
      <div className="workspace-nav__inner">
        <NavigationLinks />
      </div>
      {isOpen && (
        <div className="workspace-mobile-overlay" onClick={onClose}>
          <div
            className="workspace-mobile-panel"
            onClick={(event) => event.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label={t('Main Navigation')}
          >
            <div className="flex items-center justify-between pb-2">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <BrainCircuit className="h-4 w-4 text-academic-gold" aria-hidden="true" />
                {t('Your workspace')}
              </div>
              <button
                type="button"
                onClick={onClose}
                className="rounded-md p-2 text-slate-600 hover:bg-slate-100"
                aria-label={t('Close navigation')}
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <NavigationLinks onNavigate={onClose} />
          </div>
        </div>
      )}
    </div>
  );
}
