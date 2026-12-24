import {
    argbFromHex,
    argbFromRgb,
    Blend,
    Hct,
    hexFromArgb,
    MaterialDynamicColors,
    QuantizerCelebi,
    SchemeExpressive,
    SchemeFidelity,
    SchemeFruitSalad,
    SchemeMonochrome,
    SchemeNeutral,
    SchemeRainbow,
    SchemeTonalSpot,
    SchemeVibrant,
    Score,
} from '@material/material-color-utilities';
import type { DynamicScheme } from '@material/material-color-utilities';
import { adjustForContrast, luminanceHex, mixHex, normalizeHex6 } from './color';
import { autoFixPaletteContrast } from './paletteExtract';
import type {
    MaterialChromeStyle,
    MaterialContrastLevel,
    MaterialPaletteOption,
    MaterialSchemeVariant,
    ThemeMode,
    ThemePalette,
} from './types';

export interface MaterialChromeStyleMeta {
    id: MaterialChromeStyle;
    label: string;
    description: string;
}

export const MATERIAL_CHROME_STYLES: MaterialChromeStyleMeta[] = [
    { id: 'neutral', label: 'Kalem', description: 'Permukaan & border netral standar Material 3' },
    { id: 'tinted', label: 'Berwarna', description: 'Header, folder, daftar chat & border bernuansa palet' },
    { id: 'bold', label: 'Berani', description: 'Header, bilah folder, panel tulis & border tampil kontras berwarna' },
];

export interface MaterialVariantMeta {
    id: MaterialSchemeVariant;
    label: string;
    description: string;
}

export interface MaterialContrastMeta {
    id: MaterialContrastLevel;
    label: string;
    value: number;
    minRatio: number;
}

export interface BasicSeedColor {
    id: string;
    name: string;
    hex: string;
}

export type MaterialPalettePrefs = Partial<
    Pick<
        ThemePalette,
        | 'wallpaperBrightness'
        | 'wallpaperWashColor'
        | 'wallpaperWashAlpha'
        | 'harmonizeAvatars'
        | 'alignDesktopSurfaces'
    >
>;

export const MATERIAL_VARIANTS: MaterialVariantMeta[] = [
    { id: 'tonal_spot', label: 'Tonal Spot', description: 'Standar Android, seimbang' },
    { id: 'vibrant', label: 'Vibrant', description: 'Lebih cerah & berwarna' },
    { id: 'expressive', label: 'Expressive', description: 'Kombinasi hue berani' },
    { id: 'fidelity', label: 'Fidelity', description: 'Setia ke warna asli' },
    { id: 'neutral', label: 'Neutral', description: 'Kalem & minimalis' },
    { id: 'monochrome', label: 'Monochrome', description: 'Hitam-putih elegan' },
    { id: 'rainbow', label: 'Rainbow', description: 'Aksen berwarna cerah' },
    { id: 'fruit_salad', label: 'Fruit Salad', description: 'Kombinasi playful' },
];

export const MATERIAL_VARIANT_MAP = new Map<MaterialSchemeVariant, MaterialVariantMeta>(
    MATERIAL_VARIANTS.map((v) => [v.id, v]),
);

export const MATERIAL_CONTRAST_LEVELS: MaterialContrastMeta[] = [
    { id: 'standard', label: 'Standar', value: 0.0, minRatio: 4.7 },
    { id: 'medium', label: 'Sedang', value: 0.5, minRatio: 5.5 },
    { id: 'high', label: 'Tinggi', value: 1.0, minRatio: 7.0 },
];

const CONTRAST_MAP = new Map<MaterialContrastLevel, MaterialContrastMeta>(
    MATERIAL_CONTRAST_LEVELS.map((c) => [c.id, c]),
);

