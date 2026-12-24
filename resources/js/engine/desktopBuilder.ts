import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';
import nightRaw from '../data/palet-night.tdesktop-theme?raw';
import dayCustomRaw from '../data/palet-day-custom-base.tdesktop-theme?raw';
import dayBlueRaw from '../data/palet-day-blue.tdesktop-theme?raw';
import type { Rgba, TelegramSchemaPayload, ThemeMode, ThemePalette } from './types';
import {
    adjustForContrast,
    findValueForLuminance,
    formatRgba,
    hexToHsv,
    hexWithRgbaAlpha,
    hsvToRgb,
    luminanceHex,
    mixHex,
    normalizeHex6,
    parseRgba,
    relativeLuminance,
} from './color';

const LINE_RE = /^([A-Za-z_][A-Za-z0-9_]*)\s*:\s*([^;]+);\s*(?:\/\/\s*(.*))?$/;

export interface ParsedDesktopPalette {
    order: string[];
    colors: Record<string, Rgba | null>;
    comments: Record<string, string>;
    raw: Record<string, string>;
    duplicates: string[];
    unreadable: string[];
}

export function parseDesktopColorsText(text: string): ParsedDesktopPalette {
    const cleanText = text.replace(/^\uFEFF/, '');
    const raw: Record<string, string> = {};
    const comments: Record<string, string> = {};
    const order: string[] = [];
    const duplicates: string[] = [];
    const unreadable: string[] = [];

    for (const rawLine of cleanText.split(/\r?\n/)) {
        const line = rawLine.trim();
        if (!line || line.startsWith('//')) continue;
        const m = LINE_RE.exec(line);
        if (!m) {
            unreadable.push(line.slice(0, 60));
            continue;
        }
        const key = m[1];
        const value = m[2].trim();
        const comment = (m[3] ?? '').trim();
        if (key in raw) {
            duplicates.push(key);
        } else {
            order.push(key);
        }
        raw[key] = value;
        comments[key] = comment;
    }

    const resolve = (key: string, seen: Set<string>): Rgba | null => {
        const v = raw[key];
        if (!v) return null;
        if (v.startsWith('#')) return parseRgba(v);
        if (seen.has(key)) return null;
        seen.add(key);
        return resolve(v, seen);
    };

    const colors: Record<string, Rgba | null> = {};
    for (const k of order) {
        colors[k] = resolve(k, new Set());
    }

    return { order, colors, comments, raw, duplicates, unreadable };
}

export const OFFICIAL_NIGHT = parseDesktopColorsText(nightRaw);
export const OFFICIAL_DAY_CUSTOM = parseDesktopColorsText(dayCustomRaw);
export const OFFICIAL_DAY_BLUE = parseDesktopColorsText(dayBlueRaw);

export const OFFICIAL_DESKTOP_KEYS: string[] = Array.from(
    new Set([
        ...OFFICIAL_NIGHT.order,
        ...OFFICIAL_DAY_CUSTOM.order,
        ...OFFICIAL_DAY_BLUE.order,
    ]),
).sort();
export const OFFICIAL_DESKTOP_KEY_SET = new Set<string>(OFFICIAL_DESKTOP_KEYS);

const WARISAN: Record<string, string> = {
    boxSearchCancelIconFg: 'windowSubTextFg',
    boxSearchCancelIconFgOver: 'windowSubTextFgOver',
    dialogsArchiveFg: 'windowSubTextFg',
    dialogsArchiveFgOver: 'windowSubTextFgOver',
    historyCaptionInFg: 'historyTextInFg',
    historyCaptionOutFg: 'historyTextOutFg',
    historySystemBg: 'msgServiceBg',
    historySystemBgSelected: 'msgServiceBgSelected',
    historySystemFg: 'msgServiceFg',
    searchedBarBorder: 'windowBgOver',
};

