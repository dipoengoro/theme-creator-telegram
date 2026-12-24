package feature_test

import (
	"archive/zip"
	"bytes"
	"encoding/json"
	"mime/multipart"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"go.laravel.com/laraveltest"

	apiHandler "app/handlers/api"
	"app/services/telegram"
	"app/services/theme"
	"app/tests"
)

func TestHealthAndSchemaEndpoints(t *testing.T) {
	client := tests.New(t)

	client.Get("/up").AssertOK()

	client.Get("/api/health").
		AssertOK().
		AssertJSONPath("status", "ok").
		AssertJSONPath("service", "theme-creator").
		AssertJSONPath("stack", "laravel-go+svelte")

	client.Get("/api/schema").
		AssertOK().
		AssertJSONPath("meta.androidCount", 862).
		AssertJSONPath("meta.desktopCount", 564)

	if got := len(theme.BuiltinPresets()); got != 10 {
		t.Fatalf("expected 10 presets, got %d", got)
	}
	if got := len(theme.AndroidKeys()); got != 862 {
		t.Fatalf("expected 862 android keys, got %d", got)
	}
	if got := len(theme.DesktopKeys()); got != 564 {
		t.Fatalf("expected 564 desktop keys, got %d", got)
	}
}

func TestStudioRendersAndRewritesSubpath(t *testing.T) {
	client := tests.New(t)

	res := client.Get("/")
	res.AssertOK()
	if !strings.Contains(res.Body, "Studio") {
		t.Fatalf("expected Inertia Studio component in response")
	}

	subRes := client.Client.WithIP("172.18.0.10").WithHeader("X-Forwarded-Prefix", "/theme").Get("/")
	subRes.AssertOK()
	if !strings.Contains(subRes.Body, `"/theme/build/`) {
		t.Fatalf("expected /theme/build/ assets in rewritten HTML")
	}
	if strings.Contains(subRes.Body, `"/build/`) {
		t.Fatalf("found unrewritten /build/ asset path in HTML")
	}
	if !strings.Contains(subRes.Body, `"url":"/theme/"`) && !strings.Contains(subRes.Body, `&quot;url&quot;:&quot;/theme/&quot;`) {
		t.Fatalf("expected Inertia page url to be /theme/")
	}

	untrusted := client.WithHeader("X-Forwarded-Prefix", "/evil").Get("/")
	untrusted.AssertOK()
	if strings.Contains(untrusted.Body, "/evil/build/") {
		t.Fatalf("expected untrusted X-Forwarded-Prefix to be ignored")
	}
}

func TestAndroidAuditAndDesktopAudit(t *testing.T) {
	client := tests.New(t)

	client.PostJSON("/api/audit/android", map[string]any{
		"mode": "dark",
		"keys": map[string]string{
			"chat_inBubble":          "#241E3E",
			"chat_messageTextIn":     "#2A2246",
			"chat_outBubbleGradient": "#FF00AA",
		},
	}).AssertOK().
		AssertJSONPath("allOk", false).
		AssertJSONPath("contrastFailed", 2)

	client.PostJSON("/api/audit/desktop", map[string]any{
		"mode": "dark",
		"keys": map[string]string{
			"windowBg": "#171226",
			"windowFg": "#EFE8FA",
		},
	}).AssertOK().
		AssertJSONPath("allOk", false)
}

func TestTrustedHostsInProduction(t *testing.T) {
	client := tests.New(t, laraveltest.Env(map[string]string{
		"APP_ENV": "production",
		"APP_URL": "https://theme.dipo.sh",
	}))

	reqHealth, _ := http.NewRequest(http.MethodGet, "/api/health", nil)
	reqHealth.Host = "theme.dipo.sh"
	client.Client.Do(reqHealth).AssertOK()

	statusRes := client.Client.WithIP("172.18.0.10").
		WithHeader("X-Forwarded-Host", "status.dipo.sh").
		WithHeader("X-Forwarded-Prefix", "/theme").
		Get("/")
	statusRes.AssertOK()
	if !strings.Contains(statusRes.Body, `"/theme/build/`) {
		t.Fatalf("expected /theme/build/ for status.dipo.sh subpath")
	}

	reqEvil, _ := http.NewRequest(http.MethodGet, "/", nil)
	reqEvil.Host = "evil.example"
	client.Client.Do(reqEvil).AssertStatus(http.StatusBadRequest)
}

