package telegram

import (
	"archive/zip"
	"bytes"
	"context"
	"crypto/hmac"
	"crypto/rand"
	"crypto/sha256"
	"encoding/base64"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"mime/multipart"
	"net/http"
	"os"
	"regexp"
	"strconv"
	"strings"
	"sync"
	"time"
)

const (
	connectTTL          = 10 * time.Minute
	maxPendingConnects  = 1000
	defaultPollInterval = 1500 * time.Millisecond
	maxUploadSize       = 10 * 1024 * 1024
	sendRateLimit       = 8
	connectRateLimit    = 10
	rateWindow          = 5 * time.Minute
)

var (
	ErrNotConfigured  = errors.New("bot Telegram belum dikonfigurasi di .env server")
	ErrInvalidSession = errors.New("sesi Telegram tidak valid atau sudah kedaluwarsa")
	ErrRateLimited    = errors.New("terlalu banyak permintaan, coba lagi beberapa menit lagi")
	ErrInvalidPayload = errors.New("isi berkas tema tidak valid")
	ErrWebhookActive  = errors.New("bot Telegram sedang memakai webhook sehingga getUpdates tidak tersedia (matikan webhook terlebih dahulu)")

	numericChatIDRe = regexp.MustCompile(`^-?\d+$`)
	connectCodeRe   = regexp.MustCompile(`^[0-9a-f]{32}$`)
	themeKeyLineRe  = regexp.MustCompile(`^[A-Za-z_][A-Za-z0-9_]*=`)
)

type Status struct {
	Configured  bool   `json:"configured"`
	BotUsername string `json:"botUsername,omitempty"`
}

type SessionClaims struct {
	ChatID   string `json:"cid"`
	Label    string `json:"lbl"`
	IssuedAt int64  `json:"iat"`
}

type ConnectStartResult struct {
	Code        string `json:"code"`
	BotUsername string `json:"botUsername"`
	DeepLink    string `json:"deepLink"`
	ExpiresIn   int    `json:"expiresIn"`
}

type ConnectStatusResult struct {
	Status  string `json:"status"` // "pending" | "connected" | "expired"
	Session string `json:"session,omitempty"`
	Label   string `json:"label,omitempty"`
}

type SendResult struct {
	Filename       string `json:"filename"`
	RecipientLabel string `json:"recipientLabel"`
	MessageID      int64  `json:"messageId"`
	FileSize       int64  `json:"fileSize"`
}

type SendFailure struct {
	Filename       string `json:"filename"`
	RecipientLabel string `json:"recipientLabel"`
	Error          string `json:"error"`
}

type Config struct {
	Token           string
	BotUsername     string
	APIBaseURL      string
	PollMinInterval time.Duration
}

type pendingConnect struct {
	createdAt time.Time
	expiresAt time.Time
	connected bool
	session   string
	label     string
}

type Sender struct {
	cfg    Config
	client *http.Client
	hmacKey []byte

	mu             sync.Mutex
	botUsername    string
	pending        map[string]*pendingConnect
	ipBuckets      map[string][]time.Time
	chatBuckets    map[string][]time.Time
	connectBuckets map[string][]time.Time

	pollMu       sync.Mutex
	lastPollAt   time.Time
	lastUpdateID int64
}

var (
	defaultOnce   sync.Once
	defaultSender *Sender
)

func DefaultSender() *Sender {
	defaultOnce.Do(func() {
		defaultSender = FromEnv()
	})
	return defaultSender
}

func FromEnv() *Sender {
	return New(Config{
		Token:       strings.TrimSpace(os.Getenv("TELEGRAM_BOT_TOKEN")),
		BotUsername: strings.TrimSpace(strings.TrimPrefix(os.Getenv("TELEGRAM_BOT_USERNAME"), "@")),
		APIBaseURL:  strings.TrimRight(strings.TrimSpace(os.Getenv("TELEGRAM_API_BASE_URL")), "/"),
	}, nil)
}