const IKUT_RESMI = new Set<string>([
    'windowBgOver', 'windowBgRipple',
    'dialogsBg', 'dialogsBgOver', 'dialogsBgActive', 'dialogsBgRipple',
    'menuBg', 'menuBgOver', 'menuBgRipple',
    'boxBg', 'tooltipBg',
    'titleBg', 'titleBgActive', 'titleBgOver',
    'sideBarBg', 'sideBarBgActive', 'sideBarBgRipple',
    'historyComposeAreaBg', 'historyToDownBg', 'historyToDownBgOver', 'historyToDownBgRipple',
    'historyPinnedBg', 'historyReplyBg', 'mainMenuBg', 'importantTooltipBg', 'mediaviewMenuBg',
    'filterInputInactiveBg', 'boxSearchBg',
    'msgServiceBg', 'msgServiceBgSelected', 'historyUnreadBarBg', 'scrollBg',
    'msgInBg', 'msgInBgSelected', 'msgFileBg',
]);

function ratioToBase(baseColors: Record<string, Rgba | null>, color: Rgba): number {
    const base = baseColors['windowBg'];
    if (!base) return 1;
    const baseLum = relativeLuminance(base);
    if (baseLum <= 0.0001) return 1;
    return Math.max(0.05, relativeLuminance(color) / baseLum);
}

function alignColor(
    srcColor: Rgba,
    baseColors: Record<string, Rgba | null>,
    surfaceHue: number,
    surfaceSat: number,
    targetBaseRgb: Rgba,
    targetBaseLum: number,
): Rgba {
    const targetLum = Math.min(0.99, Math.max(0.001, targetBaseLum * ratioToBase(baseColors, srcColor)));
    const v2 = findValueForLuminance(surfaceHue, surfaceSat, targetLum, srcColor.a, targetBaseRgb);
    return { ...hsvToRgb(surfaceHue, surfaceSat, v2), a: srcColor.a };
}

function transferHue(
    color: Rgba,
    surfaceHue: number,
    surfaceSatBase: number,
    accentHue: number,
    accentSatBase: number,
): Rgba {
    const { h, s, v } = hexToHsv(formatRgba({ ...color, a: 255 }));
    let h2 = h;
    let s2 = s;
    let v2 = v;
    if (s < 0.16) {
        h2 = surfaceHue;
        s2 = Math.min(Math.max(0.08, surfaceSatBase * 0.45), s + 0.06);
    } else if (h >= 190 && h <= 268 && s < 0.45) {
        h2 = surfaceHue;
        s2 = Math.min(0.30, s);
    } else if (h >= 190 && h <= 268 && v <= 0.85) {
        h2 = accentHue;
        s2 = Math.min(1.0, Math.max(s, Math.min(0.65, accentSatBase)));
        v2 = v * 0.85;
    } else if (h >= 190 && h <= 268) {
        h2 = accentHue;
        s2 = Math.min(1.0, Math.max(s, Math.min(0.6, accentSatBase)));
    } else if (h >= 330 || h < 20) {
        s2 = s * 0.95;
    }
    return { ...hsvToRgb(h2, s2, v2), a: color.a };
}

function invertDarkToLight(color: Rgba, surfaceHue: number, surfaceSat: number): Rgba {
    const { h, s, v } = hexToHsv(formatRgba({ ...color, a: 255 }));
    if (v > 0.55) {
        return { ...hsvToRgb(h, s, v), a: color.a };
    }
    const newV = Math.min(0.97, Math.max(0.68, 1.0 - v * 0.65));
    const newS = s < 0.18 ? Math.min(0.14, surfaceSat) : Math.min(0.45, s);
    const newH = s < 0.18 ? surfaceHue : h;
    return { ...hsvToRgb(newH, newS, newV), a: color.a };
}

export interface DesktopBuildOutput {
    entries: Array<{ key: string; value: string; comment: string }>;
    keysMap: Record<string, string>;
}

