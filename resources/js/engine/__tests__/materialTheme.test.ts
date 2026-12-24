import { describe, expect, it } from 'vitest';
import { buildAndroidTheme, prepareAndroidExportKeys } from '../androidBuilder';
import { checkAndroidTheme } from '../androidCheck';
import { hexToHsv } from '../color';
import { buildDesktopTheme } from '../desktopBuilder';
import { checkDesktopTheme } from '../desktopCheck';
import {
    applyChromeStyleToPalette,
    BASIC_SEED_COLORS,
    buildBasicPaletteOptions,
    buildCustomSeedVariantOptions,
    buildWallpaperPaletteOptions,
    deriveMaterialTelegramPalette,
    extractMaterialSeedsFromImageData,
    MATERIAL_CHROME_STYLES,
    MATERIAL_CONTRAST_LEVELS,
    MATERIAL_VARIANTS,
} from '../materialTheme';
import { BUILTIN_PRESETS } from '../presets';
import type { ThemeMode } from '../types';

function makeSyntheticImage(bands: Array<[number, number, number]>, width = 80, height = 80) {
    const data = new Uint8ClampedArray(width * height * 4);
    for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
            const bandIdx = Math.floor((x / width) * bands.length);
            const [r, g, b] = bands[Math.min(bandIdx, bands.length - 1)];
            const idx = (y * width + x) * 4;
            data[idx] = r;
            data[idx + 1] = g;
            data[idx + 2] = b;
            data[idx + 3] = 255;
        }
    }
    return { data, width, height };
}

