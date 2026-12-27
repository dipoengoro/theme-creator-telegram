<script lang="ts">
    import {
        Check,
        ChevronDown,
        Download,
        Globe,
        Moon,
        Send,
        Share2,
        Smartphone,
        Monitor,
        Sun,
        Upload,
    } from 'lucide-svelte';
    import { i18n, SUPPORTED_LOCALES, t } from '../i18n/index.svelte';
    import type { ThemeMode } from '../engine/types';

    let {
        themeName,
        mode,
        uiTheme,
        botConfigured,
        onThemeNameChange,
        onModeChange,
        onImportTheme,
        onExportAndroid,
        onExportDesktop,
        onCopyShareLink,
        onOpenSendTelegram,
        onToggleUiTheme,
    }: {
        themeName: string;
        mode: ThemeMode;
        uiTheme: 'system' | 'light' | 'dark';
        botConfigured: boolean;
        onThemeNameChange: (name: string) => void;
        onModeChange: (mode: ThemeMode) => void;
        onImportTheme: (file: File) => void;
        onExportAndroid: () => void;
        onExportDesktop: () => void;
        onCopyShareLink: () => void;
        onOpenSendTelegram: () => void;
        onToggleUiTheme: () => void;
    } = $props();

    let fileInput: HTMLInputElement | undefined = $state();
    let menuWrapEl: HTMLDivElement | undefined = $state();
    let langWrapEl: HTMLDivElement | undefined = $state();
    let menuOpen = $state(false);
    let langOpen = $state(false);

    const activeLocaleInfo = $derived(
        SUPPORTED_LOCALES.find((l) => l.code === i18n.locale) ?? SUPPORTED_LOCALES[0],
    );
    const uiThemeLabel = $derived(t(`header.uiTheme.${uiTheme}`));

    function handleWindowPointerDown(e: PointerEvent) {
        const target = e.target as Node;
        if (menuOpen && menuWrapEl && !menuWrapEl.contains(target)) {
            menuOpen = false;
        }
        if (langOpen && langWrapEl && !langWrapEl.contains(target)) {
            langOpen = false;
        }
    }

    function handleWindowKeydown(e: KeyboardEvent) {
        if (e.key === 'Escape') {
            menuOpen = false;
            langOpen = false;
        }
    }
</script>

<svelte:window onpointerdown={handleWindowPointerDown} onkeydown={handleWindowKeydown} />

