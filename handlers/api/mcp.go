package api

import (
	"encoding/base64"
	"encoding/json"
	"io"
	"net/http"
	"net/url"
	"strings"
	"sync"
	"time"

	"go.laravel.com/web"

	"app/services/theme"
)

const (
	mcpProtocolVersion = "2025-03-26"
	mcpMaxBodyBytes    = 128 * 1024
	mcpRateLimit       = 60
	mcpRateWindow      = 1 * time.Minute
)

var (
	mcpRateMu      sync.Mutex
	mcpRateBuckets = map[string][]time.Time{}
)

type jsonRPCRequest struct {
	JSONRPC string          `json:"jsonrpc"`
	ID      any             `json:"id"`
	Method  string          `json:"method"`
	Params  json.RawMessage `json:"params,omitempty"`
}

func mcpAllowIP(ip string) bool {
	now := time.Now()
	cutoff := now.Add(-mcpRateWindow)
	mcpRateMu.Lock()
	defer mcpRateMu.Unlock()
	prev := mcpRateBuckets[ip]
	var kept []time.Time
	for _, ts := range prev {
		if ts.After(cutoff) {
			kept = append(kept, ts)
		}
	}
	if len(kept) >= mcpRateLimit {
		mcpRateBuckets[ip] = kept
		return false
	}
	mcpRateBuckets[ip] = append(kept, now)
	return true
}

func mcpOriginAllowed(origin string) bool {
	origin = strings.TrimSpace(origin)
	if origin == "" {
		return true
	}
	u, err := url.Parse(origin)
	if err != nil {
		return false
	}
	host := strings.ToLower(u.Hostname())
	switch host {
	case "theme.dipo.sh", "status.dipo.sh", "localhost", "127.0.0.1":
		return true
	default:
		return false
	}
}

func mcpResult(id any, result any) *web.Response {
	return web.JSON(map[string]any{
		"jsonrpc": "2.0",
		"id":      id,
		"result":  result,
	})
}

func mcpError(id any, code int, msg string) *web.Response {
	return web.JSON(map[string]any{
		"jsonrpc": "2.0",
		"id":      id,
		"error": map[string]any{
			"code":    code,
			"message": msg,
		},
	})
}

func mcpToolList() []map[string]any {
	return []map[string]any{
		{
			"name":        "list_presets",
			"description": "List TeleTheme Studio built-in dark and light Telegram theme presets.",
			"inputSchema": map[string]any{
				"type":       "object",
				"properties": map[string]any{},
			},
		},
		{
			"name":        "compose_theme",
			"description": "Compose a complete WCAG >= 4.5 verified Telegram palette from a seed color, preset, style variant, chrome variety (neutral/tinted/bold), and optional color overrides. Returns a shareable previewUrl opening directly in TeleTheme Studio.",
			"inputSchema": map[string]any{
				"type": "object",
				"properties": map[string]any{
					"name":        map[string]any{"type": "string", "description": "Theme display name"},
					"mode":        map[string]any{"type": "string", "enum": []string{"dark", "light"}},
					"seed":        map[string]any{"type": "string", "description": "Primary seed color (#RRGGBB)"},
					"preset":      map[string]any{"type": "string", "description": "Optional built-in preset id"},
					"variant":     map[string]any{"type": "string", "enum": []string{"tonal_spot", "vibrant", "expressive", "fidelity", "neutral", "monochrome", "rainbow", "fruit_salad"}},
					"chromeStyle": map[string]any{"type": "string", "enum": []string{"neutral", "tinted", "bold"}},
					"contrast":    map[string]any{"type": "string", "enum": []string{"standard", "medium", "high"}},
					"palette":     map[string]any{"type": "object", "description": "Optional partial hex overrides (headerBg, folderBg, composeBg, line, inBubble, outBubble, accent, etc.)"},
				},
			},
		},
		{
			"name":        "build_theme_files",
			"description": "Generate ready-to-install Telegram Android (.attheme) and/or Desktop (.tdesktop-theme ZIP) theme files encoded in base64 along with WCAG audits and previewUrl.",
			"inputSchema": map[string]any{
				"type": "object",
				"properties": map[string]any{
					"name":        map[string]any{"type": "string"},
					"mode":        map[string]any{"type": "string", "enum": []string{"dark", "light"}},
					"seed":        map[string]any{"type": "string"},
					"preset":      map[string]any{"type": "string"},
					"variant":     map[string]any{"type": "string", "enum": []string{"tonal_spot", "vibrant", "expressive", "fidelity", "neutral", "monochrome", "rainbow", "fruit_salad"}},
					"chromeStyle": map[string]any{"type": "string", "enum": []string{"neutral", "tinted", "bold"}},
					"contrast":    map[string]any{"type": "string", "enum": []string{"standard", "medium", "high"}},
					"platform":    map[string]any{"type": "string", "enum": []string{"android", "desktop", "both"}},
					"palette":     map[string]any{"type": "object"},
				},
			},
		},
		{
			"name":        "audit_theme",
			"description": "Audit a map of Telegram Android or Desktop color keys against WCAG >= 4.5 contrast and platform pitfall checks.",
			"inputSchema": map[string]any{
				"type":     "object",
				"required": []string{"platform", "keys"},
				"properties": map[string]any{
					"platform": map[string]any{"type": "string", "enum": []string{"android", "desktop"}},
					"mode":     map[string]any{"type": "string", "enum": []string{"dark", "light"}},
					"keys":     map[string]any{"type": "object", "additionalProperties": map[string]any{"type": "string"}},
				},
			},
		},
		{
			"name":        "get_official_keys",
			"description": "Get the official upstream Telegram Android (DrKLO/Telegram) and Desktop (telegramdesktop/tdesktop) color key schemas.",
			"inputSchema": map[string]any{
				"type": "object",
				"properties": map[string]any{
					"platform": map[string]any{"type": "string", "enum": []string{"android", "desktop", "both"}},
				},
			},
		},
	}
}

