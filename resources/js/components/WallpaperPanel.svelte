<script lang="ts">
    import { ImagePlus, Palette, RotateCcw } from 'lucide-svelte';
    import { t } from '../i18n/index.svelte';
    import type { ThemePalette } from '../engine/types';

    let {
        wallpaperUrl,
        wallpaperLabel,
        wallpaperSizeKb,
        hasCustomWallpaper,
        palette,
        embedded = false,
        onUploadWallpaper,
        onResetWallpaper,
        onUpdatePalette,
        onGoToThemeTab,
    }: {
        wallpaperUrl: string;
        wallpaperLabel: string;
        wallpaperSizeKb: number;
        hasCustomWallpaper: boolean;
        palette: ThemePalette;
        embedded?: boolean;
        onUploadWallpaper: (file: File) => void;
        onResetWallpaper: () => void;
        onUpdatePalette: (patch: Partial<ThemePalette>) => void;
        onGoToThemeTab?: () => void;
    } = $props();

    let inputEl: HTMLInputElement | undefined = $state();
    let dragover = $state(false);
</script>

<section class={embedded ? 'embedded-section' : 'panel'} aria-labelledby="wallpaper-heading">
    <div class="panel-head">
        <h2 id="wallpaper-heading" class="panel-title">
            <ImagePlus size={16} aria-hidden="true" />
            {t('wallpaper.title')}
        </h2>
        {#if hasCustomWallpaper}
            <button type="button" class="btn btn-sm" onclick={onResetWallpaper}>
                <RotateCcw size={12} aria-hidden="true" />
                {t('wallpaper.reset')}
            </button>
        {/if}
    </div>

    <input
        bind:this={inputEl}
        id="wallpaper-file-input"
        type="file"
        accept="image/jpeg,image/png,image/webp"
        class="visually-hidden"
        onchange={(e) => {
            const target = e.currentTarget as HTMLInputElement;
            const f = target.files?.[0];
            if (f) onUploadWallpaper(f);
            target.value = '';
        }}
    />

    <div
        class={['dropzone', dragover && 'dragover']}
        role="button"
        tabindex="0"
        aria-label={t('wallpaper.dropAria')}
        onclick={() => inputEl?.click()}
        onkeydown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                inputEl?.click();
            }
        }}
        ondragover={(e) => {
            e.preventDefault();
            dragover = true;
        }}
        ondragleave={() => (dragover = false)}
        ondrop={(e) => {
            e.preventDefault();
            dragover = false;
            const f = e.dataTransfer?.files?.[0];
            if (f && f.type.startsWith('image/')) onUploadWallpaper(f);
        }}
    >
        {#if wallpaperUrl}
            <img src={wallpaperUrl} alt={t('wallpaper.thumbAlt')} class="wp-thumb" />
        {/if}
        <div class="wp-meta">
            <strong>{wallpaperLabel}</strong>
            <span>{t('wallpaper.dropHint', { kb: wallpaperSizeKb.toFixed(0) })}</span>
        </div>
    </div>

    <div class="slider-row">
        <label for="wp-brightness">{t('wallpaper.brightness')}</label>
        <span class="tabular">{Math.round(palette.wallpaperBrightness * 100)}%</span>
        <input
            id="wp-brightness"
            class="studio-slider"
            type="range"
            min="0.4"
            max="1.2"
            step="0.02"
            value={palette.wallpaperBrightness}
            aria-valuetext={`${Math.round(palette.wallpaperBrightness * 100)}%`}
            style:--control-value={palette.wallpaperBrightness}
            style:--attr-min="0.4"
            style:--attr-max="1.2"
            oninput={(e) =>
                onUpdatePalette({ wallpaperBrightness: Number((e.currentTarget as HTMLInputElement).value) })}
        />
    </div>

    <div class="slider-row">
        <label for="wp-wash-alpha">{t('wallpaper.washBlend')}</label>
        <span class="tabular">{Math.round(palette.wallpaperWashAlpha * 100)}%</span>
        <input
            id="wp-wash-alpha"
            class="studio-slider"
            type="range"
            min="0"
            max="0.75"
            step="0.05"
            value={palette.wallpaperWashAlpha}
            aria-valuetext={`${Math.round(palette.wallpaperWashAlpha * 100)}%`}
            style:--control-value={palette.wallpaperWashAlpha}
            style:--attr-min="0"
            style:--attr-max="0.75"
            oninput={(e) =>
                onUpdatePalette({ wallpaperWashAlpha: Number((e.currentTarget as HTMLInputElement).value) })}
        />
    </div>

    {#if palette.wallpaperWashAlpha > 0}
        <div class="color-field" style="margin-top:8px;">
            <label for="wp-wash-color">{t('wallpaper.washColor')}</label>
            <input
                id="wp-wash-color"
                type="color"
                class="color-picker"
                value={palette.wallpaperWashColor}
                oninput={(e) =>
                    onUpdatePalette({
                        wallpaperWashColor: (e.currentTarget as HTMLInputElement).value.toUpperCase(),
                    })}
            />
            <input
                type="text"
                aria-label={t('wallpaper.washHexAria')}
                class="color-hex"
                value={palette.wallpaperWashColor}
                oninput={(e) => {
                    const v = (e.currentTarget as HTMLInputElement).value;
                    if (/^#[0-9a-fA-F]{6}$/.test(v)) onUpdatePalette({ wallpaperWashColor: v.toUpperCase() });
                }}
            />
        </div>
    {/if}
    {#if onGoToThemeTab}
        <button
            type="button"
            class="btn btn-sm"
            style="width:100%;margin-top:12px;"
            onclick={onGoToThemeTab}
        >
            <Palette size={13} aria-hidden="true" />
            {t('wallpaper.pickFromThis')}
        </button>
    {/if}
</section>
