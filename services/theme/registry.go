package theme

import (
	"archive/zip"
	"bytes"
	"context"
	"embed"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"regexp"
	"slices"
	"sort"
	"strings"
	"sync"
	"time"
)

//go:embed data/android-keys.json data/palet-night.tdesktop-theme data/palet-day-custom-base.tdesktop-theme data/palet-day-blue.tdesktop-theme
var dataFS embed.FS

const (
	upstreamAndroidURL    = "https://raw.githubusercontent.com/DrKLO/Telegram/master/TMessagesProj/src/main/java/org/telegram/ui/ActionBar/ThemeColors.java"
	upstreamNightURL      = "https://raw.githubusercontent.com/telegramdesktop/tdesktop/dev/Telegram/Resources/night.tdesktop-theme"
	upstreamDayCustomURL  = "https://raw.githubusercontent.com/telegramdesktop/tdesktop/dev/Telegram/Resources/day-custom-base.tdesktop-theme"
	upstreamDayBlueURL    = "https://raw.githubusercontent.com/telegramdesktop/tdesktop/dev/Telegram/Resources/day-blue.tdesktop-theme"
	schemaTTL             = 24 * time.Hour
	manualSyncCooldown    = 5 * time.Minute
	maxUpstreamBytes      = 4 * 1024 * 1024
)

var (
	createMapRe = regexp.MustCompile(`(?s)public static SparseArray<String> createColorKeysMap\(\)\s*\{(.*?)\n    \}`)
	putKeyRe    = regexp.MustCompile(`colorKeysMap\.put\(key_[A-Za-z0-9_]+,\s*"([^"]+)"\)`)
	lineRe      = regexp.MustCompile(`^([A-Za-z_][A-Za-z0-9_]*)\s*:\s*([^;]+);`)
	colorRe     = regexp.MustCompile(`^#([0-9a-fA-F]{6}|[0-9a-fA-F]{8})$`)
)

var ErrSyncCooldown = errors.New("sinkronisasi manual baru saja dijalankan")

type SchemaMeta struct {
	Source         string            `json:"source"`
	FetchedAt      string            `json:"fetchedAt"`
	AndroidCount   int               `json:"androidCount"`
	DesktopCount   int               `json:"desktopCount"`
	AndroidAdded   []string          `json:"androidAdded"`
	AndroidRemoved []string          `json:"androidRemoved"`
	DesktopAdded   []string          `json:"desktopAdded"`
	DesktopRemoved []string          `json:"desktopRemoved"`
	ETags          map[string]string `json:"etags,omitempty"`
	LastError      string            `json:"lastError,omitempty"`
}

type SchemaSnapshot struct {
	AndroidKeys       []string   `json:"androidKeys"`
	DesktopNightRaw   string     `json:"desktopNightRaw"`
	DesktopDayRaw     string     `json:"desktopDayRaw"`
	DesktopDayBlueRaw string     `json:"desktopDayBlueRaw"`
	DesktopKeys       []string   `json:"desktopKeys"`
	Meta              SchemaMeta `json:"meta"`
}

type Registry struct {
	mu           sync.RWMutex
	syncing      bool
	lastAttempt  time.Time
	cachePath    string
	client       *http.Client
	disableBg    bool
	embedded     SchemaSnapshot
	current      SchemaSnapshot
	androidSet   map[string]bool
	desktopSet   map[string]bool
	nightOpaque  map[string]bool
	upstreamURLs struct {
		android   string
		night     string
		dayCustom string
		dayBlue   string
	}
}

var (
	defaultOnce sync.Once
	defaultReg  *Registry
)

func DefaultRegistry() *Registry {
	defaultOnce.Do(func() {
		basePath := os.Getenv("APP_BASE_PATH")
		if basePath == "" {
			basePath = "."
		}
		cachePath := filepath.Join(basePath, "storage", "app", "telegram-schema.json")
		disableBg := os.Getenv("APP_ENV") == "testing" || os.Getenv("SCHEMA_DISABLE_BG_SYNC") == "1"
		defaultReg = NewRegistry(cachePath, nil, disableBg)
	})
	return defaultReg
}

func NewRegistry(cachePath string, client *http.Client, disableBg bool) *Registry {
	if client == nil {
		client = &http.Client{Timeout: 12 * time.Second}
	}
	reg := &Registry{
		cachePath: cachePath,
		client:    client,
		disableBg: disableBg,
	}
	reg.upstreamURLs.android = upstreamAndroidURL
	reg.upstreamURLs.night = upstreamNightURL
	reg.upstreamURLs.dayCustom = upstreamDayCustomURL
	reg.upstreamURLs.dayBlue = upstreamDayBlueURL

	reg.embedded = loadEmbeddedSnapshot()
	reg.applySnapshot(reg.embedded)

	if cachePath != "" {
		if cached, err := readCachedSnapshot(cachePath); err == nil && len(cached.AndroidKeys) > 100 && len(cached.DesktopKeys) > 100 {
			cached.Meta.Source = "cache"
			reg.recomputeDiff(&cached)
			reg.applySnapshot(cached)
		}
	}
	return reg
}