func New(cfg Config, client *http.Client) *Sender {
	if cfg.APIBaseURL == "" {
		cfg.APIBaseURL = "https://api.telegram.org"
	}
	if cfg.PollMinInterval <= 0 {
		cfg.PollMinInterval = defaultPollInterval
	}
	if client == nil {
		client = &http.Client{Timeout: 25 * time.Second}
	}
	keySum := sha256.Sum256([]byte("teletheme-tg-session-v1:" + cfg.Token))
	return &Sender{
		cfg:            cfg,
		client:         client,
		hmacKey:        keySum[:],
		botUsername:    strings.TrimSpace(strings.TrimPrefix(cfg.BotUsername, "@")),
		pending:        map[string]*pendingConnect{},
		ipBuckets:      map[string][]time.Time{},
		chatBuckets:    map[string][]time.Time{},
		connectBuckets: map[string][]time.Time{},
	}
}

func (s *Sender) Status() Status {
	s.mu.Lock()
	username := s.botUsername
	s.mu.Unlock()
	return Status{
		Configured:  s.cfg.Token != "",
		BotUsername: username,
	}
}

func (s *Sender) redact(msg string) string {
	if s.cfg.Token == "" {
		return msg
	}
	return strings.ReplaceAll(msg, s.cfg.Token, "[REDACTED]")
}

func (s *Sender) allowBucket(buckets map[string][]time.Time, key string, limit int) bool {
	now := time.Now()
	cutoff := now.Add(-rateWindow)

	s.mu.Lock()
	defer s.mu.Unlock()
	prev := buckets[key]
	var kept []time.Time
	for _, ts := range prev {
		if ts.After(cutoff) {
			kept = append(kept, ts)
		}
	}
	if len(kept) >= limit {
		buckets[key] = kept
		return false
	}
	buckets[key] = append(kept, now)
	return true
}

func (s *Sender) AllowIP(ip string) bool {
	return s.allowBucket(s.ipBuckets, ip, sendRateLimit)
}

func (s *Sender) AllowChatID(chatID string) bool {
	return s.allowBucket(s.chatBuckets, chatID, sendRateLimit)
}

func (s *Sender) AllowConnectIP(ip string) bool {
	return s.allowBucket(s.connectBuckets, ip, connectRateLimit)
}

func (s *Sender) SignSessionToken(chatID, label string) (string, error) {
	if s.cfg.Token == "" {
		return "", ErrNotConfigured
	}
	if !numericChatIDRe.MatchString(chatID) {
		return "", ErrInvalidSession
	}
	claims := SessionClaims{
		ChatID:   chatID,
		Label:    strings.TrimSpace(label),
		IssuedAt: time.Now().Unix(),
	}
	payload, err := json.Marshal(claims)
	if err != nil {
		return "", err
	}
	encodedPayload := base64.RawURLEncoding.EncodeToString(payload)
	mac := hmac.New(sha256.New, s.hmacKey)
	_, _ = mac.Write([]byte(encodedPayload))
	sig := base64.RawURLEncoding.EncodeToString(mac.Sum(nil))
	return encodedPayload + "." + sig, nil
}

func (s *Sender) VerifySessionToken(token string) (SessionClaims, error) {
	if s.cfg.Token == "" {
		return SessionClaims{}, ErrNotConfigured
	}
	token = strings.TrimSpace(token)
	encodedPayload, encodedSig, ok := strings.Cut(token, ".")
	if !ok || encodedPayload == "" || encodedSig == "" || strings.Contains(encodedSig, ".") {
		return SessionClaims{}, ErrInvalidSession
	}
	gotSig, err := base64.RawURLEncoding.DecodeString(encodedSig)
	if err != nil {
		return SessionClaims{}, ErrInvalidSession
	}
	mac := hmac.New(sha256.New, s.hmacKey)
	_, _ = mac.Write([]byte(encodedPayload))
	expectedSig := mac.Sum(nil)
	if !hmac.Equal(gotSig, expectedSig) {
		return SessionClaims{}, ErrInvalidSession
	}
	payload, err := base64.RawURLEncoding.DecodeString(encodedPayload)
	if err != nil {
		return SessionClaims{}, ErrInvalidSession
	}
	var claims SessionClaims
	if err := json.Unmarshal(payload, &claims); err != nil {
		return SessionClaims{}, ErrInvalidSession
	}
	if !numericChatIDRe.MatchString(claims.ChatID) {
		return SessionClaims{}, ErrInvalidSession
	}
	if claims.Label == "" {
		claims.Label = "Akun Telegram"
	}
	return claims, nil
}

