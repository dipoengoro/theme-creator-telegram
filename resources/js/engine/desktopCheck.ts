import {
    OFFICIAL_DAY_CUSTOM,
    OFFICIAL_DESKTOP_KEYS,
    OFFICIAL_NIGHT,
    parseDesktopColorsText,
} from './desktopBuilder';
import { contrastRatio, luminanceHex, parseRgba } from './color';
import type {
    ContrastResult,
    DesktopAuditReport,
    PitfallCheck,
    SurfaceRatioResult,
    TelegramSchemaPayload,
    ThemeMode,
} from './types';

const THRESHOLD = 4.5;

// Official Telegram Desktop pairs: popup menu & dialog box text use windowFg (NOT fake menuFg/boxFg)
const DESKTOP_CONTRAST_PAIRS: Array<[string, string, string]> = [
    ['teks utama / latar', 'windowFg', 'windowBg'],
    ['teks sekunder / latar', 'windowSubTextFg', 'windowBg'],
    ['nama chat / daftar chat', 'dialogsNameFg', 'dialogsBg'],
    ['cuplikan chat / daftar chat', 'dialogsTextFg', 'dialogsBg'],
    ['tanggal chat / daftar chat', 'dialogsDateFg', 'dialogsBg'],
    ['nama chat aktif', 'dialogsNameFgActive', 'dialogsBgActive'],
    ['pesan masuk', 'historyTextInFg', 'msgInBg'],
    ['pesan keluar', 'historyTextOutFg', 'msgOutBg'],
    ['jam pesan masuk', 'msgInDateFg', 'msgInBg'],
    ['jam pesan keluar', 'msgOutDateFg', 'msgOutBg'],
    ['angka belum dibaca', 'dialogsUnreadFg', 'dialogsUnreadBg'],
    ['pesan layanan', 'msgServiceFg', 'msgServiceBg'],
    ['judul jendela aktif', 'titleFgActive', 'titleBgActive'],
    ['menu (windowFg / menuBg)', 'windowFg', 'menuBg'],
    ['kotak dialog (windowFg / boxBg)', 'windowFg', 'boxBg'],
    ['kolom tulis', 'historyComposeAreaFg', 'historyComposeAreaBg'],
    ['placeholder', 'placeholderFg', 'windowBg'],
    ['tombol aktif', 'activeButtonFg', 'activeButtonBg'],
    ['teks utama (hover)', 'windowFgOver', 'windowBgOver'],
    ['nama tebal (hover)', 'windowBoldFgOver', 'windowBgOver'],
    ['teks sekunder (hover)', 'windowSubTextFgOver', 'windowBgOver'],
    ['nama chat (hover)', 'dialogsNameFgOver', 'dialogsBgOver'],
    ['cuplikan chat (hover)', 'dialogsTextFgOver', 'dialogsBgOver'],
    ['tanggal chat (hover)', 'dialogsDateFgOver', 'dialogsBgOver'],
    ['pesan masuk terpilih', 'historyTextInFgSelected', 'msgInBgSelected'],
    ['pesan keluar terpilih', 'historyTextOutFgSelected', 'msgOutBgSelected'],
    ['tautan pesan masuk', 'historyLinkInFg', 'msgInBg'],
    ['tautan pesan keluar', 'historyLinkOutFg', 'msgOutBg'],
    ['teks monospace masuk', 'msgInMonoFg', 'msgInBg'],
    ['teks monospace keluar', 'msgOutMonoFg', 'msgOutBg'],
    ['info pesan masuk', 'msgInServiceFg', 'msgInBg'],
    ['info pesan keluar', 'msgOutServiceFg', 'msgOutBg'],
    ['ikon menu', 'menuIconFg', 'menuBg'],
    ['judul kotak dialog', 'boxTitleFg', 'boxBg'],
    ['teks kotak dialog', 'boxTextFg', 'boxBg'],
    ['tooltip penting', 'importantTooltipFg', 'importantTooltipBg'],
    ['menu mediaview', 'mediaviewMenuFg', 'mediaviewMenuBg'],
    ['teks sidebar filter', 'sideBarTextFg', 'sideBarBg'],
    ['tombol ke bawah', 'historyToDownFg', 'historyToDownBg'],
];