func loadEmbeddedSnapshot() SchemaSnapshot {
	rawAndroid, _ := dataFS.ReadFile("data/android-keys.json")
	rawNight, _ := dataFS.ReadFile("data/palet-night.tdesktop-theme")
	rawDay, _ := dataFS.ReadFile("data/palet-day-custom-base.tdesktop-theme")
	rawDayBlue, _ := dataFS.ReadFile("data/palet-day-blue.tdesktop-theme")

	var aKeys []string
	_ = json.Unmarshal(rawAndroid, &aKeys)
	aKeys = normalizeKeyList(aKeys)

	nightStr := strings.TrimPrefix(string(rawNight), "\uFEFF")
	dayStr := strings.TrimPrefix(string(rawDay), "\uFEFF")
	dayBlueStr := strings.TrimPrefix(string(rawDayBlue), "\uFEFF")
	dKeys := unionDesktopKeys(nightStr, dayStr, dayBlueStr)

	return SchemaSnapshot{
		AndroidKeys:       aKeys,
		DesktopNightRaw:   nightStr,
		DesktopDayRaw:     dayStr,
		DesktopDayBlueRaw: dayBlueStr,
		DesktopKeys:       dKeys,
		Meta: SchemaMeta{
			Source:         "embedded",
			FetchedAt:      "",
			AndroidCount:   len(aKeys),
			DesktopCount:   len(dKeys),
			AndroidAdded:   []string{},
			AndroidRemoved: []string{},
			DesktopAdded:   []string{},
			DesktopRemoved: []string{},
			ETags:          map[string]string{},
		},
	}
}

func readCachedSnapshot(path string) (SchemaSnapshot, error) {
	raw, err := os.ReadFile(path)
	if err != nil {
		return SchemaSnapshot{}, err
	}
	var snap SchemaSnapshot
	if err := json.Unmarshal(raw, &snap); err != nil {
		return SchemaSnapshot{}, err
	}
	return snap, nil
}

func writeCachedSnapshot(path string, snap SchemaSnapshot) error {
	if path == "" {
		return nil
	}
	if err := os.MkdirAll(filepath.Dir(path), 0o755); err != nil {
		return err
	}
	data, err := json.Marshal(snap)
	if err != nil {
		return err
	}
	tmp := path + ".tmp"
	if err := os.WriteFile(tmp, data, 0o644); err != nil {
		return err
	}
	return os.Rename(tmp, path)
}

func normalizeKeyList(keys []string) []string {
	seen := make(map[string]bool, len(keys))
	out := make([]string, 0, len(keys))
	for _, k := range keys {
		k = strings.TrimSpace(k)
		if k == "" || k == "wallpaperFileOffset" || seen[k] {
			continue
		}
		seen[k] = true
		out = append(out, k)
	}
	sort.Strings(out)
	return out
}

func parseDesktopKeys(raw string) ([]string, map[string]bool) {
	seen := map[string]bool{}
	opaque := map[string]bool{}
	var out []string
	for _, line := range strings.Split(strings.TrimPrefix(raw, "\uFEFF"), "\n") {
		m := lineRe.FindStringSubmatch(strings.TrimSpace(line))
		if m == nil {
			continue
		}
		k, v := m[1], strings.TrimSpace(m[2])
		if !seen[k] {
			seen[k] = true
			out = append(out, k)
		}
		if strings.HasPrefix(v, "#") && len(strings.TrimPrefix(v, "#")) == 6 {
			opaque[k] = true
		}
	}
	return out, opaque
}

func unionDesktopKeys(raws ...string) []string {
	seen := map[string]bool{}
	var out []string
	for _, raw := range raws {
		ks, _ := parseDesktopKeys(raw)
		for _, k := range ks {
			if !seen[k] {
				seen[k] = true
				out = append(out, k)
			}
		}
	}
	sort.Strings(out)
	return out
}

func diffSlices(base, next []string) (added, removed []string) {
	baseSet := make(map[string]bool, len(base))
	nextSet := make(map[string]bool, len(next))
	for _, k := range base {
		baseSet[k] = true
	}
	for _, k := range next {
		nextSet[k] = true
		if !baseSet[k] {
			added = append(added, k)
		}
	}
	for _, k := range base {
		if !nextSet[k] {
			removed = append(removed, k)
		}
	}
	sort.Strings(added)
	sort.Strings(removed)
	if added == nil {
		added = []string{}
	}
	if removed == nil {
		removed = []string{}
	}
	return added, removed
}

