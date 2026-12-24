<script lang="ts">
    import {
        CheckCircle2,
        ExternalLink,
        Link2,
        RefreshCw,
        Send,
        Settings,
        Unlink,
        X,
        XCircle,
    } from 'lucide-svelte';
    import type { TelegramBotStatus } from '../engine/types';

    interface SavedSession {
        token: string;
        label: string;
    }

    let {
        open,
        botStatus,
        themeName,
        defaultCaption,
        basePath,
        onClose,
        onBuildAndroid,
        onBuildDesktop,
        onNotify,
    }: {
        open: boolean;
        botStatus: TelegramBotStatus;
        themeName: string;
        defaultCaption: string;
        basePath: string;
        onClose: () => void;
        onBuildAndroid: () => { filename: string; bytes: Uint8Array };
        onBuildDesktop: () => { filename: string; bytes: Uint8Array };
        onNotify: (msg: string, kind?: 'ok' | 'info') => void;
    } = $props();

    const SESSION_STORAGE_KEY = 'teletheme_tg_session_v1';

    let dialogEl: HTMLDialogElement | undefined = $state();
    let sendAndroid = $state(true);
    let sendDesktop = $state(true);
    let caption = $state('');
    let sending = $state(false);
    let errorMsg = $state<string | null>(null);
    let sentResults = $state<
        Array<{ filename: string; recipientLabel?: string; messageId: number; fileSize: number }>
    >([]);
    let sentFailures = $state<Array<{ filename: string; recipientLabel: string; error: string }>>([]);

    let savedSession = $state<SavedSession | null>(null);
    let connectState = $state<'idle' | 'loading' | 'waiting' | 'expired' | 'error'>('idle');
    let connectCode = $state('');
    let connectBotUsername = $state('');
    let deepLink = $state('');
    let connectError = $state<string | null>(null);
    let pollTimer: number | undefined;
    let pollingBusy = false;

    function loadSavedSession(): SavedSession | null {
        if (typeof localStorage === 'undefined') return null;
        try {
            const raw = localStorage.getItem(SESSION_STORAGE_KEY);
            if (!raw) return null;
            const parsed = JSON.parse(raw);
            if (typeof parsed?.token === 'string' && parsed.token.includes('.')) {
                return {
                    token: parsed.token,
                    label: String(parsed.label || 'Akun Telegram'),
                };
            }
        } catch {
            // ignore storage errors
        }
        return null;
    }

    function persistSession(session: SavedSession | null) {
        savedSession = session;
        if (typeof localStorage === 'undefined') return;
        try {
            if (session) localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
            else localStorage.removeItem(SESSION_STORAGE_KEY);
        } catch {
            // ignore storage errors
        }
    }

    function stopPolling() {
        if (pollTimer !== undefined) {
            window.clearInterval(pollTimer);
            pollTimer = undefined;
        }
        pollingBusy = false;
    }

    async function pollConnectStatus() {
        if (!connectCode || connectState !== 'waiting' || pollingBusy) return;
        pollingBusy = true;
        try {
            const res = await fetch(
                `${basePath}/api/telegram/connect/status?code=${encodeURIComponent(connectCode)}`,
            );
            const data = await res.json();
            if (!res.ok) {
                stopPolling();
                connectState = 'error';
                connectError = data?.error || `Gagal memeriksa status koneksi (HTTP ${res.status}).`;
                return;
            }
            if (data?.status === 'connected' && data?.session) {
                stopPolling();
                const session: SavedSession = {
                    token: String(data.session),
                    label: String(data.label || 'Akun Telegram'),
                };
                persistSession(session);
                connectState = 'idle';
                connectCode = '';
                deepLink = '';
                onNotify(`Telegram terhubung sebagai ${session.label}.`);
            } else if (data?.status === 'expired') {
                stopPolling();
                connectState = 'expired';
                connectError = 'Tautan penghubung sudah kedaluwarsa. Buat tautan baru untuk melanjutkan.';
            }
        } catch {
            // Keep polling on transient network blip
        } finally {
            pollingBusy = false;
        }
    }

    async function startConnect() {
        stopPolling();
        connectState = 'loading';
        connectError = null;
        connectCode = '';
        deepLink = '';
        try {
            const res = await fetch(`${basePath}/api/telegram/connect`, { method: 'POST' });
            const data = await res.json();
            if (!res.ok) {
                connectState = 'error';
                connectError = data?.error || `Gagal membuat tautan bot (HTTP ${res.status}).`;
                return;
            }
            connectCode = String(data.code || '');
            connectBotUsername = String(data.botUsername || botStatus.botUsername || '');
            deepLink = String(data.deepLink || '');
            connectState = 'waiting';
            pollTimer = window.setInterval(() => {
                void pollConnectStatus();
            }, 2000);
        } catch {
            connectState = 'error';
            connectError = 'Tidak dapat menghubungi server untuk membuat tautan Telegram.';
        }
    }

    function handleDisconnect() {
        stopPolling();
        persistSession(null);
        sentResults = [];
        sentFailures = [];
        errorMsg = null;
        if (open && botStatus.configured) {
            void startConnect();
        }
    }

    $effect(() => {
        if (!dialogEl) return;
        if (open && !dialogEl.open) {
            caption = defaultCaption;
            errorMsg = null;
            sentResults = [];
            sentFailures = [];
            const existing = loadSavedSession();
            savedSession = existing;
            dialogEl.showModal();
            if (botStatus.configured && !existing) {
                void startConnect();
            }
        } else if (!open && dialogEl.open) {
            stopPolling();
            dialogEl.close();
        }
        return () => {
            stopPolling();
        };
    });

    function handleBackdropPointer(e: PointerEvent) {
        if (!dialogEl || 'closedBy' in HTMLDialogElement.prototype) return;
        const r = dialogEl.getBoundingClientRect();
        const outside = e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
        if (outside) dialogEl.close();
    }

    async function handleSubmit(e: SubmitEvent) {
        e.preventDefault();
        errorMsg = null;
        sentResults = [];
        sentFailures = [];

        if (!savedSession) {
            errorMsg = 'Hubungkan akun Telegram terlebih dahulu.';
            void startConnect();
            return;
        }
        if (!sendAndroid && !sendDesktop) {
            errorMsg = 'Pilih minimal satu berkas tema (.attheme atau .tdesktop-theme).';
            return;
        }

        sending = true;
        try {
            const fd = new FormData();
            fd.set('session', savedSession.token);
            fd.set('caption', caption.trim());

            if (sendAndroid) {
                const a = onBuildAndroid();
                const buf = new ArrayBuffer(a.bytes.byteLength);
                new Uint8Array(buf).set(a.bytes);
                fd.set('android', new File([buf], a.filename, { type: 'application/octet-stream' }));
            }
            if (sendDesktop) {
                const d = onBuildDesktop();
                const buf = new ArrayBuffer(d.bytes.byteLength);
                new Uint8Array(buf).set(d.bytes);
                fd.set('desktop', new File([buf], d.filename, { type: 'application/zip' }));
            }

            const res = await fetch(`${basePath}/api/telegram/send`, {
                method: 'POST',
                body: fd,
            });
            const data = await res.json();
            if (res.status === 401) {
                persistSession(null);
                errorMsg = data?.error || 'Sesi Telegram tidak valid. Silakan hubungkan ulang.';
                void startConnect();
                return;
            }
            if (!res.ok) {
                sentFailures = Array.isArray(data?.failures) ? data.failures : [];
                errorMsg = data?.error || `Gagal mengirim (HTTP ${res.status}).`;
                return;
            }

            sentResults = Array.isArray(data?.results) ? data.results : [];
            sentFailures = Array.isArray(data?.failures) ? data.failures : [];
            if (sentFailures.length > 0) {
                onNotify(
                    `Terkirim sebagian: ${sentResults.length} sukses, ${sentFailures.length} gagal.`,
                    'info',
                );
            } else {
                onNotify(`Tema "${themeName}" terkirim ke Telegram (${sentResults.length} berkas).`);
            }
        } catch {
            errorMsg = 'Gagal menghubungi endpoint pengiriman Bot Telegram.';
        } finally {
            sending = false;
        }
    }