func makeTestTDesktopZip(t *testing.T) []byte {
	t.Helper()
	var buf bytes.Buffer
	zw := zip.NewWriter(&buf)
	w, err := zw.Create("colors.tdesktop-theme")
	if err != nil {
		t.Fatal(err)
	}
	_, _ = w.Write([]byte("windowBg: #171226;\nwindowFg: #F3ECF9;\n"))
	if err := zw.Close(); err != nil {
		t.Fatal(err)
	}
	return buf.Bytes()
}

func buildSendMultipart(t *testing.T, session string, files map[string]struct {
	filename string
	data     []byte
}) (string, []byte) {
	t.Helper()
	var buf bytes.Buffer
	mw := multipart.NewWriter(&buf)
	if session != "" {
		_ = mw.WriteField("session", session)
	}
	_ = mw.WriteField("caption", "test theme caption")
	for fieldName, f := range files {
		part, err := mw.CreateFormFile(fieldName, f.filename)
		if err != nil {
			t.Fatal(err)
		}
		_, _ = part.Write(f.data)
	}
	_ = mw.Close()
	return mw.FormDataContentType(), buf.Bytes()
}

func TestTelegramUnconfiguredFailClosed(t *testing.T) {
	client := tests.New(t)
	defer apiHandler.SetTelegramSenderForTest(nil)

	apiHandler.SetTelegramSenderForTest(telegram.New(telegram.Config{}, nil))

	client.Get("/api/telegram/status").
		AssertOK().
		AssertJSONPath("configured", false)

	client.PostJSON("/api/telegram/connect", map[string]any{}).
		AssertStatus(http.StatusServiceUnavailable)

	ct, body := buildSendMultipart(t, "fake.token", map[string]struct {
		filename string
		data     []byte
	}{
		"android": {filename: "test.attheme", data: []byte("chat_inBubble=#241E3E\n")},
	})
	client.PostBody("/api/telegram/send", ct, body).AssertStatus(http.StatusServiceUnavailable)
}

