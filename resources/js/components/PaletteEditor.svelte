<script lang="ts">
    import { ChevronDown, Code2, SlidersHorizontal } from 'lucide-svelte';
    import { t, type TranslationKey } from '../i18n/index.svelte';
    import { isValidColorHex, normalizeHex6 } from '../engine/color';
    import type { ThemePalette } from '../engine/types';

    type ColorKey = {
        [K in keyof ThemePalette]-?: NonNullable<ThemePalette[K]> extends string ? K : never;
    }[keyof ThemePalette];

    interface FieldDef {
        key: ColorKey;
        labelKey: TranslationKey;
        optional?: boolean;
        fallbackKey?: ColorKey;
    }

    const GROUPS: Array<{ titleKey: TranslationKey; open?: boolean; fields: FieldDef[] }> = [
        {
            titleKey: 'palette.group.bubbles',
            open: true,
            fields: [
                { key: 'inBubble', labelKey: 'palette.field.inBubble' },
                { key: 'inBubbleSel', labelKey: 'palette.field.inBubbleSel' },
                { key: 'inText', labelKey: 'palette.field.inText' },
                { key: 'inTextDim', labelKey: 'palette.field.inTextDim' },
                { key: 'outBubble', labelKey: 'palette.field.outBubble' },
                { key: 'outBubbleSel', labelKey: 'palette.field.outBubbleSel' },
                { key: 'outText', labelKey: 'palette.field.outText' },
                { key: 'outTextDim', labelKey: 'palette.field.outTextDim' },
            ],
        },
        {
            titleKey: 'palette.group.chrome',
            open: true,
            fields: [
                { key: 'headerBg', labelKey: 'palette.field.headerBg', optional: true, fallbackKey: 'bgSurface' },
                { key: 'folderBg', labelKey: 'palette.field.folderBg', optional: true, fallbackKey: 'bgList' },
                { key: 'composeBg', labelKey: 'palette.field.composeBg', optional: true, fallbackKey: 'bgWindow' },
                { key: 'line', labelKey: 'palette.field.line' },
            ],
        },
        {
            titleKey: 'palette.group.accent',
            open: true,
            fields: [
                { key: 'accent', labelKey: 'palette.field.accent' },
                { key: 'accentDeep', labelKey: 'palette.field.accentDeep' },
                { key: 'accentSoft', labelKey: 'palette.field.accentSoft' },
                { key: 'secondary', labelKey: 'palette.field.secondary' },
                { key: 'green', labelKey: 'palette.field.green' },
                { key: 'red', labelKey: 'palette.field.red' },
                { key: 'gold', labelKey: 'palette.field.gold' },
            ],
        },
        {
            titleKey: 'palette.group.surfaces',
            fields: [
                { key: 'bgList', labelKey: 'palette.field.bgList' },
                { key: 'bgWindow', labelKey: 'palette.field.bgWindow' },
                { key: 'bgSurface', labelKey: 'palette.field.bgSurface' },
                { key: 'bgSurface2', labelKey: 'palette.field.bgSurface2' },
                { key: 'bgInput', labelKey: 'palette.field.bgInput' },
            ],
        },
        {
            titleKey: 'palette.group.text',
            fields: [
                { key: 'text', labelKey: 'palette.field.text' },
                { key: 'textDim', labelKey: 'palette.field.textDim' },
                { key: 'textHint', labelKey: 'palette.field.textHint' },
            ],
        },
        {
            titleKey: 'palette.group.code',
            fields: [
                { key: 'inCodeBg', labelKey: 'palette.field.inCodeBg' },
                { key: 'outCodeBg', labelKey: 'palette.field.outCodeBg' },
                { key: 'codeKeyword', labelKey: 'palette.field.codeKeyword' },
                { key: 'codeString', labelKey: 'palette.field.codeString' },
                { key: 'codeNumber', labelKey: 'palette.field.codeNumber' },
                { key: 'codeFunction', labelKey: 'palette.field.codeFunction' },
                { key: 'codeComment', labelKey: 'palette.field.codeComment' },
                { key: 'codeOperator', labelKey: 'palette.field.codeOperator' },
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
            {t('palette.title')}
        </h2>
        <button type="button" class="btn btn-sm" onclick={onOpenInspector}>
            <Code2 size={13} aria-hidden="true" />
            {t('palette.inspectKeys')}{overrideCount > 0 ? ` (${overrideCount})` : ''}
        </button>
    </div>

    {#each GROUPS as group (group.titleKey)}
        <details class="group-details" open={group.open}>
            <summary class="group-summary">
                <span>{t(group.titleKey)}</span>
                <span class="group-summary-meta">
                    <span>{t('palette.colorCount', { count: group.fields.length })}</span>
                    <ChevronDown size={13} class="group-chevron" aria-hidden="true" />
                </span>
            </summary>
            <div class="group-body">
                {#each group.fields as field (field.key)}
                    <div class={['color-field', field.optional && palette[field.key] && 'has-reset']}>
                        <label for={`color-${field.key}`}>{t(field.labelKey)}</label>
                        {#if field.optional && palette[field.key]}
                            <button
                                type="button"
                                class="chrome-auto-btn"
                                title={t('palette.autoTitle')}
                                aria-label={t('palette.autoAria', { label: t(field.labelKey) })}
                                onclick={() => onUpdatePalette({ [field.key]: undefined })}
                            >
                                {t('palette.auto')}
                            </button>
                        {/if}
                        <input
                            type="color"
                            aria-label={t('palette.pickerAria', { label: t(field.labelKey) })}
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
            <span>{t('palette.alignSurfaces')}</span>
        </label>
        <label class="toggle-row" for="opt-avatars">
            <input
                id="opt-avatars"
                type="checkbox"
                checked={palette.harmonizeAvatars}
                onchange={(e) =>
                    onUpdatePalette({ harmonizeAvatars: (e.currentTarget as HTMLInputElement).checked })}
            />
            <span>{t('palette.harmonizeAvatars')}</span>
        </label>
    </div>
</section>