func (s *Sender) ResolveBotUsername(ctx context.Context) (string, error) {
	if s.cfg.Token == "" {
		return "", ErrNotConfigured
	}
	s.mu.Lock()
	cached := s.botUsername
	s.mu.Unlock()
	if cached != "" {
		return cached, nil
	}

	endpoint := fmt.Sprintf("%s/bot%s/getMe", s.cfg.APIBaseURL, s.cfg.Token)
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, endpoint, nil)
	if err != nil {
		return "", fmt.Errorf("gagal menyiapkan permintaan getMe: %s", s.redact(err.Error()))
	}
	resp, err := s.client.Do(req)
	if err != nil {
		return "", fmt.Errorf("gagal menghubungi API Telegram: %s", s.redact(err.Error()))
	}
	defer resp.Body.Close()

	body, err := io.ReadAll(io.LimitReader(resp.Body, 32*1024))
	if err != nil {
		return "", fmt.Errorf("gagal membaca respons getMe: %s", s.redact(err.Error()))
	}
	var tgResp struct {
		OK          bool   `json:"ok"`
		Description string `json:"description"`
		Result      struct {
			Username string `json:"username"`
		} `json:"result"`
	}
	if err := json.Unmarshal(body, &tgResp); err != nil {
		return "", fmt.Errorf("respons getMe tidak valid (HTTP %d)", resp.StatusCode)
	}
	if !tgResp.OK || tgResp.Result.Username == "" {
		desc := s.redact(tgResp.Description)
		if desc == "" {
			desc = fmt.Sprintf("HTTP %d", resp.StatusCode)
		}
		return "", fmt.Errorf("gagal mengambil username bot: %s", desc)
	}

	username := strings.TrimPrefix(strings.TrimSpace(tgResp.Result.Username), "@")
	s.mu.Lock()
	s.botUsername = username
	s.mu.Unlock()
	return username, nil
}

func (s *Sender) evictExpiredLocked(now time.Time) {
	for code, entry := range s.pending {
		if now.After(entry.expiresAt) {
			delete(s.pending, code)
		}
	}
	if len(s.pending) >= maxPendingConnects {
		oldestCode := ""
		var oldestTime time.Time
		for code, entry := range s.pending {
			if oldestCode == "" || entry.createdAt.Before(oldestTime) {
				oldestCode = code
				oldestTime = entry.createdAt
			}
		}
		if oldestCode != "" {
			delete(s.pending, oldestCode)
		}
	}
}

func (s *Sender) StartConnect(ctx context.Context) (ConnectStartResult, error) {
	if s.cfg.Token == "" {
		return ConnectStartResult{}, ErrNotConfigured
	}
	username, err := s.ResolveBotUsername(ctx)
	if err != nil {
		return ConnectStartResult{}, err
	}

	var rnd [16]byte
	if _, err := rand.Read(rnd[:]); err != nil {
		return ConnectStartResult{}, fmt.Errorf("gagal membuat kode tautan: %w", err)
	}
	code := hex.EncodeToString(rnd[:])
	now := time.Now()

	s.mu.Lock()
	s.evictExpiredLocked(now)
	s.pending[code] = &pendingConnect{
		createdAt: now,
		expiresAt: now.Add(connectTTL),
	}
	s.mu.Unlock()

	return ConnectStartResult{
		Code:        code,
		BotUsername: username,
		DeepLink:    fmt.Sprintf("https://t.me/%s?start=bind_%s", username, code),
		ExpiresIn:   int(connectTTL.Seconds()),
	}, nil
}

