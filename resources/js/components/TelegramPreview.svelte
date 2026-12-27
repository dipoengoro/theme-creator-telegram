<script lang="ts">
    import {
        ArrowLeft,
        Battery,
        CheckCheck,
        Folder,
        MessageCircle,
        Monitor,
        Paperclip,
        Pencil,
        Pin,
        Search,
        Send,
        Signal,
        Smartphone,
        Smile,
        Wifi,
    } from 'lucide-svelte';
    import {
        argbToCss,
        compositeArgbOver,
        hexWithArgbAlpha,
        normalizeHex6,
        rgbaToCss,
    } from '../engine/color';
    import { t, type TranslationKey } from '../i18n/index.svelte';
    import type { PreviewMode, PreviewState } from '../engine/types';

    interface MockTokens {
        platformLabel: string;
        alphaLabel: string;
        isDesktop: boolean;
        titleBarBg: string;
        titleBarFg: string;
        sideBarBg: string;
        sideBarIcon: string;
        sideBarActiveBg: string;
        sideBarBadgeBg: string;
        sideBarBadgeFg: string;
        dialogsBg: string;
        dialogsOverBg: string;
        dialogsActiveBg: string;
        searchBg: string;
        searchHint: string;
        chatName: string;
        chatNameActive: string;
        chatSnippet: string;
        chatDate: string;
        unreadBg: string;
        unreadFg: string;
        mutedBg: string;
        topBarBg: string;
        topBarTitle: string;
        topBarSub: string;
        serviceBg: string;
        serviceBgSel: string;
        serviceFg: string;
        inBubble: string;
        inText: string;
        inDim: string;
        inLink: string;
        inReplyLine: string;
        inCodeBg: string;
        inCodeLabel: string;
        inSelectedOverlay: string;
        inTextSelBg: string;
        outBubble: string;
        outText: string;
        outDim: string;
        outLink: string;
        outSelectedOverlay: string;
        codeKeyword: string;
        codeString: string;
        codeNumber: string;
        codeFunction: string;
        codeComment: string;
        codeOperator: string;
        composeBg: string;
        composeHint: string;
        composeIcon: string;
        sendColor: string;
        fabBg: string;
        fabIcon: string;
        divider: string;
        folderBarBg: string;
        tabActive: string;
        tabInactive: string;
        tabLine: string;
        avatars: string[];
    }

    function getAndroidTokens(k: Record<string, string>): MockTokens {
        const c = (name: string, fallback = '#222222') => argbToCss(k[name] ?? fallback);
        const inB = k['chat_inBubble'] ?? '#241E3E';
        const codeBase = normalizeHex6(k['chat_inCodeBackground'] ?? '#C0AEE2');
        const codeBox = compositeArgbOver(hexWithArgbAlpha(codeBase, '1A'), inB);
        return {
            platformLabel: 'Telegram Android (.attheme)',
            alphaLabel: '#AARRGGBB',
            isDesktop: false,
            titleBarBg: c('actionBarDefault'),
            titleBarFg: c('actionBarDefaultTitle'),
            sideBarBg: c('actionBarDefault'),
            sideBarIcon: c('actionBarDefaultIcon'),
            sideBarActiveBg: c('chat_inBubbleSelected'),
            sideBarBadgeBg: c('chats_unreadCounter'),
            sideBarBadgeFg: c('chats_unreadCounterText'),
            dialogsBg: c('dialogBackground'),
            dialogsOverBg: c('windowBackgroundWhite'),
            dialogsActiveBg: c('graySection'),
            searchBg: c('dialogSearchBackground'),
            searchHint: c('dialogSearchHint'),
            chatName: c('chats_name'),
            chatNameActive: c('chats_name'),
            chatSnippet: c('chats_message'),
            chatDate: c('chats_date'),
            unreadBg: c('chats_unreadCounter'),
            unreadFg: c('chats_unreadCounterText'),
            mutedBg: c('chats_unreadCounterMuted'),
            topBarBg: c('actionBarDefault'),
            topBarTitle: c('actionBarDefaultTitle'),
            topBarSub: c('actionBarDefaultSubtitle'),
            serviceBg: c('chat_serviceBackground'),
            serviceBgSel: c('chat_serviceBackgroundSelected'),
            serviceFg: c('chat_serviceText'),
            inBubble: c('chat_inBubble'),
            inText: c('chat_messageTextIn'),
            inDim: c('chat_inTimeText'),
            inLink: c('chat_messageLinkIn'),
            inReplyLine: c('chat_inReplyLine'),
            inCodeBg: codeBox,
            inCodeLabel: c('chat_inCodeBackground'),
            inSelectedOverlay: c('chat_inBubbleSelectedOverlay'),
            inTextSelBg: c('chat_inTextSelectionHighlight'),
            outBubble: c('chat_outBubble'),
            outText: c('chat_messageTextOut'),
            outDim: c('chat_outTimeText'),
            outLink: c('chat_messageLinkOut'),
            outSelectedOverlay: c('chat_outBubbleSelectedOverlay'),
            codeKeyword: c('code_keyword'),
            codeString: c('code_string'),
            codeNumber: c('code_number'),
            codeFunction: c('code_function'),
            codeComment: c('code_comment'),
            codeOperator: c('code_operator'),
            composeBg: c('chat_messagePanelBackground'),
            composeHint: c('chat_messagePanelHint'),
            composeIcon: c('chat_messagePanelIcons'),
            sendColor: c('chat_messagePanelSend'),
            fabBg: c('dialogFloatingButton'),
            fabIcon: c('dialogFloatingIcon', '#FFFFFF'),
            divider: c('divider'),
            folderBarBg: c('glass_targetMainTabs', k['actionBarDefault'] ?? '#1A1730'),
            tabActive: c('glass_tabSelectedText', k['actionBarTabActiveText'] ?? '#EB81AA'),
            tabInactive: c('glass_tabUnselected', k['actionBarTabUnactiveText'] ?? '#B8A9D0'),
            tabLine: c('glass_tabSelected', k['actionBarTabLine'] ?? '#EB81AA'),
            avatars: [
                c('avatar_backgroundPink'),
                c('avatar_backgroundViolet'),
                c('avatar_backgroundGreen'),
                c('avatar_backgroundCyan'),
            ],
        };
    }

    function getDesktopTokens(k: Record<string, string>): MockTokens {
        const c = (name: string, fallback = '#222222') => rgbaToCss(k[name] ?? fallback);
        return {
            platformLabel: 'Telegram Desktop (.tdesktop-theme)',
            alphaLabel: '#RRGGBBAA',
            isDesktop: true,
            titleBarBg: c('titleBg'),
            titleBarFg: c('titleFg'),
            sideBarBg: c('sideBarBg'),
            sideBarIcon: c('sideBarIconFg'),
            sideBarActiveBg: c('sideBarBgActive'),
            sideBarBadgeBg: c('sideBarBadgeBg'),
            sideBarBadgeFg: c('dialogsUnreadFg', '#FFFFFF'),
            dialogsBg: c('dialogsBg'),
            dialogsOverBg: c('dialogsBgOver'),
            dialogsActiveBg: c('dialogsBgActive'),
            searchBg: c('boxSearchBg'),
            searchHint: c('placeholderFg'),
            chatName: c('dialogsNameFg'),
            chatNameActive: c('dialogsNameFgActive'),
            chatSnippet: c('dialogsTextFg'),
            chatDate: c('dialogsDateFg'),
            unreadBg: c('dialogsUnreadBg'),
            unreadFg: c('dialogsUnreadFg'),
            mutedBg: c('dialogsUnreadBgMuted', k['placeholderFg'] ?? '#777777'),
            topBarBg: c('topBarBg', k['titleBgActive'] ?? '#221D3C'),
            topBarTitle: c('titleFgActive'),
            topBarSub: c('windowSubTextFg'),
            serviceBg: c('msgServiceBg'),
            serviceBgSel: c('msgServiceBgSelected'),
            serviceFg: c('msgServiceFg'),
            inBubble: c('msgInBg'),
            inText: c('historyTextInFg'),
            inDim: c('msgInDateFg'),
            inLink: c('historyLinkInFg'),
            inReplyLine: c('msgInReplyBarColor'),
            inCodeBg: c('historyComposeAreaBg'),
            inCodeLabel: c('msgInMonoFg'),
            inSelectedOverlay: c('msgSelectOverlay'),
            inTextSelBg: c('msgSelectOverlay'),
            outBubble: c('msgOutBg'),
            outText: c('historyTextOutFg'),
            outDim: c('msgOutDateFg'),
            outLink: c('historyLinkOutFg'),
            outSelectedOverlay: c('msgSelectOverlay'),
            codeKeyword: c('msgInMonoFg'),
            codeString: c('historyLinkInFg'),
            codeNumber: c('boxTextFgGood', k['msgInMonoFg'] ?? '#8FD9B0'),
            codeFunction: c('msgInReplyBarColor'),
            codeComment: c('msgInDateFg'),
            codeOperator: c('historyLinkInFg'),
            composeBg: c('historyComposeAreaBg'),
            composeHint: c('placeholderFg'),
            composeIcon: c('historyComposeIconFg', k['windowSubTextFg'] ?? '#999999'),
            sendColor: c('historySendIconFg'),
            fabBg: c('activeButtonBg'),
            fabIcon: c('activeButtonFg', '#FFFFFF'),
            divider: c('menuSeparatorFg', k['windowShadowFgFallback'] ?? '#2B2547'),
            folderBarBg: c('sideBarBg'),
            tabActive: c('sideBarTextFgActive', k['dialogsNameFgActive'] ?? '#EB81AA'),
            tabInactive: c('sideBarIconFg'),
            tabLine: c('activeLineFg'),
            // Varied harmonized peer avatars (fixed from all-pink bug!)
            avatars: [
                c('historyPeer1UserpicBg', '#C85F87'),
                c('historyPeer3UserpicBg', '#8A6ED6'),
                c('historyPeer4UserpicBg', '#5FA98A'),
                c('historyPeer5UserpicBg', '#5F9FC8'),
            ],
        };
    }

    const PREVIEW_STATES: Array<{ id: PreviewState; labelKey: TranslationKey }> = [
        { id: 'all', labelKey: 'preview.state.all' },
        { id: 'normal', labelKey: 'preview.state.normal' },
        { id: 'code', labelKey: 'preview.state.code' },
        { id: 'selected', labelKey: 'preview.state.selected' },
        { id: 'textselect', labelKey: 'preview.state.textselect' },
    ];

    let {
        androidKeys,
        desktopKeys,
        wallpaperUrl,
        previewMode,
        previewState,
        onPreviewModeChange,
        onPreviewStateChange,
    }: {
        androidKeys: Record<string, string>;
        desktopKeys: Record<string, string>;
        wallpaperUrl: string;
        previewMode: PreviewMode;
        previewState: PreviewState;
        onPreviewModeChange: (m: PreviewMode) => void;
        onPreviewStateChange: (s: PreviewState) => void;
    } = $props();

    let androidScreen = $state<'chat' | 'list'>('chat');

    const aTokens = $derived(getAndroidTokens(androidKeys));
    const dTokens = $derived(getDesktopTokens(desktopKeys));
    const showNormal = $derived(previewState === 'all' || previewState === 'normal');
    const showCode = $derived(previewState === 'all' || previewState === 'code');
    const showSelected = $derived(previewState === 'all' || previewState === 'selected');
    const showTextSelect = $derived(previewState === 'all' || previewState === 'textselect');
