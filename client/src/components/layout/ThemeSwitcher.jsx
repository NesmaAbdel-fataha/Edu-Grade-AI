import React from 'react';
import { Moon, Sun } from 'lucide-react';
import Button from '../ui/Button';
import { useLocale } from '../../i18n/LocaleProvider';
import { useTheme } from '../../theme/ThemeProvider';

export default function ThemeSwitcher({ className = '' }) {
  const { t } = useLocale();
  const { theme, toggleTheme } = useTheme();
  const label = t(theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme');

  return (
    <Button
      variant="ghost"
      size="sm"
      onClick={toggleTheme}
      icon={theme === 'dark' ? Sun : Moon}
      aria-label={label}
      title={label}
      className={className}
    >
      <span className="hidden sm:inline">{t(theme === 'dark' ? 'Light mode' : 'Dark mode')}</span>
    </Button>
  );
}
