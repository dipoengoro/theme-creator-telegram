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
    import { t } from '../i18n/index.svelte';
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
                    label: String(parsed.label || t('sendTg.defaultAccountLabel')),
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
                connectError = data?.error || t('sendTg.errStatusCheck', { status: res.status });
                return;
            }
            if (data?.status === 'connected' && data?.session) {
                stopPolling();
                const session: SavedSession = {
                    token: String(data.session),
                    label: String(data.label || t('sendTg.defaultAccountLabel')),
                };
                persistSession(session);
                connectState = 'idle';
                connectCode = '';
                deepLink = '';
                onNotify(t('toast.tgConnected', { label: session.label }));
            } else if (data?.status === 'expired') {
                stopPolling();
                connectState = 'expired';
                connectError = t('sendTg.errExpired');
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
                connectError = data?.error || t('sendTg.errCreateLink', { status: res.status });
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
            connectError = t('sendTg.errCreateLinkNetwork');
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
            errorMsg = t('sendTg.errConnectFirst');
            void startConnect();
            return;
        }
        if (!sendAndroid && !sendDesktop) {
            errorMsg = t('sendTg.errChooseFile');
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
                errorMsg = data?.error || t('sendTg.errSessionExpired');
                void startConnect();
                return;
            }
            if (!res.ok) {
                sentFailures = Array.isArray(data?.failures) ? data.failures : [];
                errorMsg = data?.error || t('sendTg.errSendStatus', { status: res.status });
                return;
            }

            sentResults = Array.isArray(data?.results) ? data.results : [];
            sentFailures = Array.isArray(data?.failures) ? data.failures : [];
            if (sentFailures.length > 0) {
                onNotify(
                    t('toast.tgSentPartial', { ok: sentResults.length, fail: sentFailures.length }),
                    'info',
                );
            } else {
                onNotify(t('toast.tgSentOk', { name: themeName, count: sentResults.length }));
            }
        } catch {
            errorMsg = t('sendTg.errSendNetwork');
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
            <h1 id="tg-send-title">{t('sendTg.title')}</h1>
            <div style="font-size:0.73rem;color:var(--text-muted);">
                {#if !botStatus.configured}
                    {t('sendTg.subtitleUnconfigured')}
                {:else if savedSession}
                    {t('sendTg.subtitleConnected', { label: savedSession.label })}
                {:else}
                    {t('sendTg.subtitleConnect')}
                {/if}
            </div>
        </div>
        <button
            type="button"
            class="btn btn-icon"
            onclick={() => dialogEl?.close()}
            aria-label={t('sendTg.closeAria')}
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
                    <strong>{t('sendTg.unconfiguredTitle')}</strong>
                    <span>{t('sendTg.unconfiguredDesc')}</span>
                </div>
            </div>

            <div class="code-block">TELEGRAM_BOT_TOKEN=123456789:ABCdef...
TELEGRAM_BOT_USERNAME=NamaBotKamu # optional</div>

            <div class="code-block" style="margin-top:8px;">docker compose up -d --force-recreate web</div>
        {:else if !savedSession}
            <div class="form-stack">
                <div class="pitfall-item">
                    <span style="color:var(--brand);display:inline-flex;flex-shrink:0;margin-top:1px;">
                        <Link2 size={16} aria-hidden="true" />
                    </span>
                    <div>
                        <strong>{t('sendTg.connectTitle')}</strong>
                        <span>{t('sendTg.connectDesc')}</span>
                    </div>
                </div>

                {#if connectState === 'loading'}
                    <div class="pitfall-item">
                        <span class="spin" style="display:inline-flex;color:var(--brand);flex-shrink:0;">
                            <RefreshCw size={16} aria-hidden="true" />
                        </span>
                        <span>{t('sendTg.preparingLink')}</span>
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
                        {t('sendTg.openBotBtn', { bot: connectBotUsername || 'Bot' })}
                    </a>

                    <div class="pitfall-item" role="status" aria-live="polite">
                        <span class="spin" style="display:inline-flex;color:var(--brand);flex-shrink:0;">
                            <RefreshCw size={15} aria-hidden="true" />
                        </span>
                        <div>
                            <strong>{t('sendTg.waitingStart')}</strong>
                            <span>{t('sendTg.waitingStartSub')}</span>
                        </div>
                    </div>
                {:else if connectState === 'expired' || connectState === 'error'}
                    <div class="pitfall-item" style="border-color:var(--fail);background:var(--fail-bg);">
                        <span style="color:var(--fail);display:inline-flex;flex-shrink:0;">
                            <XCircle size={16} aria-hidden="true" />
                        </span>
                        <span style="color:var(--fail);font-weight:600;">
                            {connectError || t('sendTg.connectFailedFallback')}
                        </span>
                    </div>
                    <button type="button" class="btn btn-primary" onclick={() => void startConnect()}>
                        <RefreshCw size={14} aria-hidden="true" />
                        {t('sendTg.newLinkBtn')}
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
                    <button type="button" class="btn" onclick={() => dialogEl?.close()}>{t('sendTg.closeBtn')}</button>
                </div>
            </div>
        {:else}
            <form class="form-stack" onsubmit={handleSubmit}>
                <div class="pitfall-item" style="border-color:var(--ok);background:var(--ok-bg);align-items:center;">
                    <span style="color:var(--ok);display:inline-flex;flex-shrink:0;">
                        <CheckCircle2 size={16} aria-hidden="true" />
                    </span>
                    <div style="flex:1;min-width:0;">
                        <strong style="color:var(--ok);">{t('sendTg.connectedTitle', { label: savedSession.label })}</strong>
                        <span>{t('sendTg.connectedDesc')}</span>
                    </div>
                    <button type="button" class="btn btn-sm" onclick={handleDisconnect}>
                        <Unlink size={12} aria-hidden="true" />
                        {t('sendTg.switchAccount')}
                    </button>
                </div>

                <fieldset style="border:1px solid var(--border);border-radius:8px;padding:10px 12px;margin:0;">
                    <legend style="font-size:0.76rem;font-weight:700;padding:0 6px;">{t('sendTg.filesLegend')}</legend>
                    <label class="toggle-row" for="send-android-chk">
                        <input id="send-android-chk" type="checkbox" bind:checked={sendAndroid} />
                        <span>{t('sendTg.androidFileLabel')}</span>
                    </label>
                    <label class="toggle-row" for="send-desktop-chk">
                        <input id="send-desktop-chk" type="checkbox" bind:checked={sendDesktop} />
                        <span>{t('sendTg.desktopFileLabel')}</span>
                    </label>
                </fieldset>

                <div class="form-field">
                    <label for="tg-caption">{t('sendTg.captionLabel')}</label>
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
                                {sentFailures.length > 0 ? t('sendTg.sentPartial') : t('sendTg.sentSuccess')}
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
                            <strong style="color:var(--warn);">{t('sendTg.failedPartial')}</strong>
                            <ul style="margin:4px 0 0;padding-left:16px;font-size:0.73rem;">
                                {#each sentFailures as f (`${f.filename}`)}
                                    <li><code>{f.filename}</code>: {f.error}</li>
                                {/each}
                            </ul>
                        </div>
                    </div>
                {/if}

                <div style="display:flex;justify-content:flex-end;gap:8px;">
                    <button type="button" class="btn" onclick={() => dialogEl?.close()}>{t('sendTg.closeBtn')}</button>
                    <button type="submit" class="btn btn-tg" disabled={sending}>
                        <Send size={14} aria-hidden="true" />
                        {sending ? t('sendTg.sending') : t('sendTg.sendNow')}
                    </button>
                </div>
            </form>
        {/if}
    </div>
</dialog>
