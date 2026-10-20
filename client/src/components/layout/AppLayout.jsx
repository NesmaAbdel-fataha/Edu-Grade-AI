import React, { useState } from 'react';
import { Link, Outlet } from 'react-router-dom';
import Sidebar from './Sidebar';
import Header from './Header';
import { useLocale } from '../../i18n/LocaleProvider';

export default function AppLayout() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { t } = useLocale();

  return (
    <div className="workspace">
      <Header
        onMobileMenuToggle={() => setMobileMenuOpen((open) => !open)}
        isMobileMenuOpen={mobileMenuOpen}
      />
      <Sidebar
        isOpen={mobileMenuOpen}
        onClose={() => setMobileMenuOpen(false)}
      />
      <main className="workspace-main">
        <Outlet />
      </main>
      <footer className="workspace-footer">
        <div className="workspace-footer__inner">
          <span>{t('A considered space for teaching and learning.')}</span>
          <Link to="/profile">{t('Profile & Security')}</Link>
        </div>
      </footer>
    </div>
  );
}