func TestTelegramDeepLinkConnectAndSend(t *testing.T) {
	client := tests.New(t)
	defer apiHandler.SetTelegramSenderForTest(nil)

	var updates []map[string]any
	var sentDocs []struct {
		chatID   string
		threadID string
		filename string
	}
	ackSent := false

	mockTG := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		switch {
		case strings.HasSuffix(r.URL.Path, "/getMe"):
			_ = json.NewEncoder(w).Encode(map[string]any{
				"ok":     true,
				"result": map[string]any{"username": "TestThemeBot"},
			})
		case strings.HasSuffix(r.URL.Path, "/getUpdates"):
			_ = json.NewEncoder(w).Encode(map[string]any{
				"ok":     true,
				"result": updates,
			})
			updates = nil
		case strings.HasSuffix(r.URL.Path, "/sendMessage"):
			ackSent = true
			_ = json.NewEncoder(w).Encode(map[string]any{
				"ok":     true,
				"result": map[string]any{"message_id": 10},
			})
		case strings.HasSuffix(r.URL.Path, "/sendDocument"):
			_ = r.ParseMultipartForm(4 * 1024 * 1024)
			filename := ""
			if fh := r.MultipartForm.File["document"]; len(fh) > 0 {
				filename = fh[0].Filename
			}
			sentDocs = append(sentDocs, struct {
				chatID   string
				threadID string
				filename string
			}{
				chatID:   r.FormValue("chat_id"),
				threadID: r.FormValue("message_thread_id"),
				filename: filename,
			})
			_ = json.NewEncoder(w).Encode(map[string]any{
				"ok": true,
				"result": map[string]any{
					"message_id": 42,
					"document":   map[string]any{"file_size": 128},
				},
			})
		default:
			w.WriteHeader(http.StatusNotFound)
		}
	}))
	defer mockTG.Close()

	apiHandler.SetTelegramSenderForTest(telegram.New(telegram.Config{
		Token:           "123:supersecret",
		APIBaseURL:      mockTG.URL,
		PollMinInterval: 1 * time.Millisecond,
	}, mockTG.Client()))

	// 1. Start connect auto-resolves username via getMe
	startRes := client.PostJSON("/api/telegram/connect", map[string]any{}).
		AssertOK().
		AssertJSONPath("botUsername", "TestThemeBot")

	var startPayload struct {
		Code     string `json:"code"`
		DeepLink string `json:"deepLink"`
	}
	if err := json.Unmarshal([]byte(startRes.Body), &startPayload); err != nil {
		t.Fatalf("failed parsing connect start: %v", err)
	}
	if startPayload.DeepLink != "https://t.me/TestThemeBot?start=bind_"+startPayload.Code {
		t.Fatalf("unexpected deepLink: %s", startPayload.DeepLink)
	}

	// 2. Status before /start is pending
	client.Get("/api/telegram/connect/status?code="+startPayload.Code).
		AssertOK().
		AssertJSONPath("status", "pending")

	// 3. Group chat /start bind_<code> must be ignored
	time.Sleep(5 * time.Millisecond)
	updates = []map[string]any{
		{
			"update_id": 100,
			"message": map[string]any{
				"date": time.Now().Unix(),
				"text": "/start bind_" + startPayload.Code,
				"chat": map[string]any{"id": -100555, "type": "group", "title": "Group"},
			},
		},
	}
	client.Get("/api/telegram/connect/status?code="+startPayload.Code).
		AssertOK().
		AssertJSONPath("status", "pending")

	// 4. Private chat /start bind_<code> connects and returns signed session
	time.Sleep(5 * time.Millisecond)
	updates = []map[string]any{
		{
			"update_id": 101,
			"message": map[string]any{
				"date": time.Now().Unix(),
				"text": "/start bind_" + startPayload.Code,
				"chat": map[string]any{"id": 987654321, "type": "private", "first_name": "Dipo", "username": "diposh"},
				"from": map[string]any{"first_name": "Dipo", "username": "diposh"},
			},
		},
	}
	connRes := client.Get("/api/telegram/connect/status?code="+startPayload.Code).
		AssertOK().
		AssertJSONPath("status", "connected").
		AssertJSONPath("label", "Dipo (@diposh)")

	var connPayload struct {
		Session string `json:"session"`
	}
	if err := json.Unmarshal([]byte(connRes.Body), &connPayload); err != nil || connPayload.Session == "" {
		t.Fatalf("expected non-empty session token, got %s", connRes.Body)
	}
	if strings.Contains(connRes.Body, "supersecret") {
		t.Fatalf("session response leaked bot token!")
	}
	if !ackSent {
		t.Fatalf("expected confirmation sendMessage to be called")
	}

	// 5. One-time redemption: polling the same code again returns expired
	client.Get("/api/telegram/connect/status?code="+startPayload.Code).
		AssertOK().
		AssertJSONPath("status", "expired")

	// 6. Send with missing or tampered session -> 401
	validFiles := map[string]struct {
		filename string
		data     []byte
	}{
		"android": {filename: "theme.attheme", data: []byte("chat_inBubble=#241E3E\n")},
	}
	ctBad, bodyBad := buildSendMultipart(t, connPayload.Session+"tampered", validFiles)
	client.PostBody("/api/telegram/send", ctBad, bodyBad).AssertStatus(http.StatusUnauthorized)

	// 7. Send with invalid .attheme content -> 422
	ctInvAt, bodyInvAt := buildSendMultipart(t, connPayload.Session, map[string]struct {
		filename string
		data     []byte
	}{
		"android": {filename: "bad.attheme", data: []byte("not a valid theme file")},
	})
	client.PostBody("/api/telegram/send", ctInvAt, bodyInvAt).AssertStatus(http.StatusUnprocessableEntity)

	// 8. Send with invalid .tdesktop-theme content -> 422
	ctInvDesk, bodyInvDesk := buildSendMultipart(t, connPayload.Session, map[string]struct {
		filename string
		data     []byte
	}{
		"desktop": {filename: "bad.tdesktop-theme", data: []byte("not a zip")},
	})
	client.PostBody("/api/telegram/send", ctInvDesk, bodyInvDesk).AssertStatus(http.StatusUnprocessableEntity)

	// 9. Send valid .attheme + .tdesktop-theme without any PIN -> 200 OK
	ctOk, bodyOk := buildSendMultipart(t, connPayload.Session, map[string]struct {
		filename string
		data     []byte
	}{
		"android": {filename: "dipo.attheme", data: []byte("windowBackgroundWhite=#FFFFFF\nchat_inBubble=#F0F0F0\n")},
		"desktop": {filename: "dipo.tdesktop-theme", data: makeTestTDesktopZip(t)},
	})
	client.PostBody("/api/telegram/send", ctOk, bodyOk).
		AssertOK().
		AssertJSONPath("ok", true).
		AssertJSONPath("partial", false)

	if len(sentDocs) != 2 {
		t.Fatalf("expected 2 documents delivered, got %d", len(sentDocs))
	}
	for _, d := range sentDocs {
		if d.chatID != "987654321" || d.threadID != "" {
			t.Fatalf("unexpected delivery target: %+v", d)
		}
	}
}

