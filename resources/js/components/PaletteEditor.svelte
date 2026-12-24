<script lang="ts">
    import { ChevronDown, Code2, SlidersHorizontal } from 'lucide-svelte';
    import { isValidColorHex, normalizeHex6 } from '../engine/color';
    import type { ThemePalette } from '../engine/types';

    type ColorKey = {
        [K in keyof ThemePalette]-?: NonNullable<ThemePalette[K]> extends string ? K : never;
    }[keyof ThemePalette];

    interface FieldDef {
        key: ColorKey;
        label: string;
        optional?: boolean;
        fallbackKey?: ColorKey;
    }

    const GROUPS: Array<{ title: string; open?: boolean; fields: FieldDef[] }> = [
        {
            title: 'Gelembung Pesan',
            open: true,
            fields: [
                { key: 'inBubble', label: 'Gelembung masuk' },
                { key: 'inBubbleSel', label: 'Masuk (terpilih)' },
                { key: 'inText', label: 'Teks masuk' },
                { key: 'inTextDim', label: 'Jam / info masuk' },
                { key: 'outBubble', label: 'Gelembung keluar' },
                { key: 'outBubbleSel', label: 'Keluar (terpilih)' },
                { key: 'outText', label: 'Teks keluar' },
                { key: 'outTextDim', label: 'Jam / info keluar' },
            ],
        },
        {
            title: 'Bilah, Folder & Border',
            open: true,
            fields: [
                { key: 'headerBg', label: 'Header / Bilah atas', optional: true, fallbackKey: 'bgSurface' },
                { key: 'folderBg', label: 'Bilah folder / Sidebar', optional: true, fallbackKey: 'bgList' },
                { key: 'composeBg', label: 'Panel tulis chat', optional: true, fallbackKey: 'bgWindow' },
                { key: 'line', label: 'Border & garis pemisah' },
            ],
        },
        {
            title: 'Aksen & Semantik',
            open: true,
            fields: [
                { key: 'accent', label: 'Aksen utama (ikon/link)' },
                { key: 'accentDeep', label: 'Aksen pekat (tombol/badge)' },
                { key: 'accentSoft', label: 'Aksen lembut (sorotan)' },
                { key: 'secondary', label: 'Sekunder (verified/lilac)' },
                { key: 'green', label: 'Hijau (sukses/poll)' },
                { key: 'red', label: 'Merah (error/salah)' },
                { key: 'gold', label: 'Emas (bintang/string)' },
            ],
        },
        {
            title: 'Permukaan & Latar',
            fields: [
                { key: 'bgList', label: 'Daftar chat' },
                { key: 'bgWindow', label: 'Latar jendela utama' },
                { key: 'bgSurface', label: 'Menu & kartu' },
                { key: 'bgSurface2', label: 'Hover / elevasi' },
                { key: 'bgInput', label: 'Kolom input' },
            ],
        },
        {
            title: 'Teks Utama & Sekunder',
            fields: [
                { key: 'text', label: 'Teks utama' },
                { key: 'textDim', label: 'Teks sekunder' },
                { key: 'textHint', label: 'Placeholder / hint' },
            ],
        },
        {
            title: 'Blok Kode & Sintaks',
            fields: [
                { key: 'inCodeBg', label: 'Tint & label kode (masuk)' },
                { key: 'outCodeBg', label: 'Kotak kode (keluar)' },
                { key: 'codeKeyword', label: 'Keyword' },
                { key: 'codeString', label: 'String' },
                { key: 'codeNumber', label: 'Number' },
                { key: 'codeFunction', label: 'Function' },
                { key: 'codeComment', label: 'Comment' },
                { key: 'codeOperator', label: 'Operator' },
            ],
        },
    ];

    let {
        palette,
        overrideCount,
        embedded = false,
        onUpdatePalette,
        onOpenInspector,
    }: {
        palette: ThemePalette;
        overrideCount: number;
        embedded?: boolean;
        onUpdatePalette: (patch: Partial<ThemePalette>) => void;
        onOpenInspector: () => void;
    } = $props();