export const BASIC_SEED_COLORS: BasicSeedColor[] = [
    { id: 'rose', name: 'Rose', hex: '#E84C88' },
    { id: 'crimson', name: 'Crimson', hex: '#D93848' },
    { id: 'coral', name: 'Coral', hex: '#E86A42' },
    { id: 'amber', name: 'Amber', hex: '#D98A1C' },
    { id: 'honey', name: 'Honey', hex: '#BFA018' },
    { id: 'lime', name: 'Lime', hex: '#689F24' },
    { id: 'matcha', name: 'Matcha', hex: '#4C8547' },
    { id: 'emerald', name: 'Emerald', hex: '#1E8E68' },
    { id: 'teal', name: 'Teal', hex: '#0E8A8A' },
    { id: 'sky', name: 'Sky', hex: '#1B82C4' },
    { id: 'cobalt', name: 'Cobalt', hex: '#3B66D6' },
    { id: 'indigo', name: 'Indigo', hex: '#5B57D6' },
    { id: 'lavender', name: 'Lavender', hex: '#8758D6' },
    { id: 'orchid', name: 'Orchid', hex: '#B84DC4' },
    { id: 'warm-sand', name: 'Warm Sand', hex: '#9A7B64' },
    { id: 'slate', name: 'Slate', hex: '#607080' },
];

const mdc = new MaterialDynamicColors();

function createScheme(
    sourceHct: Hct,
    isDark: boolean,
    variant: MaterialSchemeVariant,
    contrastValue: number,
): DynamicScheme {
    switch (variant) {
        case 'vibrant':
            return new SchemeVibrant(sourceHct, isDark, contrastValue);
        case 'expressive':
            return new SchemeExpressive(sourceHct, isDark, contrastValue);
        case 'fidelity':
            return new SchemeFidelity(sourceHct, isDark, contrastValue);
        case 'neutral':
            return new SchemeNeutral(sourceHct, isDark, contrastValue);
        case 'monochrome':
            return new SchemeMonochrome(sourceHct, isDark, contrastValue);
        case 'rainbow':
            return new SchemeRainbow(sourceHct, isDark, contrastValue);
        case 'fruit_salad':
            return new SchemeFruitSalad(sourceHct, isDark, contrastValue);
        case 'tonal_spot':
        default:
            return new SchemeTonalSpot(sourceHct, isDark, contrastValue);
    }
}

function argbToHexUpper(argb: number): string {
    return hexFromArgb(argb).toUpperCase();
}

function harmonizeHex(baseHex: string, sourceArgb: number, isMonochrome: boolean): string {
    if (isMonochrome) return normalizeHex6(baseHex);
    return argbToHexUpper(Blend.harmonize(argbFromHex(baseHex), sourceArgb));
}

function toGrayHex(tone: number): string {
    return argbToHexUpper(Hct.from(0, 0, Math.max(0, Math.min(100, tone))).toInt());
}

function hctHex(hue: number, chroma: number, tone: number, isMonochrome: boolean): string {
    const h = ((hue % 360) + 360) % 360;
    const c = isMonochrome ? 0 : chroma;
    const t = Math.max(0, Math.min(100, tone));
    return argbToHexUpper(Hct.from(h, c, t).toInt());
}