func TestAgentDiscoveryAndThemeAPI(t *testing.T) {
	client := tests.New(t)

	llmsRes := client.Get("/llms.txt").AssertOK()
	for _, needle := range []string{"/mcp", "/api/theme/compose", "/api/theme/build", "/?theme="} {
		if !strings.Contains(llmsRes.Body, needle) {
			t.Fatalf("expected /llms.txt to mention %q", needle)
		}
	}

	client.Get("/openapi.json").
		AssertOK().
		AssertJSONPath("openapi", "3.1.0")

	for _, tc := range []map[string]any{
		{"name": "Cyber Neon", "mode": "dark", "seed": "#00D4FF", "variant": "vibrant", "chromeStyle": "bold", "contrast": "high"},
		{"name": "Matcha Siang", "mode": "light", "seed": "#4C8547", "variant": "tonal_spot", "chromeStyle": "tinted", "contrast": "standard"},
	} {
		compRes := client.PostJSON("/api/theme/compose", tc).
			AssertOK().
			AssertJSONPath("androidAudit.allOk", true).
			AssertJSONPath("desktopAudit.allOk", true)

		var parsed struct {
			PreviewURL string `json:"previewUrl"`
		}
		if err := json.Unmarshal([]byte(compRes.Body), &parsed); err != nil || !strings.Contains(parsed.PreviewURL, "/?theme=") {
			t.Fatalf("expected previewUrl containing /?theme=, got %s", compRes.Body)
		}
	}

	atRes := client.PostJSON("/api/theme/build", map[string]any{
		"name":        "Cyber Neon",
		"mode":        "dark",
		"seed":        "#00D4FF",
		"chromeStyle": "bold",
		"platform":    "android",
		"format":      "file",
	}).AssertOK()
	if !strings.Contains(atRes.Body, "chat_inBubble=") || !strings.Contains(atRes.Body, "chat_outBubbleGradient=0") {
		t.Fatalf("expected valid .attheme payload from /api/theme/build")
	}

	zipRes := client.PostJSON("/api/theme/build", map[string]any{
		"name":        "Cyber Neon",
		"mode":        "dark",
		"seed":        "#00D4FF",
		"chromeStyle": "bold",
		"platform":    "desktop",
		"format":      "file",
	}).AssertOK()
	zr, err := zip.NewReader(bytes.NewReader([]byte(zipRes.Body)), int64(len(zipRes.Body)))
	if err != nil {
		t.Fatalf("expected valid zip from desktop /api/theme/build: %v", err)
	}
	foundColors := false
	for _, f := range zr.File {
		if f.Name == "colors.tdesktop-theme" {
			foundColors = true
		}
	}
	if !foundColors {
		t.Fatalf("desktop zip missing colors.tdesktop-theme")
	}
}

