<script lang="ts">
    import { RotateCcw, Search, X } from 'lucide-svelte';
    import { argbToCss, rgbaToCss } from '../engine/color';
    import type { Platform } from '../engine/types';

    let {
        open,
        androidKeys,
        desktopKeys,
        androidOverrides,
        desktopOverrides,
        onClose,
        onSetOverride,
        onClearOverride,
        onClearAllOverrides,
    }: {
        open: boolean;
        androidKeys: Record<string, string>;
        desktopKeys: Record<string, string>;
        androidOverrides: Record<string, string>;
        desktopOverrides: Record<string, string>;
        onClose: () => void;
        onSetOverride: (platform: Platform, key: string, value: string) => void;
        onClearOverride: (platform: Platform, key: string) => void;
        onClearAllOverrides: (platform: Platform) => void;
    } = $props();

    let dialogEl: HTMLDialogElement | undefined = $state();
    let platform = $state<Platform>('android');
    let query = $state('');
    let onlyOverridden = $state(false);

    $effect(() => {
        if (!dialogEl) return;
        if (open && !dialogEl.open) {
            dialogEl.showModal();
        } else if (!open && dialogEl.open) {
            dialogEl.close();
        }
    });

    const keys = $derived(platform === 'android' ? androidKeys : desktopKeys);
    const overrides = $derived(platform === 'android' ? androidOverrides : desktopOverrides);
    const totalCount = $derived(Object.keys(keys).length);
    const overrideCount = $derived(Object.keys(overrides).length);

    const filteredKeys = $derived.by(() => {
        const q = query.trim().toLowerCase();
        return Object.entries(keys)
            .filter(([k, v]) => {
                if (onlyOverridden && !(k in overrides)) return false;
                if (!q) return true;
                return k.toLowerCase().includes(q) || v.toLowerCase().includes(q);
            })
            .slice(0, 200);
    });

    function toCss(v: string) {
        return platform === 'android' ? argbToCss(v) : rgbaToCss(v);
    }

    function handleBackdropPointer(e: PointerEvent) {
        if (!dialogEl || 'closedBy' in HTMLDialogElement.prototype) return;
        const r = dialogEl.getBoundingClientRect();
        const outside = e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
        if (outside) dialogEl.close();
    }
</script>

<!-- svelte-ignore a11y_autofocus -->
<dialog
    bind:this={dialogEl}
    aria-labelledby="inspector-title"
    closedby="any"
    onpointerup={handleBackdropPointer}
    onclose={() => {
        if (dialogEl) dialogEl.returnValue = '';
        onClose();
    }}
>
    <div class="dialog-head">
        <div>
            <h1 id="inspector-title">Inspeksi &amp; Override Kunci Tema</h1>
            <div style="font-size:0.74rem;color:var(--text-muted);">
                {platform === 'android'
                    ? 'Format alpha Android: #AARRGGBB (atau "0" untuk mematikan gradasi)'
                    : 'Format alpha Desktop: #RRGGBBAA'}
            </div>
        </div>
        <button
            type="button"
            class="btn btn-icon"
            onclick={() => dialogEl?.close()}
            aria-label="Tutup dialog inspeksi kunci"
            autofocus
        >
            <X size={16} />
        </button>
    </div>

    <div class="dialog-body">
        <div class="dialog-toolbar">
            <div class="segmented" role="group" aria-label="Pilih platform kunci">
                <button
                    type="button"
                    class="segmented-btn"
                    aria-pressed={platform === 'android'}
                    onclick={() => (platform = 'android')}
                >
                    Android ({Object.keys(androidKeys).length})
                </button>
                <button
                    type="button"
                    class="segmented-btn"
                    aria-pressed={platform === 'desktop'}
                    onclick={() => (platform = 'desktop')}
                >
                    Desktop ({Object.keys(desktopKeys).length})
                </button>
            </div>

            <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;">
                <div style="position:relative;display:flex;align-items:center;">
                    <span
                        aria-hidden="true"
                        style="position:absolute;left:9px;color:var(--text-muted);pointer-events:none;display:inline-flex;"
                    >
                        <Search size={13} />
                    </span>
                    <label for="key-search-input" class="visually-hidden">Cari nama atau warna kunci</label>
                    <input
                        id="key-search-input"
                        type="search"
                        class="input-text"
                        style="padding-left:28px;width:220px;"
                        bind:value={query}
                        placeholder="Cari kunci atau hex..."
                    />
                </div>

                <label class="toggle-row" for="filter-override">
                    <input id="filter-override" type="checkbox" bind:checked={onlyOverridden} />
                    <span>Hanya override ({overrideCount})</span>
                </label>

                {#if overrideCount > 0}
                    <button
                        type="button"
                        class="btn btn-sm btn-danger"
                        onclick={() => onClearAllOverrides(platform)}
                    >
                        <RotateCcw size={12} aria-hidden="true" />
                        Reset Semua
                    </button>
                {/if}
            </div>
        </div>

        <p class="panel-desc">
            Menampilkan {filteredKeys.length} dari {totalCount} kunci (dibatasi 200 hasil teratas agar tetap cepat).
        </p>

        <div class="key-list">
            {#each filteredKeys as [key, value] (key)}
                <div class="key-row">
                    <span class="key-name" title={key}>
                        {key}
                        {#if key in overrides}
                            <span style="color:var(--brand);margin-left:6px;font-size:0.65rem;">●</span>
                        {/if}
                    </span>
                    <span
                        class="swatch-chip"
                        style="width:26px;height:24px;"
                        style:background-color={value.startsWith('#') ? toCss(value) : 'transparent'}
                        aria-hidden="true"
                    ></span>
                    <input
                        type="text"
                        aria-label={`Nilai kunci ${key}`}
                        class="color-hex"
                        style="width:100%;"
                        value={value}
                        oninput={(e) => onSetOverride(platform, key, (e.currentTarget as HTMLInputElement).value)}
                    />
                    {#if key in overrides}
                        <button
                            type="button"
                            class="btn btn-sm"
                            onclick={() => onClearOverride(platform, key)}
                            aria-label={`Reset override ${key}`}
                        >
                            <RotateCcw size={12} />
                        </button>
                    {:else}
                        <span style="width:34px;"></span>
                    {/if}
                </div>
            {/each}
        </div>
    </div>
</dialog>
