package api

import (
	"encoding/json"
	"errors"
	"net/http"

	"go.laravel.com/web"

	"app/services/theme"
)

type auditRequest struct {
	Mode string            `json:"mode"`
	Keys map[string]string `json:"keys"`
}

func Health(*web.Request) *web.Response {
	return web.JSON(map[string]string{
		"status":  "ok",
		"service": "theme-creator",
		"stack":   "laravel-go+svelte",
	})
}

func Presets(*web.Request) *web.Response {
	return web.JSON(map[string]any{
		"presets": theme.BuiltinPresets(),
	})
}

func Keys(*web.Request) *web.Response {
	snap := theme.DefaultRegistry().Current()
	return web.JSON(map[string]any{
		"androidCount": len(snap.AndroidKeys),
		"desktopCount": len(snap.DesktopKeys),
		"androidKeys":  snap.AndroidKeys,
		"desktopKeys":  snap.DesktopKeys,
		"meta":         snap.Meta,
	})
}

func Schema(*web.Request) *web.Response {
	snap := theme.DefaultRegistry().Current()
	return web.JSON(snap)
}

func SyncSchema(r *web.Request) *web.Response {
	snap, retryAfter, err := theme.DefaultRegistry().SyncNow(r.Context(), false)
	if errors.Is(err, theme.ErrSyncCooldown) {
		return web.JSON(map[string]any{
			"error":      "Skema baru saja disinkronkan. Coba lagi beberapa saat lagi.",
			"retryAfter": retryAfter,
			"meta":       snap.Meta,
		}).WithStatus(http.StatusTooManyRequests)
	}
	if err != nil {
		return web.JSON(map[string]any{
			"error": err.Error(),
			"meta":  snap.Meta,
		}).WithStatus(http.StatusBadGateway)
	}
	return web.JSON(snap)
}

func AuditAndroid(r *web.Request) *web.Response {
	var body auditRequest
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
		return web.JSON(map[string]string{"error": "Payload JSON tidak valid."}).WithStatus(http.StatusBadRequest)
	}
	if body.Mode != "light" {
		body.Mode = "dark"
	}
	if len(body.Keys) == 0 {
		return web.JSON(map[string]string{"error": "Field 'keys' tidak boleh kosong."}).WithStatus(http.StatusUnprocessableEntity)
	}
	return web.JSON(theme.AuditAndroid(body.Keys, body.Mode))
}

func AuditDesktop(r *web.Request) *web.Response {
	var body auditRequest
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
		return web.JSON(map[string]string{"error": "Payload JSON tidak valid."}).WithStatus(http.StatusBadRequest)
	}
	if body.Mode != "light" {
		body.Mode = "dark"
	}
	if len(body.Keys) == 0 {
		return web.JSON(map[string]string{"error": "Field 'keys' tidak boleh kosong."}).WithStatus(http.StatusUnprocessableEntity)
	}
	return web.JSON(theme.AuditDesktop(body.Keys, body.Mode))
}