func buildUserLabel(firstName, username string) string {
	firstName = strings.TrimSpace(firstName)
	username = strings.TrimPrefix(strings.TrimSpace(username), "@")
	switch {
	case firstName != "" && username != "":
		return fmt.Sprintf("%s (@%s)", firstName, username)
	case firstName != "":
		return firstName
	case username != "":
		return "@" + username
	default:
		return "Akun Telegram"
	}
}

func (s *Sender) sendTextMessage(ctx context.Context, chatID int64, text string) {
	payload, err := json.Marshal(map[string]any{
		"chat_id": chatID,
		"text":    text,
	})
	if err != nil {
		return
	}
	endpoint := fmt.Sprintf("%s/bot%s/sendMessage", s.cfg.APIBaseURL, s.cfg.Token)
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, endpoint, bytes.NewReader(payload))
	if err != nil {
		return
	}
	req.Header.Set("Content-Type", "application/json")
	resp, err := s.client.Do(req)
	if err == nil && resp != nil {
		_, _ = io.Copy(io.Discard, io.LimitReader(resp.Body, 4096))
		_ = resp.Body.Close()
	}
}

func (s *Sender) PollUpdates(ctx context.Context) error {
	if s.cfg.Token == "" {
		return ErrNotConfigured
	}
	s.pollMu.Lock()
	defer s.pollMu.Unlock()

	if !s.lastPollAt.IsZero() && time.Since(s.lastPollAt) < s.cfg.PollMinInterval {
		return nil
	}
	s.lastPollAt = time.Now()

	reqBody, err := json.Marshal(map[string]any{
		"offset":          s.lastUpdateID + 1,
		"limit":           50,
		"timeout":         0,
		"allowed_updates": []string{"message"},
	})
	if err != nil {
		return err
	}
	endpoint := fmt.Sprintf("%s/bot%s/getUpdates", s.cfg.APIBaseURL, s.cfg.Token)
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, endpoint, bytes.NewReader(reqBody))
	if err != nil {
		return fmt.Errorf("gagal menyiapkan permintaan getUpdates: %s", s.redact(err.Error()))
	}
	req.Header.Set("Content-Type", "application/json")

	resp, err := s.client.Do(req)
	if err != nil {
		return fmt.Errorf("gagal menghubungi API Telegram: %s", s.redact(err.Error()))
	}
	defer resp.Body.Close()

	body, err := io.ReadAll(io.LimitReader(resp.Body, 512*1024))
	if err != nil {
		return fmt.Errorf("gagal membaca respons getUpdates: %s", s.redact(err.Error()))
	}
	if resp.StatusCode == http.StatusConflict {
		return ErrWebhookActive
	}

	var tgResp struct {
		OK          bool   `json:"ok"`
		ErrorCode   int    `json:"error_code"`
		Description string `json:"description"`
		Result      []struct {
			UpdateID int64 `json:"update_id"`
			Message  *struct {
				Date int64  `json:"date"`
				Text string `json:"text"`
				Chat struct {
					ID        int64  `json:"id"`
					Type      string `json:"type"`
					FirstName string `json:"first_name"`
					Username  string `json:"username"`
				} `json:"chat"`
				From *struct {
					FirstName string `json:"first_name"`
					Username  string `json:"username"`
				} `json:"from"`
			} `json:"message"`
		} `json:"result"`
	}
	if err := json.Unmarshal(body, &tgResp); err != nil {
		return fmt.Errorf("respons getUpdates tidak valid (HTTP %d)", resp.StatusCode)
	}
	if !tgResp.OK {
		if tgResp.ErrorCode == http.StatusConflict {
			return ErrWebhookActive
		}
		desc := s.redact(tgResp.Description)
		if desc == "" {
			desc = fmt.Sprintf("HTTP %d", resp.StatusCode)
		}
		return fmt.Errorf("Telegram getUpdates gagal: %s", desc)
	}

	now := time.Now()
	type ackItem struct {
		chatID int64
		text   string
	}
	var acks []ackItem

	s.mu.Lock()
	s.evictExpiredLocked(now)
	for _, upd := range tgResp.Result {
		if upd.UpdateID > s.lastUpdateID {
			s.lastUpdateID = upd.UpdateID
		}
		msg := upd.Message
		if msg == nil || msg.Chat.Type != "private" {
			continue
		}
		fields := strings.Fields(strings.TrimSpace(msg.Text))
		if len(fields) == 0 || fields[0] != "/start" {
			continue
		}
		if len(fields) >= 2 && strings.HasPrefix(fields[1], "bind_") {
			code := strings.TrimPrefix(fields[1], "bind_")
			entry, exists := s.pending[code]
			if !exists || now.After(entry.expiresAt) || entry.connected {
				continue
			}
			firstName := msg.Chat.FirstName
			username := msg.Chat.Username
			if msg.From != nil {
				if msg.From.FirstName != "" {
					firstName = msg.From.FirstName
				}
				if msg.From.Username != "" {
					username = msg.From.Username
				}
			}
			label := buildUserLabel(firstName, username)
			token, signErr := s.SignSessionToken(strconv.FormatInt(msg.Chat.ID, 10), label)
			if signErr != nil {
				continue
			}
			entry.connected = true
			entry.session = token
			entry.label = label
			acks = append(acks, ackItem{
				chatID: msg.Chat.ID,
				text:   "✅ Terhubung ke TeleTheme Studio! Kembali ke browser dan klik Kirim Sekarang untuk menerima berkas tema.",
			})
		} else if msg.Date > 0 && now.Sub(time.Unix(msg.Date, 0)) <= 2*time.Minute {
			acks = append(acks, ackItem{
				chatID: msg.Chat.ID,
				text:   "Untuk menghubungkan akun, buka TeleTheme Studio di browser, klik Kirim Bot, lalu tekan tombol Buka Bot & Tekan Start.",
			})
		}
	}
	s.mu.Unlock()

	for _, ack := range acks {
		s.sendTextMessage(ctx, ack.chatID, ack.text)
	}
	return nil
}

