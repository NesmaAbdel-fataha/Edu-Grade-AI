import React from 'react';
import { useLocale } from '../../i18n/LocaleProvider';

export default function LanguageSwitcher({ className = '' }) {
  const { language, setLanguage, t } = useLocale();
  return (
    <div className={`flex items-center rounded-lg border border-slate-200 p-0.5 ${className}`} role="group" aria-label={t('Language')}>
      <button
        type="button"
        onClick={() => setLanguage('en')}
        aria-pressed={language === 'en'}
        className={`px-2 py-1 rounded-md text-xs font-semibold transition-colors ${language === 'en' ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:bg-slate-100'}`}
      >
        EN
      </button>
      <button
        type="button"
        onClick={() => setLanguage('ar')}
        aria-pressed={language === 'ar'}
        className={`px-2 py-1 rounded-md text-xs font-semibold transition-colors ${language === 'ar' ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:bg-slate-100'}`}
      >
        عربي
      </button>
    </div>
  );
}
