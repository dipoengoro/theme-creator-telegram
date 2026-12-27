<script lang="ts">
    import { Check, Palette, Pipette, Sparkles } from 'lucide-svelte';
    import { t } from '../i18n/index.svelte';
    import { isValidColorHex, normalizeHex6 } from '../engine/color';
    import {
        buildBasicPaletteOptions,
        buildCustomSeedVariantOptions,
        buildWallpaperPaletteOptions,
        MATERIAL_CHROME_STYLES,
        MATERIAL_CONTRAST_LEVELS,
        MATERIAL_VARIANTS,
    } from '../engine/materialTheme';
    import type { MaterialPalettePrefs } from '../engine/materialTheme';
    import type {
        MaterialChromeStyle,
        MaterialContrastLevel,
        MaterialPaletteOption,
        MaterialSchemeVariant,
        ThemeMode,
    } from '../engine/types';

    let {
        mode,
        wallpaperSeeds,
        activeOptionId,
        activeSeedHex,
        activeVariant,
        activeContrast,
        activeChromeStyle,
        palettePrefs,
        embedded = false,
        onApplyOption,
        onChangeVariant,
        onChangeContrast,
        onChangeChromeStyle,
        onApplyCustomSeed,
    }: {
        mode: ThemeMode;
        wallpaperSeeds: string[];
        activeOptionId: string | null;
        activeSeedHex: string | null;
        activeVariant: MaterialSchemeVariant;
        activeContrast: MaterialContrastLevel;
        activeChromeStyle: MaterialChromeStyle;
        palettePrefs: MaterialPalettePrefs;
        embedded?: boolean;
        onApplyOption: (option: MaterialPaletteOption) => void;
        onChangeVariant: (variant: MaterialSchemeVariant) => void;
        onChangeContrast: (contrast: MaterialContrastLevel) => void;
        onChangeChromeStyle: (style: MaterialChromeStyle) => void;
        onApplyCustomSeed: (hex: string, variant: MaterialSchemeVariant) => void;
    } = $props();

    type PickerTab = 'wallpaper' | 'basic';

    let tab = $state<PickerTab>('wallpaper');
    let wallpaperVariantFilter = $state<MaterialSchemeVariant | 'auto'>('auto');
    let customSeedInput = $state('#6750A4');
    let customSeedError = $state(false);
    let tabWallpaperEl: HTMLButtonElement | undefined = $state();
    let tabBasicEl: HTMLButtonElement | undefined = $state();

    $effect(() => {
        if (activeSeedHex) {
            customSeedInput = normalizeHex6(activeSeedHex);
            customSeedError = false;
        }
    });

    const wallpaperOptions = $derived(
        buildWallpaperPaletteOptions(
            wallpaperSeeds,
            mode,
            wallpaperVariantFilter,
            activeContrast,
            palettePrefs,
            activeChromeStyle,
        ),
    );

    const basicOptions = $derived(
        buildBasicPaletteOptions(mode, activeVariant, activeContrast, palettePrefs, activeChromeStyle),
    );

    const customSeedOptions = $derived(
        buildCustomSeedVariantOptions(
            isValidColorHex(customSeedInput) ? customSeedInput : activeSeedHex ?? '#6750A4',
            mode,
            activeContrast,
            palettePrefs,
            activeChromeStyle,
        ),
    );

    function handleTabKeydown(e: KeyboardEvent) {
        if (e.key === 'ArrowRight' || e.key === 'ArrowLeft' || e.key === 'Home' || e.key === 'End') {
            e.preventDefault();
            let next: PickerTab = tab;
            if (e.key === 'Home') next = 'wallpaper';
            else if (e.key === 'End') next = 'basic';
            else next = tab === 'wallpaper' ? 'basic' : 'wallpaper';
            tab = next;
            if (next === 'wallpaper') tabWallpaperEl?.focus();
            else tabBasicEl?.focus();
        }
    }

    function isOptionSelected(opt: MaterialPaletteOption): boolean {
        if (activeOptionId === opt.id) return true;
        if (
            activeSeedHex &&
            normalizeHex6(activeSeedHex) === normalizeHex6(opt.seedHex) &&
            activeVariant === opt.variant
        ) {
            return true;
        }
        return false;
    }

    function handleCustomHexInput(val: string) {
        customSeedInput = val.toUpperCase();
        if (/^#[0-9A-F]{6}$/.test(customSeedInput)) {
            customSeedError = false;
            onApplyCustomSeed(customSeedInput, activeVariant);
        } else {
            customSeedError = val.trim().length > 0;
        }
    }
