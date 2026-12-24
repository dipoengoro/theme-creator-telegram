import { describe, expect, it } from 'vitest';
import {
    ANDROID_KEYS,
    ANDROID_WALLPAPER_COLOR_KEYS,
    buildAndroidTheme,
    buildAtThemeBytes,
    parseAtThemeBytes,
} from '../androidBuilder';
import { checkAndroidTheme } from '../androidCheck';
import {
    OFFICIAL_DESKTOP_KEYS,
    buildDesktopColorsText,
    buildDesktopTheme,
    buildTDesktopZip,
    parseDesktopColorsText,
    parseTDesktopZip,
} from '../desktopBuilder';
import { checkDesktopTheme } from '../desktopCheck';
import { luminanceHex, parseArgb } from '../color';
import { autoFixPaletteContrast } from '../paletteExtract';
import { BUILTIN_PRESETS } from '../presets';

describe('Android theme engine (.attheme) — official DrKLO/Telegram upstream', () => {
    it('emits all 862 official keys including chat_compact_* and wallet_*, with no removed chat_BlurAlpha*', () => {
        const preset = BUILTIN_PRESETS[0];
        const keys = buildAndroidTheme(preset.palette, preset.mode);
        expect(Object.keys(keys).length).toBe(ANDROID_KEYS.length);
        expect(ANDROID_KEYS.length).toBe(862);

        // New upstream keys present
        expect(keys.chat_compact_background).toBeTruthy();
        expect(keys.chat_compact_actionText).toBeTruthy();
        expect(keys.wallet_inputCurrency).toBeTruthy();

        // Removed upstream keys excluded
        expect('chat_BlurAlpha' in keys).toBe(false);
        expect('chat_BlurAlphaSlow' in keys).toBe(false);

        // Pitfall guards
        expect(keys.chat_outBubbleGradient).toBe('0');
        expect(keys.chat_outBubbleGradient2).toBe('0');
        expect(keys.chat_outBubbleGradient3).toBe('0');
        expect(keys.chat_outBubbleGradientAnimated).toBe('0');

        for (const k of [
            'chat_inBubbleSelectedOverlay',
            'chat_outBubbleSelectedOverlay',
            'chat_inTextSelectionHighlight',
            'chat_outTextSelectionHighlight',
            'chat_serviceBackgroundSelected',
        ]) {
            const c = parseArgb(keys[k]);
            expect(c).not.toBeNull();
            expect(c!.a).toBeLessThanOrEqual(0x55);
        }
    });

    it('roundtrips .attheme binary with embedded JPEG wallpaper between WPS and WPE markers and omits chat_wallpaper*', () => {
        const preset = BUILTIN_PRESETS[1];
        const keys = buildAndroidTheme(preset.palette, preset.mode);
        const fakeJpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0xff, 0xd9]);
        const bytes = buildAtThemeBytes(keys, fakeJpeg);
        const expectedCount = ANDROID_KEYS.length - ANDROID_WALLPAPER_COLOR_KEYS.size;

        // Ends with \nWPE\n marker matching Telegram Android saveCurrentTheme()
        expect(Array.from(bytes.slice(-5))).toEqual([0x0a, 0x57, 0x50, 0x45, 0x0a]);

        const parsed = parseAtThemeBytes(bytes);
        expect(Object.keys(parsed.keys).length).toBe(expectedCount);
        for (const wpKey of ANDROID_WALLPAPER_COLOR_KEYS) {
            expect(wpKey in parsed.keys, `Expected ${wpKey} to be omitted when wallpaper is embedded`).toBe(false);
        }
        expect(parsed.duplicateKeys).toEqual([]);
        expect(parsed.wallpaperBytes).not.toBeNull();
        expect(Array.from(parsed.wallpaperBytes!)).toEqual(Array.from(fakeJpeg));

        const audit = checkAndroidTheme(parsed.keys, preset.mode, parsed.wallpaperBytes);
        expect(audit.expectedKeys).toBe(expectedCount);
        expect(audit.jpegValid).toBe(true);
        expect(audit.unknownKeys).toEqual([]);
        expect(audit.pitfalls.find((p) => p.id === 'wallpaper_color_conflict')?.status).toBe('ok');
        expect(audit.allOk).toBe(true);
    });

    it('preserves all 862 keys including chat_wallpaper* when exporting without embedded wallpaper', () => {
        const preset = BUILTIN_PRESETS[0];
        const keys = buildAndroidTheme(preset.palette, preset.mode);
        const bytes = buildAtThemeBytes(keys);
        const parsed = parseAtThemeBytes(bytes);

        expect(Object.keys(parsed.keys).length).toBe(ANDROID_KEYS.length);
        expect(parsed.keys.chat_wallpaper).toBeTruthy();
        expect(parsed.keys.chat_wallpaper_gradient_to).toBeTruthy();
        expect(parsed.wallpaperBytes).toBeNull();
    });

    it('fails wallpaper_color_conflict check if chat_wallpaper* keys remain alongside embedded JPEG wallpaper', () => {
        const preset = BUILTIN_PRESETS[0];
        const keys = buildAndroidTheme(preset.palette, preset.mode);
        const fakeJpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0xff, 0xd9]);
        const audit = checkAndroidTheme(keys, preset.mode, fakeJpeg);

        const conflict = audit.pitfalls.find((p) => p.id === 'wallpaper_color_conflict');
        expect(conflict?.status).toBe('fail');
        expect(audit.allOk).toBe(false);
    });

    it('parses legacy .attheme files with WPS marker and no trailing WPE marker', () => {
        const enc = new TextEncoder();
        const header = enc.encode('windowBackgroundWhite=#FFFFFF\nchat_inBubble=#F0F0F0\nWPS\n');
        const fakeJpeg = new Uint8Array([0xff, 0xd8, 0x01, 0x02, 0xff, 0xd9]);
        const legacyBytes = new Uint8Array(header.length + fakeJpeg.length);
        legacyBytes.set(header, 0);
        legacyBytes.set(fakeJpeg, header.length);

        const parsed = parseAtThemeBytes(legacyBytes);
        expect(parsed.keys.windowBackgroundWhite).toBe('#FFFFFF');
        expect(parsed.keys.chat_inBubble).toBe('#F0F0F0');
        expect(parsed.wallpaperBytes).not.toBeNull();
        expect(Array.from(parsed.wallpaperBytes!)).toEqual(Array.from(fakeJpeg));
    });

    it('passes WCAG >= 4.5 contrast for all built-in presets on Android', () => {
        for (const preset of BUILTIN_PRESETS) {
            const keys = buildAndroidTheme(preset.palette, preset.mode);
            const audit = checkAndroidTheme(keys, preset.mode);
            const failedLabels = audit.contrastChecks.filter((c) => !c.pass).map((c) => `${c.label} (${c.ratio})`);
            expect(failedLabels, `Preset ${preset.name} Android contrast failures`).toEqual([]);
            expect(audit.unknownKeys).toEqual([]);
            expect(audit.invalidValues).toEqual([]);
            expect(audit.allOk).toBe(true);
        }
    });
});