function deriveChromeSurfaces(
    pHue: number,
    sHue: number,
    tHue: number,
    isDark: boolean,
    isMonochrome: boolean,
    chromeStyle: MaterialChromeStyle,
) {
    if (chromeStyle === 'tinted') {
        return isDark
            ? {
                  bgList: hctHex(pHue, 16, 8, isMonochrome),
                  bgWindow: hctHex(pHue, 18, 11, isMonochrome),
                  bgSurface: hctHex(sHue, 20, 15, isMonochrome),
                  bgSurface2: hctHex(sHue, 22, 20, isMonochrome),
                  bgInput: hctHex(pHue, 20, 17, isMonochrome),
                  inBubble: hctHex(sHue, 20, 18, isMonochrome),
                  headerBg: hctHex(pHue, 26, 17, isMonochrome),
                  folderBg: hctHex(tHue, 26, 14, isMonochrome),
                  composeBg: hctHex(pHue, 24, 15, isMonochrome),
                  line: hctHex(pHue, 32, 34, isMonochrome),
              }
            : {
                  bgList: hctHex(pHue, 14, 96, isMonochrome),
                  bgWindow: hctHex(pHue, 10, 98, isMonochrome),
                  bgSurface: hctHex(sHue, 18, 93, isMonochrome),
                  bgSurface2: hctHex(sHue, 22, 89, isMonochrome),
                  bgInput: hctHex(pHue, 12, 97, isMonochrome),
                  inBubble: '#FFFFFF',
                  headerBg: hctHex(pHue, 28, 90, isMonochrome),
                  folderBg: hctHex(tHue, 26, 91, isMonochrome),
                  composeBg: hctHex(pHue, 22, 93, isMonochrome),
                  line: hctHex(pHue, 34, 74, isMonochrome),
              };
    }

    if (chromeStyle === 'bold') {
        return isDark
            ? {
                  bgList: hctHex(pHue, 22, 9, isMonochrome),
                  bgWindow: hctHex(pHue, 24, 12, isMonochrome),
                  bgSurface: hctHex(sHue, 28, 17, isMonochrome),
                  bgSurface2: hctHex(sHue, 30, 23, isMonochrome),
                  bgInput: hctHex(pHue, 26, 19, isMonochrome),
                  inBubble: hctHex(sHue, 26, 20, isMonochrome),
                  headerBg: hctHex(pHue, 44, 24, isMonochrome),
                  folderBg: hctHex(tHue, 42, 20, isMonochrome),
                  composeBg: hctHex(sHue, 36, 18, isMonochrome),
                  line: hctHex(pHue, 52, 46, isMonochrome),
              }
            : {
                  bgList: hctHex(pHue, 18, 95, isMonochrome),
                  bgWindow: hctHex(pHue, 14, 97, isMonochrome),
                  bgSurface: hctHex(sHue, 26, 91, isMonochrome),
                  bgSurface2: hctHex(sHue, 30, 86, isMonochrome),
                  bgInput: hctHex(pHue, 16, 96, isMonochrome),
                  inBubble: '#FFFFFF',
                  headerBg: hctHex(pHue, 44, 84, isMonochrome),
                  folderBg: hctHex(tHue, 42, 85, isMonochrome),
                  composeBg: hctHex(sHue, 34, 88, isMonochrome),
                  line: hctHex(pHue, 50, 62, isMonochrome),
              };
    }

    return null;
}

/**
 * Extracts ranked UI-suitable seed colors from an image using Android's
 * QuantizerCelebi (Wu + WSMeans) and Score ranking algorithms.
 */
export function extractMaterialSeedsFromImageData(
    imageData: Pick<ImageData, 'data' | 'width' | 'height'>,
    desiredCount = 6,
): string[] {
    const { data, width, height } = imageData;
    const totalPixels = width * height;
    if (totalPixels === 0) return ['#E84C88', '#8758D6', '#1B82C4', '#4C8547'];

    const stride = Math.max(1, Math.floor(totalPixels / 10000));
    const pixels: number[] = [];
    for (let i = 0; i < data.length; i += stride * 4) {
        if (data[i + 3] < 128) continue;
        pixels.push(argbFromRgb(data[i], data[i + 1], data[i + 2]));
    }
    if (pixels.length === 0) return ['#E84C88', '#8758D6', '#1B82C4', '#4C8547'];

    const quantized = QuantizerCelebi.quantize(pixels, 128);
    const fallbackArgb = argbFromHex('#6750A4');
    const desired = Math.max(4, Math.min(12, desiredCount));

    const scored = Score.score(quantized, {
        desired,
        fallbackColorARGB: fallbackArgb,
        filter: true,
    });

    const out: string[] = [];
    const seen = new Set<string>();
    const pushUnique = (hex: string) => {
        const norm = normalizeHex6(hex);
        if (!seen.has(norm)) {
            seen.add(norm);
            out.push(norm);
        }
    };

    for (const argb of scored) {
        pushUnique(argbToHexUpper(argb));
    }

    // If image is neutral/low-chroma, retry without strict chroma filter first
    if (out.length < 4) {
        const relaxed = Score.score(quantized, {
            desired,
            fallbackColorARGB: fallbackArgb,
            filter: false,
        });
        for (const argb of relaxed) {
            pushUnique(argbToHexUpper(argb));
            if (out.length >= 4) break;
        }
    }

    // Guarantee at least 4 distinct seeds via tasteful hue rotation around primary seed
    const anchor = Hct.fromInt(argbFromHex(out[0] ?? '#6750A4'));
    const offsets = [0, 38, 120, 210];
    for (const deg of offsets) {
        if (out.length >= 4) break;
        const rotated = Hct.from((anchor.hue + deg) % 360, Math.max(36, anchor.chroma), Math.max(40, Math.min(68, anchor.tone)));
        pushUnique(argbToHexUpper(rotated.toInt()));
    }

    return out.slice(0, desired);
}

