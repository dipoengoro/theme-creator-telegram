package api

import (
	"io"
	"net/http"
	"path/filepath"
	"strings"

	"go.laravel.com/web"

	"app/services/telegram"
)

const maxThemeUploadBytes = 10 * 1024 * 1024

var telegramSenderOverride *telegram.Sender

func SetTelegramSenderForTest(s *telegram.Sender) {
	telegramSenderOverride = s
}

func activeTelegramSender() *telegram.Sender {
	if telegramSenderOverride != nil {
		return telegramSenderOverride
	}
	return telegram.DefaultSender()
}

func requestClientIP(r *web.Request) string {
	ip := r.IP()
	if ip == "" {
		return r.RemoteAddr
	}
	return ip
}

func TelegramStatus(*web.Request) *web.Response {
	return web.JSON(activeTelegramSender().Status())
}

func TelegramConnectStart(r *web.Request) *web.Response {
	sender := activeTelegramSender()
	if !sender.Status().Configured {
		return web.JSON(map[string]string{
			"error": telegram.ErrNotConfigured.Error(),
		}).WithStatus(http.StatusServiceUnavailable)
	}
	if !sender.AllowConnectIP(requestClientIP(r)) {
		return web.JSON(map[string]string{
			"error": telegram.ErrRateLimited.Error(),
		}).WithStatus(http.StatusTooManyRequests)
	}
	res, err := sender.StartConnect(r.Context())
	if err != nil {
		return web.JSON(map[string]string{
			"error": err.Error(),
		}).WithStatus(http.StatusBadGateway)
	}
	return web.JSON(res)
}

func TelegramConnectStatus(r *web.Request) *web.Response {
	sender := activeTelegramSender()
	if !sender.Status().Configured {
		return web.JSON(map[string]string{
			"error": telegram.ErrNotConfigured.Error(),
		}).WithStatus(http.StatusServiceUnavailable)
	}
	code := strings.TrimSpace(r.URL.Query().Get("code"))
	if code == "" {
		return web.JSON(map[string]string{
			"error": "Parameter 'code' tidak boleh kosong.",
		}).WithStatus(http.StatusBadRequest)
	}
	res, err := sender.CheckConnectStatus(r.Context(), code)
	if err != nil {
		return web.JSON(map[string]string{
			"error": err.Error(),
		}).WithStatus(http.StatusBadGateway)
	}
	return web.JSON(res)
}

type telegramSendForm struct {
	Session string      `json:"session"`
	Caption string      `json:"caption"`
	Android *web.Upload `json:"android"`
	Desktop *web.Upload `json:"desktop"`
}

func TelegramSend(r *web.Request) *web.Response {
	sender := activeTelegramSender()
	if !sender.Status().Configured {
		return web.JSON(map[string]string{
			"error": "Bot Telegram belum dikonfigurasi. Isi TELEGRAM_BOT_TOKEN di .env server.",
		}).WithStatus(http.StatusServiceUnavailable)
	}

	form, err := r.Bind[telegramSendForm]()
	if err != nil {
		return web.JSON(map[string]string{"error": "Payload multipart tidak valid."}).WithStatus(http.StatusBadRequest)
	}

	claims, verifyErr := sender.VerifySessionToken(form.Session)
	if verifyErr != nil {
		return web.JSON(map[string]string{
			"error": telegram.ErrInvalidSession.Error(),
		}).WithStatus(http.StatusUnauthorized)
	}

	if !sender.AllowIP(requestClientIP(r)) || !sender.AllowChatID(claims.ChatID) {
		return web.JSON(map[string]string{
			"error": telegram.ErrRateLimited.Error(),
		}).WithStatus(http.StatusTooManyRequests)
	}

	caption := strings.TrimSpace(form.Caption)
	type uploadTarget struct {
		field    string
		ext      string
		upload   *web.Upload
		validate func([]byte) error
	}
	targets := []uploadTarget{
		{field: "android", ext: ".attheme", upload: form.Android, validate: telegram.ValidateAtThemePayload},
		{field: "desktop", ext: ".tdesktop-theme", upload: form.Desktop, validate: telegram.ValidateTDesktopPayload},
	}

	type preparedFile struct {
		filename string
		data     []byte
	}
	var files []preparedFile
	for _, tgt := range targets {
		if tgt.upload == nil {
			continue
		}
		filename := filepath.Base(tgt.upload.Name)
		if !strings.HasSuffix(strings.ToLower(filename), tgt.ext) {
			return web.JSON(map[string]string{
				"error": "Ekstensi berkas " + tgt.field + " harus berakhiran " + tgt.ext,
			}).WithStatus(http.StatusUnprocessableEntity)
		}
		file, openErr := tgt.upload.Open()
		if openErr != nil {
			return web.JSON(map[string]string{
				"error": "Gagal membaca berkas " + filename + ".",
			}).WithStatus(http.StatusUnprocessableEntity)
		}
		data, readErr := io.ReadAll(io.LimitReader(file, maxThemeUploadBytes+1))
		_ = file.Close()
		if readErr != nil || len(data) == 0 || len(data) > maxThemeUploadBytes {
			return web.JSON(map[string]string{
				"error": "Ukuran berkas " + filename + " tidak valid (maks 10 MB).",
			}).WithStatus(http.StatusUnprocessableEntity)
		}
		if valErr := tgt.validate(data); valErr != nil {
			return web.JSON(map[string]string{
				"error": valErr.Error(),
			}).WithStatus(http.StatusUnprocessableEntity)
		}
		files = append(files, preparedFile{filename: filename, data: data})
	}

	if len(files) == 0 {
		return web.JSON(map[string]string{
			"error": "Pilih minimal satu berkas (.attheme atau .tdesktop-theme) untuk dikirim.",
		}).WithStatus(http.StatusUnprocessableEntity)
	}

	var results []telegram.SendResult
	var failures []telegram.SendFailure
	for _, f := range files {
		res, sendErr := sender.SendDocumentToChat(r.Context(), claims.ChatID, claims.Label, f.filename, f.data, caption)
		if sendErr != nil {
			failures = append(failures, telegram.SendFailure{
				Filename:       f.filename,
				RecipientLabel: claims.Label,
				Error:          sendErr.Error(),
			})
			continue
		}
		results = append(results, res)
	}

	if len(results) == 0 && len(failures) > 0 {
		return web.JSON(map[string]any{
			"error":    failures[0].Error,
			"failures": failures,
		}).WithStatus(http.StatusBadGateway)
	}

	return web.JSON(map[string]any{
		"ok":       true,
		"partial":  len(failures) > 0,
		"results":  results,
		"failures": failures,
	})
}
