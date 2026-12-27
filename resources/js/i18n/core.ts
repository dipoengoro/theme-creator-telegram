import { de } from './locales/de';
import { en } from './locales/en';
import { es } from './locales/es';
import { fr } from './locales/fr';
import { id } from './locales/id';
import { ja } from './locales/ja';
import { ru } from './locales/ru';
import { zh } from './locales/zh';
import type { Locale, TranslationDict, TranslationKey } from './types';

export const LOCALE_STORAGE_KEY = 'teletheme_locale_v1';

export const MESSAGES: Record<Locale, TranslationDict> = {
    en,
    id,
    ru,
    es,
    fr,
    de,
    ja,
    zh,
};

const SUPPORTED_SET = new Set<string>(['en', 'id', 'ru', 'es', 'fr', 'de', 'ja', 'zh']);

export function resolveLocale(input: string | null | undefined): Locale | null {
    if (!input) return null;
    const normalized = input.trim().toLowerCase().replace(/_/g, '-');
    if (!normalized) return null;
    if (SUPPORTED_SET.has(normalized)) return normalized as Locale;
    const prefix = normalized.split('-')[0];
    if (prefix === 'in') return 'id';
    if (SUPPORTED_SET.has(prefix)) return prefix as Locale;
    return null;
}

export function detectInitialLocale(): Locale {
    if (typeof window !== 'undefined') {
        try {
            const urlLang = resolveLocale(new URLSearchParams(window.location.search).get('lang'));
            if (urlLang) return urlLang;
        } catch {
            // ignore URL errors
        }
    }
    if (typeof localStorage !== 'undefined') {
        try {
            const stored = resolveLocale(localStorage.getItem(LOCALE_STORAGE_KEY));
            if (stored) return stored;
        } catch {
            // ignore storage errors
        }
    }
    if (typeof navigator !== 'undefined') {
        const candidates = Array.isArray(navigator.languages) && navigator.languages.length > 0
            ? navigator.languages
            : [navigator.language];
        for (const lang of candidates) {
            const matched = resolveLocale(lang);
            if (matched) return matched;
        }
    }
    return 'en';
}

export function formatMessage(
    locale: Locale,
    key: TranslationKey,
    params?: Record<string, string | number>,
): string {
    const dict = MESSAGES[locale] ?? MESSAGES.en;
    let text = dict[key] ?? MESSAGES.en[key] ?? key;
    if (params) {
        for (const [k, v] of Object.entries(params)) {
            text = text.replaceAll(`{${k}}`, String(v));
        }
    }
    return text;
}