/**
 * Generates a cohesive, WCAG-safe Telegram ThemePalette from a seed hex color using
 * Material Design 3 Dynamic Color (Monet / HCT).
 */
export function deriveMaterialTelegramPalette(
    seedHex: string,
    mode: ThemeMode,
    variant: MaterialSchemeVariant = 'tonal_spot',
    contrast: MaterialContrastLevel = 'standard',
    prefs?: MaterialPalettePrefs,
    chromeStyle: MaterialChromeStyle = 'neutral',
): ThemePalette {
    const cleanSeed = normalizeHex6(seedHex, '#6750A4');
    const sourceArgb = argbFromHex(cleanSeed);
    const sourceHct = Hct.fromInt(sourceArgb);
    const isDark = mode === 'dark';
    const isMonochrome = variant === 'monochrome';
    const contrastMeta = CONTRAST_MAP.get(contrast) ?? MATERIAL_CONTRAST_LEVELS[0];

    const scheme = createScheme(sourceHct, isDark, variant, contrastMeta.value);
    const pHue = scheme.primaryPalette.hue;
    const sHue = scheme.secondaryPalette.hue;
    const tHue = scheme.tertiaryPalette.hue;
    const chrome = deriveChromeSurfaces(pHue, sHue, tHue, isDark, isMonochrome, chromeStyle);

    const primary = argbToHexUpper(mdc.primary().getArgb(scheme));
    const primaryContainer = argbToHexUpper(mdc.primaryContainer().getArgb(scheme));
    const onPrimaryContainer = argbToHexUpper(mdc.onPrimaryContainer().getArgb(scheme));
    const tertiary = argbToHexUpper(mdc.tertiary().getArgb(scheme));
    const surface = argbToHexUpper(mdc.surface().getArgb(scheme));
    const surfaceContainerLowest = argbToHexUpper(mdc.surfaceContainerLowest().getArgb(scheme));
    const surfaceContainerLow = argbToHexUpper(mdc.surfaceContainerLow().getArgb(scheme));
    const surfaceContainer = argbToHexUpper(mdc.surfaceContainer().getArgb(scheme));
    const surfaceContainerHigh = argbToHexUpper(mdc.surfaceContainerHigh().getArgb(scheme));
    const surfaceContainerHighest = argbToHexUpper(mdc.surfaceContainerHighest().getArgb(scheme));
    const onSurface = argbToHexUpper(mdc.onSurface().getArgb(scheme));
    const onSurfaceVariant = argbToHexUpper(mdc.onSurfaceVariant().getArgb(scheme));
    const outlineVariant = argbToHexUpper(mdc.outlineVariant().getArgb(scheme));

    const accentDeep = adjustForContrast(
        primary,
        '#FFFFFF',
        Math.max(4.7, contrastMeta.minRatio),
        'darker',
    );

    const green = isMonochrome
        ? isDark
            ? toGrayHex(82)
            : toGrayHex(32)
        : harmonizeHex(isDark ? '#8FD9B0' : '#2A7A54', sourceArgb, false);
    const red = isMonochrome
        ? isDark
            ? toGrayHex(76)
            : toGrayHex(28)
        : harmonizeHex(isDark ? '#F58AA0' : '#B0324D', sourceArgb, false);
    const gold = isMonochrome
        ? isDark
            ? toGrayHex(88)
            : toGrayHex(36)
        : harmonizeHex(isDark ? '#FFD98A' : '#87570F', sourceArgb, false);

    const defaultBrightness = isDark ? 0.8 : 1.0;
    const defaultWashAlpha = isDark ? 0 : 0.45;
    const defaultWashColor = isDark ? surface : '#FFFAF6';

    const outBubbleLum = luminanceHex(primaryContainer);
    const outCodeBgDark =
        outBubbleLum < 0.22
            ? mixHex(primaryContainer, '#000000', 0.24)
            : mixHex(primaryContainer, '#FFFFFF', 0.25);
    const outCodeBgLight =
        outBubbleLum > 0.35
            ? mixHex(primaryContainer, '#000000', 0.06)
            : mixHex(primaryContainer, '#000000', 0.25);

    const rawPalette: ThemePalette = isDark
        ? {
              bgList: chrome?.bgList ?? surfaceContainerLowest,
              bgWindow: chrome?.bgWindow ?? surface,
              bgSurface: chrome?.bgSurface ?? surfaceContainerLow,
              bgSurface2: chrome?.bgSurface2 ?? surfaceContainerHigh,
              bgInput: chrome?.bgInput ?? surfaceContainer,
              line: chrome?.line ?? outlineVariant,
              headerBg: chrome?.headerBg,
              folderBg: chrome?.folderBg,
              composeBg: chrome?.composeBg,
              text: onSurface,
              textDim: onSurfaceVariant,
              textHint: onSurfaceVariant,
              accent: primary,
              accentDeep,
              accentSoft: mixHex(primary, '#FFFFFF', 0.35),
              secondary: tertiary,
              green,
              red,
              gold,
              inBubble: chrome?.inBubble ?? surfaceContainerHigh,
              inBubbleSel: mixHex(chrome?.inBubble ?? surfaceContainerHighest, primary, 0.22),
              inText: onSurface,
              inTextDim: onSurfaceVariant,
              outBubble: primaryContainer,
              outBubbleSel: mixHex(primaryContainer, primary, 0.22),
              outText: onPrimaryContainer,
              outTextDim: mixHex(onPrimaryContainer, primaryContainer, 0.16),
              inCodeBg: tertiary,
              outCodeBg: outCodeBgDark,
              codeKeyword: primary,
              codeString: gold,
              codeNumber: green,
              codeFunction: tertiary,
              codeComment: onSurfaceVariant,
              codeOperator: mixHex(primary, '#FFFFFF', 0.22),
              wallpaperBrightness: prefs?.wallpaperBrightness ?? defaultBrightness,
              wallpaperWashColor: prefs?.wallpaperWashColor ?? defaultWashColor,
              wallpaperWashAlpha: prefs?.wallpaperWashAlpha ?? defaultWashAlpha,
              harmonizeAvatars: prefs?.harmonizeAvatars ?? true,
              alignDesktopSurfaces: prefs?.alignDesktopSurfaces ?? true,
          }
        : {
              bgList: chrome?.bgList ?? surfaceContainerLow,
              bgWindow: chrome?.bgWindow ?? surface,
              bgSurface: chrome?.bgSurface ?? surfaceContainer,
              bgSurface2: chrome?.bgSurface2 ?? surfaceContainerHigh,
              bgInput: chrome?.bgInput ?? surfaceContainerLowest,
              line: chrome?.line ?? outlineVariant,
              headerBg: chrome?.headerBg,
              folderBg: chrome?.folderBg,
              composeBg: chrome?.composeBg,
              text: onSurface,
              textDim: onSurfaceVariant,
              textHint: onSurfaceVariant,
              accent: primary,
              accentDeep,
              accentSoft: mixHex(primary, '#FFFFFF', 0.25),
              secondary: tertiary,
              green,
              red,
              gold,
              inBubble: chrome?.inBubble ?? '#FFFFFF',
              inBubbleSel: chrome?.bgList ?? surfaceContainerLow,
              inText: onSurface,
              inTextDim: onSurfaceVariant,
              outBubble: primaryContainer,
              outBubbleSel: mixHex(primaryContainer, primary, 0.14),
              outText: onPrimaryContainer,
              outTextDim: mixHex(onPrimaryContainer, primaryContainer, 0.22),
              inCodeBg: primary,
              outCodeBg: outCodeBgLight,
              codeKeyword: primary,
              codeString: gold,
              codeNumber: green,
              codeFunction: tertiary,
              codeComment: onSurfaceVariant,
              codeOperator: tertiary,
              wallpaperBrightness: prefs?.wallpaperBrightness ?? defaultBrightness,
              wallpaperWashColor: prefs?.wallpaperWashColor ?? defaultWashColor,
              wallpaperWashAlpha: prefs?.wallpaperWashAlpha ?? defaultWashAlpha,
              harmonizeAvatars: prefs?.harmonizeAvatars ?? true,
              alignDesktopSurfaces: prefs?.alignDesktopSurfaces ?? true,
          };

    return autoFixPaletteContrast(rawPalette, mode, contrastMeta.minRatio);
}

