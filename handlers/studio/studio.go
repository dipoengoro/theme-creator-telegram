package studio

import (
	"go.laravel.com/inertia"
	"go.laravel.com/web"

	"app/services/telegram"
	"app/services/theme"
)

func Index(r *web.Request) *web.Response {
	snap := theme.DefaultRegistry().Current()
	return inertia.Render("Studio", inertia.Props{
		"presets":         theme.BuiltinPresets(),
		"androidKeyCount": len(snap.AndroidKeys),
		"desktopKeyCount": len(snap.DesktopKeys),
		"schema":          snap,
		"telegramBot":     telegram.DefaultSender().Status(),
	})
}