func (s *Sender) CheckConnectStatus(ctx context.Context, code string) (ConnectStatusResult, error) {
	if s.cfg.Token == "" {
		return ConnectStatusResult{}, ErrNotConfigured
	}
	code = strings.TrimSpace(code)
	if !connectCodeRe.MatchString(code) {
		return ConnectStatusResult{Status: "expired"}, nil
	}

	now := time.Now()
	s.mu.Lock()
	entry, exists := s.pending[code]
	if !exists || now.After(entry.expiresAt) {
		delete(s.pending, code)
		s.mu.Unlock()
		return ConnectStatusResult{Status: "expired"}, nil
	}
	if entry.connected {
		res := ConnectStatusResult{
			Status:  "connected",
			Session: entry.session,
			Label:   entry.label,
		}
		delete(s.pending, code)
		s.mu.Unlock()
		return res, nil
	}
	s.mu.Unlock()

	pollErr := s.PollUpdates(ctx)

	s.mu.Lock()
	entry, exists = s.pending[code]
	if !exists || time.Now().After(entry.expiresAt) {
		delete(s.pending, code)
		s.mu.Unlock()
		return ConnectStatusResult{Status: "expired"}, nil
	}
	if entry.connected {
		res := ConnectStatusResult{
			Status:  "connected",
			Session: entry.session,
			Label:   entry.label,
		}
		delete(s.pending, code)
		s.mu.Unlock()
		return res, nil
	}
	s.mu.Unlock()

	if pollErr != nil {
		return ConnectStatusResult{}, pollErr
	}
	return ConnectStatusResult{Status: "pending"}, nil
}

func ValidateAtThemePayload(data []byte) error {
	if len(data) == 0 || len(data) > maxUploadSize {
		return ErrInvalidPayload
	}
	textBytes := data
	for _, marker := range [][]byte{
		[]byte("\r\nWPS\r\n"),
		[]byte("\nWPS\n"),
	} {
		if idx := bytes.Index(data, marker); idx >= 0 {
			textBytes = data[:idx]
			break
		}
	}
	if bytes.HasPrefix(data, []byte("WPS\n")) {
		textBytes = nil
	}
	for _, rawLine := range bytes.Split(textBytes, []byte("\n")) {
		line := strings.TrimSpace(string(rawLine))
		if themeKeyLineRe.MatchString(line) {
			return nil
		}
	}
	return fmt.Errorf("%w: berkas .attheme harus memuat pasangan kunci=nilai tema Telegram", ErrInvalidPayload)
}