export function buildDesktopTheme(
    palette: ThemePalette,
    mode: ThemeMode,
    overrides: Record<string, string> = {},
    dynamicSchema?: Pick<TelegramSchemaPayload, 'desktopNightRaw' | 'desktopDayRaw' | 'desktopDayBlueRaw'>,
): DesktopBuildOutput {
    const p = palette;
    const isLight = mode === 'light';

    const nightSrc = dynamicSchema?.desktopNightRaw
        ? parseDesktopColorsText(dynamicSchema.desktopNightRaw)
        : OFFICIAL_NIGHT;
    const dayCustomSrc = dynamicSchema?.desktopDayRaw
        ? parseDesktopColorsText(dynamicSchema.desktopDayRaw)
        : OFFICIAL_DAY_CUSTOM;
    const dayBlueSrc = dynamicSchema?.desktopDayBlueRaw
        ? parseDesktopColorsText(dynamicSchema.desktopDayBlueRaw)
        : OFFICIAL_DAY_BLUE;

    // Light mode uses official day-custom-base (546 keys) instead of partial day-blue!
    const baseSource = isLight ? dayCustomSrc : nightSrc;
    const supplementalSources = isLight ? [dayBlueSrc, nightSrc] : [dayCustomSrc, dayBlueSrc];

    const baseRgb = parseRgba(p.bgWindow) ?? { r: 23, g: 18, b: 38, a: 255 };
    const baseLum = relativeLuminance(baseRgb);
    const windowHsv = hexToHsv(p.bgWindow);
    const surfaceHue = windowHsv.s > 0.03 ? windowHsv.h : hexToHsv(p.accent).h;
    const surfaceSat = isLight ? Math.min(0.12, windowHsv.s) : Math.min(0.42, Math.max(0.18, windowHsv.s));
    const accentHsv = hexToHsv(p.accent);
    const accentHue = accentHsv.h;
    const accentSat = Math.max(0.45, accentHsv.s);

    const badgeBg = adjustForContrast(p.accentDeep, '#FFFFFF', 4.6, 'darker');
    const activeText = isLight ? adjustForContrast(p.accentDeep, p.bgWindow, 4.6) : p.accent;
    const linkIn = adjustForContrast(isLight ? p.accentDeep : p.accentSoft, p.inBubble, 4.55);
    const linkOut = adjustForContrast(
        luminanceHex(p.outBubble) < 0.35 ? mixHex(p.outText, p.accentSoft, 0.45) : p.accentDeep,
        p.outBubble,
        4.55,
    );
    const monoIn = adjustForContrast(p.inCodeBg, p.inBubble, 4.55, isLight ? 'darker' : 'lighter');
    const monoOut = adjustForContrast(
        luminanceHex(p.outBubble) < 0.35 ? p.outTextDim : p.accentDeep,
        p.outBubble,
        4.55,
    );
    const dialogsBgActive = isLight ? mixHex(p.outBubble, p.accentSoft, 0.32) : mixHex(p.bgSurface2, p.outBubble, 0.25);
    const dialogsNameFgActive = adjustForContrast(isLight ? p.text : '#FFFFFF', dialogsBgActive, 4.6);
    const serviceFg = isLight ? p.text : '#F0EAFB';
    const serviceBg = isLight
        ? hexWithRgbaAlpha(mixHex(p.bgSurface, '#FFFFFF', 0.45), 'D5')
        : hexWithRgbaAlpha(mixHex(p.bgSurface2, p.outBubble, 0.2), 'D5');
    const titleBg = p.headerBg
        ? normalizeHex6(p.headerBg)
        : isLight
            ? p.bgSurface
            : mixHex(p.bgList, p.bgSurface, 0.6);
    const titleBgActive = p.headerBg
        ? normalizeHex6(p.headerBg)
        : isLight
            ? p.bgSurface2
            : mixHex(p.bgSurface, p.bgSurface2, 0.6);
    const topBarBg = p.headerBg ? normalizeHex6(p.headerBg) : titleBgActive;
    const titleFg = adjustForContrast(p.textDim, titleBg, 4.55);
    const titleFgActive = adjustForContrast(p.text, titleBgActive, 4.6);
    const sideBarBg = p.folderBg
        ? normalizeHex6(p.folderBg)
        : isLight
            ? p.bgSurface
            : p.bgList;
    const sideBarBgActive = p.folderBg
        ? mixHex(sideBarBg, p.accent, isLight ? 0.22 : 0.28)
        : p.bgSurface2;
    const sideBarTextFg = adjustForContrast(p.text, sideBarBg, 4.6);
    const sideBarTextFgActive = adjustForContrast(p.accent, sideBarBgActive, 4.55);
    const sideBarIconFg = adjustForContrast(p.textDim, sideBarBg, 4.55);
    const sideBarIconFgActive = adjustForContrast(p.accent, sideBarBgActive, 4.55);
    const menuBg = isLight ? p.bgWindow : p.bgSurface;
    const boxBg = isLight ? p.bgWindow : p.bgSurface;
    const tooltipBg = p.bgSurface2;
    const tooltipFg = adjustForContrast(p.text, tooltipBg, 4.6);
    const composeBg = p.composeBg
        ? normalizeHex6(p.composeBg)
        : isLight
            ? p.bgWindow
            : mixHex(p.bgList, p.bgSurface, 0.5);
    const composeFg = adjustForContrast(p.text, composeBg, 4.6);
    const composeIconFg = adjustForContrast(p.textDim, composeBg, 4.55);
    const composeSendFg = adjustForContrast(p.accent, composeBg, 4.55);
    const msgInSel = p.inBubbleSel;
    const msgOutSel = p.outBubbleSel;
    const msgInTextSel = adjustForContrast(isLight ? p.inText : '#FFFFFF', msgInSel, 4.6);
    const msgOutTextSel = adjustForContrast(isLight ? p.outText : '#FFFFFF', msgOutSel, 4.6);
    const msgInDate = adjustForContrast(p.inTextDim, p.inBubble, 4.55);
    const msgOutDate = adjustForContrast(p.outTextDim, p.outBubble, 4.55);
    const msgInDateSel = adjustForContrast(isLight ? p.inTextDim : '#FFFFFF', msgInSel, 4.55);
    const msgOutDateSel = adjustForContrast(isLight ? p.outTextDim : '#FFFFFF', msgOutSel, 4.55);

    // Only OFFICIAL Telegram Desktop keys here — NO fake menuFg / boxFg!
    const explicit: Record<string, string> = {
        windowBg: p.bgWindow,
        windowBgOver: p.bgSurface2,
        windowBgRipple: mixHex(p.bgSurface2, p.line, 0.6),
        windowFg: p.text,
        windowSubTextFg: p.textDim,
        windowBoldFg: p.text,
        windowBgActive: badgeBg,
        windowActiveTextFg: activeText,
        windowFgOver: p.text,
        windowBoldFgOver: p.text,
        windowSubTextFgOver: p.textDim,
        dialogsBg: p.bgList,
        dialogsBgActive,
        dialogsBgOver: p.bgSurface2,
        dialogsNameFg: p.text,
        dialogsNameFgActive,
        dialogsNameFgOver: p.text,
        dialogsTextFg: p.textDim,
        dialogsTextFgOver: p.textDim,
        dialogsDateFg: p.textHint,
        dialogsDateFgOver: p.textDim,
        dialogsChatIconFgOver: p.text,
        dialogsUnreadBg: badgeBg,
        dialogsUnreadFg: '#FFFFFF',
        dialogsSentIconFg: activeText,
        dialogsTextFgService: activeText,
        dialogsTextFgServiceOver: activeText,
        msgInBg: p.inBubble,
        msgInBgSelected: msgInSel,
        msgOutBg: p.outBubble,
        msgOutBgSelected: msgOutSel,
        historyTextInFg: p.inText,
        historyTextOutFg: p.outText,
        historyTextInFgSelected: msgInTextSel,
        historyTextOutFgSelected: msgOutTextSel,
        historyLinkInFg: linkIn,
        historyLinkOutFg: linkOut,
        historyOutIconFg: activeText,
        historySendingOutIconFg: p.secondary,
        msgInDateFg: msgInDate,
        msgOutDateFg: msgOutDate,
        msgInDateFgSelected: msgInDateSel,
        msgOutDateFgSelected: msgOutDateSel,
        msgInMonoFg: monoIn,
        msgOutMonoFg: monoOut,
        msgInServiceFg: linkIn,
        msgOutServiceFg: linkOut,
        msgInServiceFgSelected: msgInTextSel,
        msgOutServiceFgSelected: msgOutTextSel,
        msgInReplyBarColor: p.secondary,
        msgOutReplyBarColor: linkOut,
        msgServiceFg: serviceFg,
        msgServiceBg: serviceBg,
        msgServiceBgSelected: hexWithRgbaAlpha(p.accentDeep, 'CC'),
        msgSelectOverlay: hexWithRgbaAlpha(p.accent, '40'),
        historyComposeAreaBg: composeBg,
        historyComposeAreaFg: composeFg,
        historyComposeIconFg: composeIconFg,
        historyComposeIconFgOver: composeFg,
        historySendIconFg: p.composeBg ? composeSendFg : activeText,
        historyToDownBg: p.bgSurface2,
        historyToDownFg: adjustForContrast(p.text, p.bgSurface2, 4.6),
        historyUnreadBarBg: p.inBubbleSel,
        historyUnreadBarFg: msgInTextSel,
        historyPinnedBg: p.bgSurface2,
        historyReplyBg: composeBg,
        topBarBg,
        titleBg,
        titleBgActive,
        titleFgActive,
        titleFg,
        titleButtonFgOver: adjustForContrast(p.text, titleBg, 4.6),
        activeButtonBg: badgeBg,
        activeButtonBgOver: mixHex(badgeBg, p.accent, 0.25),
        activeButtonFg: '#FFFFFF',
        activeButtonSecondaryFg: '#F6D8E6',
        activeLineFg: activeText,
        sideBarBg,
        sideBarBgActive,
        sideBarTextFg,
        sideBarTextFgActive,
        sideBarIconFg,
        sideBarIconFgActive,
        sideBarBadgeBg: badgeBg,
        menuBg,
        menuBgOver: p.bgSurface2,
        menuIconFg: adjustForContrast(p.textDim, menuBg, 4.55),
        menuSeparatorFg: p.line,
        windowShadowFgFallback: p.line,
        shadowFg: hexWithRgbaAlpha(p.line, isLight ? '88' : 'AA'),
        boxBg,
        boxTitleFg: adjustForContrast(p.text, boxBg, 4.6),
        boxTextFg: adjustForContrast(p.textDim, boxBg, 4.55),
        boxTextFgGood: p.green,
        boxTextFgError: p.red,
        boxSearchBg: composeBg,
        tooltipBg,
        tooltipFg,
        importantTooltipBg: badgeBg,
        importantTooltipFg: '#FFFFFF',
        mediaviewMenuBg: '#1E1A2BE0',
        mediaviewMenuFg: '#F4EDFF',
        lightButtonFg: activeText,
        outlineButtonOutlineFg: activeText,
        scrollBarBg: isLight ? '#00000038' : '#FFFFFF53',
        scrollBarBgOver: isLight ? '#0000005C' : '#FFFFFF7A',
        placeholderFg: adjustForContrast(p.textHint, p.bgWindow, 4.55),
        placeholderFgActive: adjustForContrast(p.textDim, p.bgWindow, 4.55),
        historyScrollBarBg: isLight ? '#4A3A485C' : '#C9BCE07A',
        historyScrollBarBgOver: isLight ? '#4A3A4896' : '#E0D6F0BC',
        historyScrollBg: isLight ? '#4A3A4824' : '#C9BCE04C',
    };

    // Harmonized 7-peer avatar palette (matching Android avatars!)
    if (p.harmonizeAvatars) {
        const peerColors = isLight
            ? [
                ['#E2708F', '#C25573', '#B84361'],
                ['#E39A86', '#C97D6B', '#B06A57'],
                ['#B58BD6', '#9670B8', '#7E5AA0'],
                ['#7FBF9E', '#65A183', '#4E8A6C'],
                ['#7FB3CF', '#6595B0', '#4E7E99'],
                ['#8E9AE0', '#737FC0', '#5C68A8'],
                ['#E88FB2', '#C4718F', '#B0416A'],
            ]
            : [
                ['#C85F87', '#A84A72', '#F0A8C8'],
                ['#D98A6A', '#B87054', '#F5B599'],
                [p.secondary, mixHex(p.secondary, '#000000', 0.25), p.secondary],
                ['#5FA98A', '#4A8A70', '#8FD9B0'],
                ['#5F9FC8', '#4A80A8', '#8FC8E8'],
                ['#6E7ED6', '#5666B0', '#9EA9EE'],
                [p.accent, p.accentDeep, p.accentSoft],
            ];
        for (let i = 1; i <= 7; i++) {
            const [bg1, bg2, nameFg] = peerColors[i - 1];
            explicit[`historyPeer${i}UserpicBg`] = bg1;
            explicit[`historyPeer${i}UserpicBg2`] = bg2;
            explicit[`historyPeer${i}NameFg`] = adjustForContrast(nameFg, p.inBubble, 4.5);
        }
    }

    const combinedOrder: string[] = [...baseSource.order];
    const combinedColors: Record<string, Rgba | null> = { ...baseSource.colors };
    const combinedComments: Record<string, string> = { ...baseSource.comments };
    const nightOnlyKeys = new Set<string>();

    for (const sup of supplementalSources) {
        for (const k of sup.order) {
            if (!(k in combinedColors) && sup.colors[k]) {
                combinedOrder.push(k);
                combinedColors[k] = sup.colors[k];
                combinedComments[k] = sup.comments[k] ?? '';
                if (isLight && sup === nightSrc) {
                    nightOnlyKeys.add(k);
                }
            }
        }
    }

    const ready: Record<string, Rgba> = {};
    const entries: Array<{ key: string; value: string; comment: string }> = [];
    const keysMap: Record<string, string> = {};

    for (const key of combinedOrder) {
        const src = combinedColors[key];
        let c: Rgba | null = null;

        const explicitChromeOverride =
            (Boolean(p.headerBg) && (key === 'titleBg' || key === 'titleBgActive' || key === 'titleBgOver')) ||
            (Boolean(p.folderBg) && (key === 'sideBarBg' || key === 'sideBarBgActive' || key === 'sideBarBgRipple')) ||
            (Boolean(p.composeBg) && (key === 'historyComposeAreaBg' || key === 'historyReplyBg'));

        if (
            !explicitChromeOverride &&
            p.alignDesktopSurfaces &&
            IKUT_RESMI.has(key) &&
            src &&
            key !== 'msgServiceBg' &&
            key !== 'msgServiceBgSelected'
        ) {
            c = alignColor(src, baseSource.colors, surfaceHue, surfaceSat, baseRgb, baseLum);
        } else if (key in explicit) {
            c = parseRgba(explicit[key]);
        } else if (key in WARISAN && ready[WARISAN[key]]) {
            c = ready[WARISAN[key]];
        } else if (src && isLight && nightOnlyKeys.has(key)) {
            // Prevent dark night-only keys (e.g. botKbBg) from leaking dark colors into light themes!
            const transferred = transferHue(src, surfaceHue, surfaceSat, accentHue, accentSat);
            c = key.toLowerCase().includes('fg') || key.toLowerCase().includes('text')
                ? transferred
                : invertDarkToLight(transferred, surfaceHue, surfaceSat);
        } else if (src && p.alignDesktopSurfaces && !isLight) {
            const hsv = hexToHsv(formatRgba({ ...src, a: 255 }));
            if (hsv.s <= 0.35 && hsv.v <= 0.5) {
                c = alignColor(src, baseSource.colors, surfaceHue, surfaceSat, baseRgb, baseLum);
            } else {
                c = transferHue(src, surfaceHue, surfaceSat, accentHue, accentSat);
            }
        } else if (src) {
            c = transferHue(src, surfaceHue, surfaceSat, accentHue, accentSat);
        }

        if (!c) continue;
        ready[key] = c;
        const formatted = formatRgba(c);
        keysMap[key] = formatted;
        entries.push({ key, value: formatted, comment: combinedComments[key] ?? '' });
    }

    // Apply explicit user overrides last (only official keys or already-known keys)
    for (const [k, v] of Object.entries(overrides)) {
        const val = v.trim();
        if (!val) continue;
        keysMap[k] = val;
        const idx = entries.findIndex((e) => e.key === k);
        if (idx >= 0) entries[idx] = { ...entries[idx], value: val };
        else entries.push({ key: k, value: val, comment: 'override' });
    }

    const fixPairIfNeeded = (fgKey: string, bgKey: string) => {
        const fg = keysMap[fgKey];
        const bg = keysMap[bgKey];
        if (!fg || !bg) return;
        const effBg = parseRgba(bg);
        if (!effBg) return;
        const bgOpaque = formatRgba({ ...effBg, a: 255 });
        const fixed = adjustForContrast(fg, bgOpaque, 4.55);
        if (fixed !== fg) {
            keysMap[fgKey] = fixed;
            const idx = entries.findIndex((e) => e.key === fgKey);
            if (idx >= 0) entries[idx] = { ...entries[idx], value: fixed };
        }
    };

    fixPairIfNeeded('windowFg', 'windowBg');
    fixPairIfNeeded('windowFg', 'menuBg');
    fixPairIfNeeded('windowFg', 'boxBg');
    fixPairIfNeeded('windowSubTextFg', 'windowBg');
    fixPairIfNeeded('windowFgOver', 'windowBgOver');
    fixPairIfNeeded('windowBoldFgOver', 'windowBgOver');
    fixPairIfNeeded('windowSubTextFgOver', 'windowBgOver');
    fixPairIfNeeded('dialogsNameFg', 'dialogsBg');
    fixPairIfNeeded('dialogsTextFg', 'dialogsBg');
    fixPairIfNeeded('dialogsDateFg', 'dialogsBg');
    fixPairIfNeeded('dialogsNameFgOver', 'dialogsBgOver');
    fixPairIfNeeded('dialogsTextFgOver', 'dialogsBgOver');
    fixPairIfNeeded('dialogsDateFgOver', 'dialogsBgOver');
    fixPairIfNeeded('dialogsNameFgActive', 'dialogsBgActive');
    fixPairIfNeeded('titleFg', 'titleBg');
    fixPairIfNeeded('titleFgActive', 'titleBgActive');
    fixPairIfNeeded('menuIconFg', 'menuBg');
    fixPairIfNeeded('boxTitleFg', 'boxBg');
    fixPairIfNeeded('boxTextFg', 'boxBg');
    fixPairIfNeeded('historyComposeAreaFg', 'historyComposeAreaBg');
    fixPairIfNeeded('historyComposeIconFg', 'historyComposeAreaBg');
    fixPairIfNeeded('historySendIconFg', 'historyComposeAreaBg');
    fixPairIfNeeded('sideBarTextFg', 'sideBarBg');
    fixPairIfNeeded('sideBarIconFg', 'sideBarBg');
    fixPairIfNeeded('tooltipFg', 'tooltipBg');
    fixPairIfNeeded('historyToDownFg', 'historyToDownBg');
    fixPairIfNeeded('historyTextInFg', 'msgInBg');
    fixPairIfNeeded('historyTextInFgSelected', 'msgInBgSelected');
    fixPairIfNeeded('msgInDateFg', 'msgInBg');
    fixPairIfNeeded('historyLinkInFg', 'msgInBg');
    fixPairIfNeeded('msgInMonoFg', 'msgInBg');
    fixPairIfNeeded('msgInServiceFg', 'msgInBg');

    return { entries, keysMap };
}

