package api

import (
	"bytes"
	"encoding/base64"
	"encoding/json"
	"io"
	"net/http"
	"strings"

	"go.laravel.com/web"

	"app/services/theme"
)

const (
	maxComposeBodyBytes = 64 * 1024
	maxBuildBodyBytes   = 4 * 1024 * 1024
)

type themeBuildRequest struct {
	theme.ThemeComposeSpec
	Platform        string `json:"platform,omitempty"` // "android" | "desktop" | "both"
	Format          string `json:"format,omitempty"`   // "json" | "file"
	IncludeKeys     bool   `json:"includeKeys,omitempty"`
	WallpaperBase64 string `json:"wallpaperBase64,omitempty"`
}

func publicBaseURL(r *web.Request) string {
	scheme := "https"
	if proto := strings.TrimSpace(r.Header.Get("X-Forwarded-Proto")); proto != "" {
		scheme = proto
	} else if r.TLS == nil && strings.HasPrefix(r.Host, "localhost") || strings.HasPrefix(r.Host, "127.0.0.1") {
		scheme = "http"
	}
	host := strings.TrimSpace(r.Header.Get("X-Forwarded-Host"))
	if host == "" {
		host = r.Host
	}
	if host == "" {
		return "https://theme.dipo.sh"
	}
	return scheme + "://" + host
}

func LLMsTxt(r *web.Request) *web.Response {
	base := publicBaseURL(r)
	doc := strings.ReplaceAll(`# TeleTheme Studio — Agent Guide

TeleTheme Studio builds WCAG-verified Telegram themes for Android (.attheme) and Desktop (.tdesktop-theme) synced directly with official upstream repositories (DrKLO/Telegram & telegramdesktop/tdesktop).

## Public MCP Server (No Auth / No Login Required)
- Endpoint: {{BASE}}/mcp
- Transport: Streamable HTTP (JSON-RPC 2.0, protocol 2025-03-26)
- Auth: None (no OAuth, no API key required)
- Tools:
  - list_presets — List built-in dark & light theme presets
  - compose_theme — Generate a WCAG-safe palette, preview URL, and Android/Desktop audits from seed/preset/overrides
  - build_theme_files — Build ready-to-install .attheme (Android) and .tdesktop-theme ZIP (Desktop) payloads
  - audit_theme — Audit custom Android or Desktop color maps against WCAG >= 4.5 and Telegram pitfalls
  - get_official_keys — Fetch official upstream Android/Desktop color key names

## REST API (No Auth)
- OpenAPI 3.1 Spec: GET {{BASE}}/openapi.json
- List Presets: GET {{BASE}}/api/presets
- Official Key Schema: GET {{BASE}}/api/schema
- Compose Theme & Preview URL: POST {{BASE}}/api/theme/compose
- Build Installable Files: POST {{BASE}}/api/theme/build
- Audit Android / Desktop: POST {{BASE}}/api/audit/android | /api/audit/desktop

## Parameters for /api/theme/compose and /api/theme/build
- name: string (e.g. "Cyber Neon")
- mode: "dark" | "light"
- seed: "#RRGGBB" (e.g. "#00D4FF") — generates a full harmonious theme automatically
- preset: optional builtin preset id (from /api/presets)
- variant: "tonal_spot" | "vibrant" | "expressive" | "fidelity" | "neutral" | "monochrome" | "rainbow" | "fruit_salad"
- chromeStyle: "neutral" | "tinted" | "bold" (controls variety/saturation of header, folder sidebar, compose bar & borders)
- contrast: "standard" | "medium" | "high"
- palette: optional partial object overriding keys like headerBg, folderBg, composeBg, line, inBubble, outBubble, accent, etc.
- platform (build only): "android" | "desktop" | "both" (default "both")
- format (build only): "json" | "file" (default "json")

## Shareable Preview Links
Any response from compose_theme / build_theme_files includes a previewUrl ({{BASE}}/?theme=<base64url>).
Share that link directly with the user so they can open your theme live in the Studio preview, fine-tune it, or send it to Telegram in 1 click.

## Gemini CLI Setup
gemini mcp add teletheme {{BASE}}/mcp --transport http
`, "{{BASE}}", base)
	res := web.Text(doc)
	res.Header.Set("Content-Type", "text/plain; charset=utf-8")
	return res
}

func OpenAPISpec(r *web.Request) *web.Response {
	base := publicBaseURL(r)
	spec := map[string]any{
		"openapi": "3.1.0",
		"info": map[string]any{
			"title":       "TeleTheme Studio Public API",
			"version":     "1.0.0",
			"description": "Public, no-auth API to compose, audit, and build WCAG-compliant Telegram Android (.attheme) and Desktop (.tdesktop-theme) themes.",
		},
		"servers": []map[string]string{{"url": base}},
		"paths": map[string]any{
			"/api/presets": map[string]any{
				"get": map[string]any{"summary": "List built-in theme presets"},
			},
			"/api/schema": map[string]any{
				"get": map[string]any{"summary": "Get official Telegram Android & Desktop key schemas"},
			},
			"/api/theme/compose": map[string]any{
				"post": map[string]any{
					"summary":     "Compose a WCAG-safe palette and shareable preview URL",
					"description": "Accepts seed hex, preset id, variant, chromeStyle, contrast level, and optional partial palette overrides.",
				},
			},
			"/api/theme/build": map[string]any{
				"post": map[string]any{
					"summary":     "Build .attheme and/or .tdesktop-theme files",
					"description": "Returns JSON with base64 payloads (default) or raw downloadable binary when format=file and platform is android or desktop.",
				},
			},
			"/api/audit/android": map[string]any{
				"post": map[string]any{"summary": "Audit Android .attheme color keys for WCAG >= 4.5 and pitfalls"},
			},
			"/api/audit/desktop": map[string]any{
				"post": map[string]any{"summary": "Audit Desktop .tdesktop-theme color keys for WCAG >= 4.5 and completeness"},
			},
			"/mcp": map[string]any{
				"post": map[string]any{"summary": "Public no-auth MCP Streamable HTTP endpoint (JSON-RPC 2.0, 2025-03-26)"},
			},
		},
	}
	return web.JSON(spec)
}

