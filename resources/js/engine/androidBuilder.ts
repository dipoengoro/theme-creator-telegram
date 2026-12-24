import androidKeysRaw from '../data/android-keys.json';
import type { ThemeMode, ThemePalette } from './types';
import {
    adjustForContrast,
    compositeArgbOver,
    hexWithArgbAlpha,
    luminanceHex,
    mixHex,
    normalizeHex6,
} from './color';

export const ANDROID_KEYS: string[] = (androidKeysRaw as string[]).filter(
    (k) => k !== 'wallpaperFileOffset',
);
export const ANDROID_KEYS_SET = new Set<string>(ANDROID_KEYS);

const TRACK_OFF_DARK = '#3B3357';
const TRACK_DISABLED_DARK = '#3A3358';

function deriveRoleColors(p: ThemePalette, mode: ThemeMode) {
    const isLight = mode === 'light';
    const trackOff = isLight ? mixHex(p.line, p.bgSurface2, 0.5) : mixHex(p.bgSurface2, p.line, 0.6) || TRACK_OFF_DARK;
    const trackDisabled = isLight ? mixHex(p.bgSurface, p.line, 0.5) : TRACK_DISABLED_DARK;
    const mutedBadge = isLight ? mixHex(p.textHint, p.bgWindow, 0.55) : mixHex(p.line, p.textHint, 0.35);
    const inTable = isLight ? mixHex(p.inBubble, p.bgSurface2, 0.65) : mixHex(p.inBubble, p.line, 0.55);
    const inSurface = isLight ? mixHex(p.inBubble, p.bgSurface, 0.7) : mixHex(p.inBubble, p.bgWindow, 0.45);
    const outTable = mixHex(p.outBubble, p.accentDeep, 0.35);
    const outGradient = mixHex(p.outBubble, p.accentDeep, 0.28);

    const outLum = luminanceHex(p.outBubble);
    const outSoftBase = outLum < 0.35 ? mixHex(p.outText, p.accentSoft, 0.45) : mixHex(p.accentDeep, p.outText, 0.35);
    const outSoft = adjustForContrast(outSoftBase, p.outBubble, 4.55, outLum < 0.35 ? 'lighter' : 'darker');
    const outReplyLine = adjustForContrast(outSoft, p.outCodeBg, 4.55, luminanceHex(p.outCodeBg) < 0.35 ? 'lighter' : 'darker');

    const inCodeBox = compositeArgbOver(hexWithArgbAlpha(p.inCodeBg, '1A'), p.inBubble);
    const inCodeLabel = adjustForContrast(p.inCodeBg, inCodeBox, 4.5, isLight ? 'darker' : 'lighter');

    const badgeBg = adjustForContrast(p.accentDeep, '#FFFFFF', 4.6, 'darker');
    const inQuote = mixHex(p.accent, p.secondary, 0.35);
    const actionBarBg = p.headerBg
        ? normalizeHex6(p.headerBg)
        : isLight
            ? mixHex(p.bgSurface, p.outBubble, 0.25)
            : mixHex(p.bgList, p.bgSurface, 0.55);
    const actionBarTitle = adjustForContrast(p.text, actionBarBg, 4.6);
    const actionBarSubtitle = adjustForContrast(p.textDim, actionBarBg, 4.6);
    const actionBarIcon = adjustForContrast(p.text, actionBarBg, 4.6);
    const actionBarSearchHint = adjustForContrast(p.textHint, actionBarBg, 4.55);
    const actionBarTabActive = adjustForContrast(p.accent, actionBarBg, 4.55);
    const actionBarTabUnactive = adjustForContrast(p.textDim, actionBarBg, 4.55);
    const actionBarTabLine = adjustForContrast(p.accent, actionBarBg, 3.1);
    const folderBg = p.folderBg ? normalizeHex6(p.folderBg) : p.bgSurface;
    const folderText = adjustForContrast(p.text, folderBg, 4.6);
    const folderTextDim = adjustForContrast(p.textDim, folderBg, 4.6);
    const folderAccent = adjustForContrast(p.accent, folderBg, 4.55);
    const msgPanelBg = p.composeBg
        ? normalizeHex6(p.composeBg)
        : isLight
            ? p.bgWindow
            : actionBarBg;
    const msgPanelText = adjustForContrast(p.text, msgPanelBg, 4.6);
    const msgPanelHint = adjustForContrast(p.textHint, msgPanelBg, 4.6);
    const msgPanelIcon = adjustForContrast(p.textDim, msgPanelBg, 4.55);
    const msgPanelSend = adjustForContrast(p.accent, msgPanelBg, 4.55);
    const searchBg = p.bgSurface2;
    const searchHint = adjustForContrast(p.textHint, searchBg, 4.6);
    const chatListName = adjustForContrast(p.text, p.bgList, 4.6);
    const chatListMsg = adjustForContrast(p.textDim, p.bgList, 4.6);

    const inBubbleOvl = hexWithArgbAlpha(p.accent, '40');
    const outBubbleOvl = hexWithArgbAlpha(p.accentDeep, '40');
    const inTextSel = hexWithArgbAlpha(p.accent, '55');
    const outTextSel = hexWithArgbAlpha(isLight ? p.accentDeep : p.accent, '55');
    const serviceBgSel = hexWithArgbAlpha(p.accent, '55');

    return {
        isLight,
        trackOff,
        trackDisabled,
        mutedBadge,
        inTable,
        inSurface,
        outTable,
        outGradient,
        outSoft,
        outReplyLine,
        inCodeBox,
        inCodeLabel,
        badgeBg,
        inQuote,
        actionBarBg,
        actionBarTitle,
        actionBarSubtitle,
        actionBarIcon,
        actionBarSearchHint,
        actionBarTabActive,
        actionBarTabUnactive,
        actionBarTabLine,
        folderBg,
        folderText,
        folderTextDim,
        folderAccent,
        msgPanelBg,
        msgPanelText,
        msgPanelHint,
        msgPanelIcon,
        msgPanelSend,
        searchBg,
        searchHint,
        chatListName,
        chatListMsg,
        inBubbleOvl,
        outBubbleOvl,
        inTextSel,
        outTextSel,
        serviceBgSel,
        shadowBubble: isLight ? '#24000000' : '#33000000',
        premiumBg: isLight ? mixHex(p.bgSurface2, p.outBubble, 0.4) : mixHex(p.bgSurface2, p.outBubble, 0.45),
        outFileBg: isLight ? mixHex(p.outBubble, '#FFFFFF', 0.55) : '#F9E3EF',
    };
}

