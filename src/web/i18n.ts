import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import { en } from './locales/en';

void i18n.use(initReactI18next).init({
  lng: 'en',
  resources: { en: { translation: en } },
  interpolation: { escapeValue: false }, // React escapes text itself.
});

export default i18n;
