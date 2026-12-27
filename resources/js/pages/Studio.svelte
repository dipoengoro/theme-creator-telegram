<script lang="ts">
    import { untrack } from 'svelte';
    import { CheckCircle2, ImagePlus, Info, Moon, Palette, Save, SlidersHorizontal, Sun, Trash2 } from 'lucide-svelte';
    import { i18n, t, type TranslationKey } from '../i18n/index.svelte';
    import AuditPanel from '../components/AuditPanel.svelte';
    import DynamicColorPicker from '../components/DynamicColorPicker.svelte';
    import HeaderBar from '../components/HeaderBar.svelte';
    import KeyInspectorDialog from '../components/KeyInspectorDialog.svelte';
    import PaletteEditor from '../components/PaletteEditor.svelte';
    import SendTelegramDialog from '../components/SendTelegramDialog.svelte';
    import TelegramPreview from '../components/TelegramPreview.svelte';
    import WallpaperPanel from '../components/WallpaperPanel.svelte';
    import {
        buildAndroidTheme,
        buildAtThemeBytes,
        parseAtThemeBytes,
        prepareAndroidExportKeys,
    } from '../engine/androidBuilder';
    import { checkAndroidTheme } from '../engine/androidCheck';
    import { formatRgba } from '../engine/color';
    import {
        buildDesktopColorsText,
        buildDesktopTheme,
        buildTDesktopZip,
        parseDesktopColorsText,
        parseTDesktopZip,
    } from '../engine/desktopBuilder';
    import { checkDesktopTheme } from '../engine/desktopCheck';
    import {
        applyChromeStyleToPalette,
        deriveMaterialTelegramPalette,
        extractMaterialSeedsFromImageData,
        MATERIAL_VARIANT_MAP,
    } from '../engine/materialTheme';
    import { autoFixPaletteContrast } from '../engine/paletteExtract';
    import { BUILTIN_PRESETS } from '../engine/presets';
    import type {
        MaterialChromeStyle,
        MaterialContrastLevel,
        MaterialPaletteOption,
        MaterialSchemeVariant,
        Platform,
        PreviewMode,
        PreviewState,
        TelegramBotStatus,
        TelegramSchemaPayload,
        ThemeMode,
        ThemePalette,
        ThemePreset,
    } from '../engine/types';
    import {
        generateProceduralWallpaperCanvas,
        getImageDataFromSource,
        loadImageFromFile,
        processWallpaperSource,
    } from '../engine/wallpaper';

    const STORAGE_PRESETS_KEY = 'teletheme_custom_presets_v1';
    const STORAGE_DRAFT_KEY = 'teletheme_draft_v1';

    let {
        presets: serverPresets = BUILTIN_PRESETS,
        schema: initialSchema,
        telegramBot = { configured: false },
        basePath = '',
        laravelVersion = '',
    }: {
        presets?: ThemePreset[];
        schema: TelegramSchemaPayload;
        telegramBot?: TelegramBotStatus;
        basePath?: string;
        laravelVersion?: string;
    } = $props();

    const builtinPresets = $derived(serverPresets.length > 0 ? serverPresets : BUILTIN_PRESETS);

    function loadCustomPresets(): ThemePreset[] {
        if (typeof localStorage === 'undefined') return [];
        try {
            const raw = localStorage.getItem(STORAGE_PRESETS_KEY);
            if (!raw) return [];
            const parsed = JSON.parse(raw);
            return Array.isArray(parsed) ? parsed : [];
        } catch {
            return [];
        }
    }

    function encodeBase64UrlUtf8(obj: unknown): string {
        const bytes = new TextEncoder().encode(JSON.stringify(obj));
        let bin = '';
        for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
        return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
    }

    function decodeSharedThemeFromUrl() {
        if (typeof window === 'undefined') return null;
        try {
            const rawParam = new URLSearchParams(window.location.search).get('theme');
            if (!rawParam || rawParam.length > 16384) return null;
            const b64 = rawParam.replace(/-/g, '+').replace(/_/g, '/');
            const padded = b64 + '='.repeat((4 - (b64.length % 4)) % 4);
            const bin = atob(padded);
            const bytes = new Uint8Array(bin.length);
            for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
            const jsonStr = new TextDecoder('utf-8', { fatal: false }).decode(bytes);
            const parsed = JSON.parse(jsonStr);
            if (!parsed || typeof parsed !== 'object') return null;

            const mode: ThemeMode = parsed.mode === 'light' ? 'light' : 'dark';
            const variant: MaterialSchemeVariant =
                typeof parsed.variant === 'string' ? (parsed.variant as MaterialSchemeVariant) : 'tonal_spot';
            const contrast: MaterialContrastLevel =
                parsed.contrast === 'high' || parsed.contrast === 'medium' ? parsed.contrast : 'standard';
            const chromeStyle: MaterialChromeStyle =
                parsed.chromeStyle === 'neutral' || parsed.chromeStyle === 'bold' ? parsed.chromeStyle : 'tinted';
            const seed =
                typeof parsed.seed === 'string' && /^#[0-9a-fA-F]{6}$/.test(parsed.seed)
                    ? parsed.seed.toUpperCase()
                    : null;

            let basePalette: ThemePalette = seed
                ? deriveMaterialTelegramPalette(seed, mode, variant, contrast, undefined, chromeStyle)
                : { ...(mode === 'light' ? BUILTIN_PRESETS[1].palette : BUILTIN_PRESETS[0].palette) };

            if (parsed.palette && typeof parsed.palette === 'object') {
                const merged: Record<string, unknown> = { ...basePalette };
                for (const [k, v] of Object.entries(parsed.palette)) {
                    if (typeof v === 'string' && /^#[0-9a-fA-F]{6}$/.test(v) && k in basePalette) {
                        merged[k] = v.toUpperCase();
                    } else if (
                        (k === 'headerBg' || k === 'folderBg' || k === 'composeBg') &&
                        typeof v === 'string' &&
                        /^#[0-9a-fA-F]{6}$/.test(v)
                    ) {
                        merged[k] = v.toUpperCase();
                    } else if (typeof v === 'boolean' && (k === 'harmonizeAvatars' || k === 'alignDesktopSurfaces')) {
                        merged[k] = v;
                    } else if (
                        typeof v === 'number' &&
                        Number.isFinite(v) &&
                        (k === 'wallpaperBrightness' || k === 'wallpaperWashAlpha')
                    ) {
                        merged[k] = v;
                    }
                }
                basePalette = merged as unknown as ThemePalette;
            }

            const minRatio = contrast === 'high' ? 7.0 : contrast === 'medium' ? 5.5 : 4.7;
            const fixedPalette = autoFixPaletteContrast(basePalette, mode, minRatio);

            return {
                name: String(parsed.name || 'Tema AI / Berbagi').slice(0, 80),
                mode,
                presetId: BUILTIN_PRESETS[mode === 'light' ? 1 : 0].id,
                palette: fixedPalette,
                androidOverrides: {} as Record<string, string>,
                desktopOverrides: {} as Record<string, string>,
                activeSeedHex: seed,
                activeVariant: variant,
                activeContrast: contrast,
                activeChromeStyle: chromeStyle,
                fromSharedUrl: true,
            };
        } catch {
            return null;
        }
    }

    function loadInitialDraft() {
        const shared = decodeSharedThemeFromUrl();
        if (shared) return shared;
        const fallback = BUILTIN_PRESETS[0];
        if (typeof localStorage !== 'undefined') {
            try {
                const raw = localStorage.getItem(STORAGE_DRAFT_KEY);
                if (raw) {
                    const parsed = JSON.parse(raw);
                    if (parsed?.palette?.bgWindow && parsed?.mode) {
                        return {
                            name: String(parsed.name || fallback.name),
                            mode: (parsed.mode === 'light' ? 'light' : 'dark') as ThemeMode,
                            presetId: String(parsed.presetId || fallback.id),
                            palette: parsed.palette as ThemePalette,
                            androidOverrides: (parsed.androidOverrides || {}) as Record<string, string>,
                            desktopOverrides: (parsed.desktopOverrides || {}) as Record<string, string>,
                            activeSeedHex: (typeof parsed.activeSeedHex === 'string' ? parsed.activeSeedHex : null) as string | null,
                            activeVariant: (parsed.activeVariant || 'tonal_spot') as MaterialSchemeVariant,
                            activeContrast: (parsed.activeContrast || 'standard') as MaterialContrastLevel,
                            activeChromeStyle: (parsed.activeChromeStyle === 'neutral' || parsed.activeChromeStyle === 'bold'
                                ? parsed.activeChromeStyle
                                : 'tinted') as MaterialChromeStyle,
                            fromSharedUrl: false,
                        };
                    }
                }
            } catch {
                // ignore storage errors
            }
        }
        return {
            name: fallback.name,
            mode: fallback.mode,
            presetId: fallback.id,
            palette: { ...fallback.palette },
            androidOverrides: {} as Record<string, string>,
            desktopOverrides: {} as Record<string, string>,
            activeSeedHex: null as string | null,
            activeVariant: 'tonal_spot' as MaterialSchemeVariant,
            activeContrast: 'standard' as MaterialContrastLevel,
            activeChromeStyle: 'tinted' as MaterialChromeStyle,
            fromSharedUrl: false,
        };
    }

    const initialDraft = loadInitialDraft();

    let schema = $state<TelegramSchemaPayload>(untrack(() => initialSchema));
    let syncingSchema = $state(false);

    let customPresets = $state<ThemePreset[]>(loadCustomPresets());
    let activePresetId = $state(initialDraft.presetId);
    let themeName = $state(initialDraft.name);
    let mode = $state<ThemeMode>(initialDraft.mode);
    let palette = $state<ThemePalette>(initialDraft.palette);
    let androidOverrides = $state<Record<string, string>>(initialDraft.androidOverrides);
    let desktopOverrides = $state<Record<string, string>>(initialDraft.desktopOverrides);

    // Default to spacious single Android phone preview and focused Tema tab
    type RailTab = 'theme' | 'wallpaper' | 'custom';
    let railTab = $state<RailTab>('theme');
    let previewMode = $state<PreviewMode>('android');
    let previewState = $state<PreviewState>('all');
    let inspectorOpen = $state(false);
    let sendDialogOpen = $state(false);
    let uiTheme = $state<'system' | 'light' | 'dark'>('system');
    let tabThemeEl: HTMLButtonElement | undefined = $state();
    let tabWallpaperEl: HTMLButtonElement | undefined = $state();
    let tabCustomEl: HTMLButtonElement | undefined = $state();

    function handleRailTabKeydown(e: KeyboardEvent) {
        const order: RailTab[] = ['theme', 'wallpaper', 'custom'];
        const idx = order.indexOf(railTab);
        let nextIdx = -1;
        if (e.key === 'ArrowRight') nextIdx = (idx + 1) % order.length;
        else if (e.key === 'ArrowLeft') nextIdx = (idx - 1 + order.length) % order.length;
        else if (e.key === 'Home') nextIdx = 0;
        else if (e.key === 'End') nextIdx = order.length - 1;
        if (nextIdx >= 0) {
            e.preventDefault();
            railTab = order[nextIdx];
            if (railTab === 'theme') tabThemeEl?.focus();
            else if (railTab === 'wallpaper') tabWallpaperEl?.focus();
            else tabCustomEl?.focus();
        }
    }

    let customWallpaperName = $state<string | null>(null);
    let customImageEl: HTMLImageElement | null = null;
    let wallpaperDataUrl = $state('');
    let wallpaperBytes = $state<Uint8Array>(new Uint8Array());
    let wallpaperSeeds = $state<string[]>([]);
    let activeSeedHex = $state<string | null>(initialDraft.activeSeedHex);
    let activeVariant = $state<MaterialSchemeVariant>(initialDraft.activeVariant);
    let activeContrast = $state<MaterialContrastLevel>(initialDraft.activeContrast);
    let activeChromeStyle = $state<MaterialChromeStyle>(initialDraft.activeChromeStyle);
    let activeOptionId = $state<string | null>(null);

    let serverStatus = $state<string | null>(null);
    let verifyingServer = $state(false);

    let toast = $state<{ text: string; kind: 'ok' | 'info' } | null>(null);
    let toastTimer: number | undefined;

    function showToast(text: string, kind: 'ok' | 'info' = 'ok') {
        toast = { text, kind };
        if (toastTimer) window.clearTimeout(toastTimer);
        toastTimer = window.setTimeout(() => {
            toast = null;
        }, 3800);
    }

    let presetFilter = $state<'all' | 'dark' | 'light'>('all');
    const allPresets = $derived([...builtinPresets, ...customPresets]);
    const visiblePresets = $derived(
        allPresets.filter((p) => presetFilter === 'all' || p.mode === presetFilter),
    );
    const isCustomPresetActive = $derived(customPresets.some((p) => p.id === activePresetId));
    const overrideCount = $derived(
        Object.keys(androidOverrides).length + Object.keys(desktopOverrides).length,
    );

    const androidKeys = $derived(buildAndroidTheme(palette, mode, androidOverrides, schema.androidKeys));
    const androidExportKeys = $derived(prepareAndroidExportKeys(androidKeys, wallpaperBytes.length > 0));
    const desktopBuild = $derived(buildDesktopTheme(palette, mode, desktopOverrides, schema));
    const androidAudit = $derived(checkAndroidTheme(androidExportKeys, mode, wallpaperBytes, [], schema.androidKeys));
    const desktopAudit = $derived(checkDesktopTheme(desktopBuild.keysMap, mode, [], [], schema));

    $effect(() => {
        if (typeof document !== 'undefined') {
            document.documentElement.lang = i18n.locale;
        }
    });

    $effect(() => {
        if (uiTheme === 'system') document.documentElement.removeAttribute('data-ui-theme');
        else document.documentElement.setAttribute('data-ui-theme', uiTheme);
    });

    $effect(() => {
        if (initialDraft.fromSharedUrl && typeof window !== 'undefined') {
            const cleanUrl = `${window.location.pathname}${window.location.hash}`;
            window.history.replaceState({}, '', cleanUrl);
            showToast(t('toast.sharedLoaded', { name: initialDraft.name }));
        }
    });

    $effect(() => {
        const snapshot = {
            name: themeName,
            mode,
            presetId: activePresetId,
            palette,
            androidOverrides,
            desktopOverrides,
            activeSeedHex,
            activeVariant,
            activeContrast,
            activeChromeStyle,
        };
        try {
            localStorage.setItem(STORAGE_DRAFT_KEY, JSON.stringify(snapshot));
        } catch {
            // ignore quota errors
        }
    });

    $effect(() => {
        const wpDeps = [
            customWallpaperName,
            mode,
            palette.bgList,
            palette.bgWindow,
            palette.bgSurface,
            palette.outBubble,
            palette.accent,
            palette.accentDeep,
            palette.accentSoft,
            palette.secondary,
            palette.wallpaperBrightness,
            palette.wallpaperWashColor,
            palette.wallpaperWashAlpha,
        ];
        void wpDeps;

        const src = customImageEl ?? generateProceduralWallpaperCanvas(palette, mode, 720, 1280);
        const processed = processWallpaperSource(
            src,
            palette.wallpaperBrightness,
            palette.wallpaperWashColor,
            palette.wallpaperWashAlpha,
        );
        wallpaperDataUrl = processed.dataUrl;
        wallpaperBytes = processed.bytes;

        if (!customImageEl) {
            const imgData = getImageDataFromSource(src);
            if (imgData) wallpaperSeeds = extractMaterialSeedsFromImageData(imgData, 6);
        }
    });

    function slugifyFileName(name: string): string {
        return name.trim().replace(/[^a-zA-Z0-9 _-]+/g, '').replace(/\s+/g, '-') || 'TeleTheme-Custom';
    }

    function triggerDownload(bytes: Uint8Array, filename: string, mime: string) {
        const buf = new ArrayBuffer(bytes.byteLength);
        new Uint8Array(buf).set(bytes);
        const blob = new Blob([buf], { type: mime });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1500);
    }

    function presetDescription(p: ThemePreset): string {
        if (p.builtin) {
            const key = `presetDesc.${p.id}` as TranslationKey;
            const translated = t(key);
            if (translated !== key) return translated;
        }
        return p.description;
    }

    async function handleSyncSchema() {
        syncingSchema = true;
        try {
            const res = await fetch(`${basePath}/api/schema/sync`, { method: 'POST' });
            const data = await res.json();
            if (!res.ok) {
                showToast(data?.error || t('toast.schemaSyncFailed'), 'info');
                return;
            }
            if (data?.androidKeys && data?.desktopKeys) {
                schema = data as TelegramSchemaPayload;
                showToast(
                    t('toast.schemaSynced', {
                        android: data.meta.androidCount,
                        desktop: data.meta.desktopCount,
                    }),
                );
            }
        } catch {
            showToast(t('toast.schemaSyncNetwork'), 'info');
        } finally {
            syncingSchema = false;
        }
    }

    function currentMaterialPrefs(targetMode: ThemeMode = mode) {
        const modeChanged = targetMode !== mode;
        return {
            wallpaperBrightness: modeChanged ? (targetMode === 'dark' ? 0.8 : 1.0) : palette.wallpaperBrightness,
            wallpaperWashColor: modeChanged ? undefined : palette.wallpaperWashColor,
            wallpaperWashAlpha: modeChanged ? (targetMode === 'dark' ? 0 : 0.45) : palette.wallpaperWashAlpha,
            harmonizeAvatars: palette.harmonizeAvatars,
            alignDesktopSurfaces: palette.alignDesktopSurfaces,
        };
    }

    function handleUpdatePalette(patch: Partial<ThemePalette>) {
        palette = { ...palette, ...patch };
        const nonColorKeys = new Set([
            'wallpaperBrightness',
            'wallpaperWashColor',
            'wallpaperWashAlpha',
            'harmonizeAvatars',
            'alignDesktopSurfaces',
        ]);
        if (Object.keys(patch).some((k) => !nonColorKeys.has(k))) {
            activeOptionId = null;
        }
    }

    function handleSelectPreset(id: string) {
        const found = allPresets.find((p) => p.id === id);
        if (!found) return;
        activePresetId = found.id;
        themeName = found.name;
        mode = found.mode;
        palette = { ...found.palette };
        activeSeedHex = null;
        activeOptionId = null;
        androidOverrides = {};
        desktopOverrides = {};
        serverStatus = null;
        showToast(t('toast.presetApplied', { name: found.name }));
    }

    function handleModeChange(nextMode: ThemeMode) {
        if (nextMode === mode) return;
        const prefs = currentMaterialPrefs(nextMode);
        mode = nextMode;
        const seed = activeSeedHex ?? wallpaperSeeds[0];
        if (seed) {
            palette = deriveMaterialTelegramPalette(
                seed,
                nextMode,
                activeVariant,
                activeContrast,
                prefs,
                activeChromeStyle,
            );
            activeOptionId = null;
        } else {
            const fb = nextMode === 'dark' ? builtinPresets[0] : builtinPresets[1];
            palette = { ...fb.palette };
        }
        serverStatus = null;
        showToast(t('toast.modeSwitched', { mode: nextMode === 'dark' ? t('mode.dark') : t('mode.light') }), 'info');
    }

    function handleApplyMaterialOption(option: MaterialPaletteOption) {
        activeSeedHex = option.seedHex;
        activeVariant = option.variant;
        activeOptionId = option.id;
        palette = { ...option.palette };
        androidOverrides = {};
        desktopOverrides = {};
        serverStatus = null;
        showToast(t('toast.schemeApplied', { label: option.label, hex: option.seedHex }));
    }

    function handleChangeMaterialVariant(variant: MaterialSchemeVariant) {
        activeVariant = variant;
        activeOptionId = null;
        if (activeSeedHex) {
            palette = deriveMaterialTelegramPalette(
                activeSeedHex,
                mode,
                variant,
                activeContrast,
                currentMaterialPrefs(mode),
                activeChromeStyle,
            );
            androidOverrides = {};
            desktopOverrides = {};
            serverStatus = null;
            const label = MATERIAL_VARIANT_MAP.get(variant)?.label ?? variant;
            showToast(t('toast.variantChanged', { label }), 'info');
        }
    }

    function handleChangeMaterialContrast(contrast: MaterialContrastLevel) {
        activeContrast = contrast;
        activeOptionId = null;
        if (activeSeedHex) {
            palette = deriveMaterialTelegramPalette(
                activeSeedHex,
                mode,
                activeVariant,
                contrast,
                currentMaterialPrefs(mode),
                activeChromeStyle,
            );
            androidOverrides = {};
            desktopOverrides = {};
            serverStatus = null;
            showToast(t('toast.contrastChanged', { label: t(`m3.contrast.${contrast}`) }), 'info');
        }
    }

    function handleChangeChromeStyle(style: MaterialChromeStyle) {
        activeChromeStyle = style;
        activeOptionId = null;
        if (activeSeedHex) {
            palette = deriveMaterialTelegramPalette(
                activeSeedHex,
                mode,
                activeVariant,
                activeContrast,
                currentMaterialPrefs(mode),
                style,
            );
        } else {
            palette = applyChromeStyleToPalette(palette, mode, style);
        }
        androidOverrides = {};
        desktopOverrides = {};
        serverStatus = null;
        showToast(t('toast.chromeChanged', { label: t(`m3.chrome.${style}`) }), 'info');
    }

    function handleApplyCustomSeed(hex: string, variant: MaterialSchemeVariant) {
        activeSeedHex = hex;
        activeVariant = variant;
        activeOptionId = null;
        palette = deriveMaterialTelegramPalette(
            hex,
            mode,
            variant,
            activeContrast,
            currentMaterialPrefs(mode),
            activeChromeStyle,
        );
        androidOverrides = {};
        desktopOverrides = {};
        serverStatus = null;
    }

    function handleSavePreset() {
        const cleanName = themeName.trim() || t('presets.defaultCustomName');
        const id = `custom-${Date.now()}`;
        const nextPreset: ThemePreset = {
            id,
            name: cleanName,
            description: t('presets.customDescription'),
            mode,
            palette: { ...palette },
            builtin: false,
        };
        const nextList = [...customPresets, nextPreset];
        customPresets = nextList;
        activePresetId = id;
        try {
            localStorage.setItem(STORAGE_PRESETS_KEY, JSON.stringify(nextList));
            showToast(t('toast.presetSaved', { name: cleanName }));
        } catch {
            showToast(t('toast.presetSaveFull'), 'info');
        }
    }

    function handleDeleteCustomPreset() {
        const nextList = customPresets.filter((p) => p.id !== activePresetId);
        customPresets = nextList;
        activePresetId = builtinPresets[0].id;
        try {
            localStorage.setItem(STORAGE_PRESETS_KEY, JSON.stringify(nextList));
        } catch {
            // ignore
        }
        showToast(t('toast.presetDeleted'), 'info');
    }

    async function handleUploadWallpaper(file: File) {
        try {
            const img = await loadImageFromFile(file);
            customImageEl = img;
            customWallpaperName = file.name;
            const data = getImageDataFromSource(img);
            if (data) wallpaperSeeds = extractMaterialSeedsFromImageData(data, 6);
            showToast(t('toast.wallpaperLoaded', { name: file.name }));
        } catch {
            showToast(t('toast.wallpaperReadError'), 'info');
        }
    }

    function handleResetWallpaper() {
        customImageEl = null;
        customWallpaperName = null;
        showToast(t('toast.wallpaperReset'), 'info');
    }

    function handleAutoFix() {
        palette = autoFixPaletteContrast(palette, mode);
        androidOverrides = {};
        desktopOverrides = {};
        serverStatus = null;
        showToast(t('toast.contrastFixed'));
    }

    async function handleVerifyServer(targetPlatform: Platform) {
        verifyingServer = true;
        serverStatus = null;
        try {
            const keys = targetPlatform === 'android' ? androidExportKeys : desktopBuild.keysMap;
            const res = await fetch(`${basePath}/api/audit/${targetPlatform}`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ mode, keys }),
            });
            const data = await res.json();
            if (!res.ok) {
                showToast(data?.error || t('toast.auditFailed'), 'info');
                return;
            }
            const statusText = data.allOk ? t('toast.auditStatusOk') : t('toast.auditStatusWarn');
            serverStatus = t('toast.auditSummary', {
                platform: targetPlatform,
                passed: data.contrastPassed,
                total: data.contrastChecks.length,
                keys: data.totalKeys,
                expected: data.expectedKeys,
                status: statusText,
            });
            showToast(t('toast.auditDone', { status: statusText }));
        } catch {
            showToast(t('toast.auditNetwork'), 'info');
        } finally {
            verifyingServer = false;
        }
    }

    async function handleImportTheme(file: File) {
        try {
            const buf = new Uint8Array(await file.arrayBuffer());
            if (file.name.endsWith('.attheme')) {
                const parsed = parseAtThemeBytes(buf);
                androidOverrides = parsed.keys;
                if (parsed.wallpaperBytes && parsed.wallpaperBytes.length > 0) {
                    const wpBuf = new ArrayBuffer(parsed.wallpaperBytes.byteLength);
                    new Uint8Array(wpBuf).set(parsed.wallpaperBytes);
                    const blob = new Blob([wpBuf], { type: 'image/jpeg' });
                    await handleUploadWallpaper(
                        new File([blob], `${file.name}-wallpaper.jpg`, { type: 'image/jpeg' }),
                    );
                }
                themeName = file.name.replace(/\.attheme$/i, '');
                previewMode = 'android';
                showToast(t('toast.importAndroidOk', { count: Object.keys(parsed.keys).length }));
            } else {
                const parsed = parseTDesktopZip(buf);
                if (!parsed.colorsText) {
                    showToast(t('toast.importDesktopMissing'), 'info');
                    return;
                }
                const paletteObj = parseDesktopColorsText(parsed.colorsText);
                const imported: Record<string, string> = {};
                for (const [k, c] of Object.entries(paletteObj.colors)) {
                    if (c) imported[k] = formatRgba(c);
                }
                desktopOverrides = imported;
                if (parsed.wallpaperBytes && parsed.wallpaperBytes.length > 0) {
                    const wpBuf = new ArrayBuffer(parsed.wallpaperBytes.byteLength);
                    new Uint8Array(wpBuf).set(parsed.wallpaperBytes);
                    const blob = new Blob([wpBuf], { type: 'image/jpeg' });
                    await handleUploadWallpaper(
                        new File([blob], `${file.name}-bg.jpg`, { type: 'image/jpeg' }),
                    );
                }
                themeName = file.name.replace(/\.(tdesktop-theme|zip)$/i, '');
                previewMode = 'desktop';
                showToast(t('toast.importDesktopOk', { count: Object.keys(imported).length }));
            }
        } catch {
            showToast(t('toast.importError'), 'info');
        }
    }

    function buildAndroidArtifact() {
        return {
            filename: `${slugifyFileName(themeName)}.attheme`,
            bytes: buildAtThemeBytes(androidKeys, wallpaperBytes),
        };
    }

    function buildDesktopArtifact() {
        const colorsText = buildDesktopColorsText(themeName, palette, desktopBuild.entries);
        return {
            filename: `${slugifyFileName(themeName)}.tdesktop-theme`,
            bytes: buildTDesktopZip(colorsText, wallpaperBytes),
        };
    }

    async function handleCopyShareLink() {
        try {
            const encoded = encodeBase64UrlUtf8({
                name: themeName,
                mode,
                seed: activeSeedHex ?? undefined,
                variant: activeVariant,
                contrast: activeContrast,
                chromeStyle: activeChromeStyle,
                palette,
            });
            const url = `${window.location.origin}${basePath}/?theme=${encodeURIComponent(encoded)}`;
            if (navigator.clipboard?.writeText) {
                await navigator.clipboard.writeText(url);
            } else {
                const ta = document.createElement('textarea');
                ta.value = url;
                ta.style.position = 'fixed';
                ta.style.opacity = '0';
                document.body.appendChild(ta);
                ta.select();
                document.execCommand('copy');
                ta.remove();
            }
            showToast(t('toast.shareCopied'));
        } catch {
            showToast(t('toast.shareFailed'), 'info');
        }
    }

    function handleExportAndroid() {
        const { filename, bytes } = buildAndroidArtifact();
        triggerDownload(bytes, filename, 'application/octet-stream');
        showToast(
            t('toast.exportAndroidOk', {
                filename,
                kb: (bytes.length / 1024).toFixed(1),
                keys: androidAudit.totalKeys,
            }),
        );
    }

    function handleExportDesktop() {
        const { filename, bytes } = buildDesktopArtifact();
        triggerDownload(bytes, filename, 'application/zip');
        showToast(
            t('toast.exportDesktopOk', {
                filename,
                kb: (bytes.length / 1024).toFixed(1),
                keys: desktopAudit.totalKeys,
            }),
        );
    }

    function handleSetOverride(platform: Platform, key: string, value: string) {
        if (platform === 'android') androidOverrides = { ...androidOverrides, [key]: value };
        else desktopOverrides = { ...desktopOverrides, [key]: value };
    }

    function handleClearOverride(platform: Platform, key: string) {
        if (platform === 'android') {
            const next = { ...androidOverrides };
            delete next[key];
            androidOverrides = next;
        } else {
            const next = { ...desktopOverrides };
            delete next[key];
            desktopOverrides = next;
        }
    }

    function handleClearAllOverrides(platform: Platform) {
        if (platform === 'android') androidOverrides = {};
        else desktopOverrides = {};
        showToast(
            t('toast.overridesReset', { platform: platform === 'android' ? 'Android' : 'Desktop' }),
            'info',
        );
    }

    const defaultCaption = $derived(
        t('sendTg.captionTemplate', {
            name: themeName,
            mode: mode === 'dark' ? t('mode.dark') : t('mode.light'),
            aPass: androidAudit.contrastPassed,
            aTotal: androidAudit.contrastChecks.length,
            aKeys: androidAudit.totalKeys,
            dPass: desktopAudit.contrastPassed,
            dTotal: desktopAudit.contrastChecks.length,
            dKeys: desktopAudit.totalKeys,
        }),
    );
