<script lang="ts">
    import {
        AlertTriangle,
        CheckCircle2,
        ChevronDown,
        ChevronUp,
        Layers,
        RefreshCw,
        Server,
        ShieldCheck,
        Wand2,
        XCircle,
    } from 'lucide-svelte';
    import { argbToCss, rgbaToCss } from '../engine/color';
    import { buildKeyFamilyGroups } from '../engine/keyFamilies';
    import type { AndroidAuditReport, DesktopAuditReport, Platform, SchemaMeta } from '../engine/types';

    let {
        androidAudit,
        desktopAudit,
        androidKeys,
        desktopKeys,
        schemaMeta,
        syncingSchema,
        serverStatus,
        verifyingServer,
        onAutoFixContrast,
        onVerifyServer,
        onSyncSchema,
    }: {
        androidAudit: AndroidAuditReport;
        desktopAudit: DesktopAuditReport;
        androidKeys: Record<string, string>;
        desktopKeys: Record<string, string>;
        schemaMeta: SchemaMeta;
        syncingSchema: boolean;
        serverStatus: string | null;
        verifyingServer: boolean;
        onAutoFixContrast: () => void;
        onVerifyServer: (platform: Platform) => void;
        onSyncSchema: () => void;
    } = $props();

    type AuditTab = 'contrast' | 'pitfalls' | 'surfaces' | 'families';

    let expanded = $state(false);
    let platform = $state<Platform>('android');
    let tab = $state<AuditTab>('contrast');

    const totalAdded = $derived(schemaMeta.androidAdded.length + schemaMeta.desktopAdded.length);
    const totalRemoved = $derived(schemaMeta.androidRemoved.length + schemaMeta.desktopRemoved.length);

    const activeChecks = $derived(
        platform === 'android' ? androidAudit.contrastChecks : desktopAudit.contrastChecks,
    );
    const activePitfalls = $derived(
        platform === 'android' ? androidAudit.pitfalls : desktopAudit.pitfalls,
    );
    const totalFailed = $derived(androidAudit.contrastFailed + desktopAudit.contrastFailed);

    const familyGroups = $derived(
        platform === 'android'
            ? buildKeyFamilyGroups(androidKeys, 'android', schemaMeta.androidAdded)
            : buildKeyFamilyGroups(desktopKeys, 'desktop', schemaMeta.desktopAdded),
    );

    function toCss(val: string) {
        return platform === 'android' ? argbToCss(val) : rgbaToCss(val);
    }
</script>