function applyAvatars(d: Record<string, string>, p: ThemePalette, mode: ThemeMode) {
    const isLight = mode === 'light';
    const avatarDark = {
        Red: '#C85F87', Orange: '#D98A6A', Violet: p.secondary, Green: '#5FA98A',
        Cyan: '#5F9FC8', Blue: '#6E7ED6', Pink: p.accent,
    };
    const avatarDark2 = {
        Red: '#A84A72', Orange: '#B87054', Violet: mixHex(p.secondary, '#000000', 0.25), Green: '#4A8A70',
        Cyan: '#4A80A8', Blue: '#5666B0', Pink: p.accentDeep,
    };
    const avatarLight = {
        Red: '#E2708F', Orange: '#E39A86', Violet: '#B58BD6', Green: '#7FBF9E',
        Cyan: '#7FB3CF', Blue: '#8E9AE0', Pink: '#E88FB2',
    };
    const avatarLight2 = {
        Red: '#C25573', Orange: '#C97D6B', Violet: '#9670B8', Green: '#65A183',
        Cyan: '#6595B0', Blue: '#737FC0', Pink: '#C4718F',
    };
    const namesLight = {
        Red: '#B84361', Orange: '#B06A57', Violet: '#7E5AA0', Green: '#4E8A6C',
        Cyan: '#4E7E99', Blue: '#5C68A8', Pink: '#B0416A',
    };
    const defaultSet = {
        Red: '#E17076', Orange: '#FAA774', Violet: '#A695E7', Green: '#7BC862',
        Cyan: '#6EC9CB', Blue: '#65AADD', Pink: '#EE7AAE',
    };

    const primary = p.harmonizeAvatars ? (isLight ? avatarLight : avatarDark) : defaultSet;
    const secondary = p.harmonizeAvatars ? (isLight ? avatarLight2 : avatarDark2) : defaultSet;

    for (const key of Object.keys(primary) as Array<keyof typeof primary>) {
        d[`avatar_background${key}`] = primary[key];
        d[`avatar_background2${key}`] = secondary[key];
        if (p.harmonizeAvatars) {
            d[`avatar_nameInMessage${key}`] = isLight
                ? namesLight[key]
                : key === 'Pink'
                    ? p.accentSoft
                    : primary[key];
        } else {
            d[`avatar_nameInMessage${key}`] = defaultSet[key];
        }
    }

    d['avatar_text'] = '#FFFFFF';
    d['avatar_backgroundSaved'] = isLight ? '#B080C9' : '#5C3A7A';
    d['avatar_background2Saved'] = isLight ? '#C79AD9' : '#7A4A94';
    d['avatar_backgroundArchived'] = isLight ? mixHex(p.line, p.bgSurface2, 0.5) : '#3B3357';
    d['avatar_backgroundArchivedHidden'] = isLight ? '#B080C9' : '#5C3A7A';
    d['avatar_backgroundInProfileBlue'] = isLight ? mixHex(p.bgSurface2, p.accentSoft, 0.4) : mixHex(p.bgSurface2, p.secondary, 0.3);
    d['avatar_backgroundActionBarBlue'] = isLight ? mixHex(p.bgSurface2, p.accentSoft, 0.25) : mixHex(p.bgSurface, p.bgSurface2, 0.5);
    d['avatar_actionBarSelectorBlue'] = hexWithArgbAlpha(p.accent, '33');
    d['avatar_actionBarIconBlue'] = p.text;
    d['avatar_subtitleInProfileBlue'] = p.textDim;
}