</script>

<svelte:head>
    <title>{t('app.title')}</title>
</svelte:head>

<div class="app-shell">
    <a href="#main-content" class="skip-link visually-hidden">{t('app.skipToMain')}</a>

    <HeaderBar
        {themeName}
        {mode}
        {uiTheme}
        botConfigured={telegramBot.configured}
        onThemeNameChange={(n) => (themeName = n)}
        onModeChange={handleModeChange}
        onImportTheme={handleImportTheme}
        onExportAndroid={handleExportAndroid}
        onExportDesktop={handleExportDesktop}
        onCopyShareLink={handleCopyShareLink}
        onOpenSendTelegram={() => (sendDialogOpen = true)}
        onToggleUiTheme={() =>
            (uiTheme = uiTheme === 'system' ? 'dark' : uiTheme === 'dark' ? 'light' : 'system')}
    />

    <main id="main-content" class="studio-grid" tabindex="-1">
        <aside class="left-rail" aria-label={t('app.editorAria')}>
            <div class="panel rail-card">
                <div class="rail-tabs" role="tablist" aria-label={t('tabs.aria')}>
                    <button
                        bind:this={tabThemeEl}
                        type="button"
                        role="tab"
                        id="rail-tab-theme"
                        class="rail-tab"
                        aria-selected={railTab === 'theme'}
                        tabindex={railTab === 'theme' ? 0 : -1}
                        onclick={() => (railTab = 'theme')}
                        onkeydown={handleRailTabKeydown}
                    >
                        <Palette size={14} aria-hidden="true" />
                        {t('tabs.theme')}
                    </button>
                    <button
                        bind:this={tabWallpaperEl}
                        type="button"
                        role="tab"
                        id="rail-tab-wallpaper"
                        class="rail-tab"
                        aria-selected={railTab === 'wallpaper'}
                        tabindex={railTab === 'wallpaper' ? 0 : -1}
                        onclick={() => (railTab = 'wallpaper')}
                        onkeydown={handleRailTabKeydown}
                    >
                        <ImagePlus size={14} aria-hidden="true" />
                        {t('tabs.wallpaper')}
                    </button>
                    <button
                        bind:this={tabCustomEl}
                        type="button"
                        role="tab"
                        id="rail-tab-custom"
                        class="rail-tab"
                        aria-selected={railTab === 'custom'}
                        tabindex={railTab === 'custom' ? 0 : -1}
                        onclick={() => (railTab = 'custom')}
                        onkeydown={handleRailTabKeydown}
                    >
                        <SlidersHorizontal size={14} aria-hidden="true" />
                        {t('tabs.custom')}
                    </button>
                </div>

                <div role="tabpanel" aria-labelledby="rail-tab-theme" hidden={railTab !== 'theme'}>
                    <div class="preset-section">
                        <div class="preset-head">
                            <span class="preset-label">{t('presets.title')}</span>
                            <div class="preset-head-actions">
                                <div class="segmented preset-filter" role="group" aria-label={t('presets.filterAria')}>
                                    <button
                                        type="button"
                                        class="segmented-btn"
                                        aria-pressed={presetFilter === 'all'}
                                        onclick={() => (presetFilter = 'all')}
                                    >
                                        {t('presets.all')}
                                    </button>
                                    <button
                                        type="button"
                                        class="segmented-btn"
                                        aria-pressed={presetFilter === 'dark'}
                                        onclick={() => (presetFilter = 'dark')}
                                    >
                                        {t('mode.dark')}
                                    </button>
                                    <button
                                        type="button"
                                        class="segmented-btn"
                                        aria-pressed={presetFilter === 'light'}
                                        onclick={() => (presetFilter = 'light')}
                                    >
                                        {t('mode.light')}
                                    </button>
                                </div>
                                <button
                                    type="button"
                                    class="btn btn-icon btn-sm"
                                    onclick={handleSavePreset}
                                    aria-label={t('presets.saveAria')}
                                    title={t('presets.saveTitle')}
                                >
                                    <Save size={13} />
                                </button>
                                {#if isCustomPresetActive}
                                    <button
                                        type="button"
                                        class="btn btn-icon btn-sm btn-danger"
                                        onclick={handleDeleteCustomPreset}
                                        aria-label={t('presets.deleteAria')}
                                        title={t('presets.deleteTitle')}
                                    >
                                        <Trash2 size={13} />
                                    </button>
                                {/if}
                            </div>
                        </div>

                        <div class="preset-grid" role="group" aria-label={t('presets.listAria')}>
                            {#each visiblePresets as p (p.id)}
                                <button
                                    type="button"
                                    class="preset-card"
                                    aria-pressed={activePresetId === p.id && !activeSeedHex}
                                    title={presetDescription(p)}
                                    onclick={() => handleSelectPreset(p.id)}
                                >
                                    <svg class="preset-orb" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
                                        <clipPath id={`preset-clip-${p.id.replace(/[^a-zA-Z0-9_-]/g, '')}`}>
                                            <circle cx="12" cy="12" r="11" />
                                        </clipPath>
                                        <g clip-path={`url(#preset-clip-${p.id.replace(/[^a-zA-Z0-9_-]/g, '')})`}>
                                            <rect x="0" y="0" width="24" height="12" fill={p.palette.headerBg ?? p.palette.bgSurface} />
                                            <rect x="0" y="12" width="12" height="12" fill={p.palette.outBubble} />
                                            <rect x="12" y="12" width="12" height="12" fill={p.palette.accent} />
                                        </g>
                                        <circle cx="12" cy="12" r="11" fill="none" stroke="rgba(128,128,128,0.32)" stroke-width="1" />
                                    </svg>
                                    <span class="preset-card-name">{p.name}</span>
                                    <span class="preset-mode-icon" aria-hidden="true">
                                        {#if p.mode === 'dark'}
                                            <Moon size={11} />
                                        {:else}
                                            <Sun size={11} />
                                        {/if}
                                    </span>
                                </button>
                            {/each}
                        </div>
                    </div>

                    <DynamicColorPicker
                        embedded={true}
                        {mode}
                        {wallpaperSeeds}
                        {activeOptionId}
                        {activeSeedHex}
                        {activeVariant}
                        {activeContrast}
                        {activeChromeStyle}
                        palettePrefs={{
                            wallpaperBrightness: palette.wallpaperBrightness,
                            wallpaperWashColor: palette.wallpaperWashColor,
                            wallpaperWashAlpha: palette.wallpaperWashAlpha,
                            harmonizeAvatars: palette.harmonizeAvatars,
                            alignDesktopSurfaces: palette.alignDesktopSurfaces,
                        }}
                        onApplyOption={handleApplyMaterialOption}
                        onChangeVariant={handleChangeMaterialVariant}
                        onChangeContrast={handleChangeMaterialContrast}
                        onChangeChromeStyle={handleChangeChromeStyle}
                        onApplyCustomSeed={handleApplyCustomSeed}
                    />
                </div>

                <div role="tabpanel" aria-labelledby="rail-tab-wallpaper" hidden={railTab !== 'wallpaper'}>
                    <WallpaperPanel
                        embedded={true}
                        wallpaperUrl={wallpaperDataUrl}
                        wallpaperLabel={customWallpaperName ?? t('wallpaper.defaultLabel')}
                        wallpaperSizeKb={wallpaperBytes.length / 1024}
                        hasCustomWallpaper={Boolean(customWallpaperName)}
                        {palette}
                        onUploadWallpaper={handleUploadWallpaper}
                        onResetWallpaper={handleResetWallpaper}
                        onUpdatePalette={handleUpdatePalette}
                        onGoToThemeTab={() => (railTab = 'theme')}
                    />
                </div>

                <div role="tabpanel" aria-labelledby="rail-tab-custom" hidden={railTab !== 'custom'}>
                    <PaletteEditor
                        embedded={true}
                        {palette}
                        {overrideCount}
                        onUpdatePalette={handleUpdatePalette}
                        onOpenInspector={() => (inspectorOpen = true)}
                    />
                </div>
            </div>
        </aside>

        <div class="right-stage">
            <TelegramPreview
                {androidKeys}
                desktopKeys={desktopBuild.keysMap}
                wallpaperUrl={wallpaperDataUrl}
                {previewMode}
                {previewState}
                onPreviewModeChange={(m) => (previewMode = m)}
                onPreviewStateChange={(s) => (previewState = s)}
            />

            <AuditPanel
                {androidAudit}
                {desktopAudit}
                {androidKeys}
                desktopKeys={desktopBuild.keysMap}
                schemaMeta={schema.meta}
                {syncingSchema}
                {serverStatus}
                {verifyingServer}
                onAutoFixContrast={handleAutoFix}
                onVerifyServer={handleVerifyServer}
                onSyncSchema={handleSyncSchema}
            />
        </div>
    </main>

    <footer class="studio-footer">
        {t('footer.tagline')}
        <a href={`${basePath}/llms.txt`} class="footer-link">{t('footer.agentGuide')}</a>
        <span class="visually-hidden">({laravelVersion})</span>
    </footer>

    <KeyInspectorDialog
        open={inspectorOpen}
        {androidKeys}
        desktopKeys={desktopBuild.keysMap}
        {androidOverrides}
        {desktopOverrides}
        onClose={() => (inspectorOpen = false)}
        onSetOverride={handleSetOverride}
        onClearOverride={handleClearOverride}
        onClearAllOverrides={handleClearAllOverrides}
    />

    <SendTelegramDialog
        open={sendDialogOpen}
        botStatus={telegramBot}
        {themeName}
        {defaultCaption}
        {basePath}
        onClose={() => (sendDialogOpen = false)}
        onBuildAndroid={buildAndroidArtifact}
        onBuildDesktop={buildDesktopArtifact}
        onNotify={showToast}
    />

    {#if toast}
        <div role="status" aria-live="polite" class="toast-banner">
            {#if toast.kind === 'ok'}
                <span style="color:var(--ok);display:inline-flex;flex-shrink:0;">
                    <CheckCircle2 size={16} aria-hidden="true" />
                </span>
            {:else}
                <span style="color:var(--brand);display:inline-flex;flex-shrink:0;">
                    <Info size={16} aria-hidden="true" />
                </span>
            {/if}
            <span>{toast.text}</span>
        </div>
    {/if}
</div>