func mcpToolResponse(data any, isError bool) map[string]any {
	raw, _ := json.MarshalIndent(data, "", "  ")
	return map[string]any{
		"content": []map[string]any{
			{"type": "text", "text": string(raw)},
		},
		"structuredContent": data,
		"isError":           isError,
	}
}

func MCPHandler(r *web.Request) *web.Response {
	if !mcpOriginAllowed(r.Header.Get("Origin")) {
		return web.JSON(map[string]string{"error": "Origin tidak diizinkan."}).WithStatus(http.StatusForbidden)
	}

	switch r.Method {
	case http.MethodGet:
		res := web.JSON(map[string]string{"error": "Gunakan POST untuk MCP Streamable HTTP."}).WithStatus(http.StatusMethodNotAllowed)
		res.Header.Set("Allow", "POST, DELETE")
		return res
	case http.MethodDelete:
		return web.NoContent()
	case http.MethodPost:
		// continue
	default:
		res := web.JSON(map[string]string{"error": "Method tidak didukung."}).WithStatus(http.StatusMethodNotAllowed)
		res.Header.Set("Allow", "POST, DELETE")
		return res
	}

	if !mcpAllowIP(requestClientIP(r)) {
		return mcpError(nil, -32000, "Rate limit terlampaui (maks 60 req/menit).").WithStatus(http.StatusTooManyRequests)
	}

	var rpc jsonRPCRequest
	if err := json.NewDecoder(io.LimitReader(r.Body, mcpMaxBodyBytes)).Decode(&rpc); err != nil {
		return mcpError(nil, -32700, "JSON tidak valid.")
	}
	if rpc.JSONRPC != "2.0" {
		return mcpError(rpc.ID, -32600, "Field jsonrpc harus '2.0'.")
	}

	// Notifications have no ID
	if rpc.ID == nil && strings.HasPrefix(rpc.Method, "notifications/") {
		return web.NoContent().WithStatus(http.StatusAccepted)
	}

	switch rpc.Method {
	case "initialize":
		return mcpResult(rpc.ID, map[string]any{
			"protocolVersion": mcpProtocolVersion,
			"capabilities": map[string]any{
				"tools": map[string]any{"listChanged": false},
			},
			"serverInfo": map[string]any{
				"name":    "teletheme-studio",
				"version": "1.0.0",
			},
			"instructions": "Use compose_theme to generate WCAG-verified Telegram themes and share previewUrl directly with the user, or build_theme_files to produce installable .attheme and .tdesktop-theme payloads.",
		})
	case "ping":
		return mcpResult(rpc.ID, map[string]any{})
	case "tools/list":
		return mcpResult(rpc.ID, map[string]any{"tools": mcpToolList()})
	case "tools/call":
		var callParams struct {
			Name      string          `json:"name"`
			Arguments json.RawMessage `json:"arguments"`
		}
		if err := json.Unmarshal(rpc.Params, &callParams); err != nil {
			return mcpError(rpc.ID, -32602, "Params tools/call tidak valid.")
		}
		base := publicBaseURL(r)

		switch callParams.Name {
		case "list_presets":
			return mcpResult(rpc.ID, mcpToolResponse(map[string]any{
				"presets": theme.BuiltinPresets(),
			}, false))

		case "compose_theme":
			var spec theme.ThemeComposeSpec
			if len(callParams.Arguments) > 0 {
				if err := json.Unmarshal(callParams.Arguments, &spec); err != nil {
					return mcpResult(rpc.ID, mcpToolResponse(map[string]string{"error": err.Error()}, true))
				}
			}
			name, mode, palette, resolved := theme.DerivePaletteFromSpec(spec)
			aKeys := theme.BuildAndroidKeys(palette, mode, nil)
			dKeys, _ := theme.BuildDesktopKeys(palette, mode, nil)
			previewURL, _ := theme.BuildPreviewURL(base, resolved, palette)
			return mcpResult(rpc.ID, mcpToolResponse(map[string]any{
				"name":         name,
				"mode":         mode,
				"variant":      resolved.Variant,
				"chromeStyle":  resolved.ChromeStyle,
				"contrast":     resolved.Contrast,
				"palette":      palette,
				"previewUrl":   previewURL,
				"androidAudit": theme.AuditAndroid(aKeys, mode),
				"desktopAudit": theme.AuditDesktop(dKeys, mode),
			}, false))

		case "build_theme_files":
			var req struct {
				theme.ThemeComposeSpec
				Platform string `json:"platform"`
			}
			if len(callParams.Arguments) > 0 {
				if err := json.Unmarshal(callParams.Arguments, &req); err != nil {
					return mcpResult(rpc.ID, mcpToolResponse(map[string]string{"error": err.Error()}, true))
				}
			}
			platform := strings.ToLower(strings.TrimSpace(req.Platform))
			if platform == "" {
				platform = "both"
			}
			name, mode, palette, resolved := theme.DerivePaletteFromSpec(req.ThemeComposeSpec)
			slug := theme.SlugifyFilename(name)
			previewURL, _ := theme.BuildPreviewURL(base, resolved, palette)
			out := map[string]any{
				"name":        name,
				"mode":        mode,
				"previewUrl":  previewURL,
				"chromeStyle": resolved.ChromeStyle,
			}
			if platform == "android" || platform == "both" {
				aKeys := theme.BuildAndroidKeys(palette, mode, nil)
				atBytes := theme.BuildAtThemeBytes(aKeys, nil)
				out["android"] = map[string]any{
					"filename":      slug + ".attheme",
					"sizeBytes":     len(atBytes),
					"keyCount":      len(aKeys),
					"audit":         theme.AuditAndroid(aKeys, mode),
					"contentBase64": base64.StdEncoding.EncodeToString(atBytes),
				}
			}
			if platform == "desktop" || platform == "both" {
				dKeys, colorsText := theme.BuildDesktopKeys(palette, mode, nil)
				zipBytes, err := theme.BuildTDesktopZip(colorsText, nil)
				if err != nil {
					return mcpResult(rpc.ID, mcpToolResponse(map[string]string{"error": err.Error()}, true))
				}
				out["desktop"] = map[string]any{
					"filename":      slug + ".tdesktop-theme",
					"sizeBytes":     len(zipBytes),
					"keyCount":      len(dKeys),
					"audit":         theme.AuditDesktop(dKeys, mode),
					"contentBase64": base64.StdEncoding.EncodeToString(zipBytes),
				}
			}
			return mcpResult(rpc.ID, mcpToolResponse(out, false))

		case "audit_theme":
			var req struct {
				Platform string            `json:"platform"`
				Mode     string            `json:"mode"`
				Keys     map[string]string `json:"keys"`
			}
			if err := json.Unmarshal(callParams.Arguments, &req); err != nil || len(req.Keys) == 0 {
				return mcpResult(rpc.ID, mcpToolResponse(map[string]string{"error": "Field platform dan keys wajib diisi."}, true))
			}
			if req.Mode != "light" {
				req.Mode = "dark"
			}
			if strings.EqualFold(req.Platform, "desktop") {
				return mcpResult(rpc.ID, mcpToolResponse(theme.AuditDesktop(req.Keys, req.Mode), false))
			}
			return mcpResult(rpc.ID, mcpToolResponse(theme.AuditAndroid(req.Keys, req.Mode), false))

		case "get_official_keys":
			var req struct {
				Platform string `json:"platform"`
			}
			_ = json.Unmarshal(callParams.Arguments, &req)
			snap := theme.DefaultRegistry().Current()
			p := strings.ToLower(strings.TrimSpace(req.Platform))
			res := map[string]any{"meta": snap.Meta}
			if p == "" || p == "both" || p == "android" {
				res["androidKeys"] = snap.AndroidKeys
			}
			if p == "" || p == "both" || p == "desktop" {
				res["desktopKeys"] = snap.DesktopKeys
			}
			return mcpResult(rpc.ID, mcpToolResponse(res, false))

		default:
			return mcpError(rpc.ID, -32602, "Tool tidak ditemukan: "+callParams.Name)
		}
	default:
		return mcpError(rpc.ID, -32601, "Method tidak ditemukan: "+rpc.Method)
	}
}
