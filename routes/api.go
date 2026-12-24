package routes

import (
	"go.laravel.com/config"
	"go.laravel.com/routing"

	apiHandler "app/handlers/api"
)

func API(route *routing.Router, cfg *config.Config) {
	route.Get("/health", apiHandler.Health)
	route.Get("/presets", apiHandler.Presets)
	route.Get("/keys", apiHandler.Keys)
	route.Get("/schema", apiHandler.Schema)
	route.Post("/schema/sync", apiHandler.SyncSchema)
	route.Post("/audit/android", apiHandler.AuditAndroid)
	route.Post("/audit/desktop", apiHandler.AuditDesktop)
	route.Post("/theme/compose", apiHandler.ThemeCompose)
	route.Post("/theme/build", apiHandler.ThemeBuild)
	route.Get("/telegram/status", apiHandler.TelegramStatus)
	route.Post("/telegram/connect", apiHandler.TelegramConnectStart)
	route.Get("/telegram/connect/status", apiHandler.TelegramConnectStatus)
	route.Post("/telegram/send", apiHandler.TelegramSend)
}
