package routes

import (
	"go.laravel.com/config"
	"go.laravel.com/routing"

	apiHandler "app/handlers/api"
)

func Bare(route *routing.Router, cfg *config.Config) {
	route.Get("/llms.txt", apiHandler.LLMsTxt)
	route.Get("/openapi.json", apiHandler.OpenAPISpec)
	route.Post("/mcp", apiHandler.MCPHandler)
	route.Get("/mcp", apiHandler.MCPHandler)
	route.Delete("/mcp", apiHandler.MCPHandler)
}