func ThemeCompose(r *web.Request) *web.Response {
	var spec theme.ThemeComposeSpec
	if err := json.NewDecoder(io.LimitReader(r.Body, maxComposeBodyBytes)).Decode(&spec); err != nil {
		return web.JSON(map[string]string{"error": "Payload JSON tidak valid."}).WithStatus(http.StatusBadRequest)
	}
	name, mode, palette, resolved := theme.DerivePaletteFromSpec(spec)
	androidKeys := theme.BuildAndroidKeys(palette, mode, nil)
	desktopKeys, _ := theme.BuildDesktopKeys(palette, mode, nil)
	androidAudit := theme.AuditAndroid(androidKeys, mode)
	desktopAudit := theme.AuditDesktop(desktopKeys, mode)
	previewURL, _ := theme.BuildPreviewURL(publicBaseURL(r), resolved, palette)

	return web.JSON(map[string]any{
		"name":         name,
		"mode":         mode,
		"variant":      resolved.Variant,
		"chromeStyle":  resolved.ChromeStyle,
		"contrast":     resolved.Contrast,
		"palette":      palette,
		"previewUrl":   previewURL,
		"androidAudit": androidAudit,
		"desktopAudit": desktopAudit,
	})
}

func ThemeBuild(r *web.Request) *web.Response {
	var req themeBuildRequest
	if err := json.NewDecoder(io.LimitReader(r.Body, maxBuildBodyBytes)).Decode(&req); err != nil {
		return web.JSON(map[string]string{"error": "Payload JSON tidak valid."}).WithStatus(http.StatusBadRequest)
	}
	platform := strings.ToLower(strings.TrimSpace(req.Platform))
	if platform == "" {
		platform = "both"
	}
	format := strings.ToLower(strings.TrimSpace(req.Format))
	if format == "" {
		format = "json"
	}

	var jpegBytes []byte
	if strings.TrimSpace(req.WallpaperBase64) != "" {
		rawB64 := strings.TrimSpace(req.WallpaperBase64)
		if idx := strings.Index(rawB64, ","); idx >= 0 && strings.HasPrefix(rawB64, "data:") {
			rawB64 = rawB64[idx+1:]
		}
		decoded, err := base64.StdEncoding.DecodeString(rawB64)
		if err != nil {
			return web.JSON(map[string]string{"error": "wallpaperBase64 tidak valid."}).WithStatus(http.StatusBadRequest)
		}
		jpegBytes = decoded
	}

	name, mode, palette, resolved := theme.DerivePaletteFromSpec(req.ThemeComposeSpec)
	slug := theme.SlugifyFilename(name)
	previewURL, _ := theme.BuildPreviewURL(publicBaseURL(r), resolved, palette)

	out := map[string]any{
		"name":        name,
		"mode":        mode,
		"variant":     resolved.Variant,
		"chromeStyle": resolved.ChromeStyle,
		"contrast":    resolved.Contrast,
		"palette":     palette,
		"previewUrl":  previewURL,
	}

	if platform == "android" || platform == "both" {
		androidKeys := theme.BuildAndroidKeys(palette, mode, nil)
		atBytes := theme.BuildAtThemeBytes(androidKeys, jpegBytes)
		if format == "file" && platform == "android" {
			res := web.Attachment(slug+".attheme", bytes.NewReader(atBytes))
			res.Header.Set("Content-Type", "application/octet-stream")
			return res
		}
		item := map[string]any{
			"filename":      slug + ".attheme",
			"sizeBytes":     len(atBytes),
			"keyCount":      len(androidKeys),
			"audit":         theme.AuditAndroid(androidKeys, mode),
			"contentBase64": base64.StdEncoding.EncodeToString(atBytes),
		}
		if req.IncludeKeys {
			item["keys"] = androidKeys
		}
		out["android"] = item
	}

	if platform == "desktop" || platform == "both" {
		desktopKeys, colorsText := theme.BuildDesktopKeys(palette, mode, nil)
		zipBytes, err := theme.BuildTDesktopZip(colorsText, jpegBytes)
		if err != nil {
			return web.JSON(map[string]string{"error": "Gagal membuat arsip ZIP Desktop."}).WithStatus(http.StatusInternalServerError)
		}
		if format == "file" && platform == "desktop" {
			res := web.Attachment(slug+".tdesktop-theme", bytes.NewReader(zipBytes))
			res.Header.Set("Content-Type", "application/zip")
			return res
		}
		item := map[string]any{
			"filename":      slug + ".tdesktop-theme",
			"sizeBytes":     len(zipBytes),
			"keyCount":      len(desktopKeys),
			"audit":         theme.AuditDesktop(desktopKeys, mode),
			"contentBase64": base64.StdEncoding.EncodeToString(zipBytes),
		}
		if req.IncludeKeys {
			item["keys"] = desktopKeys
		}
		out["desktop"] = item
	}

	return web.JSON(out)
}
