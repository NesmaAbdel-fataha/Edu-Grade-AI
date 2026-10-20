import React, { createContext, useContext, useLayoutEffect, useMemo, useState } from 'react';
import { getInitialLanguage, translate, translations } from './translations';

const LocaleContext = createContext(null);

function translateElementText(node, language) {
  if (node.nodeType === Node.TEXT_NODE) {
    const original = node.nodeValue.trim();
    if (!original || node.parentElement?.closest('input, textarea, code, pre, script, style, [contenteditable="true"], [data-user-content]')) return;
    const translated = translate(original, language);
    if (translated !== original) {
      node.nodeValue = node.nodeValue.replace(original, translated);
    }
    return;
  }
  if (node.nodeType !== Node.ELEMENT_NODE) return;
  for (const attribute of ['aria-label', 'title', 'placeholder', 'alt']) {
    const original = node.getAttribute(attribute);
    if (original) {
      const translated = translate(original, language);
      if (translated !== original) node.setAttribute(attribute, translated);
    }
  }
  node.childNodes.forEach((child) => translateElementText(child, language));
}

export function LocaleProvider({ children }) {
  const [language, setLanguage] = useState(getInitialLanguage);
  const value = useMemo(() => ({
    language,
    direction: language === 'ar' ? 'rtl' : 'ltr',
    setLanguage(nextLanguage) {
      if (translations[nextLanguage]) setLanguage(nextLanguage);
    },
    t: (text) => translate(text, language),
  }), [language]);

  useLayoutEffect(() => {
    const direction = language === 'ar' ? 'rtl' : 'ltr';
    document.documentElement.lang = language;
    document.documentElement.dir = direction;
    document.body.lang = language;
    document.body.dir = direction;
    document.documentElement.dataset.language = language;
    window.localStorage.setItem('edugrade-language', language);

    const observer = new MutationObserver((records) => {
      for (const record of records) {
        if (record.type === 'characterData') translateElementText(record.target, language);
        record.addedNodes?.forEach((node) => translateElementText(node, language));
        if (record.type === 'attributes') translateElementText(record.target, language);
      }
    });
    translateElementText(document.body, language);
    observer.observe(document.body, {
      subtree: true,
      childList: true,
      characterData: true,
      attributes: true,
      attributeFilter: ['aria-label', 'title', 'placeholder', 'alt'],
    });
    return () => observer.disconnect();
  }, [language]);

  return <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>;
}

export function useLocale() {
  const context = useContext(LocaleContext);
  if (!context) throw new Error('useLocale must be used within LocaleProvider');
  return context;
}
