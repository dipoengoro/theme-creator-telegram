import { detectInitialLocale, formatMessage, LOCALE_STORAGE_KEY } from './core';
import { SUPPORTED_LOCALES, type Locale, type TranslationKey } from './types';

let currentLocale = $state<Locale>(detectInitialLocale());

export const i18n = {
    get locale(): Locale {
        return currentLocale;
    },
    setLocale(next: Locale) {
        currentLocale = next;
        if (typeof localStorage !== 'undefined') {
            try {
                localStorage.setItem(LOCALE_STORAGE_KEY, next);
            } catch {
                // ignore storage errors
            }
        }
        if (typeof document !== 'undefined') {
            document.documentElement.lang = next;
        }
    },
};

export function t(key: TranslationKey, params?: Record<string, string | number>): string {
    return formatMessage(currentLocale, key, params);
}

export { SUPPORTED_LOCALES };
export type { Locale, TranslationKey };