/**
 * Applies a chrome variety style (Kalem / Berwarna / Berani) to any existing palette
 * (including built-in presets or manually customized themes).
 */
export function applyChromeStyleToPalette(
    palette: ThemePalette,
    mode: ThemeMode,
    chromeStyle: MaterialChromeStyle,
): ThemePalette {
    const isDark = mode === 'dark';
    const accentHct = Hct.fromInt(argbFromHex(normalizeHex6(palette.accent)));
    const secondaryHct = Hct.fromInt(argbFromHex(normalizeHex6(palette.secondary)));
    const isMonochrome = accentHct.chroma < 8 && secondaryHct.chroma < 8;

    if (chromeStyle === 'neutral') {
        const next: ThemePalette = {
            ...palette,
            headerBg: undefined,
            folderBg: undefined,
            composeBg: undefined,
            line: isDark
                ? hctHex(accentHct.hue, 8, 24, isMonochrome)
                : hctHex(accentHct.hue, 10, 84, isMonochrome),
        };
        return autoFixPaletteContrast(next, mode);
    }

    const chrome = deriveChromeSurfaces(
        accentHct.hue,
        secondaryHct.hue,
        (accentHct.hue + 55) % 360,
        isDark,
        isMonochrome,
        chromeStyle,
    );
    if (!chrome) return palette;

    return autoFixPaletteContrast(
        {
            ...palette,
            headerBg: chrome.headerBg,
            folderBg: chrome.folderBg,
            composeBg: chrome.composeBg,
            line: chrome.line,
        },
        mode,
    );
}

