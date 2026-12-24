import { argbToCss, contrastRatio, normalizeHex6, rgbaToCss } from './color';
import type { KeyFamilyGroup, Platform } from './types';

function pickPrefix(key: string): string {
    if (key.startsWith('chat_compact_')) return 'chat_compact_*';
    if (key.startsWith('wallet_')) return 'wallet_*';
    const parts = key.split('_');
    if (parts.length >= 2) return `${parts[0]}_*`;
    // camelCase prefix for Desktop keys
    const match = /^[a-z]+/.exec(key);
    return match ? `${match[0]}*` : 'other*';
}

export function buildKeyFamilyGroups(
    keysMap: Record<string, string>,
    platform: Platform,
    highlightedKeys: string[] = [],
): KeyFamilyGroup[] {
    const targetList =
        highlightedKeys.length > 0
            ? highlightedKeys
            : platform === 'android'
                ? Object.keys(keysMap).filter((k) => k.startsWith('chat_compact_') || k.startsWith('wallet_') || k.startsWith('stories_') || k.startsWith('glass_'))
                : Object.keys(keysMap).filter((k) => k.startsWith('sideBar') || k.startsWith('botKb') || k.startsWith('call') || k.startsWith('mediaview'));

    const buckets = new Map<string, Array<{ key: string; value: string }>>();
    for (const k of targetList) {
        const v = keysMap[k];
        if (!v) continue;
        const prefix = pickPrefix(k);
        const list = buckets.get(prefix) ?? [];
        list.push({ key: k, value: v });
        buckets.set(prefix, list);
    }

    const fmt = platform === 'android' ? 'argb' : 'rgba';
    const toCss = platform === 'android' ? argbToCss : rgbaToCss;

    const groups: KeyFamilyGroup[] = [];
    for (const [prefix, items] of buckets.entries()) {
        const bgItem =
            items.find((i) => /background$|bg$/i.test(i.key) && i.value.startsWith('#')) ??
            items.find((i) => /(background|bg|fill)/i.test(i.key) && i.value.startsWith('#'));
        const fgItem =
            items.find((i) => /(text|fg)$/i.test(i.key) && i.value.startsWith('#')) ??
            items.find((i) => /(text|fg|title|name)/i.test(i.key) && i.value.startsWith('#'));
        const accentItem =
            items.find((i) => /(accent|icon|link|button|check|currency)/i.test(i.key) && i.value.startsWith('#')) ??
            items.find((i) => i.value.startsWith('#'));

        const rawBg = bgItem?.value ?? (platform === 'android' ? keysMap['windowBackgroundWhite'] : keysMap['windowBg']) ?? '#1E1A2B';
        const rawFg = fgItem?.value ?? (platform === 'android' ? keysMap['windowBackgroundWhiteBlackText'] : keysMap['windowFg']) ?? '#F3ECF9';
        const rawAccent = accentItem?.value ?? (platform === 'android' ? keysMap['chat_messagePanelSend'] : keysMap['windowActiveTextFg']) ?? '#EB81AA';

        const ratio = contrastRatio(normalizeHex6(rawFg, '#FFFFFF'), normalizeHex6(rawBg, '#1E1A2B'), fmt);
        groups.push({
            prefix,
            platform,
            count: items.length,
            keys: items.slice(0, 12),
            sampleBg: toCss(rawBg),
            sampleFg: toCss(rawFg),
            sampleAccent: toCss(rawAccent),
            contrastRatio: ratio,
        });
    }

    return groups.sort((a, b) => b.count - a.count);
}
