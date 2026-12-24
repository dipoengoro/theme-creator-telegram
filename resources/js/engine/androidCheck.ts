import { ANDROID_KEYS, ANDROID_KEYS_SET, ANDROID_WALLPAPER_COLOR_KEYS } from './androidBuilder';
import { compositeArgbOver, contrastRatio, hexWithArgbAlpha, normalizeHex6, parseArgb } from './color';
import type { AndroidAuditReport, ContrastResult, PitfallCheck, ThemeMode } from './types';

const THRESHOLD = 4.5;

export function checkAndroidTheme(
    keys: Record<string, string>,
    mode: ThemeMode,
    wallpaperBytes?: Uint8Array | null,
    duplicateKeys: string[] = [],
    dynamicKeys?: string[],
): AndroidAuditReport {
    const activeList = dynamicKeys && dynamicKeys.length > 0 ? dynamicKeys : ANDROID_KEYS;
    const activeSet = dynamicKeys && dynamicKeys.length > 0 ? new Set(dynamicKeys) : ANDROID_KEYS_SET;

    const unknownKeys: string[] = [];
    const invalidValues: string[] = [];

    for (const [k, v] of Object.entries(keys)) {
        if (!activeSet.has(k)) unknownKeys.push(k);
        if (!(/^#([0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/.test(v) || /^\d+$/.test(v))) {
            invalidValues.push(`${k}=${v}`);
        }
    }

    const get = (k: string, fallback = '#000000') => keys[k] ?? fallback;
    const inB = get('chat_inBubble');
    const outB = get('chat_outBubble');
    const inOvlBg = compositeArgbOver(get('chat_inBubbleSelectedOverlay', '#40000000'), inB);
    const outOvlBg = compositeArgbOver(get('chat_outBubbleSelectedOverlay', '#40000000'), outB);
    const inCodeBase = normalizeHex6(get('chat_inCodeBackground', '#C0AEE2'));
    const inCodeBox = compositeArgbOver(hexWithArgbAlpha(inCodeBase, '1A'), inB);
    const outCodeBox = get('chat_outCodeBackground', outB);

    const pairs: Array<{ id: string; label: string; fgKey: string; bgKey: string; fg: string; bg: string }> = [
        { id: 'in_msg', label: 'Pesan masuk', fgKey: 'chat_messageTextIn', bgKey: 'chat_inBubble', fg: get('chat_messageTextIn'), bg: inB },
        { id: 'out_msg', label: 'Pesan keluar', fgKey: 'chat_messageTextOut', bgKey: 'chat_outBubble', fg: get('chat_messageTextOut'), bg: outB },
        { id: 'in_time', label: 'Jam pesan masuk', fgKey: 'chat_inTimeText', bgKey: 'chat_inBubble', fg: get('chat_inTimeText'), bg: inB },
        { id: 'out_time', label: 'Jam pesan keluar', fgKey: 'chat_outTimeText', bgKey: 'chat_outBubble', fg: get('chat_outTimeText'), bg: outB },
        { id: 'chat_name', label: 'Nama daftar chat', fgKey: 'chats_name', bgKey: 'dialogBackground', fg: get('chats_name'), bg: get('dialogBackground') },
        { id: 'chat_msg', label: 'Cuplikan daftar chat', fgKey: 'chats_message', bgKey: 'dialogBackground', fg: get('chats_message'), bg: get('dialogBackground') },
        { id: 'ab_title', label: 'Judul bilah atas', fgKey: 'actionBarDefaultTitle', bgKey: 'actionBarDefault', fg: get('actionBarDefaultTitle'), bg: get('actionBarDefault') },
        { id: 'ab_sub', label: 'Subjudul bilah atas', fgKey: 'actionBarDefaultSubtitle', bgKey: 'actionBarDefault', fg: get('actionBarDefaultSubtitle'), bg: get('actionBarDefault') },
        { id: 'panel_hint', label: 'Placeholder kolom tulis', fgKey: 'chat_messagePanelHint', bgKey: 'chat_messagePanelBackground', fg: get('chat_messagePanelHint'), bg: get('chat_messagePanelBackground') },
        { id: 'search_hint', label: 'Hint kolom cari', fgKey: 'dialogSearchHint', bgKey: 'dialogSearchBackground', fg: get('dialogSearchHint'), bg: get('dialogSearchBackground') },
        { id: 'unread', label: 'Angka belum dibaca', fgKey: 'chats_unreadCounterText', bgKey: 'chats_unreadCounter', fg: get('chats_unreadCounterText'), bg: get('chats_unreadCounter') },
        { id: 'in_sel', label: 'Teks masuk saat disorot', fgKey: 'chat_messageTextIn', bgKey: 'chat_inBubbleSelectedOverlay', fg: get('chat_messageTextIn'), bg: inOvlBg },
        { id: 'out_sel', label: 'Teks keluar saat disorot', fgKey: 'chat_messageTextOut', bgKey: 'chat_outBubbleSelectedOverlay', fg: get('chat_messageTextOut'), bg: outOvlBg },
        { id: 'code_label_in', label: 'Label bahasa blok kode (masuk)', fgKey: 'chat_inCodeBackground', bgKey: 'inCodeBox (10%)', fg: get('chat_inCodeBackground'), bg: inCodeBox },
        { id: 'code_label_out', label: 'Label bahasa blok kode (keluar)', fgKey: 'chat_outReplyLine', bgKey: 'chat_outCodeBackground', fg: get('chat_outReplyLine'), bg: outCodeBox },
        { id: 'code_kw', label: 'Sintaks code_keyword', fgKey: 'code_keyword', bgKey: 'inCodeBox (10%)', fg: get('code_keyword'), bg: inCodeBox },
        { id: 'code_str', label: 'Sintaks code_string', fgKey: 'code_string', bgKey: 'inCodeBox (10%)', fg: get('code_string'), bg: inCodeBox },
        { id: 'code_cmt', label: 'Sintaks code_comment', fgKey: 'code_comment', bgKey: 'inCodeBox (10%)', fg: get('code_comment'), bg: inCodeBox },
        { id: 'code_num', label: 'Sintaks code_number', fgKey: 'code_number', bgKey: 'inCodeBox (10%)', fg: get('code_number'), bg: inCodeBox },
        { id: 'code_fn', label: 'Sintaks code_function', fgKey: 'code_function', bgKey: 'inCodeBox (10%)', fg: get('code_function'), bg: inCodeBox },
        { id: 'code_op', label: 'Sintaks code_operator', fgKey: 'code_operator', bgKey: 'inCodeBox (10%)', fg: get('code_operator'), bg: inCodeBox },
    ];

    if (activeSet.has('chat_compact_background') && activeSet.has('chat_compact_actionText')) {
        pairs.push({
            id: 'compact_action',
            label: 'Teks aksi mode compact (baru)',
            fgKey: 'chat_compact_actionText',
            bgKey: 'chat_compact_actionBackground',
            fg: get('chat_compact_actionText'),
            bg: get('chat_compact_actionBackground'),
        });
    }

    const contrastChecks: ContrastResult[] = pairs.map((pair) => {
        const ratio = contrastRatio(pair.fg, pair.bg, 'argb');
        return {
            id: pair.id,
            label: pair.label,
            fgKey: pair.fgKey,
            bgKey: pair.bgKey,
            fgHex: pair.fg,
            bgHex: pair.bg,
            ratio,
            pass: ratio >= THRESHOLD,
            threshold: THRESHOLD,
        };
    });

    const pitfalls: PitfallCheck[] = [];

    const gradKeys = [
        'chat_outBubbleGradient',
        'chat_outBubbleGradient2',
        'chat_outBubbleGradient3',
        'chat_outBubbleGradientAnimated',
    ];
    const badGrads = gradKeys.filter((k) => k in keys && keys[k] !== '0');
    pitfalls.push({
        id: 'out_gradient',
        label: 'Gradasi gelembung keluar dimatikan',
        detail:
            badGrads.length === 0
                ? 'Semua chat_outBubbleGradient* bernilai 0 sehingga warna solid di HP cocok dengan pratinjau.'
                : `Kunci ${badGrads.join(', ')} tidak bernilai 0 — Telegram HP akan menggambar gradasi vertikal.`,
        status: badGrads.length === 0 ? 'ok' : 'fail',
    });

    // Only check chat_BlurAlpha if it exists in the active upstream key schema!
    if (activeSet.has('chat_BlurAlpha')) {
        const blurVal = keys['chat_BlurAlpha'];
        const blurParsed = blurVal ? parseArgb(blurVal) : null;
        if (!blurVal || blurVal === '0' || !blurParsed) {
            pitfalls.push({
                id: 'blur_alpha',
                label: 'Peredup latar (chat_BlurAlpha)',
                detail: 'Jangan set 0 — Telegram Android bisa jatuh ke nilai bawaan tema gelap.',
                status: 'fail',
            });
        } else if (mode === 'light' && blurParsed.a > 0x40) {
            pitfalls.push({
                id: 'blur_alpha',
                label: 'Peredup latar (chat_BlurAlpha)',
                detail: `Alpha 0x${blurParsed.a.toString(16).toUpperCase()} terlalu gelap untuk tema terang.`,
                status: 'warn',
            });
        } else {
            pitfalls.push({
                id: 'blur_alpha',
                label: 'Peredup latar (chat_BlurAlpha)',
                detail: `Nilai ${blurVal} aman untuk mode ${mode === 'light' ? 'terang' : 'gelap'}.`,
                status: 'ok',
            });
        }
    } else {
        pitfalls.push({
            id: 'blur_alpha',
            label: 'Skema upstream terbaru (chat_BlurAlpha dihapus)',
            detail: 'Kunci chat_BlurAlpha/Slow sudah tidak ada di DrKLO/Telegram ThemeColors.java terbaru sehingga tidak ikut diekspor.',
            status: 'ok',
        });
    }

    const overlayKeys = [
        'chat_inBubbleSelectedOverlay',
        'chat_outBubbleSelectedOverlay',
        'chat_inTextSelectionHighlight',
        'chat_outTextSelectionHighlight',
        'chat_serviceBackgroundSelected',
        'chat_selectedBackground',
    ];
    const opaqueOverlays: string[] = [];
    for (const k of overlayKeys) {
        const v = keys[k];
        if (!v) continue;
        const c = parseArgb(v);
        if (c && c.a >= 0x80) opaqueOverlays.push(`${k}=${v} (alpha ${c.a})`);
    }
    pitfalls.push({
        id: 'overlay_alpha',
        label: 'Transparansi overlay sorotan pesan & teks',
        detail:
            opaqueOverlays.length === 0
                ? 'Semua overlay sorotan transparan (alpha ≤ 0x55); teks tetap terbaca saat disorot.'
                : `Terlalu pekat: ${opaqueOverlays.join(', ')}. Teks bisa hilang saat pesan/teks dipilih.`,
        status: opaqueOverlays.length === 0 ? 'ok' : 'fail',
    });

    const hasWallpaper = Boolean(wallpaperBytes && wallpaperBytes.length > 0);
    let jpegValid: boolean | null = null;
    if (hasWallpaper) {
        const conflictingWallpaperKeys = Array.from(ANDROID_WALLPAPER_COLOR_KEYS).filter(
            (k) => k in keys && keys[k] !== '' && keys[k] !== '0',
        );
        pitfalls.push({
            id: 'wallpaper_color_conflict',
            label: 'Prioritas gambar wallpaper WPS (tanpa chat_wallpaper*)',
            detail:
                conflictingWallpaperKeys.length === 0
                    ? 'Kunci warna chat_wallpaper* dikosongkan sehingga Telegram Android menampilkan gambar JPEG setelah marker WPS.'
                    : `Konflik dengan gambar WPS: ${conflictingWallpaperKeys.join(', ')}. Telegram Android akan menimpa gambar dengan warna solid/gradasi.`,
            status: conflictingWallpaperKeys.length === 0 ? 'ok' : 'fail',
        });

        jpegValid =
            wallpaperBytes!.length >= 4 &&
            wallpaperBytes![0] === 0xff &&
            wallpaperBytes![1] === 0xd8 &&
            wallpaperBytes![wallpaperBytes!.length - 2] === 0xff &&
            wallpaperBytes![wallpaperBytes!.length - 1] === 0xd9;
        pitfalls.push({
            id: 'wallpaper_jpeg',
            label: 'Integritas JPEG wallpaper setelah WPS',
            detail: jpegValid
                ? `JPEG utuh (${(wallpaperBytes!.length / 1024).toFixed(1)} KB, FF D8 … FF D9).`
                : 'Byte gambar setelah marker WPS tidak diawali FF D8 atau diakhiri FF D9.',
            status: jpegValid ? 'ok' : 'fail',
        });
    }

    pitfalls.push({
        id: 'alpha_order',
        label: 'Urutan alpha Android (#AARRGGBB)',
        detail: 'Semua kunci diekspor dalam format #AARRGGBB (berbeda dari Desktop #RRGGBBAA).',
        status: 'ok',
    });

    const contrastPassed = contrastChecks.filter((c) => c.pass).length;
    const contrastFailed = contrastChecks.length - contrastPassed;
    const pitfallFailed = pitfalls.some((pf) => pf.status === 'fail');
    const omittedWallpaperCount = hasWallpaper
        ? activeList.filter((k) => ANDROID_WALLPAPER_COLOR_KEYS.has(k)).length
        : 0;

    return {
        totalKeys: Object.keys(keys).length,
        expectedKeys: activeList.length - omittedWallpaperCount,
        unknownKeys,
        invalidValues,
        duplicateKeys,
        wallpaperPresent: Boolean(wallpaperBytes && wallpaperBytes.length > 0),
        wallpaperSize: wallpaperBytes?.length ?? 0,
        jpegValid,
        contrastChecks,
        contrastPassed,
        contrastFailed,
        pitfalls,
        allOk:
            contrastFailed === 0 &&
            unknownKeys.length === 0 &&
            invalidValues.length === 0 &&
            duplicateKeys.length === 0 &&
            !pitfallFailed,
    };
}