</script>

<section class={embedded ? 'embedded-section' : 'panel'} aria-labelledby="palette-heading">
    <div class="panel-head">
        <h2 id="palette-heading" class="panel-title">
            <SlidersHorizontal size={16} aria-hidden="true" />
            Editor Palet
        </h2>
        <button type="button" class="btn btn-sm" onclick={onOpenInspector}>
            <Code2 size={13} aria-hidden="true" />
            Inspeksi Kunci{overrideCount > 0 ? ` (${overrideCount})` : ''}
        </button>
    </div>

    {#each GROUPS as group (group.title)}
        <details class="group-details" open={group.open}>
            <summary class="group-summary">
                <span>{group.title}</span>
                <span class="group-summary-meta">
                    <span>{group.fields.length} warna</span>
                    <ChevronDown size={13} class="group-chevron" aria-hidden="true" />
                </span>
            </summary>
            <div class="group-body">
                {#each group.fields as field (field.key)}
                    <div class={['color-field', field.optional && palette[field.key] && 'has-reset']}>
                        <label for={`color-${field.key}`}>{field.label}</label>
                        {#if field.optional && palette[field.key]}
                            <button
                                type="button"
                                class="chrome-auto-btn"
                                title="Kembalikan ke warna otomatis"
                                aria-label={`Reset ${field.label} ke otomatis`}
                                onclick={() => onUpdatePalette({ [field.key]: undefined })}
                            >
                                Auto
                            </button>
                        {/if}
                        <input
                            type="color"
                            aria-label={`Pemilih warna ${field.label}`}
                            class="color-picker"
                            value={normalizeHex6(
                                palette[field.key] ?? (field.fallbackKey ? palette[field.fallbackKey] : '#000000') ?? '#000000',
                            )}
                            oninput={(e) =>
                                onUpdatePalette({
                                    [field.key]: (e.currentTarget as HTMLInputElement).value.toUpperCase(),
                                })}
                        />
                        <input
                            id={`color-${field.key}`}
                            type="text"
                            class="color-hex"
                            value={palette[field.key] ?? (field.fallbackKey ? palette[field.fallbackKey] : '') ?? ''}
                            oninput={(e) => {
                                const v = (e.currentTarget as HTMLInputElement).value;
                                if (isValidColorHex(v) && v.length === 7) {
                                    onUpdatePalette({ [field.key]: v.toUpperCase() });
                                }
                            }}
                            onblur={(e) => {
                                const input = e.currentTarget as HTMLInputElement;
                                if (field.optional && input.value.trim() === '') {
                                    onUpdatePalette({ [field.key]: undefined });
                                } else if (isValidColorHex(input.value)) {
                                    const norm = normalizeHex6(input.value);
                                    onUpdatePalette({ [field.key]: norm });
                                } else {
                                    input.value =
                                        palette[field.key] ??
                                        (field.fallbackKey ? palette[field.fallbackKey] : '') ??
                                        '';
                                }
                            }}
                        />
                    </div>
                {/each}
            </div>
        </details>
    {/each}

    <div style="margin-top:10px;">
        <label class="toggle-row" for="opt-align-surfaces">
            <input
                id="opt-align-surfaces"
                type="checkbox"
                checked={palette.alignDesktopSurfaces}
                onchange={(e) =>
                    onUpdatePalette({ alignDesktopSurfaces: (e.currentTarget as HTMLInputElement).checked })}
            />
            <span>Selaraskan rasio permukaan Desktop ke tema resmi</span>
        </label>
        <label class="toggle-row" for="opt-avatars">
            <input
                id="opt-avatars"
                type="checkbox"
                checked={palette.harmonizeAvatars}
                onchange={(e) =>
                    onUpdatePalette({ harmonizeAvatars: (e.currentTarget as HTMLInputElement).checked })}
            />
            <span>Harmonisasi warna avatar ke keluarga palet</span>
        </label>
    </div>
</section>
