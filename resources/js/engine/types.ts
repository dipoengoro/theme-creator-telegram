export type ThemeMode = 'dark' | 'light';
export type Platform = 'android' | 'desktop';
export type PreviewMode = 'android' | 'desktop' | 'compare';
export type PreviewState = 'all' | 'normal' | 'code' | 'selected' | 'textselect';

export type MaterialSchemeVariant =
    | 'tonal_spot'
    | 'vibrant'
    | 'expressive'
    | 'fidelity'
    | 'neutral'
    | 'monochrome'
    | 'rainbow'
    | 'fruit_salad';

export type MaterialContrastLevel = 'standard' | 'medium' | 'high';
export type MaterialChromeStyle = 'neutral' | 'tinted' | 'bold';

export interface MaterialPaletteOption {
    id: string;
    label: string;
    sublabel?: string;
    seedHex: string;
    variant: MaterialSchemeVariant;
    source: 'wallpaper' | 'basic' | 'custom';
    preview: {
        top: string;
        bottomLeft: string;
        bottomRight: string;
    };
    palette: ThemePalette;
}

export interface Rgba {
    r: number;
    g: number;
    b: number;
    a: number;
}

export interface Hsv {
    h: number; // 0..360
    s: number; // 0..1
    v: number; // 0..1
}

export interface ColorSwatch {
    hex: string;
    ratio: number; // 0..1
    luminance: number; // 0..1
    chroma: number; // 0..255
}

export interface SchemaMeta {
    source: 'embedded' | 'upstream' | 'cache';
    fetchedAt: string;
    androidCount: number;
    desktopCount: number;
    androidAdded: string[];
    androidRemoved: string[];
    desktopAdded: string[];
    desktopRemoved: string[];
    lastError?: string;
}

export interface TelegramSchemaPayload {
    androidKeys: string[];
    desktopNightRaw: string;
    desktopDayRaw: string;
    desktopDayBlueRaw: string;
    desktopKeys: string[];
    meta: SchemaMeta;
}

export interface TelegramBotStatus {
    configured: boolean;
    botUsername?: string;
}

export interface ThemePalette {
    bgList: string;
    bgWindow: string;
    bgSurface: string;
    bgSurface2: string;
    bgInput: string;
    line: string;
    headerBg?: string;
    folderBg?: string;
    composeBg?: string;
    text: string;
    textDim: string;
    textHint: string;
    accent: string;
    accentDeep: string;
    accentSoft: string;
    secondary: string;
    green: string;
    red: string;
    gold: string;
    inBubble: string;
    inBubbleSel: string;
    inText: string;
    inTextDim: string;
    outBubble: string;
    outBubbleSel: string;
    outText: string;
    outTextDim: string;
    inCodeBg: string;
    outCodeBg: string;
    codeKeyword: string;
    codeString: string;
    codeNumber: string;
    codeFunction: string;
    codeComment: string;
    codeOperator: string;
    wallpaperBrightness: number;
    wallpaperWashColor: string;
    wallpaperWashAlpha: number;
    harmonizeAvatars: boolean;
    alignDesktopSurfaces: boolean;
}

export interface ThemePreset {
    id: string;
    name: string;
    description: string;
    mode: ThemeMode;
    palette: ThemePalette;
    builtin?: boolean;
    wallpaperPreset?: string;
}

export interface ContrastResult {
    id: string;
    label: string;
    fgKey: string;
    bgKey: string;
    fgHex: string;
    bgHex: string;
    ratio: number;
    pass: boolean;
    threshold: number;
}

export interface PitfallCheck {
    id: string;
    label: string;
    detail: string;
    status: 'ok' | 'warn' | 'fail';
}

export interface SurfaceRatioResult {
    label: string;
    key: string;
    themeRatio: number | null;
    officialRatio: number | null;
    diff: number | null;
    status: 'aligned' | 'wider' | 'tighter' | 'accent' | 'missing';
}

export interface KeyFamilyGroup {
    prefix: string;
    platform: Platform;
    count: number;
    keys: Array<{ key: string; value: string }>;
    sampleBg: string;
    sampleFg: string;
    sampleAccent: string;
    contrastRatio: number;
}

export interface AndroidAuditReport {
    totalKeys: number;
    expectedKeys: number;
    unknownKeys: string[];
    invalidValues: string[];
    duplicateKeys: string[];
    wallpaperPresent: boolean;
    wallpaperSize: number;
    jpegValid: boolean | null;
    contrastChecks: ContrastResult[];
    contrastPassed: number;
    contrastFailed: number;
    pitfalls: PitfallCheck[];
    allOk: boolean;
}

export interface DesktopAuditReport {
    totalKeys: number;
    expectedKeys: number;
    missingKeys: string[];
    extraKeys: string[];
    invalidValues: string[];
    duplicateKeys: string[];
    alphaNotes: string[];
    contrastChecks: ContrastResult[];
    contrastPassed: number;
    contrastFailed: number;
    surfaceRatios: SurfaceRatioResult[];
    pitfalls: PitfallCheck[];
    allOk: boolean;
}