describe('Material You dynamic color engine (@material/material-color-utilities)', () => {
    it('extracts ranked hex seeds from colorful and monochrome image buffers', () => {
        const colorful = makeSyntheticImage([
            [232, 76, 136], // rose
            [27, 130, 196], // sky
            [76, 133, 71], // matcha
            [217, 138, 28], // amber
        ]);
        const seeds = extractMaterialSeedsFromImageData(colorful, 6);
        expect(seeds.length).toBeGreaterThanOrEqual(4);
        expect(new Set(seeds).size).toBe(seeds.length);
        for (const s of seeds) {
            expect(s).toMatch(/^#[0-9A-F]{6}$/);
        }

        const gray = makeSyntheticImage([
            [40, 40, 40],
            [120, 120, 120],
            [200, 200, 200],
        ]);
        const graySeeds = extractMaterialSeedsFromImageData(gray, 6);
        expect(graySeeds.length).toBeGreaterThanOrEqual(4);
        expect(new Set(graySeeds).size).toBe(graySeeds.length);
    });

    it('builds diverse wallpaper options, 16 basic color options, and 8 custom seed variants', () => {
        const seeds = ['#E84C88', '#1B82C4', '#4C8547', '#D98A1C'];
        const autoOpts = buildWallpaperPaletteOptions(seeds, 'dark', 'auto', 'standard');
        expect(autoOpts.length).toBeGreaterThanOrEqual(8);
        expect(new Set(autoOpts.map((o) => o.id)).size).toBe(autoOpts.length);

        const filteredOpts = buildWallpaperPaletteOptions(seeds, 'light', 'expressive', 'standard');
        expect(filteredOpts.length).toBeGreaterThanOrEqual(4);
        expect(filteredOpts.some((o) => o.variant === 'expressive')).toBe(true);

        const basicOpts = buildBasicPaletteOptions('dark', 'tonal_spot', 'standard');
        expect(basicOpts.length).toBe(BASIC_SEED_COLORS.length);
        expect(basicOpts.length).toBe(16);

        const customOpts = buildCustomSeedVariantOptions('#5B57D6', 'light', 'medium');
        expect(customOpts.length).toBe(MATERIAL_VARIANTS.length);
        expect(customOpts.length).toBe(8);
    });

    it('keeps monochrome variant near-zero saturation', () => {
        const p = deriveMaterialTelegramPalette('#E84C88', 'dark', 'monochrome', 'standard');
        expect(hexToHsv(p.bgWindow).s).toBeLessThan(0.08);
        expect(hexToHsv(p.accent).s).toBeLessThan(0.08);
        expect(hexToHsv(p.outBubble).s).toBeLessThan(0.08);
    });

    it('passes 100% WCAG >= 4.5 & schema checks across seeds × variants × modes × contrast levels × chrome styles', () => {
        const testSeeds = ['#E84C88', '#4C8547', '#1B82C4', '#D98A1C', '#607080'];
        const modes: ThemeMode[] = ['dark', 'light'];
        const fakeJpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0xff, 0xd9]);

        for (const seed of testSeeds) {
            for (const variant of MATERIAL_VARIANTS) {
                for (const mode of modes) {
                    for (const contrast of MATERIAL_CONTRAST_LEVELS) {
                        for (const chromeStyle of MATERIAL_CHROME_STYLES) {
                            const palette = deriveMaterialTelegramPalette(
                                seed,
                                mode,
                                variant.id,
                                contrast.id,
                                undefined,
                                chromeStyle.id,
                            );

                            const androidExport = prepareAndroidExportKeys(buildAndroidTheme(palette, mode), true);
                            const androidAudit = checkAndroidTheme(androidExport, mode, fakeJpeg);
                            const androidFails = androidAudit.contrastChecks
                                .filter((c) => !c.pass)
                                .map((c) => `${c.label}:${c.ratio}`);
                            expect(
                                {
                                    seed,
                                    variant: variant.id,
                                    mode,
                                    contrast: contrast.id,
                                    chromeStyle: chromeStyle.id,
                                    fails: androidFails,
                                    allOk: androidAudit.allOk,
                                },
                                `Android failed for ${seed}/${variant.id}/${mode}/${contrast.id}/${chromeStyle.id}`,
                            ).toEqual({
                                seed,
                                variant: variant.id,
                                mode,
                                contrast: contrast.id,
                                chromeStyle: chromeStyle.id,
                                fails: [],
                                allOk: true,
                            });

                            const desktopBuild = buildDesktopTheme(palette, mode);
                            const desktopAudit = checkDesktopTheme(desktopBuild.keysMap, mode);
                            const desktopFails = desktopAudit.contrastChecks
                                .filter((c) => !c.pass)
                                .map((c) => `${c.label}:${c.ratio}`);
                            expect(
                                {
                                    seed,
                                    variant: variant.id,
                                    mode,
                                    contrast: contrast.id,
                                    chromeStyle: chromeStyle.id,
                                    fails: desktopFails,
                                    allOk: desktopAudit.allOk,
                                },
                                `Desktop failed for ${seed}/${variant.id}/${mode}/${contrast.id}/${chromeStyle.id}`,
                            ).toEqual({
                                seed,
                                variant: variant.id,
                                mode,
                                contrast: contrast.id,
                                chromeStyle: chromeStyle.id,
                                fails: [],
                                allOk: true,
                            });
                        }
                    }
                }
            }
        }
    });

    it('varies chrome & border saturation noticeably across neutral, tinted, and bold styles', () => {
        const neutral = deriveMaterialTelegramPalette('#E84C88', 'dark', 'tonal_spot', 'standard', undefined, 'neutral');
        const tinted = deriveMaterialTelegramPalette('#E84C88', 'dark', 'tonal_spot', 'standard', undefined, 'tinted');
        const bold = deriveMaterialTelegramPalette('#E84C88', 'dark', 'tonal_spot', 'standard', undefined, 'bold');

        expect(neutral.headerBg).toBeUndefined();
        expect(tinted.headerBg).toBeTruthy();
        expect(tinted.folderBg).toBeTruthy();
        expect(bold.headerBg).toBeTruthy();
        expect(bold.folderBg).toBeTruthy();
        expect(bold.composeBg).toBeTruthy();

        expect(hexToHsv(tinted.line).s).toBeGreaterThan(hexToHsv(neutral.line).s);
        expect(hexToHsv(bold.line).s).toBeGreaterThan(hexToHsv(tinted.line).s);
        expect(hexToHsv(bold.headerBg!).s).toBeGreaterThan(hexToHsv(tinted.headerBg!).s);
    });

    it('propagates custom user-picked header, folder, compose, and border colors even with alignDesktopSurfaces enabled', () => {
        const custom = {
            ...BUILTIN_PRESETS[0].palette,
            headerBg: '#6B224B',
            folderBg: '#273D69',
            composeBg: '#462652',
            line: '#C86BA0',
            alignDesktopSurfaces: true,
        };

        const android = buildAndroidTheme(custom, 'dark');
        expect(android.actionBarDefault).toBe('#6B224B');
        expect(android.glass_targetMainTabs).toBe('#273D69');
        expect(android.chat_messagePanelBackground).toBe('#462652');
        expect(android.divider).toBe('#C86BA0');
        expect(checkAndroidTheme(android, 'dark').allOk).toBe(true);

        const desktop = buildDesktopTheme(custom, 'dark').keysMap;
        expect(desktop.titleBgActive).toBe('#6B224B');
        expect(desktop.topBarBg).toBe('#6B224B');
        expect(desktop.sideBarBg).toBe('#273D69');
        expect(desktop.historyComposeAreaBg).toBe('#462652');
        expect(desktop.menuSeparatorFg).toBe('#C86BA0');
        expect(checkDesktopTheme(desktop, 'dark').allOk).toBe(true);
    });

    it('applies chrome styles cleanly to built-in presets while preserving WCAG compliance', () => {
        for (const preset of BUILTIN_PRESETS) {
            for (const style of MATERIAL_CHROME_STYLES) {
                const updated = applyChromeStyleToPalette(preset.palette, preset.mode, style.id);
                expect(checkAndroidTheme(buildAndroidTheme(updated, preset.mode), preset.mode).allOk).toBe(true);
                expect(checkDesktopTheme(buildDesktopTheme(updated, preset.mode).keysMap, preset.mode).allOk).toBe(true);
            }
        }
    });
});
