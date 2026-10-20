import React from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, Compass, GraduationCap, Globe2 } from 'lucide-react';
import LanguageSwitcher from './LanguageSwitcher';
import ThemeSwitcher from './ThemeSwitcher';
import { useLocale } from '../../i18n/LocaleProvider';

export default function AuthLayout({ children, title, subtitle }) {
  const { t } = useLocale();

  return (
    <main className="auth-layout">
      <div className="auth-controls">
        <LanguageSwitcher />
        <ThemeSwitcher />
      </div>
      <section className="auth-panel" aria-label={t('EduGrade academic workspace')}>
        <Link to="/login" className="auth-brand">
          <span className="auth-brand__mark">
            <GraduationCap className="h-6 w-6" aria-hidden="true" />
          </span>
          <span>
            <span className="auth-brand__name">EduGrade<span>-AI</span></span>
            <span className="auth-brand__descriptor">{t('Teacher assessment workspace')}</span>
          </span>
        </Link>

        <div className="auth-illustration" aria-hidden="true">
          <div className="auth-illustration__orb">
            <Globe2 />
          </div>
          <div className="auth-illustration__book">
            <BookOpen />
          </div>
          <div className="auth-illustration__paper">
            <span />
            <span />
            <span />
            <span />
          </div>
          <div className="auth-illustration__compass">
            <Compass className="h-7 w-7" strokeWidth={1} />
          </div>
        </div>

        <p className="auth-panel__note">
          {t('A considered space for creating assessments, reviewing student work, and supporting learning.')}
        </p>
      </section>

      <section className="auth-content">
        <div className="auth-content__inner">
          <header className="auth-content__heading">
            <h2>{t(title)}</h2>
            {subtitle && <p>{t(subtitle)}</p>}
          </header>
          <div className="auth-form-surface">{children}</div>
          <footer className="auth-content__footer">
            EduGrade-AI &copy; {new Date().getFullYear()}
          </footer>
        </div>
      </section>
    </main>
  );
}