<header class="studio-header">
    <div class="brand-group">
        <svg class="brand-logo" viewBox="0 0 64 64" width="32" height="32" aria-hidden="true">
            <defs>
                <linearGradient id="hdr-tt-bg" x1="0" y1="0" x2="64" y2="64" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stop-color="#E84C88" />
                    <stop offset="100%" stop-color="#7D59C9" />
                </linearGradient>
            </defs>
            <rect x="2" y="2" width="60" height="60" rx="16" fill="url(#hdr-tt-bg)" />
            <path
                d="M49.5 16.2c.6-.2 1.2.3 1 1L44 45.2c-.2.8-1 1.1-1.7.6l-9.6-7.1-4.8 4.6c-.5.5-1.4.2-1.5-.5l-.8-8.2 18.8-17-22.9 14.5-7.6-2.5c-.8-.3-.8-1.4 0-1.7l35.6-11.7Z"
                fill="#FFFFFF"
            />
            <circle cx="17" cy="48" r="5" fill="#FFD98A" />
            <circle cx="29" cy="51" r="4.5" fill="#8FD9B0" />
            <circle cx="48" cy="50" r="3.8" fill="#FFA9CD" />
        </svg>
        <h1 class="brand-title">TeleTheme Studio</h1>
    </div>

    <div class="header-center">
        <label for="theme-name-input" class="visually-hidden">{t('header.themeNameLabel')}</label>
        <input
            id="theme-name-input"
            type="text"
            class="input-text header-name-input"
            value={themeName}
            oninput={(e) => onThemeNameChange((e.currentTarget as HTMLInputElement).value)}
            placeholder={t('header.themeNamePlaceholder')}
        />

        <div class="segmented" role="group" aria-label={t('header.themeModeAria')}>
            <button
                type="button"
                class="segmented-btn"
                aria-pressed={mode === 'dark'}
                onclick={() => onModeChange('dark')}
            >
                <Moon size={12} aria-hidden="true" />
                {t('mode.dark')}
            </button>
            <button
                type="button"
                class="segmented-btn"
                aria-pressed={mode === 'light'}
                onclick={() => onModeChange('light')}
            >
                <Sun size={12} aria-hidden="true" />
                {t('mode.light')}
            </button>
        </div>
    </div>

    <div class="header-actions">
        <input
            bind:this={fileInput}
            type="file"
            accept=".attheme,.tdesktop-theme,.zip"
            class="visually-hidden"
            onchange={(e) => {
                const input = e.currentTarget as HTMLInputElement;
                const f = input.files?.[0];
                if (f) onImportTheme(f);
                input.value = '';
            }}
        />

        <div class="header-menu-wrap" bind:this={langWrapEl}>
            <button
                type="button"
                class="btn lang-btn"
                aria-haspopup="menu"
                aria-expanded={langOpen}
                aria-label={t('header.languageAria', { lang: activeLocaleInfo.nativeName })}
                title={activeLocaleInfo.nativeName}
                onclick={() => {
                    langOpen = !langOpen;
                    if (langOpen) menuOpen = false;
                }}
            >
                <Globe size={13} aria-hidden="true" />
                <span class="lang-code">{activeLocaleInfo.shortLabel}</span>
                <ChevronDown size={12} aria-hidden="true" />
            </button>

            {#if langOpen}
                <div class="header-menu lang-menu" role="menu" aria-label={t('header.languageMenuAria')}>
                    {#each SUPPORTED_LOCALES as loc (loc.code)}
                        <button
                            type="button"
                            role="menuitemradio"
                            aria-checked={i18n.locale === loc.code}
                            lang={loc.code}
                            class="header-menu-item lang-menu-item"
                            onclick={() => {
                                i18n.setLocale(loc.code);
                                langOpen = false;
                            }}
                        >
                            <span class="lang-code-pill">{loc.shortLabel}</span>
                            <span class="lang-native">{loc.nativeName}</span>
                            {#if i18n.locale === loc.code}
                                <span style="margin-left:auto;color:var(--brand);display:inline-flex;">
                                    <Check size={13} aria-hidden="true" />
                                </span>
                            {/if}
                        </button>
                    {/each}
                </div>
            {/if}
        </div>

        <button
            type="button"
            class="btn btn-icon"
            onclick={onToggleUiTheme}
            aria-label={t('header.uiThemeAria', { theme: uiThemeLabel })}
            title={t('header.uiThemeTitle', { theme: uiThemeLabel })}
        >
            {#if uiTheme === 'light'}
                <Sun size={14} />
            {:else}
                <Moon size={14} />
            {/if}
        </button>

        <div class="header-menu-wrap" bind:this={menuWrapEl}>
            <button
                type="button"
                class="btn"
                aria-haspopup="menu"
                aria-expanded={menuOpen}
                onclick={() => {
                    menuOpen = !menuOpen;
                    if (menuOpen) langOpen = false;
                }}
            >
                <Download size={13} aria-hidden="true" />
                {t('header.export')}
                <ChevronDown size={13} aria-hidden="true" />
            </button>

            {#if menuOpen}
                <div class="header-menu" role="menu" aria-label={t('header.exportMenuAria')}>
                    <button
                        type="button"
                        role="menuitem"
                        class="header-menu-item"
                        onclick={() => {
                            menuOpen = false;
                            onExportAndroid();
                        }}
                    >
                        <Smartphone size={14} aria-hidden="true" />
                        <span>{t('header.downloadAndroid')} <small>.attheme</small></span>
                    </button>
                    <button
                        type="button"
                        role="menuitem"
                        class="header-menu-item"
                        onclick={() => {
                            menuOpen = false;
                            onExportDesktop();
                        }}
                    >
                        <Monitor size={14} aria-hidden="true" />
                        <span>{t('header.downloadDesktop')} <small>.tdesktop-theme</small></span>
                    </button>
                    <div class="header-menu-sep" role="separator"></div>
                    <button
                        type="button"
                        role="menuitem"
                        class="header-menu-item"
                        onclick={() => {
                            menuOpen = false;
                            onCopyShareLink();
                        }}
                    >
                        <Share2 size={14} aria-hidden="true" />
                        <span>{t('header.copyShareLink')}</span>
                    </button>
                    <button
                        type="button"
                        role="menuitem"
                        class="header-menu-item"
                        onclick={() => {
                            menuOpen = false;
                            fileInput?.click();
                        }}
                    >
                        <Upload size={14} aria-hidden="true" />
                        <span>{t('header.importFile')}</span>
                    </button>
                </div>
            {/if}
        </div>

        <button
            type="button"
            class="btn btn-tg"
            onclick={onOpenSendTelegram}
            title={botConfigured ? t('header.sendTelegramConfiguredTitle') : t('header.sendTelegramUnconfiguredTitle')}
        >
            <Send size={13} aria-hidden="true" />
            {t('header.sendTelegram')}
        </button>
    </div>
</header>
