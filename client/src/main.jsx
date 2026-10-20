import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css';
import { getInitialLanguage } from './i18n/translations';

const initialLanguage = getInitialLanguage();
document.documentElement.lang = initialLanguage;
document.documentElement.dir = initialLanguage === 'ar' ? 'rtl' : 'ltr';

// Global submit diagnostic (temporary)
if (typeof window !== 'undefined') {
  document.addEventListener(
    'submit',
    (event) => {
      console.log('[GLOBAL SUBMIT]', event.target);
      console.log('[GLOBAL SUBMIT DEFAULT PREVENTED]', event.defaultPrevented);
    },
    true
  );
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