function makePreview(palette: ThemePalette) {
    return {
        top: palette.accent,
        bottomLeft: palette.folderBg ?? palette.secondary,
        bottomRight: palette.outBubble,
    };
}

function makeSignature(palette: ThemePalette): string {
    return `${palette.accent}|${palette.secondary}|${palette.outBubble}|${palette.bgWindow}|${palette.folderBg ?? ''}`;
}

/**
 * Generates Android-style multi-seed × variant theme options from wallpaper seeds.
 */
export function buildWallpaperPaletteOptions(
    seeds: string[],
    mode: ThemeMode,
    variantFilter: MaterialSchemeVariant | 'auto' = 'auto',
    contrast: MaterialContrastLevel = 'standard',
    prefs?: MaterialPalettePrefs,
    chromeStyle: MaterialChromeStyle = 'neutral',
): MaterialPaletteOption[] {
    const cleanSeeds = (seeds.length > 0 ? seeds : ['#E84C88', '#8758D6', '#1B82C4']).map((s) =>
        normalizeHex6(s),
    );
    const out: MaterialPaletteOption[] = [];
    const seenSig = new Set<string>();

    const tryPush = (
        seedHex: string,
        seedIndex: number,
        variant: MaterialSchemeVariant,
        label: string,
        sublabel: string,
    ) => {
        const palette = deriveMaterialTelegramPalette(
            seedHex,
            mode,
            variant,
            contrast,
            prefs,
            chromeStyle,
        );
        const sig = makeSignature(palette);
        if (seenSig.has(sig)) return;
        seenSig.add(sig);
        out.push({
            id: `wp-${seedHex}-${variant}-${mode}-${contrast}-${chromeStyle}`,
            label,
            sublabel: `${sublabel} · Seed ${seedIndex + 1}`,
            seedHex,
            variant,
            source: 'wallpaper',
            preview: makePreview(palette),
            palette,
        });
    };

    if (variantFilter === 'auto') {
        const topFour = cleanSeeds.slice(0, 4);
        const primaryVariants: MaterialSchemeVariant[] = ['tonal_spot', 'vibrant', 'expressive'];
        for (const variant of primaryVariants) {
            const label = MATERIAL_VARIANT_MAP.get(variant)?.label ?? variant;
            topFour.forEach((seed, idx) => {
                tryPush(seed, idx, variant, label, seed);
            });
        }

        const extraPairs: Array<[number, MaterialSchemeVariant]> = [
            [0, 'fidelity'],
            [1, 'fidelity'],
            [0, 'rainbow'],
            [1, 'fruit_salad'],
            [0, 'neutral'],
            [0, 'monochrome'],
        ];
        for (const [idx, variant] of extraPairs) {
            if (out.length >= 16) break;
            const seed = cleanSeeds[idx] ?? cleanSeeds[0];
            const label = MATERIAL_VARIANT_MAP.get(variant)?.label ?? variant;
            tryPush(seed, idx, variant, label, seed);
        }
        return out.slice(0, 16);
    }

    const activeLabel = MATERIAL_VARIANT_MAP.get(variantFilter)?.label ?? variantFilter;
    cleanSeeds.slice(0, 6).forEach((seed, idx) => {
        tryPush(seed, idx, variantFilter, activeLabel, seed);
    });

    // Also include all other variants of the top seed so users can compare styles cleanly
    const topSeed = cleanSeeds[0];
    for (const v of MATERIAL_VARIANTS) {
        if (v.id === variantFilter) continue;
        tryPush(topSeed, 0, v.id, v.label, topSeed);
    }

    return out;
}