</script>

<!-- svelte-ignore a11y_autofocus -->
<dialog
    bind:this={dialogEl}
    class="dialog-narrow"
    aria-labelledby="tg-send-title"
    closedby="any"
    onpointerup={handleBackdropPointer}
    onclose={() => {
        stopPolling();
        if (dialogEl) dialogEl.returnValue = '';
        onClose();
    }}
>
    <div class="dialog-head">
        <div>
            <h1 id="tg-send-title">Kirim Tema ke Telegram</h1>
            <div style="font-size:0.73rem;color:var(--text-muted);">
                {#if !botStatus.configured}
                    Menunggu TELEGRAM_BOT_TOKEN di .env server
                {:else if savedSession}
                    Terhubung ke <strong>{savedSession.label}</strong>
                {:else}
                    1-klik hubungkan lewat bot — tanpa daftar, tanpa PIN
                {/if}
            </div>
        </div>
        <button
            type="button"
            class="btn btn-icon"
            onclick={() => dialogEl?.close()}
            aria-label="Tutup dialog kirim Telegram"
            autofocus
        >
            <X size={16} />
        </button>
    </div>

    <div class="dialog-body">
        {#if !botStatus.configured}
            <div class="pitfall-item" style="margin-bottom:12px;">
                <span style="color:var(--warn);display:inline-flex;flex-shrink:0;margin-top:1px;">
                    <Settings size={16} aria-hidden="true" />
                </span>
                <div>
                    <strong>Bot Telegram belum diaktifkan (fail-closed)</strong>
                    <span>
                        Isi token bot khusus TeleTheme Studio di <code>.env</code>
                        (jangan kirim token lewat chat), lalu restart container:
                    </span>
                </div>
            </div>

            <div class="code-block">TELEGRAM_BOT_TOKEN=123456789:ABCdef...
TELEGRAM_BOT_USERNAME=NamaBotKamu # opsional (otomatis dari getMe)</div>

            <div class="code-block" style="margin-top:8px;">docker compose up -d --force-recreate web</div>
        {:else if !savedSession}
            <div class="form-stack">
                <div class="pitfall-item">
                    <span style="color:var(--brand);display:inline-flex;flex-shrink:0;margin-top:1px;">
                        <Link2 size={16} aria-hidden="true" />
                    </span>
                    <div>
                        <strong>Hubungkan akun Telegram kamu sekali saja</strong>
                        <span>
                            Tidak perlu cari ID angka atau PIN. Tekan tombol di bawah untuk membuka bot di Telegram,
                            lalu tekan <strong>Start</strong>.
                        </span>
                    </div>
                </div>

                {#if connectState === 'loading'}
                    <div class="pitfall-item">
                        <span class="spin" style="display:inline-flex;color:var(--brand);flex-shrink:0;">
                            <RefreshCw size={16} aria-hidden="true" />
                        </span>
                        <span>Menyiapkan tautan koneksi bot Telegram...</span>
                    </div>
                {:else if connectState === 'waiting' && deepLink}
                    <a
                        href={deepLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        class="btn btn-tg"
                        style="width:100%;min-height:40px;font-size:0.84rem;text-decoration:none;"
                    >
                        <ExternalLink size={15} aria-hidden="true" />
                        Buka @{connectBotUsername || 'Bot'} &amp; Tekan Start
                    </a>

                    <div class="pitfall-item" role="status" aria-live="polite">
                        <span class="spin" style="display:inline-flex;color:var(--brand);flex-shrink:0;">
                            <RefreshCw size={15} aria-hidden="true" />
                        </span>
                        <div>
                            <strong>Menunggu kamu menekan /start di Telegram...</strong>
                            <span>Halaman ini akan otomatis terhubung begitu bot menerima pesan Start.</span>
                        </div>
                    </div>
                {:else if connectState === 'expired' || connectState === 'error'}
                    <div class="pitfall-item" style="border-color:var(--fail);background:var(--fail-bg);">
                        <span style="color:var(--fail);display:inline-flex;flex-shrink:0;">
                            <XCircle size={16} aria-hidden="true" />
                        </span>
                        <span style="color:var(--fail);font-weight:600;">
                            {connectError || 'Gagal menyiapkan tautan koneksi Telegram.'}
                        </span>
                    </div>
                    <button type="button" class="btn btn-primary" onclick={() => void startConnect()}>
                        <RefreshCw size={14} aria-hidden="true" />
                        Buat Tautan Baru
                    </button>
                {/if}

                {#if errorMsg}
                    <div class="pitfall-item" style="border-color:var(--fail);background:var(--fail-bg);">
                        <span style="color:var(--fail);display:inline-flex;flex-shrink:0;">
                            <XCircle size={16} aria-hidden="true" />
                        </span>
                        <span style="color:var(--fail);font-weight:600;">{errorMsg}</span>
                    </div>
                {/if}

                <div style="display:flex;justify-content:flex-end;gap:8px;">
                    <button type="button" class="btn" onclick={() => dialogEl?.close()}>Tutup</button>
                </div>
            </div>
        {:else}
            <form class="form-stack" onsubmit={handleSubmit}>
                <div class="pitfall-item" style="border-color:var(--ok);background:var(--ok-bg);align-items:center;">
                    <span style="color:var(--ok);display:inline-flex;flex-shrink:0;">
                        <CheckCircle2 size={16} aria-hidden="true" />
                    </span>
                    <div style="flex:1;min-width:0;">
                        <strong style="color:var(--ok);">Terhubung ke {savedSession.label}</strong>
                        <span>Siap menerima tema langsung di chat pribadi bot tanpa PIN.</span>
                    </div>
                    <button type="button" class="btn btn-sm" onclick={handleDisconnect}>
                        <Unlink size={12} aria-hidden="true" />
                        Ganti Akun
                    </button>
                </div>

                <fieldset style="border:1px solid var(--border);border-radius:8px;padding:10px 12px;margin:0;">
                    <legend style="font-size:0.76rem;font-weight:700;padding:0 6px;">Berkas yang dikirim</legend>
                    <label class="toggle-row" for="send-android-chk">
                        <input id="send-android-chk" type="checkbox" bind:checked={sendAndroid} />
                        <span>Android (<code>.attheme</code> + wallpaper JPEG)</span>
                    </label>
                    <label class="toggle-row" for="send-desktop-chk">
                        <input id="send-desktop-chk" type="checkbox" bind:checked={sendDesktop} />
                        <span>Desktop (<code>.tdesktop-theme</code> ZIP + wallpaper)</span>
                    </label>
                </fieldset>

                <div class="form-field">
                    <label for="tg-caption">Caption pesan</label>
                    <textarea id="tg-caption" class="input-textarea" bind:value={caption}></textarea>
                </div>

                {#if errorMsg}
                    <div class="pitfall-item" style="border-color:var(--fail);background:var(--fail-bg);">
                        <span style="color:var(--fail);display:inline-flex;flex-shrink:0;">
                            <XCircle size={16} aria-hidden="true" />
                        </span>
                        <span style="color:var(--fail);font-weight:600;">{errorMsg}</span>
                    </div>
                {/if}

                {#if sentResults.length > 0}
                    <div class="pitfall-item" style="border-color:var(--ok);background:var(--ok-bg);">
                        <span style="color:var(--ok);display:inline-flex;flex-shrink:0;">
                            <CheckCircle2 size={16} aria-hidden="true" />
                        </span>
                        <div>
                            <strong style="color:var(--ok);">
                                {sentFailures.length > 0
                                    ? 'Terkirim sebagian ke Telegram'
                                    : 'Berhasil dikirim ke Telegram!'}
                            </strong>
                            <ul style="margin:4px 0 0;padding-left:16px;font-size:0.73rem;">
                                {#each sentResults as item (`${item.filename}-${item.messageId}`)}
                                    <li>
                                        <code>{item.filename}</code> · {(item.fileSize / 1024).toFixed(1)} KB ·
                                        message_id <code>{item.messageId}</code>
                                    </li>
                                {/each}
                            </ul>
                        </div>
                    </div>
                {/if}

                {#if sentFailures.length > 0}
                    <div class="pitfall-item" style="border-color:var(--warn);background:var(--warn-bg);">
                        <span style="color:var(--warn);display:inline-flex;flex-shrink:0;">
                            <XCircle size={16} aria-hidden="true" />
                        </span>
                        <div>
                            <strong style="color:var(--warn);">Sebagian berkas gagal terkirim:</strong>
                            <ul style="margin:4px 0 0;padding-left:16px;font-size:0.73rem;">
                                {#each sentFailures as f (`${f.filename}`)}
                                    <li><code>{f.filename}</code>: {f.error}</li>
                                {/each}
                            </ul>
                        </div>
                    </div>
                {/if}

                <div style="display:flex;justify-content:flex-end;gap:8px;">
                    <button type="button" class="btn" onclick={() => dialogEl?.close()}>Tutup</button>
                    <button type="submit" class="btn btn-tg" disabled={sending}>
                        <Send size={14} aria-hidden="true" />
                        {sending ? 'Mengirim...' : 'Kirim Sekarang'}
                    </button>
                </div>
            </form>
        {/if}
    </div>
</dialog>
