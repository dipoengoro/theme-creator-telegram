package bootstrap

import (
	"bytes"
	"regexp"
	"strings"

	"go.laravel.com/web"
)

var validPrefixRe = regexp.MustCompile(`^/[A-Za-z0-9/_-]+$`)

func SafeForwardedPrefix(r *web.Request) string {
	raw := strings.TrimSpace(r.Header.Get("X-Forwarded-Prefix"))
	if raw == "" {
		return ""
	}
	trimmed := strings.TrimRight(raw, "/")
	if trimmed == "" || !validPrefixRe.MatchString(trimmed) || strings.Contains(trimmed, "..") {
		return ""
	}
	return trimmed
}

type SubpathPrefix struct{}

func rewriteSubpath(prefix string, res *web.Response) {
	if prefix == "" || res == nil || len(res.Body) == 0 {
		return
	}
	ct := strings.ToLower(res.Header.Get("Content-Type"))
	if ct != "" && !strings.Contains(ct, "text/html") {
		return
	}
	body := res.Body
	body = bytes.ReplaceAll(body, []byte(`"/build/`), []byte(`"`+prefix+`/build/`))
	body = bytes.ReplaceAll(body, []byte(`'/build/`), []byte(`'`+prefix+`/build/`))
	body = bytes.ReplaceAll(body, []byte(`"/favicon.ico"`), []byte(`"`+prefix+`/favicon.ico"`))
	body = bytes.ReplaceAll(body, []byte(`"/favicon.svg"`), []byte(`"`+prefix+`/favicon.svg"`))
	body = bytes.ReplaceAll(body, []byte(`"url":"/`), []byte(`"url":"`+prefix+`/`))
	body = bytes.ReplaceAll(body, []byte(`&quot;url&quot;:&quot;/`), []byte(`&quot;url&quot;:&quot;`+prefix+`/`))
	res.Body = body
}

func (SubpathPrefix) Handle(r *web.Request, next web.Next) *web.Response {
	res := next(r)
	if res == nil {
		return nil
	}
	prefix := SafeForwardedPrefix(r)
	if prefix == "" {
		return res
	}
	if len(res.Body) > 0 {
		rewriteSubpath(prefix, res)
		return res
	}
	return res.Then(func(_ *web.Request, final *web.Response) error {
		rewriteSubpath(prefix, final)
		return nil
	})
}