/**
 * Generates Android-style Basic Colors options (16 curated seed hues).
 */
export function buildBasicPaletteOptions(
    mode: ThemeMode,
    variant: MaterialSchemeVariant = 'tonal_spot',
    contrast: MaterialContrastLevel = 'standard',
    prefs?: MaterialPalettePrefs,
    chromeStyle: MaterialChromeStyle = 'neutral',
): MaterialPaletteOption[] {
    const variantLabel = MATERIAL_VARIANT_MAP.get(variant)?.label ?? variant;
    return BASIC_SEED_COLORS.map((seed) => {
        const palette = deriveMaterialTelegramPalette(
            seed.hex,
            mode,
            variant,
            contrast,
            prefs,
            chromeStyle,
        );
        return {
            id: `basic-${seed.id}-${variant}-${mode}-${contrast}-${chromeStyle}`,
            label: seed.name,
            sublabel: `${variantLabel} · ${seed.hex}`,
            seedHex: seed.hex,
            variant,
            source: 'basic',
            preview: makePreview(palette),
            palette,
        };
    });
}

/**
 * Generates all 8 Material 3 style variant previews from a custom user-selected seed hex.
 */
export function buildCustomSeedVariantOptions(
    seedHex: string,
    mode: ThemeMode,
    contrast: MaterialContrastLevel = 'standard',
    prefs?: MaterialPalettePrefs,
    chromeStyle: MaterialChromeStyle = 'neutral',
): MaterialPaletteOption[] {
    const clean = normalizeHex6(seedHex, '#6750A4');
    return MATERIAL_VARIANTS.map((v) => {
        const palette = deriveMaterialTelegramPalette(
            clean,
            mode,
            v.id,
            contrast,
            prefs,
            chromeStyle,
        );
        return {
            id: `custom-${clean}-${v.id}-${mode}-${contrast}-${chromeStyle}`,
            label: v.label,
            sublabel: `${v.description} · ${clean}`,
            seedHex: clean,
            variant: v.id,
            source: 'custom',
            preview: makePreview(palette),
            palette,
        };
    });
}