func (r *Registry) recomputeDiff(snap *SchemaSnapshot) {
	aAdd, aRem := diffSlices(r.embedded.AndroidKeys, snap.AndroidKeys)
	dAdd, dRem := diffSlices(r.embedded.DesktopKeys, snap.DesktopKeys)
	snap.Meta.AndroidCount = len(snap.AndroidKeys)
	snap.Meta.DesktopCount = len(snap.DesktopKeys)
	snap.Meta.AndroidAdded = aAdd
	snap.Meta.AndroidRemoved = aRem
	snap.Meta.DesktopAdded = dAdd
	snap.Meta.DesktopRemoved = dRem
	if snap.Meta.ETags == nil {
		snap.Meta.ETags = map[string]string{}
	}
}

func (r *Registry) applySnapshot(snap SchemaSnapshot) {
	aSet := make(map[string]bool, len(snap.AndroidKeys))
	for _, k := range snap.AndroidKeys {
		aSet[k] = true
	}
	dSet := make(map[string]bool, len(snap.DesktopKeys))
	for _, k := range snap.DesktopKeys {
		dSet[k] = true
	}
	_, opaque := parseDesktopKeys(snap.DesktopNightRaw)

	r.mu.Lock()
	r.current = snap
	r.androidSet = aSet
	r.desktopSet = dSet
	r.nightOpaque = opaque
	r.mu.Unlock()
}

func (r *Registry) Current() SchemaSnapshot {
	r.mu.RLock()
	snap := r.current
	stale := r.isStaleLocked()
	canBg := !r.disableBg && !r.syncing && stale && time.Since(r.lastAttempt) > manualSyncCooldown
	r.mu.RUnlock()

	if canBg {
		go func() {
			ctx, cancel := context.WithTimeout(context.Background(), 35*time.Second)
			defer cancel()
			_, _, _ = r.SyncNow(ctx, false)
		}()
	}
	return snap
}

func (r *Registry) isStaleLocked() bool {
	if r.current.Meta.FetchedAt == "" {
		return true
	}
	t, err := time.Parse(time.RFC3339, r.current.Meta.FetchedAt)
	if err != nil {
		return true
	}
	return time.Since(t) > schemaTTL
}

func (r *Registry) AndroidKeys() []string {
	r.mu.RLock()
	defer r.mu.RUnlock()
	return slices.Clone(r.current.AndroidKeys)
}

func (r *Registry) DesktopKeys() []string {
	r.mu.RLock()
	defer r.mu.RUnlock()
	return slices.Clone(r.current.DesktopKeys)
}

func (r *Registry) Sets() (android, desktop map[string]bool) {
	r.mu.RLock()
	defer r.mu.RUnlock()
	return r.androidSet, r.desktopSet
}

