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
    import { t } from '../i18n/index.svelte';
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
            {t('audit.title')}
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
                    {t('audit.fixContrast')}
                </button>
            {/if}
            <button
                type="button"
                class="btn btn-sm"
                aria-expanded={expanded}
                onclick={() => (expanded = !expanded)}
            >
                {expanded ? t('audit.hide') : t('audit.details')}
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
                    {t('audit.officialSchema')} <strong>DrKLO/Telegram</strong> (<span class="tabular">{schemaMeta.androidCount}</span>)
                    &amp; <strong>tdesktop</strong> (<span class="tabular">{schemaMeta.desktopCount}</span>)
                </span>
                <span class="pill pill-ok">
                    {schemaMeta.source === 'upstream'
                        ? t('audit.sourceUpstream')
                        : schemaMeta.source === 'cache'
                            ? t('audit.sourceCache')
                            : t('audit.sourceSnapshot')}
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
                    {verifyingServer ? t('audit.checking') : t('audit.checkGoApi')}
                </button>
                <button type="button" class="btn btn-sm" disabled={syncingSchema} onclick={onSyncSchema}>
                    <span class={syncingSchema ? 'spin' : ''} style="display:inline-flex;">
                        <RefreshCw size={12} aria-hidden="true" />
                    </span>
                    {syncingSchema ? t('audit.syncing') : t('audit.syncSchema')}
                </button>
            </div>
        </div>

        {#if serverStatus}
            <p class="panel-desc" style="color:var(--ok);font-weight:600;">{serverStatus}</p>
        {/if}

        <div class="preview-toolbar" style="margin-bottom:10px;">
        <div class="segmented" role="group" aria-label={t('audit.platformAria')}>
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

        <div class="segmented" role="tablist" aria-label={t('audit.tabsAria')}>
            <button
                type="button"
                role="tab"
                aria-selected={tab === 'contrast'}
                class="segmented-btn"
                onclick={() => (tab = 'contrast')}
            >
                {t('audit.tabContrast')}
            </button>
            <button
                type="button"
                role="tab"
                aria-selected={tab === 'pitfalls'}
                class="segmented-btn"
                onclick={() => (tab = 'pitfalls')}
            >
                {t('audit.tabPitfalls')}
            </button>
            {#if platform === 'desktop'}
                <button
                    type="button"
                    role="tab"
                    aria-selected={tab === 'surfaces'}
                    class="segmented-btn"
                    onclick={() => (tab = 'surfaces')}
                >
                    {t('audit.tabSurfaces')}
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
                {t('audit.tabFamilies')}
            </button>
        </div>
    </div>

    {#if tab === 'contrast'}
        <div class="audit-table-wrap">
            <table class="audit-table">
                <thead>
                    <tr>
                        <th scope="col">{t('audit.colPair')}</th>
                        <th scope="col">{t('audit.colSample')}</th>
                        <th scope="col">{t('audit.colKeys')}</th>
                        <th scope="col">{t('audit.colRatio')}</th>
                        <th scope="col">{t('audit.colStatus')}</th>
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
                                        {t('audit.pass')}
                                    {:else}
                                        <XCircle size={11} aria-hidden="true" />
                                        {t('audit.fail')}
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
                                ({pf.status === 'ok' ? t('audit.statusOk') : pf.status === 'warn' ? t('audit.statusWarn') : t('audit.statusFail')})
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
                        <th scope="col">{t('audit.colSurface')}</th>
                        <th scope="col">{t('audit.colKey')}</th>
                        <th scope="col">{t('audit.colThemeRatio')}</th>
                        <th scope="col">{t('audit.colOfficialRatio')}</th>
                        <th scope="col">{t('audit.colNotes')}</th>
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
                                        {t('audit.aligned')}
                                    </span>
                                {:else if sr.status === 'accent'}
                                    <span class="pill pill-ok">{t('audit.accent')}</span>
                                {:else if sr.status === 'wider'}
                                    <span class="pill pill-warn">
                                        <AlertTriangle size={11} aria-hidden="true" />
                                        {t('audit.wider')}
                                    </span>
                                {:else if sr.status === 'tighter'}
                                    <span class="pill pill-warn">
                                        <AlertTriangle size={11} aria-hidden="true" />
                                        {t('audit.tighter')}
                                    </span>
                                {:else}
                                    <span class="pill pill-fail">{t('audit.missing')}</span>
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
                {t('audit.familiesNew')}
            {:else}
                {t('audit.familiesFallback')}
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
                            <div style="font-size:0.68rem;opacity:0.85;">{t('audit.keysCount', { count: group.count })}</div>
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