describe('Desktop theme engine (.tdesktop-theme) — official tdesktop upstream', () => {
    it('emits exactly 564 official keys with NO fake menuFg/boxFg and uses #RRGGBBAA alpha order', () => {
        expect(OFFICIAL_DESKTOP_KEYS.length).toBe(564);
        const preset = BUILTIN_PRESETS[0];
        const build = buildDesktopTheme(preset.palette, preset.mode);

        expect(Object.keys(build.keysMap).length).toBe(564);
        expect('menuFg' in build.keysMap).toBe(false);
        expect('boxFg' in build.keysMap).toBe(false);
        expect(build.keysMap.msgServiceBg).toMatch(/^#[0-9A-F]{6}D5$/);

        for (const k of OFFICIAL_DESKTOP_KEYS) {
            expect(k in build.keysMap, `Missing desktop key ${k}`).toBe(true);
        }

        const audit = checkDesktopTheme(build.keysMap, preset.mode);
        expect(audit.extraKeys).toEqual([]);
        expect(audit.missingKeys).toEqual([]);
        for (const key of ['dialogsBg', 'menuBg', 'boxBg', 'historyComposeAreaBg', 'msgInBg']) {
            const row = audit.surfaceRatios.find((r) => r.key === key);
            expect(row?.diff, `Surface ratio diff for ${key}`).toBeLessThan(0.15);
        }
    });

    it('uses day-custom-base in light mode without leaking dark night-only botKbBg colors', () => {
        const lightPreset = BUILTIN_PRESETS[1];
        const build = buildDesktopTheme(lightPreset.palette, lightPreset.mode);
        expect(luminanceHex(build.keysMap.botKbBg, 'rgba')).toBeGreaterThan(0.45);
        expect('menuFg' in build.keysMap).toBe(false);
        expect('boxFg' in build.keysMap).toBe(false);
    });

    it('roundtrips .tdesktop-theme ZIP archive cleanly', () => {
        const preset = BUILTIN_PRESETS[0];
        const build = buildDesktopTheme(preset.palette, preset.mode);
        const text = buildDesktopColorsText(preset.name, preset.palette, build.entries);
        const fakeJpeg = new Uint8Array([0xff, 0xd8, 0x01, 0x02, 0xff, 0xd9]);
        const zipBytes = buildTDesktopZip(text, fakeJpeg);
        const parsed = parseTDesktopZip(zipBytes);

        expect(parsed.fileList).toContain('colors.tdesktop-theme');
        expect(parsed.fileList).toContain('background.jpg');
        expect(parsed.colorsText).not.toBeNull();
        const reparsed = parseDesktopColorsText(parsed.colorsText!);
        expect(reparsed.duplicates).toEqual([]);
        expect(reparsed.unreadable).toEqual([]);
    });

    it('passes WCAG >= 4.5 contrast for all built-in presets on Desktop', () => {
        for (const preset of BUILTIN_PRESETS) {
            const build = buildDesktopTheme(preset.palette, preset.mode);
            const audit = checkDesktopTheme(build.keysMap, preset.mode);
            const failedLabels = audit.contrastChecks.filter((c) => !c.pass).map((c) => `${c.label} (${c.ratio})`);
            expect(failedLabels, `Preset ${preset.name} Desktop contrast failures`).toEqual([]);
            expect(audit.missingKeys).toEqual([]);
            expect(audit.extraKeys).toEqual([]);
            expect(audit.allOk).toBe(true);
        }
    });
});

describe('autoFixPaletteContrast', () => {
    it('repairs intentionally broken low-contrast dark and light palettes', () => {
        const brokenDark = {
            ...BUILTIN_PRESETS[0].palette,
            text: '#282038',
            textDim: '#241E36',
            inText: '#2E2646',
            outText: '#6A3060',
            inCodeBg: '#2A2242',
            codeKeyword: '#32284A',
            accentDeep: '#F5C0D8',
        };
        const fixedDark = autoFixPaletteContrast(brokenDark, 'dark');
        expect(checkAndroidTheme(buildAndroidTheme(fixedDark, 'dark'), 'dark').contrastFailed).toBe(0);
        expect(checkDesktopTheme(buildDesktopTheme(fixedDark, 'dark').keysMap, 'dark').contrastFailed).toBe(0);

        const brokenLight = {
            ...BUILTIN_PRESETS[1].palette,
            text: '#EDE5EC',
            textDim: '#F0E4EA',
            inText: '#F7F0F5',
            outText: '#F7C9DD',
            inCodeBg: '#F0D0DF',
            codeKeyword: '#FADCE8',
            accentDeep: '#FFD0E0',
        };
        const fixedLight = autoFixPaletteContrast(brokenLight, 'light');
        const androidAudit = checkAndroidTheme(buildAndroidTheme(fixedLight, 'light'), 'light');
        const desktopAudit = checkDesktopTheme(buildDesktopTheme(fixedLight, 'light').keysMap, 'light');
        expect(androidAudit.contrastChecks.filter((c) => !c.pass).map((c) => `${c.label} (${c.ratio})`)).toEqual([]);
        expect(desktopAudit.contrastChecks.filter((c) => !c.pass).map((c) => `${c.label} (${c.ratio})`)).toEqual([]);
    });
});
