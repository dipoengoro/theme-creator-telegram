<script lang="ts">
    let { status = 500, message = 'Terjadi kesalahan.' }: { status?: number; message?: string } = $props();
</script>

<svelte:head>
    <title>Error {status} — TeleTheme Studio</title>
</svelte:head>

<main class="app-shell" style="display:grid;place-items:center;padding:32px;">
    <section class="panel" style="max-width:460px;text-align:center;">
        <h1 style="font-size:2rem;margin:0 0 8px;">{status}</h1>
        <p class="panel-desc" style="font-size:0.9rem;">{message}</p>
        <a href="./" class="btn btn-primary" style="text-decoration:none;margin-top:8px;">
            Kembali ke Studio
        </a>
    </section>
</main>