func (r *Registry) SyncNow(ctx context.Context, force bool) (SchemaSnapshot, int, error) {
	r.mu.Lock()
	if r.syncing {
		snap := r.current
		r.mu.Unlock()
		return snap, 10, ErrSyncCooldown
	}
	if !force && !r.lastAttempt.IsZero() && time.Since(r.lastAttempt) < manualSyncCooldown {
		retryAfter := int((manualSyncCooldown - time.Since(r.lastAttempt)).Seconds()) + 1
		snap := r.current
		r.mu.Unlock()
		return snap, retryAfter, ErrSyncCooldown
	}
	r.syncing = true
	r.lastAttempt = time.Now()
	next := r.current
	if next.Meta.ETags == nil {
		next.Meta.ETags = map[string]string{}
	} else {
		etagsCopy := make(map[string]string, len(next.Meta.ETags))
		for k, v := range next.Meta.ETags {
			etagsCopy[k] = v
		}
		next.Meta.ETags = etagsCopy
	}
	r.mu.Unlock()

	defer func() {
		r.mu.Lock()
		r.syncing = false
		r.mu.Unlock()
	}()

	var errs []string
	changed := false

	// 1. Android ThemeColors.java
	if raw, etag, notMod, err := r.fetchWithETag(ctx, r.upstreamURLs.android, next.Meta.ETags["android"]); err != nil {
		errs = append(errs, "android: "+err.Error())
	} else if !notMod {
		keys, parseErr := ParseAndroidThemeColorsJava(string(raw))
		if parseErr != nil {
			errs = append(errs, "android parse: "+parseErr.Error())
		} else if len(keys) >= 500 {
			next.AndroidKeys = keys
			if etag != "" {
				next.Meta.ETags["android"] = etag
			}
			changed = true
		}
	}

	// 2. Desktop palettes
	desktopTargets := []struct {
		etagKey string
		url     string
		assign  func(string)
	}{
		{"night", r.upstreamURLs.night, func(s string) { next.DesktopNightRaw = s }},
		{"dayCustom", r.upstreamURLs.dayCustom, func(s string) { next.DesktopDayRaw = s }},
		{"dayBlue", r.upstreamURLs.dayBlue, func(s string) { next.DesktopDayBlueRaw = s }},
	}
	desktopChanged := false
	for _, dt := range desktopTargets {
		raw, etag, notMod, err := r.fetchWithETag(ctx, dt.url, next.Meta.ETags[dt.etagKey])
		if err != nil {
			errs = append(errs, dt.etagKey+": "+err.Error())
			continue
		}
		if notMod {
			continue
		}
		colorsTxt, parseErr := extractDesktopColorsFromArchive(raw)
		if parseErr != nil {
			errs = append(errs, dt.etagKey+" parse: "+parseErr.Error())
			continue
		}
		if ks, _ := parseDesktopKeys(colorsTxt); len(ks) >= 200 {
			dt.assign(colorsTxt)
			if etag != "" {
				next.Meta.ETags[dt.etagKey] = etag
			}
			desktopChanged = true
			changed = true
		}
	}
	if desktopChanged {
		next.DesktopKeys = unionDesktopKeys(next.DesktopNightRaw, next.DesktopDayRaw, next.DesktopDayBlueRaw)
	}

	next.Meta.FetchedAt = time.Now().UTC().Format(time.RFC3339)
	if len(errs) > 0 {
		next.Meta.LastError = strings.Join(errs, "; ")
	} else {
		next.Meta.LastError = ""
		next.Meta.Source = "upstream"
	}
	if changed && len(errs) == 0 {
		next.Meta.Source = "upstream"
	}
	r.recomputeDiff(&next)
	r.applySnapshot(next)
	_ = writeCachedSnapshot(r.cachePath, next)

	if len(errs) > 0 && !changed {
		return next, 0, fmt.Errorf("%s", strings.Join(errs, "; "))
	}
	return next, 0, nil
}

func (r *Registry) fetchWithETag(ctx context.Context, url, etag string) ([]byte, string, bool, error) {
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, url, nil)
	if err != nil {
		return nil, "", false, err
	}
	req.Header.Set("User-Agent", "TeleThemeStudio/1.0 (+https://theme.dipo.sh)")
	if etag != "" {
		req.Header.Set("If-None-Match", etag)
	}
	resp, err := r.client.Do(req)
	if err != nil {
		return nil, "", false, err
	}
	defer resp.Body.Close()
	if resp.StatusCode == http.StatusNotModified {
		return nil, etag, true, nil
	}
	if resp.StatusCode != http.StatusOK {
		return nil, "", false, fmt.Errorf("HTTP %d", resp.StatusCode)
	}
	body, err := io.ReadAll(io.LimitReader(resp.Body, maxUpstreamBytes))
	if err != nil {
		return nil, "", false, err
	}
	return body, resp.Header.Get("ETag"), false, nil
}

func ParseAndroidThemeColorsJava(src string) ([]string, error) {
	m := createMapRe.FindStringSubmatch(src)
	if m == nil {
		return nil, errors.New("createColorKeysMap() tidak ditemukan")
	}
	matches := putKeyRe.FindAllStringSubmatch(m[1], -1)
	if len(matches) == 0 {
		return nil, errors.New("daftar kunci kosong")
	}
	raw := make([]string, 0, len(matches))
	for _, mm := range matches {
		raw = append(raw, mm[1])
	}
	return normalizeKeyList(raw), nil
}

func extractDesktopColorsFromArchive(raw []byte) (string, error) {
	zr, err := zip.NewReader(bytes.NewReader(raw), int64(len(raw)))
	if err != nil {
		// Allow plain text palette in tests or future upstream format
		txt := strings.TrimPrefix(string(raw), "\uFEFF")
		if ks, _ := parseDesktopKeys(txt); len(ks) > 100 {
			return txt, nil
		}
		return "", err
	}
	for _, f := range zr.File {
		if f.Name == "colors.tdesktop-theme" {
			rc, err := f.Open()
			if err != nil {
				return "", err
			}
			defer rc.Close()
			data, err := io.ReadAll(io.LimitReader(rc, maxUpstreamBytes))
			if err != nil {
				return "", err
			}
			return strings.TrimPrefix(string(data), "\uFEFF"), nil
		}
	}
	return "", errors.New("colors.tdesktop-theme tidak ditemukan di arsip")
}