<section class="panel audit-panel" aria-labelledby="audit-heading">
    <div class={['audit-summary', !expanded && 'collapsed']}>
        <h2 id="audit-heading" class="panel-title">
            <ShieldCheck size={16} aria-hidden="true" />
            Kualitas &amp; Audit
        </h2>

        <div class="score-pills">
            <span class={['pill', 'tabular', androidAudit.allOk ? 'pill-ok' : 'pill-fail']}>
                {#if androidAudit.allOk}
                    <CheckCircle2 size={12} aria-hidden="true" />
                {:else}
                    <XCircle size={12} aria-hidden="true" />
                {/if}
                Android {androidAudit.contrastPassed}/{androidAudit.contrastChecks.length}
            </span>
            <span class={['pill', 'tabular', desktopAudit.allOk ? 'pill-ok' : 'pill-fail']}>
                {#if desktopAudit.allOk}
                    <CheckCircle2 size={12} aria-hidden="true" />
                {:else}
                    <XCircle size={12} aria-hidden="true" />
                {/if}
                Desktop {desktopAudit.contrastPassed}/{desktopAudit.contrastChecks.length}
            </span>
            {#if totalFailed > 0}
                <button type="button" class="btn btn-sm btn-primary" onclick={onAutoFixContrast}>
                    <Wand2 size={12} aria-hidden="true" />
                    Perbaiki Kontras
                </button>
            {/if}
            <button
                type="button"
                class="btn btn-sm"
                aria-expanded={expanded}
                onclick={() => (expanded = !expanded)}
            >
                {expanded ? 'Sembunyikan' : 'Detail'}
                {#if expanded}
                    <ChevronUp size={13} aria-hidden="true" />
                {:else}
                    <ChevronDown size={13} aria-hidden="true" />
                {/if}
            </button>
        </div>
    </div>

    {#if expanded}
        <div class="audit-schema-row">
            <div class="schema-info">
                <span>
                    Skema resmi: <strong>DrKLO/Telegram</strong> (<span class="tabular">{schemaMeta.androidCount}</span>)
                    &amp; <strong>tdesktop</strong> (<span class="tabular">{schemaMeta.desktopCount}</span>)
                </span>
                <span class="pill pill-ok">
                    {schemaMeta.source === 'upstream'
                        ? 'Upstream live'
                        : schemaMeta.source === 'cache'
                            ? 'Cache disk'
                            : 'Snapshot terbaru'}
                </span>
                {#if totalAdded > 0 || totalRemoved > 0}
                    <span class="pill pill-warn tabular">+{totalAdded} / -{totalRemoved}</span>
                {/if}
            </div>
            <div style="display:flex;gap:6px;flex-wrap:wrap;">
                <button
                    type="button"
                    class="btn btn-sm"
                    disabled={verifyingServer}
                    onclick={() => onVerifyServer(platform)}
                >
                    <Server size={12} aria-hidden="true" />
                    {verifyingServer ? 'Memeriksa...' : 'Audit Go API'}
                </button>
                <button type="button" class="btn btn-sm" disabled={syncingSchema} onclick={onSyncSchema}>
                    <span class={syncingSchema ? 'spin' : ''} style="display:inline-flex;">
                        <RefreshCw size={12} aria-hidden="true" />
                    </span>
                    {syncingSchema ? 'Menyinkronkan...' : 'Sinkronkan Skema'}
                </button>
            </div>
        </div>

        {#if serverStatus}
            <p class="panel-desc" style="color:var(--ok);font-weight:600;">{serverStatus}</p>
        {/if}

        <div class="preview-toolbar" style="margin-bottom:10px;">
        <div class="segmented" role="group" aria-label="Pilih platform laporan">
            <button
                type="button"
                class="segmented-btn tabular"
                aria-pressed={platform === 'android'}
                onclick={() => {
                    platform = 'android';
                    if (tab === 'surfaces') tab = 'contrast';
                }}
            >
                Android ({androidAudit.totalKeys}/{androidAudit.expectedKeys})
            </button>
            <button
                type="button"
                class="segmented-btn tabular"
                aria-pressed={platform === 'desktop'}
                onclick={() => (platform = 'desktop')}
            >
                Desktop ({desktopAudit.totalKeys}/{desktopAudit.expectedKeys})
            </button>
        </div>

        <div class="segmented" role="tablist" aria-label="Bagian laporan">
            <button
                type="button"
                role="tab"
                aria-selected={tab === 'contrast'}
                class="segmented-btn"
                onclick={() => (tab = 'contrast')}
            >
                Kontras WCAG
            </button>
            <button
                type="button"
                role="tab"
                aria-selected={tab === 'pitfalls'}
                class="segmented-btn"
                onclick={() => (tab = 'pitfalls')}
            >
                Cek Aturan
            </button>
            {#if platform === 'desktop'}
                <button
                    type="button"
                    role="tab"
                    aria-selected={tab === 'surfaces'}
                    class="segmented-btn"
                    onclick={() => (tab = 'surfaces')}
                >
                    Rasio Permukaan
                </button>
            {/if}
            <button
                type="button"
                role="tab"
                aria-selected={tab === 'families'}
                class="segmented-btn"
                onclick={() => (tab = 'families')}
            >
                <Layers size={12} aria-hidden="true" />
                Kunci Baru / Prefix
            </button>
        </div>
    </div>

    {#if tab === 'contrast'}
        <div class="audit-table-wrap">
            <table class="audit-table">
                <thead>
                    <tr>
                        <th scope="col">Pasangan</th>
                        <th scope="col">Contoh</th>
                        <th scope="col">Kunci (fg / bg)</th>
                        <th scope="col">Rasio</th>
                        <th scope="col">Status</th>
                    </tr>
                </thead>
                <tbody>
                    {#each activeChecks as row (row.id)}
                        <tr>
                            <td>{row.label}</td>
                            <td>
                                <span
                                    class="pair-swatch"
                                    style:color={toCss(row.fgHex)}
                                    style:background-color={toCss(row.bgHex)}
                                >
                                    Aa
                                </span>
                            </td>
                            <td style="font-family:ui-monospace,monospace;font-size:0.67rem;color:var(--text-muted);">
                                {row.fgKey} / {row.bgKey}
                            </td>
                            <td class="tabular" style="font-family:ui-monospace,monospace;font-weight:700;">
                                {row.ratio.toFixed(2)}:1
                            </td>
                            <td>
                                <span class={['pill', row.pass ? 'pill-ok' : 'pill-fail']}>
                                    {#if row.pass}
                                        <CheckCircle2 size={11} aria-hidden="true" />
                                        Lolos
                                    {:else}
                                        <XCircle size={11} aria-hidden="true" />
                                        Kurang
                                    {/if}
                                </span>
                            </td>
                        </tr>
                    {/each}
                </tbody>
            </table>
        </div>
    {/if}

    {#if tab === 'pitfalls'}
        <ul class="pitfall-list">
            {#each activePitfalls as pf (pf.id)}
                <li class="pitfall-item">
                    <div style="margin-top:1px;flex-shrink:0;">
                        {#if pf.status === 'ok'}
                            <span style="color:var(--ok);display:inline-flex;">
                                <CheckCircle2 size={16} aria-hidden="true" />
                            </span>
                        {:else if pf.status === 'warn'}
                            <span style="color:var(--warn);display:inline-flex;">
                                <AlertTriangle size={16} aria-hidden="true" />
                            </span>
                        {:else}
                            <span style="color:var(--fail);display:inline-flex;">
                                <XCircle size={16} aria-hidden="true" />
                            </span>
                        {/if}
                    </div>
                    <div>
                        <strong>
                            {pf.label}
                            <span style="font-weight:500;font-size:0.7rem;">
                                ({pf.status === 'ok' ? 'Aman' : pf.status === 'warn' ? 'Peringatan' : 'Gagal'})
                            </span>
                        </strong>
                        <span>{pf.detail}</span>
                    </div>
                </li>
            {/each}
        </ul>
    {/if}

    {#if tab === 'surfaces' && platform === 'desktop'}
        <div class="audit-table-wrap">
            <table class="audit-table">
                <thead>
                    <tr>
                        <th scope="col">Permukaan</th>
                        <th scope="col">Kunci</th>
                        <th scope="col">Rasio Tema</th>
                        <th scope="col">Rasio Resmi</th>
                        <th scope="col">Catatan</th>
                    </tr>
                </thead>
                <tbody>
                    {#each desktopAudit.surfaceRatios as sr (sr.key)}
                        <tr>
                            <td>{sr.label}</td>
                            <td style="font-family:ui-monospace,monospace;font-size:0.68rem;color:var(--text-muted);">
                                {sr.key}
                            </td>
                            <td class="tabular" style="font-family:ui-monospace,monospace;">
                                {sr.themeRatio !== null ? `${sr.themeRatio.toFixed(2)}x` : '-'}
                            </td>
                            <td class="tabular" style="font-family:ui-monospace,monospace;">
                                {sr.officialRatio !== null ? `${sr.officialRatio.toFixed(2)}x` : '-'}
                            </td>
                            <td>
                                {#if sr.status === 'aligned'}
                                    <span class="pill pill-ok">
                                        <CheckCircle2 size={11} aria-hidden="true" />
                                        Selaras
                                    </span>
                                {:else if sr.status === 'accent'}
                                    <span class="pill pill-ok">Aksen</span>
                                {:else if sr.status === 'wider'}
                                    <span class="pill pill-warn">
                                        <AlertTriangle size={11} aria-hidden="true" />
                                        Lebih besar
                                    </span>
                                {:else if sr.status === 'tighter'}
                                    <span class="pill pill-warn">
                                        <AlertTriangle size={11} aria-hidden="true" />
                                        Lebih kecil
                                    </span>
                                {:else}
                                    <span class="pill pill-fail">Tidak ada</span>
                                {/if}
                            </td>
                        </tr>
                    {/each}
                </tbody>
            </table>
        </div>
    {/if}

    {#if tab === 'families'}
        <p class="panel-desc">
            {#if (platform === 'android' ? schemaMeta.androidAdded.length : schemaMeta.desktopAdded.length) > 0}
                Menampilkan pengelompokan otomatis untuk kunci <strong>baru</strong> dari upstream resmi Telegram.
            {:else}
                Tidak ada diff kunci baru sejak snapshot terakhir — menampilkan auto-preview keluarga kunci
                modern (mis. <code>chat_compact_*</code>, <code>wallet_*</code>, <code>sideBar*</code>, <code>botKb*</code>).
            {/if}
        </p>
        <div class="family-grid">
            {#each familyGroups as group (group.prefix)}
                <div class="family-card">
                    <div
                        class="family-preview"
                        style:background-color={group.sampleBg}
                        style:color={group.sampleFg}
                    >
                        <div>
                            <div style="font-family:ui-monospace,monospace;font-weight:700;font-size:0.78rem;">
                                {group.prefix}
                            </div>
                            <div style="font-size:0.68rem;opacity:0.85;">{group.count} kunci</div>
                        </div>
                        <span
                            class="pill tabular"
                            style:background-color={group.sampleAccent}
                            style="color:#ffffff;"
                        >
                            {group.contrastRatio.toFixed(1)}:1
                        </span>
                    </div>
                    <div class="family-keys">
                        {#each group.keys as item (item.key)}
                            <span class="family-chip" title={`${item.key} = ${item.value}`}>
                                <span
                                    class="family-dot"
                                    style:background-color={item.value.startsWith('#') ? toCss(item.value) : 'transparent'}
                                ></span>
                                {item.key.replace(/^chat_compact_/, '').replace(/^wallet_/, '')}
                            </span>
                        {/each}
                    </div>
                </div>
                {/each}
            </div>
        {/if}
    {/if}
</section>