export function buildAndroidTheme(
    palette: ThemePalette,
    mode: ThemeMode,
    overrides: Record<string, string> = {},
    dynamicKeys?: string[],
): Record<string, string> {
    const activeKeys = dynamicKeys && dynamicKeys.length > 0 ? dynamicKeys : ANDROID_KEYS;
    const activeSet = dynamicKeys && dynamicKeys.length > 0 ? new Set(dynamicKeys) : ANDROID_KEYS_SET;

    const p = palette;
    const r = deriveRoleColors(p, mode);
    const accent33 = hexWithArgbAlpha(p.accent, '33');
    const accent22 = hexWithArgbAlpha(p.accent, '22');
    const accent1F = hexWithArgbAlpha(p.accent, '1F');
    const accent4D = hexWithArgbAlpha(p.accent, '4D');
    const compactActionBg = r.isLight ? mixHex(p.bgSurface2, p.accentSoft, 0.3) : mixHex(p.bgSurface2, p.accentDeep, 0.25);
    const compactActionText = adjustForContrast(p.text, compactActionBg, 4.65);

    const explicit: Record<string, string> = {
        dialogBackground: p.bgList,
        dialogBackgroundGray: p.bgSurface,
        dialogTextBlack: p.text,
        dialogTextLink: r.isLight ? p.accentDeep : p.accentSoft,
        dialogLinkSelection: accent33,
        dialogTextBlue: r.isLight ? p.accentDeep : p.accentSoft,
        dialogTextBlue2: r.isLight ? p.accentDeep : p.accentSoft,
        dialogTextBlue4: r.isLight ? p.accentDeep : p.accentSoft,
        dialogTextGray: r.isLight ? p.accentDeep : p.accentSoft,
        dialogTextGray2: p.textDim,
        dialogTextGray3: p.textHint,
        dialogTextGray4: p.textHint,
        dialogTextHint: p.textHint,
        dialogInputField: p.bgInput,
        dialogInputFieldActivated: p.accent,
        dialogIcon: p.textDim,
        dialogGrayLine: p.line,
        dialogTopBackground: p.accentDeep,
        dialogShadowLine: p.line,
        dialogSearchBackground: r.searchBg,
        dialogSearchHint: r.searchHint,
        dialogSearchIcon: p.textDim,
        dialogSearchText: p.text,
        dialogFloatingButton: p.accent,
        dialogFloatingButtonPressed: p.accentDeep,
        dialogFloatingIcon: '#FFFFFF',
        dialogEmptyImage: p.textHint,
        dialogEmptyText: p.textDim,
        dialogCheckboxSquareBackground: p.bgSurface2,
        dialogCheckboxSquareCheck: p.accent,
        dialogCheckboxSquareUnchecked: p.textHint,
        dialogCheckboxSquareDisabled: r.trackDisabled,
        dialogRoundCheckBox: p.accent,
        dialogRoundCheckBoxCheck: '#FFFFFF',
        dialogRadioBackground: p.textHint,
        dialogRadioBackgroundChecked: p.accent,
        dialogLineProgress: p.accent,
        dialogLineProgressBackground: r.trackOff,
        dialogButton: p.secondary,
        dialogButtonSelector: accent33,
        dialogScrollGlow: accent33,
        dialog_inlineProgressBackground: p.bgSurface,
        dialog_inlineProgress: p.accent,
        dialogSwipeRemove: r.isLight ? '#C2456C' : '#D9557A',
        dialogReactionMentionBackground: accent33,
        dialog_liveLocationProgress: p.accent,
        dialogCardShadow: r.isLight ? '#1A000000' : '#000000',

        windowBackgroundWhite: p.bgWindow,
        windowBackgroundWhiteBlackText: p.text,
        windowBackgroundWhiteGrayText: p.textDim,
        windowBackgroundWhiteGrayText2: p.textDim,
        windowBackgroundWhiteGrayText3: p.textHint,
        windowBackgroundWhiteGrayText4: p.textDim,
        windowBackgroundWhiteGrayText5: p.textHint,
        windowBackgroundWhiteGrayText6: p.textDim,
        windowBackgroundWhiteGrayText7: p.textHint,
        windowBackgroundWhiteGrayText8: p.textDim,
        windowBackgroundWhiteBlueText: r.isLight ? p.accentDeep : p.accentSoft,
        windowBackgroundWhiteBlueText2: r.isLight ? p.accentDeep : p.accentSoft,
        windowBackgroundWhiteBlueText3: r.isLight ? p.accentDeep : p.accentSoft,
        windowBackgroundWhiteBlueText4: r.isLight ? p.accentDeep : p.accentSoft,
        windowBackgroundWhiteBlueText5: r.isLight ? p.accentDeep : p.accentSoft,
        windowBackgroundWhiteBlueText6: r.isLight ? p.accentDeep : p.accentSoft,
        windowBackgroundWhiteBlueText7: r.isLight ? p.accentDeep : p.accentSoft,
        windowBackgroundWhiteBlueIcon: r.isLight ? p.accent : p.accentSoft,
        windowBackgroundWhiteGreenText: p.green,
        windowBackgroundWhiteGreenText2: p.green,
        windowBackgroundWhiteHintText: p.textHint,
        windowBackgroundWhiteValueText: r.isLight ? p.accentDeep : p.accentSoft,
        windowBackgroundWhiteLinkText: r.isLight ? p.accentDeep : p.accentSoft,
        windowBackgroundWhiteLinkSelection: accent4D,
        windowBackgroundWhiteBlueHeader: p.accent,
        windowBackgroundWhiteGrayIcon: p.textDim,
        windowBackgroundWhiteInputField: p.bgInput,
        windowBackgroundWhiteInputFieldActivated: p.accent,
        windowBackgroundGray: p.bgList,
        windowBackgroundGrayShadow: r.isLight ? '#1A000000' : '#000000',
        windowBackgroundUnchecked: r.trackOff,
        windowBackgroundChecked: p.accent,
        windowBackgroundCheckText: '#FFFFFF',
        progressCircle: p.accent,
        listSelectorSDK21: accent22,
        graySection: p.bgSurface2,
        key_graySectionText: p.textDim,
        emptyListPlaceholder: p.textHint,
        divider: p.line,
        pollCreateIcons: p.textDim,
        table_background: p.bgSurface,
        table_border: p.line,

        switchTrack: r.trackOff,
        switchTrackChecked: p.accent,
        switchTrackBlue: r.trackOff,
        switchTrackBlueChecked: p.accent,
        switchTrackBlueThumb: r.isLight ? '#FFFFFF' : '#D9D2E6',
        switchTrackBlueThumbChecked: '#FFFFFF',
        switchTrackBlueSelector: accent33,
        switchTrackBlueSelectorChecked: hexWithArgbAlpha(p.accent, '55'),
        switch2Track: r.trackOff,
        switch2TrackChecked: p.accent,
        checkboxSquareBackground: p.bgSurface2,
        checkboxSquareCheck: p.accent,
        checkboxSquareUnchecked: p.textHint,
        checkboxSquareDisabled: r.trackDisabled,
        checkbox: r.trackOff,
        checkboxCheck: '#FFFFFF',
        checkboxDisabled: r.trackDisabled,
        radioBackground: p.textHint,
        radioBackgroundChecked: p.accent,
        fastScrollActive: p.accent,
        fastScrollInactive: r.mutedBadge,
        fastScrollText: '#FFFFFF',
        contextProgressInner1: r.trackOff,
        contextProgressOuter1: p.accent,
        contextProgressInner2: r.trackOff,
        contextProgressOuter2: p.accent,
        contextProgressInner3: r.trackOff,
        contextProgressOuter3: p.accent,
        contextProgressInner4: r.trackOff,
        contextProgressOuter4: p.accent,

        actionBarDefault: r.actionBarBg,
        actionBarDefaultSelector: r.isLight ? '#14000000' : '#1AFFFFFF',
        actionBarWhiteSelector: r.isLight ? '#1F000000' : '#1AFFFFFF',
        actionBarDefaultIcon: p.headerBg
            ? r.actionBarIcon
            : r.isLight
                ? mixHex(p.text, p.textDim, 0.25)
                : p.text,
        actionBarDefaultTitle: r.actionBarTitle,
        actionBarDefaultSubtitle: r.actionBarSubtitle,
        actionBarDefaultSearch: p.headerBg ? r.actionBarTitle : p.text,
        actionBarDefaultSearchPlaceholder: p.headerBg ? r.actionBarSearchHint : p.textHint,
        actionBarDefaultSubmenuItem: r.folderText,
        actionBarDefaultSubmenuItemIcon: r.folderTextDim,
        actionBarDefaultSubmenuBackground: r.folderBg,
        actionBarDefaultSubmenuSeparator: p.line,
        actionBarTabActiveText: p.headerBg ? r.actionBarTabActive : p.accent,
        actionBarTabUnactiveText: p.headerBg ? r.actionBarTabUnactive : p.textDim,
        actionBarTabLine: p.headerBg ? r.actionBarTabLine : p.accent,
        actionBarTabSelector: accent1F,
        actionBarActionModeDefault: r.isLight ? mixHex(r.actionBarBg, p.line, 0.35) : mixHex(r.actionBarBg, p.bgSurface2, 0.55),
        actionBarActionModeDefaultIcon: r.actionBarIcon,
        actionBarActionModeDefaultTop: r.isLight ? mixHex(r.actionBarBg, p.line, 0.55) : '#000000',
        actionBarActionModeDefaultSelector: r.isLight ? '#1F000000' : '#1AFFFFFF',
        actionBarActionModeReaction: p.accentDeep,
        actionBarActionModeReactionText: '#FFFFFF',
        actionBarActionModeReactionDot: p.accent,
        actionBarDefaultArchived: r.actionBarBg,
        actionBarDefaultArchivedSelector: r.isLight ? '#14000000' : '#1AFFFFFF',
        actionBarDefaultArchivedIcon: r.actionBarTitle,
        actionBarDefaultArchivedTitle: r.actionBarTitle,
        actionBarDefaultArchivedSearch: p.headerBg ? r.actionBarTitle : p.text,
        actionBarDefaultSearchArchivedPlaceholder: p.headerBg ? r.actionBarSearchHint : p.textHint,
        actionBarBrowser: r.actionBarBg,

        chats_unreadCounter: r.badgeBg,
        chats_unreadCounterMuted: r.mutedBadge,
        chats_unreadCounterText: '#FFFFFF',
        chats_name: r.chatListName,
        chats_nameArchived: p.textDim,
        chats_secretName: r.isLight ? p.accentDeep : p.accentSoft,
        chats_secretIcon: r.isLight ? p.accentDeep : p.accentSoft,
        chats_pinnedIcon: p.textDim,
        chats_pinnedOverlay: accent22,
        chats_message: r.chatListMsg,
        chats_messageArchived: p.textHint,
        chats_message_threeLines: r.chatListMsg,
        chats_nameMessage: r.chatListMsg,
        chats_nameMessageArchived: p.textHint,
        chats_nameMessage_threeLines: r.chatListMsg,
        chats_nameMessageArchived_threeLines: p.textHint,
        chats_date: p.textHint,
        chats_date_bold: p.textDim,
        chats_draft: r.isLight ? p.accentDeep : p.accentSoft,
        chats_attachMessage: p.textHint,
        chats_actionMessage: p.textHint,
        chats_onlineCircle: r.isLight ? '#4FB07C' : p.secondary,
        chats_sentCheck: r.isLight ? p.accent : p.accentSoft,
        chats_sentReadCheck: r.isLight ? p.accent : p.accentSoft,
        chats_sentClock: p.textHint,
        chats_sentError: p.red,
        chats_sentErrorIcon: p.red,
        chats_verifiedBackground: p.secondary,
        chats_verifiedCheck: '#FFFFFF',
        chats_muteIcon: p.textHint,
        chats_mentionIcon: p.accent,
        chats_menuTopShadow: r.isLight ? '#14000000' : '#0A0814',
        chats_menuTopShadowCats: r.isLight ? '#14000000' : '#0A0814',
        chats_menuBackground: r.folderBg,
        chats_menuItemText: r.folderText,
        chats_menuItemIcon: r.folderTextDim,
        chats_menuItemCheck: r.folderAccent,
        chats_menuName: r.folderText,
        chats_menuPhone: r.folderTextDim,
        chats_menuPhoneCats: r.folderTextDim,
        chats_menuTopBackground: r.folderBg,
        chats_menuTopBackgroundCats: r.folderBg,
        chats_actionIcon: '#FFFFFF',
        chats_actionBackground: r.badgeBg,
        chats_actionPressedBackground: p.accent,
        chats_archiveBackground: r.badgeBg,
        chats_archivePinBackground: p.secondary,
        chats_archiveIcon: '#FFFFFF',
        chats_archiveText: p.text,
        chats_archivePullDownBackground: r.mutedBadge,
        chats_archivePullDownBackgroundActive: p.accent,
        chats_tabUnreadActiveBackground: p.accent,
        chats_tabUnreadUnactiveBackground: r.mutedBadge,
        chats_tabletSelectedOverlay: accent1F,
        topics_unreadCounter: r.badgeBg,
        topics_unreadCounterMuted: r.mutedBadge,

        chat_inBubble: p.inBubble,
        chat_inBubbleSelected: p.inBubbleSel,
        chat_inBubbleSelectedOverlay: r.inBubbleOvl,
        chat_inBubbleShadow: r.shadowBubble,
        chat_inTimeText: adjustForContrast(p.inTextDim, p.inBubble, 4.55),
        chat_inTimeSelectedText: adjustForContrast(p.inText, p.inBubbleSel, 4.55),
        chat_inForwardedNameText: r.isLight ? p.accentDeep : p.accentSoft,
        chat_inViaBotNameText: r.isLight ? p.accentDeep : p.accentSoft,
        chat_inReplyLine: p.accent,
        chat_inReplyNameText: r.isLight ? p.accentDeep : p.accentSoft,
        chat_inReplyMessageText: p.inTextDim,
        chat_inCodeBackground: r.inCodeLabel,
        chat_inTextSelectionHighlight: r.inTextSel,
        chat_inFileBackground: r.inSurface,
        chat_inFileBackgroundSelected: r.inTable,
        chat_inLoaderPhoto: r.inTable,
        chat_inMediaIcon: r.isLight ? '#8B6577' : p.inTextDim,
        chat_inViews: p.inTextDim,
        chat_inViewsSelected: p.inText,
        chat_inDownCall: p.green,
        chat_inArticleCodeScrollbarBackground: r.inSurface,

        chat_outBubble: p.outBubble,
        chat_outBubbleSelected: p.outBubbleSel,
        chat_outBubbleSelectedOverlay: r.outBubbleOvl,
        chat_outBubbleShadow: r.shadowBubble,
        chat_outBubbleGradient: '0',
        chat_outBubbleGradient2: '0',
        chat_outBubbleGradient3: '0',
        chat_outBubbleGradientAnimated: '0',
        chat_outTimeText: adjustForContrast(p.outTextDim, p.outBubble, 4.55),
        chat_outTimeSelectedText: adjustForContrast(p.outText, p.outBubbleSel, 4.55),
        chat_outForwardedNameText: r.outSoft,
        chat_outViaBotNameText: r.outSoft,
        chat_outReplyLine: r.outReplyLine,
        chat_outReplyNameText: r.outSoft,
        chat_outReplyMessageText: p.outTextDim,
        chat_outCodeBackground: p.outCodeBg,
        chat_outTextSelectionHighlight: r.outTextSel,
        chat_outTextSelectionCursor: p.accent,
        chat_outSentCheck: r.outSoft,
        chat_outSentCheckRead: r.outSoft,
        chat_outSentClock: p.outTextDim,
        chat_outViews: p.outTextDim,
        chat_outViewsSelected: p.outText,
        chat_outFileBackground: r.outFileBg,
        chat_outFileBackgroundSelected: '#FFFFFF',
        chat_outFileNameText: p.outText,
        chat_outMediaIcon: r.isLight ? '#4A2436' : p.outTextDim,
        chat_outArticleCodeScrollbarBackground: p.outBubble,
        chat_outArticleCodeScrollbar: r.outSoft,
        chat_outReactionButtonBackground: r.outGradient,
        chat_outReactionButtonText: p.outTextDim,
        chat_outReactionButtonTextSelected: p.outText,
        chat_outContactBackground: r.outGradient,
        chat_outUpCall: p.green,
        chat_outLinkSelectBackground: hexWithArgbAlpha(p.accent, '55'),
        chat_outSpokenWord: r.outSoft,

        chat_messageTextIn: p.inText,
        chat_messageTextOut: p.outText,
        chat_messageLinkIn: r.isLight ? p.accentDeep : p.accentSoft,
        chat_messageLinkOut: r.outSoft,
        chat_serviceText: r.isLight ? p.text : p.textDim,
        chat_serviceLink: r.isLight ? p.accentDeep : p.accentSoft,
        chat_serviceIcon: p.textDim,
        chat_serviceBackground: r.isLight
            ? hexWithArgbAlpha(mixHex(p.bgSurface, '#FFFFFF', 0.5), 'CC')
            : hexWithArgbAlpha(p.inBubble, 'CC'),
        chat_serviceBackgroundSelected: r.serviceBgSel,
        chat_serviceBackgroundSelector: accent22,
        chat_selectedBackground: accent22,
        chat_wallpaper: p.bgWindow,
        chat_wallpaper_gradient_to: r.isLight ? mixHex(p.outBubble, p.accentSoft, 0.4) : mixHex(p.bgWindow, p.outBubble, 0.45),
        chat_wallpaper_gradient_rotation: '45',
        key_chat_wallpaper_gradient_to2: r.isLight ? mixHex(p.outBubble, p.accentSoft, 0.4) : mixHex(p.bgWindow, p.outBubble, 0.45),
        key_chat_wallpaper_gradient_to3: r.isLight ? mixHex(p.outBubble, p.accent, 0.25) : p.outBubble,

        // Compact / liquid-glass chat keys (new in DrKLO/Telegram ThemeColors.java)
        chat_compact_background: p.bgWindow,
        chat_compact_backgroundGradient: r.isLight ? p.bgSurface : p.bgList,
        chat_compact_actionBackground: compactActionBg,
        chat_compact_actionText: compactActionText,
        chat_compact_actionIcon: compactActionText,
        chat_compact_outBackground: p.outBubble,
        chat_compact_outAccent: p.accent,
        chat_compact_outAccentFill: hexWithArgbAlpha(p.accent, '2E'),
        chat_compact_outAccentBorder: hexWithArgbAlpha(p.accent, '66'),
        chat_compact_outAccentIcon: r.outSoft,
        chat_compact_outAccentLight: r.outSoft,
        chat_compact_outReplyBackground: hexWithArgbAlpha(p.accentDeep, '28'),
        chat_compact_outReplyLine: r.outReplyLine,
        chat_compact_outReplyText: p.outTextDim,
        chat_compact_outSecondaryText: p.outTextDim,
        chat_compact_outTimeText: adjustForContrast(p.outTextDim, p.outBubble, 4.55),
        chat_compact_outCheck: r.outSoft,
        chat_compact_outTranscribeButton: r.outSoft,
        chat_compact_inTimeText: adjustForContrast(p.inTextDim, p.inBubble, 4.55),
        chat_compact_inWaveform: p.accent,
        chat_compact_inWaveformBackground: r.trackOff,
        chat_compact_inAudioDuration: p.inTextDim,
        chat_compact_inTranscribeButton: r.isLight ? p.accentDeep : p.accentSoft,
        chat_compact_glassOutline: hexWithArgbAlpha(p.line, 'CC'),
        chat_compact_glassHairline: hexWithArgbAlpha(p.line, '99'),
        chat_compact_glassShadow: r.shadowBubble,
        chat_compact_buttonGlassOutline: hexWithArgbAlpha(p.accent, '44'),
        chat_compact_inputGlassOutline: hexWithArgbAlpha(p.line, 'CC'),
        chat_compact_reactionBackground: p.bgSurface2,
        chat_compact_reactionBackgroundSelected: hexWithArgbAlpha(p.accent, '38'),
        chat_compact_reactionText: p.text,
        chat_compact_reactionTextSelected: r.isLight ? p.accentDeep : p.accentSoft,
        chat_compact_botButtonText: r.isLight ? p.accentDeep : p.accentSoft,
        chat_compact_replyText: p.textDim,
        chat_compact_sideButtonIcon: p.textDim,
        chat_compact_spokenWord: p.accent,
        chat_compact_progress: p.accent,
        chat_compact_pullingDownText: p.textDim,
        chat_compact_topicEmptyText: p.textHint,
        chat_compact_topicSeparatorText: p.textDim,
        chat_compact_fadeEdge: p.bgWindow,
        chat_compact_fadeMiddle: hexWithArgbAlpha(p.bgWindow, '99'),

        // Wallet keys (new in DrKLO/Telegram ThemeColors.java)
        wallet_comment: p.textDim,
        wallet_inputCurrency: r.isLight ? p.accentDeep : p.accentSoft,
        wallet_out_commentBorder: hexWithArgbAlpha(r.outSoft, '66'),

        chat_messagePanelBackground: r.msgPanelBg,
        chat_messagePanelShadow: r.isLight ? '#1A000000' : '#000000',
        chat_messagePanelText: r.msgPanelText,
        chat_messagePanelHint: r.msgPanelHint,
        chat_messagePanelCursor: r.msgPanelSend,
        chat_messagePanelIcons: p.composeBg
            ? r.msgPanelIcon
            : r.isLight
                ? mixHex(p.textDim, p.text, 0.2)
                : p.textDim,
        chat_messagePanelSend: r.msgPanelSend,
        chat_messagePanelVoicePressed: r.msgPanelSend,
        chat_messagePanelVoiceBackground: r.badgeBg,
        chat_messagePanelVoiceDelete: p.red,
        chat_messagePanelVoiceDuration: '#FFFFFF',
        chat_messagePanelCancelInlineBot: r.msgPanelIcon,
        chat_topPanelBackground: r.folderBg,
        chat_topPanelClose: r.folderTextDim,
        chat_topPanelLine: p.line,
        chat_topPanelTitle: r.folderText,
        chat_topPanelMessage: r.folderTextDim,
        chat_addContact: r.isLight ? p.accentDeep : p.accentSoft,
        chat_replyPanelIcons: p.textDim,
        chat_replyPanelClose: p.textDim,
        chat_replyPanelName: r.isLight ? p.accentDeep : p.accentSoft,
        chat_replyPanelLine: p.line,
        chat_searchPanelIcons: p.textDim,
        chat_searchPanelText: p.textDim,
        chat_fieldOverlayText: p.accent,
        chat_status: r.isLight ? p.accentDeep : p.accentSoft,
        chat_lockIcon: p.textDim,
        chat_unreadMessagesStartText: p.textDim,
        chat_unreadMessagesStartArrowIcon: p.textDim,
        chat_unreadMessagesStartBackground: r.isLight ? hexWithArgbAlpha(p.bgList, 'E6') : '#88000000',
        chat_secretChatStatusText: p.textDim,
        chat_stickerNameText: '#FFFFFF',
        chat_botButtonText: r.isLight ? p.accentDeep : p.accentSoft,
        chat_botKeyboardButtonBackground: r.isLight ? p.bgSurface2 : p.bgSurface,
        chat_editMediaButton: p.accent,
        chat_botSwitchToInlineText: r.isLight ? p.accentDeep : p.accentSoft,
        chat_stickersHintPanel: p.bgInput,
        chat_gifSaveHintText: r.isLight ? p.text : '#FFFFFF',
        chat_gifSaveHintBackground: r.isLight ? hexWithArgbAlpha(p.bgWindow, 'E6') : hexWithArgbAlpha(p.bgSurface, 'CC'),
        chat_goDownButton: r.isLight ? hexWithArgbAlpha(p.bgWindow, 'F0') : hexWithArgbAlpha(p.bgSurface2, 'F0'),
        chat_goDownButtonCounter: '#FFFFFF',
        chat_goDownButtonCounterBackground: r.badgeBg,
        chat_TextSelectionCursor: p.accent,
        chat_linkSelectBackground: accent4D,
        chat_textSelectBackground: accent4D,
        chat_previewDurationText: '#FFFFFF',
        chat_previewGameText: '#FFFFFF',
        chat_secretTimeText: '#FFFFFF',
        chat_adminText: p.textDim,
        chat_adminSelectedText: p.textDim,
        chat_tagAdmin: p.accent,
        chat_tagCreator: p.secondary,
        chat_reactionServiceButtonBackgroundSelected: hexWithArgbAlpha(p.accent, '40'),
        chat_reactionServiceButtonTextSelected: r.isLight ? p.accentDeep : p.accentSoft,
        chat_attachIcon: p.composeBg
            ? r.msgPanelIcon
            : r.isLight
                ? mixHex(p.textDim, p.text, 0.2)
                : p.textDim,

        chat_emojiPanelBackground: p.composeBg ? r.msgPanelBg : p.bgSurface,
        chat_emojiSearchBackground: p.bgSurface2,
        chat_emojiSearchIcon: p.textHint,
        chat_emojiPanelShadowLine: p.line,
        chat_emojiPanelEmptyText: p.textHint,
        chat_emojiPanelIcon: p.textDim,
        chat_emojiPanelIconSelected: p.accent,
        chat_emojiBottomPanelIcon: p.textDim,
        chat_emojiPanelStickerPackSelector: p.line,
        chat_emojiPanelStickerPackSelectorLine: p.accent,
        chat_emojiPanelBackspace: p.textDim,
        chat_emojiPanelTrendingTitle: p.text,
        chat_emojiPanelStickerSetName: p.textDim,
        chat_emojiPanelStickerSetNameHighlight: p.accent,
        chat_emojiPanelStickerSetNameIcon: p.textDim,
        chat_emojiPanelTrendingDescription: p.textHint,
        chat_emojiPanelNewTrending: p.accent,

        chat_recordedVoiceBackground: r.badgeBg,
        chat_recordedVoiceDarkerBackground: mixHex(r.badgeBg, '#000000', 0.15),
        chat_recordedVoiceProgress: '#66FFFFFF',
        chat_recordedVoiceProgressInner: '#FFFFFF',
        chat_recordedVoicePlayPause: '#FFFFFF',
        chat_recordVoiceCancel: '#FFFFFF',
        chat_recordedVoiceDot: p.accentSoft,
        chat_recordTime: '#FFFFFF',
        chat_msgIvButtonDefaultIn: p.bgSurface2,
        chat_msgIvButtonDefaultInPressed: p.inBubbleSel,
        chat_msgIvButtonDefaultInText: p.text,
        chat_msgIvButtonPrimaryIn: r.badgeBg,
        chat_msgIvButtonPrimaryInPressed: p.accent,
        chat_msgIvButtonPrimaryInText: '#FFFFFF',
        chat_msgIvButtonDefaultOut: mixHex(p.outBubble, p.accentDeep, 0.2),
        chat_msgIvButtonDefaultOutPressed: p.outBubbleSel,
        chat_msgIvButtonDefaultOutText: p.outText,
        chat_msgIvButtonPrimaryOut: r.badgeBg,
        chat_msgIvButtonPrimaryOutPressed: p.accent,
        chat_msgIvButtonPrimaryOutText: '#FFFFFF',

        player_actionBarTitle: p.text,
        player_actionBarSubtitle: p.textDim,
        player_actionBarItems: p.text,
        player_background: p.bgWindow,
        player_time: r.isLight ? p.accentDeep : p.accentSoft,
        player_progress: p.accent,
        player_progressBackground: r.trackOff,
        player_button: p.accent,
        player_buttonActive: p.accentDeep,
        player_actionBarSelector: r.isLight ? '#14000000' : '#1AFFFFFF',
        key_player_progressCachedBackground: accent33,
        inappPlayerBackground: p.bgSurface,
        inappPlayerPerformer: r.isLight ? p.accentDeep : p.accentSoft,
        inappPlayerTitle: p.text,
        inappPlayerPlayPause: p.accent,
        inappPlayerClose: p.textDim,
        returnToCallBackground: r.badgeBg,
        returnToCallMutedBackground: p.bgSurface2,
        returnToCallText: '#FFFFFF',
        text_RedRegular: p.red,
        text_RedBold: p.red,
        fill_RedNormal: r.isLight ? '#C2456C' : '#D9557A',
        fill_RedDark: r.isLight ? '#9E3154' : '#B33F62',
        profile_actionBackground: r.badgeBg,
        profile_actionPressedBackground: p.accent,
        profile_actionIcon: '#FFFFFF',
        profile_title: p.text,
        profile_status: p.textDim,
        profile_verifiedBackground: p.secondary,
        profile_verifiedCheck: '#FFFFFF',
        profile_creatorIcon: p.accent,
        profile_tabText: p.textDim,
        profile_tabSelectedText: p.accent,
        profile_tabSelectedLine: p.accent,
        profile_tabSelector: accent22,
        passport_authorizeBackground: r.badgeBg,
        passport_authorizeBackgroundSelected: p.accentDeep,
        passport_authorizeText: '#FFFFFF',
        featuredStickers_addedIcon: p.accent,
        featuredStickers_buttonProgress: '#FFFFFF',
        featuredStickers_addButton: r.badgeBg,
        featuredStickers_addButton2: p.accentDeep,
        featuredStickers_addButtonPressed: p.accentDeep,
        featuredStickers_removeButtonText: r.outSoft,
        featuredStickers_buttonText: '#FFFFFF',
        featuredStickers_unread: p.accent,
        buttonNeutral: r.isLight ? p.accentDeep : p.accentSoft,
        buttonNeutralText: r.isLight ? p.accentDeep : p.accentSoft,
        stickers_menu: p.bgSurface,
        stickers_menuSelector: accent22,
        files_folderIcon: p.accent,
        files_folderIconBackground: p.bgSurface2,
        files_iconText: '#FFFFFF',
        location_sendLocationBackground: p.green,
        location_sendLocationIcon: '#FFFFFF',
        location_sendLocationText: '#FFFFFF',
        location_sendLiveLocationBackground: r.badgeBg,
        location_sendLiveLocationIcon: '#FFFFFF',
        location_sendLiveLocationText: '#FFFFFF',
        location_liveLocationProgress: p.accent,
        location_placeLocationBackground: p.secondary,
        location_actionIcon: '#FFFFFF',
        location_actionActiveIcon: '#FFFFFF',
        location_actionBackground: r.badgeBg,
        location_actionPressedBackground: p.accent,
        groupcreate_hintText: p.textHint,
        groupcreate_cursor: p.accent,
        groupcreate_sectionShadow: '#000000',
        groupcreate_sectionText: p.text,
        groupcreate_spanText: p.text,
        groupcreate_spanBackground: r.isLight ? p.bgSurface2 : p.accentDeep,
        groupcreate_spanDelete: r.isLight ? p.text : '#FFFFFF',
        contacts_inviteBackground: r.badgeBg,
        contacts_inviteText: '#FFFFFF',
        login_progressInner: p.accent,
        login_progressOuter: r.trackOff,
        picker_enabledButton: r.badgeBg,
        picker_disabledButton: r.mutedBadge,
        picker_badge: r.badgeBg,
        picker_badgeText: '#FFFFFF',
        calls_callReceivedGreenIcon: p.green,
        calls_callReceivedRedIcon: p.red,
        undo_background: r.isLight ? hexWithArgbAlpha(p.bgWindow, 'F0') : hexWithArgbAlpha(p.bgSurface, 'F0'),
        undo_cancelColor: r.isLight ? p.accentDeep : p.accentSoft,
        undo_infoColor: p.text,
        code_keyword: p.codeKeyword,
        code_operator: p.codeOperator,
        code_constant: p.codeFunction,
        code_string: p.codeString,
        code_number: p.codeNumber,
        code_comment: p.codeComment,
        code_function: p.codeFunction,
        iv_background: p.bgWindow,
        iv_backgroundGray: p.bgList,
        iv_navigationBackground: p.bgSurface,
        iv_ab_progress: p.accent,
        share_icon: p.accent,
        share_linkText: r.isLight ? p.accentDeep : p.accentSoft,
        share_linkBackground: p.bgSurface2,
        glass_defaultIcon: r.folderTextDim,
        glass_defaultText: r.folderText,
        glass_tabSelected: r.folderAccent,
        glass_targetMainTabs: r.folderBg,
        glass_targetMainTopPanel: r.actionBarBg,
        glass_tabSelectedText: r.folderAccent,
        glass_tabUnselected: r.folderTextDim,
        telegram_color: p.accent,
        telegram_color_text: r.isLight ? p.accentDeep : p.accentSoft,
        telegram_color_dialogsLogo: p.accent,
        reactionStarSelector: accent33,
        premiumGradientBackgroundOverlay: r.isLight ? '#33000000' : '#66000000',
        statisticChartSignature: p.textDim,
        statisticChartHintLine: r.trackOff,
        statisticChartActiveLine: p.accent,
        statisticChartRipple: accent33,
        statisticChartBackZoomColor: p.accent,
        statisticChartChevronColor: p.textDim,
        statisticChartSignatureAlpha: hexWithArgbAlpha(p.textDim, '99'),
        statisticChartInactivePickerChart: r.trackOff,
        statisticChartActivePickerChart: p.accent,
        gift_ribbon: p.accent,
        gift_ribbon_soldout: r.mutedBadge,
        bot_loadingIcon: p.accent,
        sharedMedia_photoPlaceholder: r.inSurface,
    };

    applyAvatars(explicit, p, mode);

    const chartColors: Record<string, string> = {
        blue: '#6E9FD6', green: p.green, red: p.red, golden: p.gold,
        lightblue: '#8FC8E8', lightgreen: mixHex(p.green, '#FFFFFF', 0.3),
        orange: '#E8A87A', indigo: '#8A8AE0', purple: p.secondary, cyan: '#7FD1E0',
    };

    const resolveKey = (nama: string): string => {
        if (nama in explicit) return explicit[nama];

        // Legacy fallback in case an older cached schema still contains chat_BlurAlpha*
        if (nama === 'chat_BlurAlpha') return r.isLight ? '#12000000' : '#33000000';
        if (nama === 'chat_BlurAlphaSlow') return r.isLight ? '#1A000000' : '#99000000';

        if (nama.startsWith('chat_in')) {
            const ekor = nama.slice('chat_in'.length);
            if (ekor.startsWith('BubbleSelectedOverlay')) return r.inBubbleOvl;
            if (ekor.startsWith('BubbleSelected')) return p.inBubbleSel;
            if (ekor.startsWith('Bubble')) return p.inBubble;
            if (ekor.includes('Text') || ekor.includes('Name') || ekor.includes('Message')) return ekor.includes('Message') ? p.inText : p.inTextDim;
            if (ekor.includes('Link') || ekor.includes('SeekbarSelected') || ekor.includes('Selected')) return r.isLight ? p.accentDeep : p.accentSoft;
            if (ekor.includes('PollCorrect')) return p.green;
            if (ekor.includes('PollWrong')) return p.red;
            if (ekor.includes('Table') || ekor.includes('Divider')) return r.inTable;
            if (ekor.includes('CodeBackground')) return r.inCodeLabel;
            if (ekor.includes('Quote')) return r.inQuote;
            if (ekor.includes('Progress') || ekor.includes('Seekbar') || ekor.includes('Loader')) return r.isLight ? p.accent : p.accentSoft;
            if (ekor.includes('Icon') || ekor.includes('Menu') || ekor.includes('Clock') || ekor.includes('Views')) return p.inTextDim;
            if (ekor.includes('FileBackground') || ekor.includes('Background')) return r.inSurface;
            return p.inTextDim;
        }

        if (nama.startsWith('chat_out')) {
            const ekor = nama.slice('chat_out'.length);
            if (ekor.startsWith('BubbleSelectedOverlay')) return r.outBubbleOvl;
            if (ekor.startsWith('BubbleSelected')) return p.outBubbleSel;
            if (ekor.startsWith('BubbleGradient')) return '0';
            if (ekor.startsWith('Bubble')) return p.outBubble;
            if (ekor.includes('Text') || ekor.includes('Name') || ekor.includes('Message')) return ekor.includes('Message') ? p.outText : p.outTextDim;
            if (ekor.includes('Link') || ekor.includes('Selected')) return r.outSoft;
            if (ekor.includes('PollCorrect')) return p.green;
            if (ekor.includes('PollWrong')) return p.red;
            if (ekor.includes('Table') || ekor.includes('Divider')) return r.outTable;
            if (ekor.includes('CodeBackground')) return p.outCodeBg;
            if (ekor.includes('Quote')) return r.outSoft;
            if (ekor.includes('Progress') || ekor.includes('Seekbar') || ekor.includes('Loader')) return r.outSoft;
            if (ekor.includes('Icon') || ekor.includes('Menu') || ekor.includes('Clock') || ekor.includes('Views')) return p.outTextDim;
            return p.outTextDim;
        }

        const base = nama.replace(/(Selected|Selector|Pressed|Active)$/, '');
        if (base !== nama && base in explicit) {
            const val = explicit[base];
            return val.startsWith('#') ? hexWithArgbAlpha(normalizeHex6(val), '33') : val;
        }

        if (nama.startsWith('voipgroup_')) {
            if (nama.includes('Button') || nama.includes('Sound')) return nama.includes('Active') ? p.accent : p.accentDeep;
            if (nama.includes('Text') || nama.includes('Name') || nama.includes('Icon')) return p.textDim;
            if (nama.includes('Background') || nama.includes('actionBar')) return p.bgSurface;
            if (nama.includes('Progress')) return p.accent;
            if (nama.includes('Green')) return p.green;
            if (nama.includes('Blue')) return p.secondary;
            return p.textDim;
        }

        if (nama.startsWith('statisticChartLine_')) return chartColors[nama.slice('statisticChartLine_'.length)] ?? p.accent;
        if (nama === 'statisticChartLineEmpty') return r.trackOff;
        if (nama.startsWith('color_')) return chartColors[nama.slice('color_'.length)] ?? p.accent;

        const lower = nama.toLowerCase();
        if (lower.includes('premium') || lower.includes('gift') || nama.includes('Coin')) {
            if (nama.includes('Star') || nama.includes('premiumStar')) return p.gold;
            if (nama.includes('Background')) return nama.includes('BottomSheet') ? p.bgSurface : r.premiumBg;
            return p.gold;
        }
        if (nama.includes('stories_circle')) return nama.includes('live') || nama.includes('1') ? p.accent : p.secondary;

        // Generic semantic fallback for future upstream keys!
        if (nama.includes('Shadow') || nama.includes('_shadow')) return r.isLight ? '#1A000000' : '#000000';
        if (['Outline', 'Hairline', 'Divider', 'Separator', 'Border', 'Line', 'grayLine', 'GrayLine'].some((t) => nama.includes(t))) return p.line;
        if (nama.includes('unreadCounter') || nama.includes('Badge')) return nama.includes('Text') ? '#FFFFFF' : r.badgeBg;
        if (lower.includes('verified')) return p.secondary;
        if (['Red', 'Danger', 'Error', 'spam', 'Spam'].some((t) => nama.includes(t))) return p.red;
        if (nama.includes('Green') || nama.includes('Success')) return p.green;
        if (nama.includes('Blue')) return nama.includes('Text') ? (r.isLight ? p.accentDeep : p.accentSoft) : p.secondary;
        if (nama.includes('Selected') || nama.includes('Selector') || nama.includes('Pressed')) return accent33;
        if (['Hint', 'Placeholder', 'Empty', 'Disabled', 'hint'].some((t) => nama.includes(t))) return p.textHint;
        if (['Background', 'Card', 'Panel', 'Section', 'menu', 'Fill'].some((t) => nama.includes(t)) && !nama.includes('Text')) return p.bgSurface;
        if (['Progress', 'Seekbar', 'SeekBar', 'seekBar', 'Track', 'Ripple', 'Circle', 'activeLine', 'ActiveLine', 'cursor', 'Cursor', 'Accent'].some((t) => nama.includes(t))) return p.accent;
        if (nama.includes('Icon') || nama.includes('chooseIcon')) return p.textDim;
        if (['Text', 'Title', 'Name', 'Header', 'Sitename', 'site', 'Description', 'Subtitle', 'Gray', 'Sheet'].some((t) => nama.includes(t))) {
            return nama.includes('Gray') || nama.includes('Sheet') ? p.bgSurface : p.textDim;
        }
        return p.textDim;
    };

    const out: Record<string, string> = {};
    for (const key of activeKeys) {
        out[key] = resolveKey(key);
    }
    for (const [k, v] of Object.entries(overrides)) {
        if (activeSet.has(k) && v.trim() !== '') {
            out[k] = v.trim();
        }
    }
    return out;
}