</script>

<section class={[embedded ? 'embedded-section' : 'panel', 'm3-picker']} aria-labelledby="m3-picker-heading">
    <div class="panel-head">
        <h2 id="m3-picker-heading" class="panel-title">
            <Palette size={15} aria-hidden="true" />
            Material You
        </h2>
        <span class="m3-mode-badge">{mode === 'dark' ? t('mode.dark') : t('mode.light')}</span>
    </div>

    <div class="m3-tablist" role="tablist" aria-label={t('m3.sourceAria')}>
        <button
            bind:this={tabWallpaperEl}
            type="button"
            role="tab"
            id="dyn-tab-wallpaper"
            class="m3-tab"
            aria-selected={tab === 'wallpaper'}
            tabindex={tab === 'wallpaper' ? 0 : -1}
            onclick={() => (tab = 'wallpaper')}
            onkeydown={handleTabKeydown}
        >
            <Sparkles size={13} aria-hidden="true" />
            {t('m3.tabWallpaper')}
        </button>
        <button
            bind:this={tabBasicEl}
            type="button"
            role="tab"
            id="dyn-tab-basic"
            class="m3-tab"
            aria-selected={tab === 'basic'}
            tabindex={tab === 'basic' ? 0 : -1}
            onclick={() => (tab = 'basic')}
            onkeydown={handleTabKeydown}
        >
            <Palette size={13} aria-hidden="true" />
            {t('m3.tabBasic')}
        </button>
    </div>

    <!-- Wallpaper Colors Tab Panel -->
    <div
        role="tabpanel"
        aria-labelledby="dyn-tab-wallpaper"
        hidden={tab !== 'wallpaper'}
    >
        <div class="m3-panel-inner">
            <div class="m3-select-row">
                <label for="m3-wp-variant" class="m3-section-label" style="margin:0;">{t('m3.schemeStyle')}</label>
                <select
                    id="m3-wp-variant"
                    class="input-select m3-variant-select"
                    value={wallpaperVariantFilter}
                    onchange={(e) => {
                        const val = (e.currentTarget as HTMLSelectElement).value as MaterialSchemeVariant | 'auto';
                        wallpaperVariantFilter = val;
                        if (val !== 'auto') onChangeVariant(val);
                    }}
                >
                    <option value="auto">{t('m3.mixedOption')}</option>
                    {#each MATERIAL_VARIANTS as v (v.id)}
                        <option value={v.id}>{v.label} — {t(`m3.variant.${v.id}`)}</option>
                    {/each}
                </select>
            </div>

            <div class="m3-swatch-grid" role="group" aria-label={t('m3.wallpaperGridAria')}>
                {#each wallpaperOptions as opt (opt.id)}
                    <button
                        type="button"
                        class="m3-swatch-btn"
                        aria-pressed={isOptionSelected(opt)}
                        aria-label={`${opt.label} (${opt.sublabel ?? opt.seedHex})`}
                        title={`${opt.label} · ${opt.sublabel ?? opt.seedHex}`}
                        onclick={() => {
                            if (wallpaperVariantFilter !== 'auto') {
                                wallpaperVariantFilter = opt.variant;
                            }
                            onApplyOption(opt);
                        }}
                    >
                        <span class="m3-circle-wrap">
                            <svg class="m3-circle-svg" viewBox="0 0 40 40" aria-hidden="true">
                                <clipPath id={`clip-${opt.id.replace(/[^a-zA-Z0-9_-]/g, '')}`}>
                                    <circle cx="20" cy="20" r="19" />
                                </clipPath>
                                <g clip-path={`url(#clip-${opt.id.replace(/[^a-zA-Z0-9_-]/g, '')})`}>
                                    <rect x="0" y="0" width="40" height="20" fill={opt.preview.top} />
                                    <rect x="0" y="20" width="20" height="20" fill={opt.preview.bottomLeft} />
                                    <rect x="20" y="20" width="20" height="20" fill={opt.preview.bottomRight} />
                                </g>
                                <circle cx="20" cy="20" r="19" fill="none" stroke="rgba(128,128,128,0.28)" stroke-width="1" />
                            </svg>
                            {#if isOptionSelected(opt)}
                                <span class="m3-check-badge" aria-hidden="true">
                                    <Check size={12} strokeWidth={3} />
                                </span>
                            {/if}
                        </span>
                        <span class="m3-swatch-label">{opt.label}</span>
                    </button>
                {/each}
            </div>
        </div>
    </div>

    <!-- Basic Colors + Custom Seed Tab Panel -->
    <div
        role="tabpanel"
        aria-labelledby="dyn-tab-basic"
        hidden={tab !== 'basic'}
    >
        <div class="m3-panel-inner">
            <div class="m3-select-row">
                <label for="m3-basic-variant" class="m3-section-label" style="margin:0;">{t('m3.schemeStyle')}</label>
                <select
                    id="m3-basic-variant"
                    class="input-select m3-variant-select"
                    value={activeVariant}
                    onchange={(e) => {
                        const val = (e.currentTarget as HTMLSelectElement).value as MaterialSchemeVariant;
                        onChangeVariant(val);
                    }}
                >
                    {#each MATERIAL_VARIANTS as v (v.id)}
                        <option value={v.id}>{v.label} — {t(`m3.variant.${v.id}`)}</option>
                    {/each}
                </select>
            </div>

            <div class="m3-swatch-grid" role="group" aria-label={t('m3.basicGridAria')}>
                {#each basicOptions as opt (opt.id)}
                    <button
                        type="button"
                        class="m3-swatch-btn"
                        aria-pressed={isOptionSelected(opt)}
                        aria-label={`${opt.label} (${opt.sublabel ?? opt.seedHex})`}
                        title={`${opt.label} · ${opt.sublabel ?? opt.seedHex}`}
                        onclick={() => onApplyOption(opt)}
                    >
                        <span class="m3-circle-wrap">
                            <svg class="m3-circle-svg" viewBox="0 0 40 40" aria-hidden="true">
                                <clipPath id={`clip-${opt.id.replace(/[^a-zA-Z0-9_-]/g, '')}`}>
                                    <circle cx="20" cy="20" r="19" />
                                </clipPath>
                                <g clip-path={`url(#clip-${opt.id.replace(/[^a-zA-Z0-9_-]/g, '')})`}>
                                    <rect x="0" y="0" width="40" height="20" fill={opt.preview.top} />
                                    <rect x="0" y="20" width="20" height="20" fill={opt.preview.bottomLeft} />
                                    <rect x="20" y="20" width="20" height="20" fill={opt.preview.bottomRight} />
                                </g>
                                <circle cx="20" cy="20" r="19" fill="none" stroke="rgba(128,128,128,0.28)" stroke-width="1" />
                            </svg>
                            {#if isOptionSelected(opt)}
                                <span class="m3-check-badge" aria-hidden="true">
                                    <Check size={12} strokeWidth={3} />
                                </span>
                            {/if}
                        </span>
                        <span class="m3-swatch-label">{opt.label}</span>
                    </button>
                {/each}
            </div>

            <div class="m3-custom-seed">
                <div class="m3-custom-head">
                    <label for="m3-custom-seed-hex" class="m3-custom-label">
                        <Pipette size={13} aria-hidden="true" />
                        {t('m3.customSeed')}
                    </label>
                    <input
                        type="color"
                        aria-label={t('m3.customSeedPickerAria')}
                        class="color-picker"
                        value={isValidColorHex(customSeedInput) ? normalizeHex6(customSeedInput) : '#6750A4'}
                        oninput={(e) => {
                            const hex = (e.currentTarget as HTMLInputElement).value.toUpperCase();
                            customSeedInput = hex;
                            customSeedError = false;
                            onApplyCustomSeed(hex, activeVariant);
                        }}
                    />
                    <input
                        id="m3-custom-seed-hex"
                        type="text"
                        class="color-hex"
                        aria-invalid={customSeedError}
                        value={customSeedInput}
                        oninput={(e) => handleCustomHexInput((e.currentTarget as HTMLInputElement).value)}
                    />
                </div>
                <div class="m3-section-label" style="margin-top:8px;">
                    {t('m3.customVariations', {
                        hex: isValidColorHex(customSeedInput) ? normalizeHex6(customSeedInput) : '#6750A4',
                    })}
                </div>
                <div class="m3-swatch-grid" role="group" aria-label={t('m3.customGridAria')}>
                    {#each customSeedOptions as opt (opt.id)}
                        <button
                            type="button"
                            class="m3-swatch-btn"
                            aria-pressed={isOptionSelected(opt)}
                            aria-label={t('m3.variationAria', { label: opt.label, hex: opt.seedHex })}
                            title={`${opt.label} · ${opt.sublabel ?? ''}`}
                            onclick={() => onApplyOption(opt)}
                        >
                            <span class="m3-circle-wrap">
                                <svg class="m3-circle-svg" viewBox="0 0 40 40" aria-hidden="true">
                                    <clipPath id={`clip-${opt.id.replace(/[^a-zA-Z0-9_-]/g, '')}`}>
                                        <circle cx="20" cy="20" r="19" />
                                    </clipPath>
                                    <g clip-path={`url(#clip-${opt.id.replace(/[^a-zA-Z0-9_-]/g, '')})`}>
                                        <rect x="0" y="0" width="40" height="20" fill={opt.preview.top} />
                                        <rect x="0" y="20" width="20" height="20" fill={opt.preview.bottomLeft} />
                                        <rect x="20" y="20" width="20" height="20" fill={opt.preview.bottomRight} />
                                    </g>
                                    <circle cx="20" cy="20" r="19" fill="none" stroke="rgba(128,128,128,0.28)" stroke-width="1" />
                                </svg>
                                {#if isOptionSelected(opt)}
                                    <span class="m3-check-badge" aria-hidden="true">
                                        <Check size={12} strokeWidth={3} />
                                    </span>
                                {/if}
                            </span>
                            <span class="m3-swatch-label">{opt.label}</span>
                        </button>
                    {/each}
                </div>
            </div>
        </div>
    </div>

    <div class="m3-contrast-row m3-chrome-row">
        <span class="m3-section-label" style="margin:0;">{t('m3.uiColors')}</span>
        <div class="segmented" role="group" aria-label={t('m3.uiColorsAria')}>
            {#each MATERIAL_CHROME_STYLES as cs (cs.id)}
                <button
                    type="button"
                    class="segmented-btn"
                    aria-pressed={activeChromeStyle === cs.id}
                    title={t(`m3.chrome.${cs.id}Desc`)}
                    onclick={() => onChangeChromeStyle(cs.id)}
                >
                    {t(`m3.chrome.${cs.id}`)}
                </button>
            {/each}
        </div>
    </div>

    <div class="m3-contrast-row" style="margin-top:8px;padding-top:8px;">
        <span class="m3-section-label" style="margin:0;">{t('m3.contrast')}</span>
        <div class="segmented" role="group" aria-label={t('m3.contrastAria')}>
            {#each MATERIAL_CONTRAST_LEVELS as c (c.id)}
                <button
                    type="button"
                    class="segmented-btn"
                    aria-pressed={activeContrast === c.id}
                    onclick={() => onChangeContrast(c.id)}
                >
                    {t(`m3.contrast.${c.id}`)}
                </button>
            {/each}
        </div>
    </div>
</section>