func TestMCPEndpointStreamableHTTP(t *testing.T) {
	client := tests.New(t)

	// 1. initialize without auth or CSRF
	initRes := client.PostJSON("/mcp", map[string]any{
		"jsonrpc": "2.0",
		"id":      1,
		"method":  "initialize",
		"params":  map[string]any{"protocolVersion": "2025-03-26"},
	}).AssertOK().
		AssertJSONPath("result.protocolVersion", "2025-03-26").
		AssertJSONPath("result.serverInfo.name", "teletheme-studio")
	if initRes.Header.Get("WWW-Authenticate") != "" {
		t.Fatalf("MCP must never return WWW-Authenticate header")
	}

	// 2. notification -> 202
	client.PostJSON("/mcp", map[string]any{
		"jsonrpc": "2.0",
		"method":  "notifications/initialized",
	}).AssertStatus(http.StatusAccepted)

	// 3. tools/list -> 5 tools
	listRes := client.PostJSON("/mcp", map[string]any{
		"jsonrpc": "2.0",
		"id":      2,
		"method":  "tools/list",
	}).AssertOK()
	for _, toolName := range []string{"list_presets", "compose_theme", "build_theme_files", "audit_theme", "get_official_keys"} {
		if !strings.Contains(listRes.Body, `"`+toolName+`"`) {
			t.Fatalf("tools/list missing %s: %s", toolName, listRes.Body)
		}
	}

	// 4. tools/call compose_theme
	client.PostJSON("/mcp", map[string]any{
		"jsonrpc": "2.0",
		"id":      3,
		"method":  "tools/call",
		"params": map[string]any{
			"name": "compose_theme",
			"arguments": map[string]any{
				"name":        "Sunset Violet",
				"mode":        "dark",
				"seed":        "#A855F7",
				"variant":     "expressive",
				"chromeStyle": "bold",
			},
		},
	}).AssertOK().
		AssertJSONPath("result.isError", false).
		AssertJSONPath("result.structuredContent.androidAudit.allOk", true).
		AssertJSONPath("result.structuredContent.desktopAudit.allOk", true)

	// 5. tools/call build_theme_files
	client.PostJSON("/mcp", map[string]any{
		"jsonrpc": "2.0",
		"id":      4,
		"method":  "tools/call",
		"params": map[string]any{
			"name": "build_theme_files",
			"arguments": map[string]any{
				"name":     "Sunset Violet",
				"mode":     "dark",
				"seed":     "#A855F7",
				"platform": "both",
			},
		},
	}).AssertOK().
		AssertJSONPath("result.isError", false).
		AssertJSONPath("result.structuredContent.android.filename", "Sunset-Violet.attheme").
		AssertJSONPath("result.structuredContent.desktop.filename", "Sunset-Violet.tdesktop-theme")

	// 6. DNS rebinding protection: untrusted Origin -> 403
	client.WithHeader("Origin", "https://evil.example").PostJSON("/mcp", map[string]any{
		"jsonrpc": "2.0",
		"id":      5,
		"method":  "ping",
	}).AssertStatus(http.StatusForbidden)

	// 7. GET /mcp -> 405, DELETE /mcp -> 204
	client.Get("/mcp").AssertStatus(http.StatusMethodNotAllowed)
	reqDel, _ := http.NewRequest(http.MethodDelete, "/mcp", nil)
	client.Client.Do(reqDel).AssertStatus(http.StatusNoContent)
}
