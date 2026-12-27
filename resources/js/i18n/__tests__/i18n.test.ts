import { describe, expect, it } from 'vitest';
import { formatMessage, MESSAGES, resolveLocale } from '../core';
import { SUPPORTED_LOCALES, type TranslationKey } from '../types';

function extractPlaceholders(text: string): string[] {
    return Array.from(text.matchAll(/\{([a-zA-Z0-9_]+)\}/g), (m) => m[1]).sort();
}

describe('i18n multi-language support', () => {
    it('provides complete, non-empty key parity and matching placeholders across all 8 locales', () => {
        expect(SUPPORTED_LOCALES.map((l) => l.code)).toEqual(['en', 'id', 'ru', 'es', 'fr', 'de', 'ja', 'zh']);
        const baseKeys = Object.keys(MESSAGES.en).sort() as TranslationKey[];

        for (const loc of SUPPORTED_LOCALES) {
            const dict = MESSAGES[loc.code];
            const keys = Object.keys(dict).sort() as TranslationKey[];
            expect(keys, `Key mismatch for locale ${loc.code}`).toEqual(baseKeys);

            for (const key of baseKeys) {
                const value = dict[key];
                expect(value.trim().length, `Empty value for ${loc.code}.${key}`).toBeGreaterThan(0);
                expect(
                    extractPlaceholders(value),
                    `Placeholder mismatch for ${loc.code}.${key}`,
                ).toEqual(extractPlaceholders(MESSAGES.en[key]));
            }
        }
    });

    it('resolves BCP-47 language tags and interpolates parameters cleanly', () => {
        expect(resolveLocale('en-US')).toBe('en');
        expect(resolveLocale('id-ID')).toBe('id');
        expect(resolveLocale('in_ID')).toBe('id');
        expect(resolveLocale('ru-RU')).toBe('ru');
        expect(resolveLocale('es-419')).toBe('es');
        expect(resolveLocale('fr-CA')).toBe('fr');
        expect(resolveLocale('de-AT')).toBe('de');
        expect(resolveLocale('ja-JP')).toBe('ja');
        expect(resolveLocale('zh-Hans-CN')).toBe('zh');
        expect(resolveLocale('ko-KR')).toBeNull();
        expect(resolveLocale('')).toBeNull();

        expect(formatMessage('ja', 'toast.presetApplied', { name: 'Velvet Sakura' })).toBe(
            'プリセット「Velvet Sakura」を適用しました。',
        );
        expect(formatMessage('ru', 'inspector.onlyOverrides', { count: 4 })).toBe(
            'Только изменённые (4)',
        );
    });
});