export function buildDesktopColorsText(
    themeName: string,
    palette: ThemePalette,
    entries: Array<{ key: string; value: string; comment: string }>,
): string {
    const header = [
        `// ${themeName} — tema Telegram Desktop dibuat dengan TeleTheme Studio`,
        `// Palet: latar ${palette.bgWindow}, gelembung masuk ${palette.inBubble}, keluar ${palette.outBubble}, aksen ${palette.accent}`,
        `// Format alpha: #RRGGBBAA (hanya kunci resmi telegramdesktop/tdesktop)`,
    ];
    const body = entries.map((e) => `${e.key}: ${e.value};${e.comment ? ` // ${e.comment}` : ''}`);
    return [...header, ...body].join('\n') + '\n';
}

export function buildTDesktopZip(colorsText: string, jpegBytes?: Uint8Array): Uint8Array {
    const files: Record<string, Uint8Array> = {
        'colors.tdesktop-theme': strToU8(colorsText),
    };
    if (jpegBytes && jpegBytes.length > 0) {
        files['background.jpg'] = jpegBytes;
    }
    return zipSync(files, { level: 6 });
}

export function parseTDesktopZip(bytes: Uint8Array): {
    colorsText: string | null;
    wallpaperBytes: Uint8Array | null;
    fileList: string[];
} {
    const unzipped = unzipSync(bytes);
    const fileList = Object.keys(unzipped);
    const colorsBytes = unzipped['colors.tdesktop-theme'];
    const bgKey = fileList.find((n) => /^(background|tiled)\.(jpg|jpeg|png)$/i.test(n));
    return {
        colorsText: colorsBytes ? strFromU8(colorsBytes) : null,
        wallpaperBytes: bgKey ? unzipped[bgKey] : null,
        fileList,
    };
}