func ValidateTDesktopPayload(data []byte) error {
	if len(data) == 0 || len(data) > maxUploadSize {
		return ErrInvalidPayload
	}
	zr, err := zip.NewReader(bytes.NewReader(data), int64(len(data)))
	if err != nil {
		return fmt.Errorf("%w: berkas .tdesktop-theme harus berupa arsip ZIP valid", ErrInvalidPayload)
	}
	for _, f := range zr.File {
		if f.Name == "colors.tdesktop-theme" {
			return nil
		}
	}
	return fmt.Errorf("%w: arsip .tdesktop-theme tidak berisi colors.tdesktop-theme", ErrInvalidPayload)
}

func (s *Sender) SendDocumentToChat(ctx context.Context, chatID, label, filename string, data []byte, caption string) (SendResult, error) {
	if s.cfg.Token == "" {
		return SendResult{}, ErrNotConfigured
	}
	if !numericChatIDRe.MatchString(chatID) {
		return SendResult{}, ErrInvalidSession
	}

	var buf bytes.Buffer
	mw := multipart.NewWriter(&buf)
	_ = mw.WriteField("chat_id", chatID)
	if strings.TrimSpace(caption) != "" {
		if len(caption) > 1000 {
			caption = caption[:1000]
		}
		_ = mw.WriteField("caption", caption)
	}

	part, err := mw.CreateFormFile("document", filename)
	if err != nil {
		return SendResult{}, errors.New(s.redact(err.Error()))
	}
	if _, err := part.Write(data); err != nil {
		return SendResult{}, errors.New(s.redact(err.Error()))
	}
	if err := mw.Close(); err != nil {
		return SendResult{}, errors.New(s.redact(err.Error()))
	}

	endpoint := fmt.Sprintf("%s/bot%s/sendDocument", s.cfg.APIBaseURL, s.cfg.Token)
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, endpoint, &buf)
	if err != nil {
		return SendResult{}, fmt.Errorf("gagal menyiapkan permintaan Telegram: %s", s.redact(err.Error()))
	}
	req.Header.Set("Content-Type", mw.FormDataContentType())

	resp, err := s.client.Do(req)
	if err != nil {
		return SendResult{}, fmt.Errorf("gagal menghubungi API Telegram: %s", s.redact(err.Error()))
	}
	defer resp.Body.Close()

	body, err := io.ReadAll(io.LimitReader(resp.Body, 64*1024))
	if err != nil {
		return SendResult{}, fmt.Errorf("gagal membaca respons API Telegram: %s", s.redact(err.Error()))
	}

	var tgResp struct {
		OK          bool   `json:"ok"`
		Description string `json:"description"`
		Result      struct {
			MessageID int64 `json:"message_id"`
			Document  struct {
				FileSize int64 `json:"file_size"`
			} `json:"document"`
		} `json:"result"`
	}
	if err := json.Unmarshal(body, &tgResp); err != nil {
		return SendResult{}, fmt.Errorf("respons API Telegram tidak valid (HTTP %d)", resp.StatusCode)
	}
	if !tgResp.OK {
		msg := s.redact(tgResp.Description)
		if msg == "" {
			msg = fmt.Sprintf("HTTP %d", resp.StatusCode)
		}
		return SendResult{}, fmt.Errorf("Telegram menolak pengiriman: %s", msg)
	}

	fileSize := tgResp.Result.Document.FileSize
	if fileSize == 0 {
		fileSize = int64(len(data))
	}
	return SendResult{
		Filename:       filename,
		RecipientLabel: label,
		MessageID:      tgResp.Result.MessageID,
		FileSize:       fileSize,
	}, nil
}