const SURFACE_RATIO_PAIRS: Array<[string, string]> = [
    ['daftar chat', 'dialogsBg'],
    ['menu', 'menuBg'],
    ['kotak dialog', 'boxBg'],
    ['kolom tulis', 'historyComposeAreaBg'],
    ['tooltip', 'tooltipBg'],
    ['kursor di atas', 'windowBgOver'],
    ['bilah judul', 'titleBg'],
    ['bilah judul aktif', 'titleBgActive'],
    ['sidebar filter', 'sideBarBg'],
    ['chat aktif', 'dialogsBgActive'],
    ['gelembung masuk', 'msgInBg'],
    ['gelembung masuk terpilih', 'msgInBgSelected'],
    ['pesan layanan', 'msgServiceBg'],
    ['tombol ke bawah', 'historyToDownBg'],
    ['gelembung keluar', 'msgOutBg'],
];

const INTENTIONAL_ALPHA = new Set(['msgServiceBg', 'msgServiceBgSelected', 'msgSelectOverlay']);

export function checkDesktopTheme(
    keys: Record<string, string>,
    mode: ThemeMode,
    duplicateKeys: string[] = [],
    unreadableLines: string[] = [],
    dynamicSchema?: Pick<TelegramSchemaPayload, 'desktopKeys' | 'desktopNightRaw' | 'desktopDayRaw'>,
): DesktopAuditReport {
    const activeKeys =
        dynamicSchema?.desktopKeys && dynamicSchema.desktopKeys.length > 0
            ? dynamicSchema.desktopKeys
            : OFFICIAL_DESKTOP_KEYS;
    const officialSet = new Set(activeKeys);
    const missingKeys = activeKeys.filter((k) => !(k in keys));
    const extraKeys = Object.keys(keys).filter((k) => !officialSet.has(k));

    const nightRef = dynamicSchema?.desktopNightRaw
        ? parseDesktopColorsText(dynamicSchema.desktopNightRaw)
        : OFFICIAL_NIGHT;
    const dayRef = dynamicSchema?.desktopDayRaw
        ? parseDesktopColorsText(dynamicSchema.desktopDayRaw)
        : OFFICIAL_DAY_CUSTOM;

    const invalidValues: string[] = [];
    const alphaNotes: string[] = [];
    for (const [k, v] of Object.entries(keys)) {
        if (!parseRgba(v) && !(v in keys)) {
            invalidValues.push(`${k}: ${v}`);
        }
        const clean = v.replace(/^#/, '');
        if (clean.length === 8 && !INTENTIONAL_ALPHA.has(k)) {
            const nightOpaque = nightRef.raw[k]?.replace(/^#/, '').length === 6;
            if (nightOpaque) {
                alphaNotes.push(`${k}=${v}`);
            }
        }
    }

    const contrastChecks: ContrastResult[] = [];
    for (const [label, fgKey, bgKey] of DESKTOP_CONTRAST_PAIRS) {
        const fg = keys[fgKey];
        const bg = keys[bgKey];
        if (!fg || !bg) continue;
        const ratio = contrastRatio(fg, bg, 'rgba');
        contrastChecks.push({
            id: `${fgKey}_${bgKey}`,
            label,
            fgKey,
            bgKey,
            fgHex: fg,
            bgHex: bg,
            ratio,
            pass: ratio >= THRESHOLD,
            threshold: THRESHOLD,
        });
    }

    const officialBase = mode === 'light' ? dayRef : nightRef;
    const baseWinTheme = keys['windowBg'] ? luminanceHex(keys['windowBg'], 'rgba') : 0;
    const baseWinOfficial = officialBase.raw['windowBg']
        ? luminanceHex(officialBase.raw['windowBg'], 'rgba')
        : 0;

    const surfaceRatios: SurfaceRatioResult[] = SURFACE_RATIO_PAIRS.map(([label, key]) => {
        const themeHex = keys[key];
        const offColor = officialBase.colors[key];
        if (!themeHex || !offColor || baseWinTheme <= 0.0001 || baseWinOfficial <= 0.0001) {
            return { label, key, themeRatio: null, officialRatio: null, diff: null, status: 'missing' };
        }
        const tLum = luminanceHex(themeHex, 'rgba');
        const oLum = luminanceHex(
            `#${offColor.r.toString(16).padStart(2, '0')}${offColor.g.toString(16).padStart(2, '0')}${offColor.b.toString(16).padStart(2, '0')}`,
            'rgba',
        );
        const themeRatio = Math.round((tLum / baseWinTheme) * 100) / 100;
        const officialRatio = Math.round((oLum / baseWinOfficial) * 100) / 100;
        const diff = Math.round(Math.abs(themeRatio - officialRatio) * 100) / 100;

        let status: SurfaceRatioResult['status'] = 'aligned';
        if (key === 'msgOutBg') status = 'accent';
        else if (diff >= 0.15) status = themeRatio > officialRatio ? 'wider' : 'tighter';

        return { label, key, themeRatio, officialRatio, diff, status };
    });

    const pitfalls: PitfallCheck[] = [
        {
            id: 'desktop_zip',
            label: 'Format arsip ZIP (.tdesktop-theme)',
            detail: 'Berisi colors.tdesktop-theme (+ background.jpg jika ada wallpaper).',
            status: 'ok',
        },
        {
            id: 'desktop_alpha',
            label: 'Urutan alpha Desktop (#RRGGBBAA)',
            detail:
                alphaNotes.length === 0
                    ? 'Tidak ada kunci opak yang tertukar menjadi ber-alpha.'
                    : `${alphaNotes.length} kunci ber-alpha ekstra (${alphaNotes.slice(0, 3).join(', ')}) — pastikan format #RRGGBBAA.`,
            status: alphaNotes.length === 0 ? 'ok' : 'warn',
        },
        {
            id: 'desktop_keys',
            label: `Kelengkapan ${activeKeys.length} kunci resmi`,
            detail:
                missingKeys.length === 0 && extraKeys.length === 0
                    ? `Pas (${Object.keys(keys).length}/${activeKeys.length} kunci resmi, tanpa kunci palsu).`
                    : missingKeys.length > 0
                        ? `Kurang ${missingKeys.length} kunci: ${missingKeys.slice(0, 5).join(', ')}`
                        : `${extraKeys.length} kunci ekstra di luar upstream: ${extraKeys.slice(0, 5).join(', ')}`,
            status: missingKeys.length === 0 ? (extraKeys.length === 0 ? 'ok' : 'warn') : 'fail',
        },
        {
            id: 'desktop_surfaces',
            label: 'Keselarasan rasio permukaan panel',
            detail: (() => {
                const neutral = surfaceRatios.filter((s) =>
                    ['dialogsBg', 'menuBg', 'boxBg', 'historyComposeAreaBg'].includes(s.key),
                );
                const bad = neutral.filter((s) => s.status === 'wider' || s.status === 'tighter');
                return bad.length === 0
                    ? 'Panel netral (daftar chat, menu, dialog, kolom tulis) selaras sehingga tidak tampak kotak patah.'
                    : `${bad.length} panel netral menyimpang ≥0,15x dari acuan resmi: ${bad.map((b) => b.label).join(', ')}.`;
            })(),
            status: surfaceRatios
                .filter((s) => ['dialogsBg', 'menuBg', 'boxBg', 'historyComposeAreaBg'].includes(s.key))
                .some((s) => s.status === 'wider' || s.status === 'tighter')
                ? 'warn'
                : 'ok',
        },
    ];

    const contrastPassed = contrastChecks.filter((c) => c.pass).length;
    const contrastFailed = contrastChecks.length - contrastPassed;

    return {
        totalKeys: Object.keys(keys).length,
        expectedKeys: activeKeys.length,
        missingKeys,
        extraKeys,
        invalidValues,
        duplicateKeys,
        alphaNotes,
        contrastChecks,
        contrastPassed,
        contrastFailed,
        surfaceRatios,
        pitfalls,
        allOk:
            missingKeys.length === 0 &&
            extraKeys.length === 0 &&
            duplicateKeys.length === 0 &&
            unreadableLines.length === 0 &&
            invalidValues.length === 0 &&
            contrastFailed === 0,
    };
}
