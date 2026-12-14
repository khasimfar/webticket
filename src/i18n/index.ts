/**
 * Localization foundation (English-first, ready for additional Indian languages).
 */

export type SupportedLocale = 'en';

const EN_MESSAGES = {
  brandName: 'Anam Networks',
  navInternet: 'Internet',
  navCctv: 'CCTV Services',
  navShop: 'Shop',
  navAbout: 'About',
  navContact: 'Contact',
  ctaRequestConnection: 'Request Internet Connection',
  ctaRequestCctv: 'Request CCTV Survey',
  ctaReportProblem: 'Report a Problem',
  currencySymbol: '₹',
  timezoneLabel: 'IST (Asia/Kolkata)',
} as const;

export type TranslationKey = keyof typeof EN_MESSAGES;

const DICTIONARIES: Record<SupportedLocale, Record<TranslationKey, string>> = {
  en: EN_MESSAGES,
};

export function translate(key: TranslationKey, locale: SupportedLocale = 'en'): string {
  return DICTIONARIES[locale]?.[key] ?? EN_MESSAGES[key];
}

export function useTranslation(locale: SupportedLocale = 'en') {
  return {
    locale,
    t: (key: TranslationKey) => translate(key, locale),
  };
}
