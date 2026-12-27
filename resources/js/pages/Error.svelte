<script lang="ts">
    import { t } from '../i18n/index.svelte';

    let { status = 500, message }: { status?: number; message?: string } = $props();
</script>

<svelte:head>
    <title>{t('error.title', { status })}</title>
</svelte:head>

<main class="app-shell" style="display:grid;place-items:center;padding:32px;">
    <section class="panel" style="max-width:460px;text-align:center;">
        <h1 style="font-size:2rem;margin:0 0 8px;">{status}</h1>
        <p class="panel-desc" style="font-size:0.9rem;">{message ?? t('error.defaultMessage')}</p>
        <a href="./" class="btn btn-primary" style="text-decoration:none;margin-top:8px;">
            {t('error.backToStudio')}
        </a>
    </section>
</main>