export const ANDROID_WALLPAPER_COLOR_KEYS = new Set<string>([
    'chat_wallpaper',
    'chat_wallpaper_gradient_to',
    'chat_wallpaper_gradient_rotation',
    'key_chat_wallpaper_gradient_to2',
    'key_chat_wallpaper_gradient_to3',
]);

export function prepareAndroidExportKeys(
    keysMap: Record<string, string>,
    hasEmbeddedWallpaper: boolean,
): Record<string, string> {
    if (!hasEmbeddedWallpaper) return { ...keysMap };
    const out: Record<string, string> = {};
    for (const [k, v] of Object.entries(keysMap)) {
        if (!ANDROID_WALLPAPER_COLOR_KEYS.has(k)) {
            out[k] = v;
        }
    }
    return out;
}

export function buildAtThemeBytes(keysMap: Record<string, string>, jpegBytes?: Uint8Array): Uint8Array {
    const hasWallpaper = Boolean(jpegBytes && jpegBytes.length > 0);
    const exportKeys = prepareAndroidExportKeys(keysMap, hasWallpaper);
    const lines = Object.entries(exportKeys).map(([k, v]) => `${k}=${v}`);
    const text = lines.join('\n') + '\n';
    const enc = new TextEncoder();
    const headerBytes = enc.encode(text);

    if (!hasWallpaper) return headerBytes;

    const startMarker = enc.encode('WPS\n');
    const endMarker = enc.encode('\nWPE\n');
    const combined = new Uint8Array(
        headerBytes.length + startMarker.length + jpegBytes!.length + endMarker.length,
    );
    combined.set(headerBytes, 0);
    combined.set(startMarker, headerBytes.length);
    combined.set(jpegBytes!, headerBytes.length + startMarker.length);
    combined.set(endMarker, headerBytes.length + startMarker.length + jpegBytes!.length);
    return combined;
}