</script>

{#snippet messageThread(tokens: MockTokens)}
    <div
        class="tg-messages"
        style:background-image={wallpaperUrl ? `url("${wallpaperUrl}")` : undefined}
        style:background-color={tokens.dialogsBg}
    >
        <div class="tg-msg-content">
            <div
                class="tg-service-pill"
                style:background-color={showSelected && previewState === 'selected'
                    ? tokens.serviceBgSel
                    : tokens.serviceBg}
                style:color={tokens.serviceFg}
            >
                {showSelected && previewState === 'selected' ? t('preview.serviceSelected') : t('preview.today')}
            </div>

            {#if showNormal}
                <div class="tg-bubble-wrap in">
                    <div class="tg-bubble in" style:background-color={tokens.inBubble} style:color={tokens.inText}>
                        <div class="tg-reply" style:border-color={tokens.inReplyLine}>
                            <div style:color={tokens.inLink} style="font-weight:700;">Dipo</div>
                            <div style:color={tokens.inDim}>{t('preview.replyText')}</div>
                        </div>
                        {t('preview.inMsgBefore')}<span style:color={tokens.inLink} style="text-decoration:underline;">theme.dipo.sh</span>.
                        <span class="tg-time" style:color={tokens.inDim}>10:40</span>
                    </div>
                </div>

                <div class="tg-bubble-wrap out">
                    <div class="tg-bubble out" style:background-color={tokens.outBubble} style:color={tokens.outText}>
                        {t('preview.outMsgBefore')}<span style:color={tokens.outLink} style="text-decoration:underline;">{t('preview.outMsgLink')}</span>!
                        <span
                            class="tg-time"
                            style:color={tokens.outDim}
                            style="display:flex;justify-content:flex-end;align-items:center;gap:3px;"
                        >
                            10:41
                            <span style:color={tokens.outLink} style="display:inline-flex;">
                                <CheckCheck size={12} aria-hidden="true" />
                            </span>
                        </span>
                    </div>
                </div>
            {/if}

            {#if showCode}
                <div class="tg-bubble-wrap in">
                    <div class="tg-bubble in" style:background-color={tokens.inBubble} style:color={tokens.inText}>
                        {t('preview.codeHeading')}
                        <div class="tg-code-box" style:background-color={tokens.inCodeBg}>
                            <div class="tg-code-lang" style:color={tokens.inCodeLabel}>go</div>
                            <pre class="tg-code-pre"><span style:color={tokens.codeComment}>{t('preview.codeComment')}</span>
<span style:color={tokens.codeKeyword}>func</span> <span style:color={tokens.codeFunction}>ok</span>(r <span style:color={tokens.codeOperator}>float64</span>) <span style:color={tokens.codeOperator}>bool</span> {'{'}
  <span style:color={tokens.codeKeyword}>return</span> r &gt;= <span style:color={tokens.codeNumber}>4.5</span> <span style:color={tokens.codeString}>/* ok */</span> {'}'}</pre>
                        </div>
                        <span class="tg-time" style:color={tokens.inDim}>10:41</span>
                    </div>
                </div>
            {/if}

            {#if showSelected}
                <div class="tg-bubble-wrap out">
                    <div class="tg-bubble out" style:background-color={tokens.outBubble} style:color={tokens.outText}>
                        {t('preview.selectedMsgBefore')}<strong>{t('preview.selectedMsgStrong')}</strong>{t('preview.selectedMsgAfter')}
                        <span class="tg-time" style:color={tokens.outDim}>10:42</span>
                        <div
                            class="tg-selected-overlay"
                            style:background-color={tokens.outSelectedOverlay}
                            aria-hidden="true"
                        ></div>
                    </div>
                </div>
            {/if}

            {#if showTextSelect}
                <div class="tg-bubble-wrap in">
                    <div class="tg-bubble in" style:background-color={tokens.inBubble} style:color={tokens.inText}>
                        {t('preview.textSelectLabel')}
                        <span
                            style:background-color={tokens.inTextSelBg}
                            style="padding:1px 4px;border-radius:3px;"
                        >
                            {t('preview.textSelectHighlight')}
                        </span>
                        <span class="tg-time" style:color={tokens.inDim}>10:42</span>
                    </div>
                </div>
            {/if}
        </div>
    </div>
{/snippet}

{#snippet chatListRows(tokens: MockTokens, clickable: boolean)}
    <div class="tg-search-wrap">
        <div class="tg-search" style:background-color={tokens.searchBg} style:color={tokens.searchHint}>
            <Search size={12} aria-hidden="true" />
            <span>{t('preview.searchChats')}</span>
        </div>
    </div>

    <button
        type="button"
        class="tg-chat-row"
        style:background-color={tokens.dialogsActiveBg}
        style:border-bottom-color={tokens.divider}
        onclick={() => clickable && (androidScreen = 'chat')}
    >
        <div class="tg-avatar" style:background-color={tokens.avatars[0]}>DS</div>
        <div class="tg-chat-info">
            <div class="tg-chat-top">
                <span class="tg-chat-name" style:color={tokens.chatNameActive}>Design Studio</span>
                <span class="tg-chat-time" style:color={tokens.isDesktop ? tokens.chatNameActive : tokens.chatDate}>
                    10:42
                </span>
            </div>
            <div class="tg-chat-bottom">
                <span
                    class="tg-chat-snippet"
                    style:color={tokens.isDesktop ? tokens.chatNameActive : tokens.chatSnippet}
                >
                    {t('preview.chatSnippet1')}
                </span>
                <span class="tg-unread" style:background-color={tokens.unreadBg} style:color={tokens.unreadFg}>
                    3
                </span>
            </div>
        </div>
    </button>

    <button
        type="button"
        class="tg-chat-row"
        style:background-color={tokens.dialogsOverBg}
        style:border-bottom-color={tokens.divider}
        onclick={() => clickable && (androidScreen = 'chat')}
    >
        <div class="tg-avatar" style:background-color={tokens.avatars[1]}>TG</div>
        <div class="tg-chat-info">
            <div class="tg-chat-top">
                <span class="tg-chat-name" style:color={tokens.chatName}>Telegram Upstream</span>
                <span class="tg-chat-time" style:color={tokens.chatDate}>09:15</span>
            </div>
            <div class="tg-chat-bottom">
                <span class="tg-chat-snippet" style:color={tokens.chatSnippet}>{t('preview.chatSnippet2')}</span>
                <span style:color={tokens.chatDate} style="display:inline-flex;">
                    <Pin size={11} aria-hidden="true" />
                </span>
            </div>
        </div>
    </button>

    <button
        type="button"
        class="tg-chat-row"
        style:border-bottom-color={tokens.divider}
        onclick={() => clickable && (androidScreen = 'chat')}
    >
        <div class="tg-avatar" style:background-color={tokens.avatars[2]}>TK</div>
        <div class="tg-chat-info">
            <div class="tg-chat-top">
                <span class="tg-chat-name" style:color={tokens.chatName}>Tim Kreatif</span>
                <span class="tg-chat-time" style:color={tokens.chatDate}>{t('preview.yesterday')}</span>
            </div>
            <div class="tg-chat-bottom">
                <span class="tg-chat-snippet" style:color={tokens.chatSnippet}>{t('preview.chatSnippet3')}</span>
                <span class="tg-unread" style:background-color={tokens.mutedBg} style="color:#FFFFFF;">12</span>
            </div>
        </div>
    </button>

    <button
        type="button"
        class="tg-chat-row"
        style:border-bottom-color={tokens.divider}
        onclick={() => clickable && (androidScreen = 'chat')}
    >
        <div class="tg-avatar" style:background-color={tokens.avatars[3]}>DO</div>
        <div class="tg-chat-info">
            <div class="tg-chat-top">
                <span class="tg-chat-name" style:color={tokens.chatName}>Dipo Ops</span>
                <span class="tg-chat-time" style:color={tokens.chatDate}>{t('preview.dayTue')}</span>
            </div>
            <div class="tg-chat-bottom">
                <span class="tg-chat-snippet" style:color={tokens.chatSnippet}>Laravel Go + Svelte 5</span>
            </div>
        </div>
    </button>
{/snippet}

<section class="panel preview-panel" aria-labelledby="preview-heading">
    <div class="preview-toolbar">
        <h2 id="preview-heading" class="panel-title">{t('preview.title')}</h2>

        <div style="display:flex;flex-wrap:wrap;gap:7px;align-items:center;">
            <div class="segmented" role="tablist" aria-label={t('preview.platformAria')}>
                <button
                    type="button"
                    role="tab"
                    aria-selected={previewMode === 'android'}
                    class="segmented-btn"
                    onclick={() => onPreviewModeChange('android')}
                >
                    <Smartphone size={12} aria-hidden="true" />
                    Android
                </button>
                <button
                    type="button"
                    role="tab"
                    aria-selected={previewMode === 'desktop'}
                    class="segmented-btn"
                    onclick={() => onPreviewModeChange('desktop')}
                >
                    <Monitor size={12} aria-hidden="true" />
                    Desktop
                </button>
                <button
                    type="button"
                    role="tab"
                    aria-selected={previewMode === 'compare'}
                    class="segmented-btn"
                    onclick={() => onPreviewModeChange('compare')}
                >
                    {t('preview.compare')}
                </button>
            </div>

            <div class="segmented" role="group" aria-label={t('preview.statesAria')}>
                {#each PREVIEW_STATES as st (st.id)}
                    <button
                        type="button"
                        class="segmented-btn"
                        aria-pressed={previewState === st.id}
                        onclick={() => onPreviewStateChange(st.id)}
                    >
                        {t(st.labelKey)}
                    </button>
                {/each}
            </div>
        </div>
    </div>

    <div class={['preview-stage', previewMode === 'compare' && 'compare']}>
        {#if previewMode === 'android' || previewMode === 'compare'}
            <div class="tg-phone-wrap">
                <div class="tg-phone" style:background-color={aTokens.dialogsBg}>
                    <div
                        class="tg-android-statusbar"
                        style:background-color={aTokens.topBarBg}
                        style:color={aTokens.topBarTitle}
                    >
                        <span class="tabular">10:42</span>
                        <span class="tg-status-icons" aria-hidden="true">
                            <Signal size={11} />
                            <Wifi size={11} />
                            <Battery size={12} />
                        </span>
                    </div>

                    <div class="tg-phone-body">
                        <div
                            class="tg-topbar"
                            style:background-color={aTokens.topBarBg}
                            style:border-bottom-color={aTokens.divider}
                        >
                            <div style="display:flex;align-items:center;gap:8px;min-width:0;">
                                {#if androidScreen === 'chat'}
                                    <button
                                        type="button"
                                        style="border:none;background:transparent;padding:2px;cursor:pointer;display:inline-flex;"
                                        style:color={aTokens.topBarTitle}
                                        onclick={() => (androidScreen = 'list')}
                                        aria-label={t('preview.viewChatListAria')}
                                        title={t('preview.openChatListTitle')}
                                    >
                                        <ArrowLeft size={16} />
                                    </button>
                                    <div class="tg-avatar" style="width:26px;height:26px;font-size:0.64rem;" style:background-color={aTokens.avatars[0]}>
                                        DS
                                    </div>
                                {/if}
                                <div>
                                    <div class="tg-topbar-title" style:color={aTokens.topBarTitle}>
                                        {androidScreen === 'chat' ? 'Design Studio' : 'Telegram'}
                                    </div>
                                    <div class="tg-topbar-sub" style:color={aTokens.topBarSub}>
                                        {androidScreen === 'chat' ? t('preview.membersOnline') : '#AARRGGBB · .attheme'}
                                    </div>
                                </div>
                            </div>
                            <button
                                type="button"
                                class="btn btn-sm"
                                style="min-height:24px;padding:2px 7px;font-size:0.65rem;"
                                onclick={() => (androidScreen = androidScreen === 'chat' ? 'list' : 'chat')}
                            >
                                {androidScreen === 'chat' ? t('preview.chatListBtn') : t('preview.chatViewBtn')}
                            </button>
                        </div>

                        {#if androidScreen === 'list'}
                            <div
                                class="tg-folder-tabs"
                                style:background-color={aTokens.folderBarBg}
                                style:border-bottom-color={aTokens.divider}
                                aria-label={t('preview.folderTabsAria')}
                            >
                                <span
                                    class="tg-folder-tab active"
                                    style:color={aTokens.tabActive}
                                    style:border-bottom-color={aTokens.tabLine}
                                >
                                    {t('preview.folderAll')}
                                </span>
                                <span class="tg-folder-tab" style:color={aTokens.tabInactive}>{t('preview.folderPersonal')}</span>
                                <span class="tg-folder-tab" style:color={aTokens.tabInactive}>{t('preview.folderWork')}</span>
                            </div>
                            <div style="flex:1;min-height:0;overflow-y:auto;scrollbar-width:thin;" style:background-color={aTokens.dialogsBg}>
                                {@render chatListRows(aTokens, true)}
                            </div>
                            <button
                                type="button"
                                class="tg-fab"
                                style="border:none;cursor:pointer;"
                                style:background-color={aTokens.fabBg}
                                style:color={aTokens.fabIcon}
                                onclick={() => (androidScreen = 'chat')}
                                aria-label={t('preview.openChatAria')}
                            >
                                <Pencil size={18} aria-hidden="true" />
                            </button>
                        {:else}
                            {@render messageThread(aTokens)}
                            <div
                                class="tg-compose"
                                style:background-color={aTokens.composeBg}
                                style:border-top-color={aTokens.divider}
                            >
                                <span style:color={aTokens.composeIcon} style="display:inline-flex;">
                                    <Smile size={15} aria-hidden="true" />
                                </span>
                                <div class="tg-compose-input" style:color={aTokens.composeHint}>{t('preview.androidPlaceholder')}</div>
                                <span style:color={aTokens.composeIcon} style="display:inline-flex;">
                                    <Paperclip size={15} aria-hidden="true" />
                                </span>
                                <span style:color={aTokens.sendColor} style="display:inline-flex;">
                                    <Send size={15} aria-hidden="true" />
                                </span>
                            </div>
                        {/if}
                    </div>

                    <div class="tg-phone-nav-bar" style:background-color={androidScreen === 'list' ? aTokens.dialogsBg : aTokens.composeBg}>
                        <div class="tg-phone-pill" style:background-color={aTokens.topBarTitle}></div>
                    </div>
                </div>
            </div>
        {/if}

        {#if previewMode === 'desktop' || previewMode === 'compare'}
            <div class="tg-frame" style:background-color={dTokens.dialogsBg}>
                <div
                    class="tg-window-titlebar"
                    style:background-color={dTokens.titleBarBg}
                    style:color={dTokens.titleBarFg}
                >
                    <span class="tg-window-dots" aria-hidden="true">
                        <span class="tg-dot" style="background:#ef6a6b;"></span>
                        <span class="tg-dot" style="background:#f5bf4f;"></span>
                        <span class="tg-dot" style="background:#61c554;"></span>
                    </span>
                    <span>Telegram Desktop</span>
                    <span class="tg-alpha-pill" style="color:var(--text);">{dTokens.alphaLabel}</span>
                </div>

                <div class="tg-desktop-body">
                    <div
                        class="tg-sidebar"
                        style:background-color={dTokens.sideBarBg}
                        style:color={dTokens.sideBarIcon}
                        style:border-right={`1px solid ${dTokens.divider}`}
                    >
                        <div
                            class="tg-sidebar-item"
                            style:background-color={dTokens.sideBarActiveBg}
                            style:color={dTokens.chatNameActive}
                        >
                            <MessageCircle size={17} aria-hidden="true" />
                            <span
                                class="tg-sidebar-badge"
                                style:background-color={dTokens.sideBarBadgeBg}
                                style:color={dTokens.sideBarBadgeFg}
                            >
                                3
                            </span>
                        </div>
                        <div class="tg-sidebar-item"><Folder size={17} aria-hidden="true" /></div>
                        <div class="tg-sidebar-item"><Pin size={16} aria-hidden="true" /></div>
                    </div>

                    <div
                        class="tg-dialogs"
                        style:background-color={dTokens.dialogsBg}
                        style:border-right-color={dTokens.divider}
                    >
                        {@render chatListRows(dTokens, false)}
                    </div>

                    <div class="tg-chat-pane">
                        <div
                            class="tg-topbar"
                            style:background-color={dTokens.topBarBg}
                            style:border-bottom-color={dTokens.divider}
                        >
                            <div>
                                <div class="tg-topbar-title" style:color={dTokens.topBarTitle}>Design Studio</div>
                                <div class="tg-topbar-sub" style:color={dTokens.topBarSub}>{t('preview.membersOnline')}</div>
                            </div>
                            <div style="font-size:0.68rem;" style:color={dTokens.topBarSub}>
                                .tdesktop-theme
                            </div>
                        </div>

                        {@render messageThread(dTokens)}

                        <div
                            class="tg-compose"
                            style:background-color={dTokens.composeBg}
                            style:border-top-color={dTokens.divider}
                        >
                            <span style:color={dTokens.composeIcon} style="display:inline-flex;">
                                <Smile size={15} aria-hidden="true" />
                            </span>
                            <div class="tg-compose-input" style:color={dTokens.composeHint}>{t('preview.desktopPlaceholder')}</div>
                            <span style:color={dTokens.composeIcon} style="display:inline-flex;">
                                <Paperclip size={15} aria-hidden="true" />
                            </span>
                            <span style:color={dTokens.sendColor} style="display:inline-flex;">
                                <Send size={15} aria-hidden="true" />
                            </span>
                        </div>
                    </div>
                </div>
            </div>
        {/if}
    </div>

    <p class="preview-footnote">
        {t('preview.footnoteBefore')}<strong>{t('header.sendTelegram')}</strong>{t('preview.footnoteAfter')}
    </p>
</section>
