package bootstrap

import (
	laravel "go.laravel.com"
	"go.laravel.com/config"
	"go.laravel.com/inertia"
	"go.laravel.com/middleware"
	"go.laravel.com/web"

	"app/commands"
	"app/resources"
	"app/routes"
)

func Options() laravel.Options {
	return laravel.Options{
		Routes: laravel.Routes{
			Web:    routes.Web,
			API:    routes.API,
			Bare:   routes.Bare,
			Health: "/up",
		},
		Middleware: func(m *laravel.Middleware, cfg *config.Config) {
			m.Proxies = []string{"172.16.0.0/12", "10.0.0.0/8", "127.0.0.1/32"}
			m.Replace(middleware.TrustHosts{
				Hosts: []string{"theme.dipo.sh", "status.dipo.sh", "localhost", "127.0.0.1"},
			})
			m.Web.Append(SubpathPrefix{})
			m.Web.Append(inertia.Middleware{
				Share:     share,
				ErrorPage: "Error",
			})
		},
		Views:    resources.Views,
		Commands: commands.All,
	}
}

func share(r *web.Request) (inertia.Props, error) {
	return inertia.Props{
		"appName":        config.From(r).App.Name,
		"laravelVersion": laravel.Version,
		"basePath":       SafeForwardedPrefix(r),
	}, nil
}