function bytesMatchAt(haystack: Uint8Array, pattern: number[], offset: number): boolean {
    if (offset < 0 || offset + pattern.length > haystack.length) return false;
    for (let i = 0; i < pattern.length; i++) {
        if (haystack[offset + i] !== pattern[i]) return false;
    }
    return true;
}

export function parseAtThemeBytes(bytes: Uint8Array): {
    keys: Record<string, string>;
    wallpaperBytes: Uint8Array | null;
    duplicateKeys: string[];
} {
    const startMarkers: number[][] = [
        [0x0d, 0x0a, 0x57, 0x50, 0x53, 0x0d, 0x0a], // \r\nWPS\r\n
        [0x0a, 0x57, 0x50, 0x53, 0x0a], // \nWPS\n
    ];
    const startAtZero = [0x57, 0x50, 0x53, 0x0a]; // WPS\n at offset 0

    let textEnd = -1;
    let wpStart = -1;

    if (bytesMatchAt(bytes, startAtZero, 0)) {
        textEnd = 0;
        wpStart = startAtZero.length;
    } else {
        for (let i = 0; i < bytes.length; i++) {
            for (const marker of startMarkers) {
                if (bytesMatchAt(bytes, marker, i)) {
                    textEnd = i;
                    wpStart = i + marker.length;
                    break;
                }
            }
            if (wpStart >= 0) break;
        }
    }

    const textSlice = textEnd >= 0 ? bytes.subarray(0, textEnd) : bytes;
    let wallpaperBytes: Uint8Array | null = null;
    if (wpStart >= 0) {
        const rawWallpaper = bytes.slice(wpStart);
        const endMarkers: number[][] = [
            [0x0d, 0x0a, 0x57, 0x50, 0x45, 0x0d, 0x0a], // \r\nWPE\r\n
            [0x0a, 0x57, 0x50, 0x45, 0x0a], // \nWPE\n
            [0x0d, 0x0a, 0x57, 0x50, 0x45], // \r\nWPE
            [0x0a, 0x57, 0x50, 0x45], // \nWPE
            [0x57, 0x50, 0x45, 0x0a], // WPE\n
            [0x57, 0x50, 0x45], // WPE
        ];
        let trimmed = rawWallpaper;
        for (const marker of endMarkers) {
            if (bytesMatchAt(rawWallpaper, marker, rawWallpaper.length - marker.length)) {
                trimmed = rawWallpaper.slice(0, rawWallpaper.length - marker.length);
                break;
            }
        }
        wallpaperBytes = trimmed;
    }

    const text = new TextDecoder('utf-8', { fatal: false }).decode(textSlice);

    const keys: Record<string, string> = {};
    const duplicateKeys: string[] = [];
    for (const rawLine of text.split(/\r?\n/)) {
        const line = rawLine.trim();
        if (!line || line.startsWith('WLS=') || line === 'WPS' || line === 'WPE') continue;
        const eq = line.indexOf('=');
        if (eq < 0) continue;
        const k = line.slice(0, eq).trim();
        const v = line.slice(eq + 1).trim();
        if (k in keys) duplicateKeys.push(k);
        keys[k] = v;
    }

    return { keys, wallpaperBytes, duplicateKeys };
}
