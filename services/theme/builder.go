package theme

import (
	"archive/zip"
	"bytes"
	"encoding/base64"
	"encoding/json"
	"fmt"
	"math"
	"net/url"
	"regexp"
	"sort"
	"strings"
)

var (
	hex6Re      = regexp.MustCompile(`^[0-9a-fA-F]{6}$`)
	slugCleanRe = regexp.MustCompile(`[^a-zA-Z0-9 _-]+`)
	desktopRe   = regexp.MustCompile(`^([A-Za-z_][A-Za-z0-9_]*)\s*:\s*([^;]+);\s*(?://\s*(.*))?$`)
)

var AndroidWallpaperColorKeys = map[string]bool{
	"chat_wallpaper":                   true,
	"chat_wallpaper_gradient_to":       true,
	"chat_wallpaper_gradient_rotation": true,
	"key_chat_wallpaper_gradient_to2":  true,
	"key_chat_wallpaper_gradient_to3":  true,
}

type PartialPalette struct {
	BgList       string `json:"bgList,omitempty"`
	BgWindow     string `json:"bgWindow,omitempty"`
	BgSurface    string `json:"bgSurface,omitempty"`
	BgSurface2   string `json:"bgSurface2,omitempty"`
	BgInput      string `json:"bgInput,omitempty"`
	Line         string `json:"line,omitempty"`
	HeaderBg     string `json:"headerBg,omitempty"`
	FolderBg     string `json:"folderBg,omitempty"`
	ComposeBg    string `json:"composeBg,omitempty"`
	Text         string `json:"text,omitempty"`
	TextDim      string `json:"textDim,omitempty"`
	TextHint     string `json:"textHint,omitempty"`
	Accent       string `json:"accent,omitempty"`
	AccentDeep   string `json:"accentDeep,omitempty"`
	AccentSoft   string `json:"accentSoft,omitempty"`
	Secondary    string `json:"secondary,omitempty"`
	Green        string `json:"green,omitempty"`
	Red          string `json:"red,omitempty"`
	Gold         string `json:"gold,omitempty"`
	InBubble     string `json:"inBubble,omitempty"`
	InBubbleSel  string `json:"inBubbleSel,omitempty"`
	InText       string `json:"inText,omitempty"`
	InTextDim    string `json:"inTextDim,omitempty"`
	OutBubble    string `json:"outBubble,omitempty"`
	OutBubbleSel string `json:"outBubbleSel,omitempty"`
	OutText      string `json:"outText,omitempty"`
	OutTextDim   string `json:"outTextDim,omitempty"`
	InCodeBg     string `json:"inCodeBg,omitempty"`
	OutCodeBg    string `json:"outCodeBg,omitempty"`
	CodeKeyword  string `json:"codeKeyword,omitempty"`
	CodeString   string `json:"codeString,omitempty"`
	CodeNumber   string `json:"codeNumber,omitempty"`
	CodeFunction string `json:"codeFunction,omitempty"`
	CodeComment  string `json:"codeComment,omitempty"`
	CodeOperator string `json:"codeOperator,omitempty"`
}

type ThemeComposeSpec struct {
	Name        string          `json:"name,omitempty"`
	Mode        string          `json:"mode,omitempty"`        // "dark" | "light"
	Seed        string          `json:"seed,omitempty"`        // "#RRGGBB"
	Preset      string          `json:"preset,omitempty"`      // builtin preset id
	Variant     string          `json:"variant,omitempty"`     // tonal_spot | vibrant | expressive | fidelity | neutral | monochrome | rainbow | fruit_salad
	ChromeStyle string          `json:"chromeStyle,omitempty"` // neutral | tinted | bold
	Contrast    string          `json:"contrast,omitempty"`    // standard | medium | high
	Palette     *PartialPalette `json:"palette,omitempty"`
}

type ShareThemePayload struct {
	Name        string  `json:"name"`
	Mode        string  `json:"mode"`
	Seed        string  `json:"seed,omitempty"`
	Variant     string  `json:"variant,omitempty"`
	ChromeStyle string  `json:"chromeStyle,omitempty"`
	Contrast    string  `json:"contrast,omitempty"`
	Palette     Palette `json:"palette"`
}

type hsv struct {
	h, s, v float64
}

func clampByteF(n float64) uint8 {
	if n < 0 {
		return 0
	}
	if n > 255 {
		return 255
	}
	return uint8(math.Round(n))
}

func formatHex6(c rgba) string {
	return fmt.Sprintf("#%02X%02X%02X", c.r, c.g, c.b)
}

func formatRGBA(c rgba) string {
	if c.a >= 255 {
		return fmt.Sprintf("#%02X%02X%02X", c.r, c.g, c.b)
	}
	return fmt.Sprintf("#%02X%02X%02X%02X", c.r, c.g, c.b, c.a)
}

func normalizeHex6(hex, fallback string) string {
	clean := strings.TrimPrefix(strings.TrimSpace(hex), "#")
	if len(clean) == 3 {
		clean = string([]byte{clean[0], clean[0], clean[1], clean[1], clean[2], clean[2]})
	}
	if len(clean) == 8 {
		clean = clean[0:6]
	}
	if hex6Re.MatchString(clean) {
		return "#" + strings.ToUpper(clean)
	}
	return fallback
}

func isValidHex6(hex string) bool {
	clean := strings.TrimPrefix(strings.TrimSpace(hex), "#")
	return hex6Re.MatchString(clean)
}

func rgbToHSV(c rgba) hsv {
	rn := float64(c.r) / 255.0
	gn := float64(c.g) / 255.0
	bn := float64(c.b) / 255.0
	mx := math.Max(rn, math.Max(gn, bn))
	mn := math.Min(rn, math.Min(gn, bn))
	d := mx - mn

	h := 0.0
	if d != 0 {
		switch mx {
		case rn:
			h = math.Mod((gn-bn)/d, 6)
		case gn:
			h = (bn-rn)/d + 2
		default:
			h = (rn-gn)/d + 4
		}
		h *= 60
		if h < 0 {
			h += 360
		}
	}
	s := 0.0
	if mx != 0 {
		s = d / mx
	}
	return hsv{h: h, s: s, v: mx}
}

func hsvToRGB(h, s, v float64) rgba {
	hh := math.Mod(math.Mod(h, 360)+360, 360)
	ss := math.Max(0, math.Min(1, s))
	vv := math.Max(0, math.Min(1, v))
	c := vv * ss
	x := c * (1 - math.Abs(math.Mod(hh/60, 2)-1))
	m := vv - c

	var rn, gn, bn float64
	switch {
	case hh < 60:
		rn, gn, bn = c, x, 0
	case hh < 120:
		rn, gn, bn = x, c, 0
	case hh < 180:
		rn, gn, bn = 0, c, x
	case hh < 240:
		rn, gn, bn = 0, x, c
	case hh < 300:
		rn, gn, bn = x, 0, c
	default:
		rn, gn, bn = c, 0, x
	}
	return rgba{
		r: clampByteF((rn + m) * 255),
		g: clampByteF((gn + m) * 255),
		b: clampByteF((bn + m) * 255),
		a: 255,
	}
}

func hexToHSV(hex string) hsv {
	c, ok := parseRGBA(normalizeHex6(hex, "#000000"))
	if !ok {
		return hsv{}
	}
	return rgbToHSV(c)
}

func hsvToHex6(h, s, v float64) string {
	return formatHex6(hsvToRGB(h, s, v))
}

func luminanceHex(hex string) float64 {
	c, ok := parseRGBA(normalizeHex6(hex, "#000000"))
	if !ok {
		return 0
	}
	return relLum(c)
}

func contrastHex(fg, bg string) float64 {
	f, ok1 := parseRGBA(normalizeHex6(fg, "#000000"))
	b, ok2 := parseRGBA(normalizeHex6(bg, "#FFFFFF"))
	if !ok1 || !ok2 {
		return 1
	}
	return contrast(f, b)
}

func mixHex(hexA, hexB string, ratioB float64) string {
	a, ok1 := parseRGBA(normalizeHex6(hexA, "#000000"))
	b, ok2 := parseRGBA(normalizeHex6(hexB, "#FFFFFF"))
	if !ok1 {
		a = rgba{0, 0, 0, 255}
	}
	if !ok2 {
		b = rgba{255, 255, 255, 255}
	}
	t := math.Max(0, math.Min(1, ratioB))
	return formatHex6(rgba{
		r: clampByteF(float64(a.r) + (float64(b.r)-float64(a.r))*t),
		g: clampByteF(float64(a.g) + (float64(b.g)-float64(a.g))*t),
		b: clampByteF(float64(a.b) + (float64(b.b)-float64(a.b))*t),
		a: 255,
	})
}

func hexWithARGBAlpha(hex6, alphaHex2 string) string {
	base := strings.TrimPrefix(normalizeHex6(hex6, "#000000"), "#")
	return "#" + strings.ToUpper(alphaHex2) + base
}

func hexWithRGBAAlpha(hex6, alphaHex2 string) string {
	base := strings.TrimPrefix(normalizeHex6(hex6, "#000000"), "#")
	return "#" + base + strings.ToUpper(alphaHex2)
}

func compositeARGBHex(fgARGB, bgHex string) string {
	fg, ok1 := parseARGB(fgARGB)
	bg, ok2 := parseARGB(bgHex)
	if !ok1 || !ok2 {
		return normalizeHex6(bgHex, "#000000")
	}
	return formatHex6(composite(fg, bg))
}

func adjustForContrast(fgHex, bgHex string, minRatio float64, preferDir string) string {
	cleanFg := normalizeHex6(fgHex, "#000000")
	cleanBg := normalizeHex6(bgHex, "#FFFFFF")
	if contrastHex(cleanFg, cleanBg) >= minRatio {
		return cleanFg
	}
	bgLum := luminanceHex(cleanBg)
	col := hexToHSV(cleanFg)

	tryLighter := func() string {
		if contrastHex(hsvToHex6(col.h, col.s, 1), cleanBg) >= minRatio {
			lo, hi := col.v, 1.0
			best := "#FFFFFF"
			for i := 0; i < 24; i++ {
				mid := (lo + hi) / 2
				cand := hsvToHex6(col.h, col.s, mid)
				if contrastHex(cand, cleanBg) >= minRatio {
					best = cand
					hi = mid
				} else {
					lo = mid
				}
			}
			return best
		}
		lo, hi := 0.0, col.s
		best := "#FFFFFF"
		for i := 0; i < 24; i++ {
			mid := (lo + hi) / 2
			cand := hsvToHex6(col.h, mid, 1)
			if contrastHex(cand, cleanBg) >= minRatio {
				best = cand
				lo = mid
			} else {
				hi = mid
			}
		}
		return best
	}

	tryDarker := func() string {
		if contrastHex(hsvToHex6(col.h, col.s, 0), cleanBg) >= minRatio {
			lo, hi := 0.0, col.v
			best := "#120E14"
			for i := 0; i < 24; i++ {
				mid := (lo + hi) / 2
				cand := hsvToHex6(col.h, col.s, mid)
				if contrastHex(cand, cleanBg) >= minRatio {
					best = cand
					lo = mid
				} else {
					hi = mid
				}
			}
			return best
		}
		return "#120E14"
	}

	switch preferDir {
	case "lighter":
		return tryLighter()
	case "darker":
		return tryDarker()
	default:
		if bgLum < 0.18 {
			return tryLighter()
		}
		return tryDarker()
	}
}

func findValueForLuminance(h, s, targetLum float64, alphaByte uint8, base rgba) float64 {
	lo, hi := 0.0, 1.0
	for i := 0; i < 48; i++ {
		mid := (lo + hi) / 2
		c := hsvToRGB(h, s, mid)
		c.a = alphaByte
		if alphaByte < 255 {
			c = composite(c, rgba{r: base.r, g: base.g, b: base.b, a: 255})
		}
		if relLum(c) < targetLum {
			lo = mid
		} else {
			hi = mid
		}
	}
	return (lo + hi) / 2
}

func AutoFixPaletteContrast(p Palette, mode string, minRatio float64) Palette {
	min := math.Max(4.7, math.Min(7.2, minRatio))
	textDir := "lighter"
	if mode == "light" {
		textDir = "darker"
	}

	p.Text = adjustForContrast(p.Text, p.BgWindow, min, textDir)
	p.Text = adjustForContrast(p.Text, p.BgList, min, textDir)
	p.Text = adjustForContrast(p.Text, p.BgSurface, min, textDir)
	p.TextDim = adjustForContrast(p.TextDim, p.BgList, min, textDir)
	p.TextDim = adjustForContrast(p.TextDim, p.BgSurface, min, textDir)
	p.TextHint = adjustForContrast(p.TextHint, p.BgWindow, min, textDir)
	p.TextHint = adjustForContrast(p.TextHint, p.BgSurface2, min, textDir)

	p.InText = adjustForContrast(p.InText, p.InBubble, min, "")
	p.inTextFix(&p.InText, p.InBubbleSel, min)
	p.InTextDim = adjustForContrast(p.InTextDim, p.InBubble, min, "")
	p.InTextDim = adjustForContrast(p.InTextDim, p.InBubbleSel, min, "")

	p.OutText = adjustForContrast(p.OutText, p.OutBubble, min, "")
	p.OutText = adjustForContrast(p.OutText, p.OutBubbleSel, min, "")
	p.OutTextDim = adjustForContrast(p.OutTextDim, p.OutBubble, min, "")
	p.OutTextDim = adjustForContrast(p.OutTextDim, p.OutBubbleSel, min, "")

	if mode == "dark" {
		p.AccentSoft = adjustForContrast(p.AccentSoft, p.InBubble, min, "lighter")
	} else {
		p.AccentSoft = adjustForContrast(p.AccentSoft, p.BgSurface, min, "darker")
	}

	if contrastHex("#FFFFFF", p.AccentDeep) < min {
		col := hexToHSV(p.AccentDeep)
		lo, hi := 0.05, 0.9
		best := p.AccentDeep
		for i := 0; i < 24; i++ {
			mid := (lo + hi) / 2
			cand := hsvToHex6(col.h, math.Min(1, math.Max(0.35, col.s)), mid)
			if contrastHex("#FFFFFF", cand) >= min {
				best = cand
				lo = mid
			} else {
				hi = mid
			}
		}
		p.AccentDeep = best
	}

	p.InCodeBg = adjustForContrast(p.InCodeBg, p.InBubble, min+0.5, textDir)
	inCodeBox := compositeARGBHex(hexWithARGBAlpha(p.InCodeBg, "1A"), p.InBubble)
	p.InCodeBg = adjustForContrast(p.InCodeBg, inCodeBox, min+0.3, textDir)

	p.CodeKeyword = adjustForContrast(p.CodeKeyword, inCodeBox, min, textDir)
	p.CodeString = adjustForContrast(p.CodeString, inCodeBox, min, textDir)
	p.CodeNumber = adjustForContrast(p.CodeNumber, inCodeBox, min, textDir)
	p.CodeFunction = adjustForContrast(p.CodeFunction, inCodeBox, min, textDir)
	p.CodeComment = adjustForContrast(p.CodeComment, inCodeBox, min, textDir)
	p.CodeOperator = adjustForContrast(p.CodeOperator, inCodeBox, min, textDir)

	if contrastHex(p.OutTextDim, p.OutCodeBg) < min {
		target := "#000000"
		if mode == "light" {
			target = "#FFFFFF"
		}
		p.OutCodeBg = mixHex(p.OutBubble, target, 0.24)
	}

	inOvlBg := compositeARGBHex(hexWithARGBAlpha(p.Accent, "40"), p.InBubble)
	p.InText = adjustForContrast(p.InText, inOvlBg, min, "")
	outOvlBg := compositeARGBHex(hexWithARGBAlpha(p.AccentDeep, "40"), p.OutBubble)
	p.OutText = adjustForContrast(p.OutText, outOvlBg, min, "")

	return p
}

func (Palette) inTextFix(target *string, bg string, min float64) {
	*target = adjustForContrast(*target, bg, min, "")
}

func contrastMinRatio(level string) float64 {
	switch strings.ToLower(strings.TrimSpace(level)) {
	case "high":
		return 7.0
	case "medium":
		return 5.5
	default:
		return 4.7
	}
}

func normalizeVariant(v string) string {
	switch strings.ToLower(strings.TrimSpace(v)) {
	case "vibrant", "expressive", "fidelity", "neutral", "monochrome", "rainbow", "fruit_salad":
		return strings.ToLower(strings.TrimSpace(v))
	default:
		return "tonal_spot"
	}
}

func normalizeChromeStyle(cs string) string {
	switch strings.ToLower(strings.TrimSpace(cs)) {
	case "neutral", "bold":
		return strings.ToLower(strings.TrimSpace(cs))
	default:
		return "tinted"
	}
}

func normalizeContrast(c string) string {
	switch strings.ToLower(strings.TrimSpace(c)) {
	case "medium", "high":
		return strings.ToLower(strings.TrimSpace(c))
	default:
		return "standard"
	}
}

func applyPartialPalette(p *Palette, ov *PartialPalette) {
	if ov == nil {
		return
	}
	set := func(dst *string, val string) {
		if isValidHex6(val) {
			*dst = normalizeHex6(val, *dst)
		}
	}
	set(&p.BgList, ov.BgList)
	set(&p.BgWindow, ov.BgWindow)
	set(&p.BgSurface, ov.BgSurface)
	set(&p.BgSurface2, ov.BgSurface2)
	set(&p.BgInput, ov.BgInput)
	set(&p.Line, ov.Line)
	set(&p.HeaderBg, ov.HeaderBg)
	set(&p.FolderBg, ov.FolderBg)
	set(&p.ComposeBg, ov.ComposeBg)
	set(&p.Text, ov.Text)
	set(&p.TextDim, ov.TextDim)
	set(&p.TextHint, ov.TextHint)
	set(&p.Accent, ov.Accent)
	set(&p.AccentDeep, ov.AccentDeep)
	set(&p.AccentSoft, ov.AccentSoft)
	set(&p.Secondary, ov.Secondary)
	set(&p.Green, ov.Green)
	set(&p.Red, ov.Red)
	set(&p.Gold, ov.Gold)
	set(&p.InBubble, ov.InBubble)
	set(&p.InBubbleSel, ov.InBubbleSel)
	set(&p.InText, ov.InText)
	set(&p.InTextDim, ov.InTextDim)
	set(&p.OutBubble, ov.OutBubble)
	set(&p.OutBubbleSel, ov.OutBubbleSel)
	set(&p.OutText, ov.OutText)
	set(&p.OutTextDim, ov.OutTextDim)
	set(&p.InCodeBg, ov.InCodeBg)
	set(&p.OutCodeBg, ov.OutCodeBg)
	set(&p.CodeKeyword, ov.CodeKeyword)
	set(&p.CodeString, ov.CodeString)
	set(&p.CodeNumber, ov.CodeNumber)
	set(&p.CodeFunction, ov.CodeFunction)
	set(&p.CodeComment, ov.CodeComment)
	set(&p.CodeOperator, ov.CodeOperator)
}

func DerivePaletteFromSpec(spec ThemeComposeSpec) (string, string, Palette, ThemeComposeSpec) {
	mode := "dark"
	if strings.EqualFold(strings.TrimSpace(spec.Mode), "light") {
		mode = "light"
	}
	variant := normalizeVariant(spec.Variant)
	chrome := normalizeChromeStyle(spec.ChromeStyle)
	contrastLevel := normalizeContrast(spec.Contrast)
	minRatio := contrastMinRatio(contrastLevel)
	isLight := mode == "light"

	name := strings.TrimSpace(spec.Name)
	var p Palette
	usedPreset := false

	if spec.Preset != "" {
		for _, pr := range BuiltinPresets() {
			if strings.EqualFold(pr.ID, strings.TrimSpace(spec.Preset)) {
				p = pr.Palette
				if spec.Mode == "" {
					mode = pr.Mode
					isLight = mode == "light"
				}
				if name == "" {
					name = pr.Name
				}
				usedPreset = true
				break
			}
		}
	}

	if !usedPreset {
		if isValidHex6(spec.Seed) {
			seed := normalizeHex6(spec.Seed, "#6750A4")
			seedHSV := hexToHSV(seed)
			pHue := seedHSV.h
			secHue := math.Mod(pHue+52, 360)
			terHue := math.Mod(pHue+110, 360)
			satScale := 1.0
			switch variant {
			case "monochrome":
				satScale = 0.0
			case "neutral":
				satScale = 0.35
			case "vibrant":
				satScale = 1.25
			case "expressive":
				secHue = math.Mod(pHue+120, 360)
				terHue = math.Mod(pHue+220, 360)
				satScale = 1.1
			case "rainbow":
				secHue = math.Mod(pHue+90, 360)
				terHue = math.Mod(pHue+200, 360)
			case "fruit_salad":
				secHue = math.Mod(pHue+150, 360)
				terHue = math.Mod(pHue+300, 360)
				satScale = 1.15
			}
			clampSat := func(s float64) float64 {
				return math.Max(0, math.Min(0.92, s*satScale))
			}

			surfSat := clampSat(math.Max(0.18, math.Min(0.42, seedHSV.s*0.65)))
			accSat := clampSat(math.Max(0.48, seedHSV.s))
			if isLight {
				lightSat := clampSat(math.Max(0.06, math.Min(0.18, seedHSV.s*0.28)))
				p = Palette{
					BgList:               hsvToHex6(pHue, lightSat*0.9, 0.96),
					BgWindow:             hsvToHex6(pHue, lightSat*0.5, 0.99),
					BgSurface:            hsvToHex6(secHue, lightSat*1.2, 0.94),
					BgSurface2:           hsvToHex6(secHue, lightSat*1.5, 0.90),
					BgInput:              hsvToHex6(pHue, lightSat*0.6, 0.98),
					Line:                 hsvToHex6(pHue, clampSat(0.28), 0.80),
					Text:                 hsvToHex6(pHue, clampSat(0.32), 0.19),
					TextDim:              hsvToHex6(pHue, clampSat(0.26), 0.37),
					TextHint:             hsvToHex6(pHue, clampSat(0.24), 0.39),
					Accent:               hsvToHex6(pHue, accSat, 0.68),
					AccentDeep:           hsvToHex6(pHue, clampSat(math.Min(0.85, accSat*1.08)), 0.50),
					AccentSoft:           hsvToHex6(pHue, clampSat(accSat*0.6), 0.88),
					Secondary:            hsvToHex6(secHue, clampSat(0.52), 0.58),
					Green:                "#2A7A54",
					Red:                  "#B0324D",
					Gold:                 "#87570F",
					InBubble:             "#FFFFFF",
					InBubbleSel:          hsvToHex6(pHue, lightSat*0.9, 0.95),
					InText:               hsvToHex6(pHue, clampSat(0.30), 0.19),
					InTextDim:            hsvToHex6(pHue, clampSat(0.24), 0.37),
					OutBubble:            hsvToHex6(pHue, clampSat(0.22), 0.93),
					OutBubbleSel:         hsvToHex6(pHue, clampSat(0.28), 0.88),
					OutText:              hsvToHex6(pHue, clampSat(0.45), 0.18),
					OutTextDim:           hsvToHex6(pHue, clampSat(0.38), 0.35),
					InCodeBg:             hsvToHex6(pHue, clampSat(0.62), 0.42),
					OutCodeBg:            hsvToHex6(pHue, clampSat(0.24), 0.88),
					CodeKeyword:          hsvToHex6(pHue, clampSat(0.72), 0.50),
					CodeString:           "#7E5210",
					CodeNumber:           "#1E6446",
					CodeFunction:         hsvToHex6(secHue, clampSat(0.60), 0.48),
					CodeComment:          hsvToHex6(pHue, clampSat(0.28), 0.38),
					CodeOperator:         hsvToHex6(secHue, clampSat(0.62), 0.45),
					WallpaperBrightness:  1.0,
					WallpaperWashColor:   "#FFFAF6",
					WallpaperWashAlpha:   0.45,
					HarmonizeAvatars:     true,
					AlignDesktopSurfaces: true,
				}
				if variant == "monochrome" {
					p.Green, p.Red, p.Gold = "#404040", "#333333", "#4F4F4F"
					p.CodeString, p.CodeNumber = "#4A4A4A", "#383838"
				}
				switch chrome {
				case "tinted":
					p.HeaderBg = hsvToHex6(pHue, clampSat(0.22), 0.92)
					p.FolderBg = hsvToHex6(terHue, clampSat(0.20), 0.93)
					p.ComposeBg = hsvToHex6(secHue, clampSat(0.18), 0.94)
					p.Line = hsvToHex6(pHue, clampSat(0.30), 0.78)
				case "bold":
					p.HeaderBg = hsvToHex6(pHue, clampSat(0.36), 0.86)
					p.FolderBg = hsvToHex6(terHue, clampSat(0.34), 0.87)
					p.ComposeBg = hsvToHex6(secHue, clampSat(0.28), 0.89)
					p.Line = hsvToHex6(pHue, clampSat(0.46), 0.66)
				}
			} else {
				p = Palette{
					BgList:               hsvToHex6(pHue, surfSat, 0.09),
					BgWindow:             hsvToHex6(pHue, surfSat, 0.12),
					BgSurface:            hsvToHex6(secHue, surfSat*0.95, 0.16),
					BgSurface2:           hsvToHex6(secHue, surfSat, 0.21),
					BgInput:              hsvToHex6(pHue, surfSat, 0.19),
					Line:                 hsvToHex6(pHue, clampSat(0.35), 0.30),
					Text:                 hsvToHex6(pHue, clampSat(0.08), 0.95),
					TextDim:              hsvToHex6(pHue, clampSat(0.18), 0.80),
					TextHint:             hsvToHex6(pHue, clampSat(0.18), 0.77),
					Accent:               hsvToHex6(pHue, clampSat(math.Min(0.68, accSat)), 0.92),
					AccentDeep:           hsvToHex6(pHue, clampSat(math.Min(0.75, accSat)), 0.60),
					AccentSoft:           hsvToHex6(pHue, clampSat(0.38), 0.96),
					Secondary:            hsvToHex6(secHue, clampSat(0.46), 0.90),
					Green:                "#8FD9B0",
					Red:                  "#F58AA0",
					Gold:                 "#FFD98A",
					InBubble:             hsvToHex6(secHue, surfSat, 0.20),
					InBubbleSel:          hsvToHex6(secHue, surfSat, 0.28),
					InText:               hsvToHex6(pHue, clampSat(0.08), 0.95),
					InTextDim:            hsvToHex6(pHue, clampSat(0.16), 0.85),
					OutBubble:            hsvToHex6(pHue, clampSat(math.Min(0.58, accSat*0.9)), 0.35),
					OutBubbleSel:         hsvToHex6(pHue, clampSat(math.Min(0.58, accSat*0.9)), 0.43),
					OutText:              hsvToHex6(pHue, clampSat(0.08), 0.96),
					OutTextDim:           hsvToHex6(pHue, clampSat(0.16), 0.88),
					InCodeBg:             hsvToHex6(terHue, clampSat(0.34), 0.88),
					OutCodeBg:            hsvToHex6(pHue, clampSat(math.Min(0.58, accSat*0.9)), 0.24),
					CodeKeyword:          hsvToHex6(pHue, clampSat(0.50), 0.95),
					CodeString:           "#FFD98A",
					CodeNumber:           "#8FD9B0",
					CodeFunction:         hsvToHex6(secHue, clampSat(0.40), 0.92),
					CodeComment:          hsvToHex6(pHue, clampSat(0.18), 0.78),
					CodeOperator:         hsvToHex6(pHue, clampSat(0.34), 0.96),
					WallpaperBrightness:  0.8,
					WallpaperWashColor:   hsvToHex6(pHue, surfSat, 0.12),
					WallpaperWashAlpha:   0,
					HarmonizeAvatars:     true,
					AlignDesktopSurfaces: true,
				}
				if variant == "monochrome" {
					p.Green, p.Red, p.Gold = "#D0D0D0", "#B8B8B8", "#E0E0E0"
					p.CodeString, p.CodeNumber = "#DCDCDC", "#C4C4C4"
				}
				switch chrome {
				case "tinted":
					p.HeaderBg = hsvToHex6(pHue, clampSat(0.38), 0.19)
					p.FolderBg = hsvToHex6(terHue, clampSat(0.36), 0.16)
					p.ComposeBg = hsvToHex6(secHue, clampSat(0.32), 0.17)
					p.Line = hsvToHex6(pHue, clampSat(0.42), 0.36)
				case "bold":
					p.HeaderBg = hsvToHex6(pHue, clampSat(0.56), 0.27)
					p.FolderBg = hsvToHex6(terHue, clampSat(0.52), 0.22)
					p.ComposeBg = hsvToHex6(secHue, clampSat(0.46), 0.21)
					p.Line = hsvToHex6(pHue, clampSat(0.62), 0.48)
				}
			}
			if name == "" {
				name = "AI Theme " + seed
			}
		} else {
			presets := BuiltinPresets()
			if isLight {
				p = presets[1].Palette
			} else {
				p = presets[0].Palette
			}
			if name == "" {
				name = "AI Theme Custom"
			}
		}
	}

	applyPartialPalette(&p, spec.Palette)
	p = AutoFixPaletteContrast(p, mode, minRatio)

	resolved := ThemeComposeSpec{
		Name:        name,
		Mode:        mode,
		Seed:        normalizeHex6(spec.Seed, ""),
		Preset:      spec.Preset,
		Variant:     variant,
		ChromeStyle: chrome,
		Contrast:    contrastLevel,
	}
	return name, mode, p, resolved
}

func BuildAndroidKeys(p Palette, mode string, overrides map[string]string) map[string]string {
	isLight := mode == "light"
	trackOff := mixHex(p.BgSurface2, p.Line, 0.6)
	if isLight {
		trackOff = mixHex(p.Line, p.BgSurface2, 0.5)
	}
	trackDisabled := "#3A3358"
	if isLight {
		trackDisabled = mixHex(p.BgSurface, p.Line, 0.5)
	}
	mutedBadge := mixHex(p.Line, p.TextHint, 0.35)
	if isLight {
		mutedBadge = mixHex(p.TextHint, p.BgWindow, 0.55)
	}
	inTable := mixHex(p.InBubble, p.Line, 0.55)
	if isLight {
		inTable = mixHex(p.InBubble, p.BgSurface2, 0.65)
	}
	inSurface := mixHex(p.InBubble, p.BgWindow, 0.45)
	if isLight {
		inSurface = mixHex(p.InBubble, p.BgSurface, 0.7)
	}
	outTable := mixHex(p.OutBubble, p.AccentDeep, 0.35)
	outGradient := mixHex(p.OutBubble, p.AccentDeep, 0.28)
	outLum := luminanceHex(p.OutBubble)
	outSoftDir := "lighter"
	outSoftBase := mixHex(p.OutText, p.AccentSoft, 0.45)
	if outLum >= 0.35 {
		outSoftDir = "darker"
		outSoftBase = mixHex(p.AccentDeep, p.OutText, 0.35)
	}
	outSoft := adjustForContrast(outSoftBase, p.OutBubble, 4.55, outSoftDir)
	outReplyDir := "lighter"
	if luminanceHex(p.OutCodeBg) >= 0.35 {
		outReplyDir = "darker"
	}
	outReplyLine := adjustForContrast(outSoft, p.OutCodeBg, 4.55, outReplyDir)

	inCodeBox := compositeARGBHex(hexWithARGBAlpha(p.InCodeBg, "1A"), p.InBubble)
	inCodeDir := "lighter"
	if isLight {
		inCodeDir = "darker"
	}
	inCodeLabel := adjustForContrast(p.InCodeBg, inCodeBox, 4.5, inCodeDir)
	badgeBg := adjustForContrast(p.AccentDeep, "#FFFFFF", 4.6, "darker")

	actionBarBg := mixHex(p.BgList, p.BgSurface, 0.55)
	if isLight {
		actionBarBg = mixHex(p.BgSurface, p.OutBubble, 0.25)
	}
	if p.HeaderBg != "" {
		actionBarBg = normalizeHex6(p.HeaderBg, actionBarBg)
	}
	actionBarTitle := adjustForContrast(p.Text, actionBarBg, 4.6, "")
	actionBarSub := adjustForContrast(p.TextDim, actionBarBg, 4.6, "")
	actionBarIcon := adjustForContrast(p.Text, actionBarBg, 4.6, "")
	actionBarAccent := adjustForContrast(p.Accent, actionBarBg, 4.55, "")
	actionBarHint := adjustForContrast(p.TextHint, actionBarBg, 4.55, "")

	folderBg := p.BgSurface
	if p.FolderBg != "" {
		folderBg = normalizeHex6(p.FolderBg, folderBg)
	}
	folderText := adjustForContrast(p.Text, folderBg, 4.6, "")
	folderTextDim := adjustForContrast(p.TextDim, folderBg, 4.6, "")
	folderAccent := adjustForContrast(p.Accent, folderBg, 4.55, "")

	msgPanelBg := actionBarBg
	if isLight {
		msgPanelBg = p.BgWindow
	}
	if p.ComposeBg != "" {
		msgPanelBg = normalizeHex6(p.ComposeBg, msgPanelBg)
	}
	msgPanelText := adjustForContrast(p.Text, msgPanelBg, 4.6, "")
	msgPanelHint := adjustForContrast(p.TextHint, msgPanelBg, 4.6, "")
	msgPanelIcon := adjustForContrast(p.TextDim, msgPanelBg, 4.55, "")
	msgPanelSend := adjustForContrast(p.Accent, msgPanelBg, 4.55, "")

	searchBg := p.BgSurface2
	searchHint := adjustForContrast(p.TextHint, searchBg, 4.6, "")
	chatListName := adjustForContrast(p.Text, p.BgList, 4.6, "")
	chatListMsg := adjustForContrast(p.TextDim, p.BgList, 4.6, "")
	accentPrimary := p.AccentSoft
	if isLight {
		accentPrimary = p.AccentDeep
	}
	accent33 := hexWithARGBAlpha(p.Accent, "33")
	accent22 := hexWithARGBAlpha(p.Accent, "22")
	accent4D := hexWithARGBAlpha(p.Accent, "4D")
	inBubbleOvl := hexWithARGBAlpha(p.Accent, "40")
	outBubbleOvl := hexWithARGBAlpha(p.AccentDeep, "40")
	inTextSel := hexWithARGBAlpha(p.Accent, "55")
	outTextSel := hexWithARGBAlpha(accentPrimary, "55")
	serviceBg := hexWithARGBAlpha(p.InBubble, "CC")
	if isLight {
		serviceBg = hexWithARGBAlpha(mixHex(p.BgSurface, "#FFFFFF", 0.5), "CC")
	}
	compactActionBg := mixHex(p.BgSurface2, p.AccentDeep, 0.25)
	if isLight {
		compactActionBg = mixHex(p.BgSurface2, p.AccentSoft, 0.3)
	}
	compactActionText := adjustForContrast(p.Text, compactActionBg, 4.65, "")

	explicit := map[string]string{
		"dialogBackground":                   p.BgList,
		"dialogBackgroundGray":               p.BgSurface,
		"dialogTextBlack":                    p.Text,
		"dialogTextLink":                     accentPrimary,
		"dialogLinkSelection":                accent33,
		"dialogTextGray2":                    p.TextDim,
		"dialogTextHint":                     p.TextHint,
		"dialogInputField":                   p.BgInput,
		"dialogInputFieldActivated":          p.Accent,
		"dialogIcon":                         p.TextDim,
		"dialogGrayLine":                     p.Line,
		"dialogTopBackground":                p.AccentDeep,
		"dialogShadowLine":                   p.Line,
		"dialogSearchBackground":             searchBg,
		"dialogSearchHint":                   searchHint,
		"dialogSearchIcon":                   p.TextDim,
		"dialogSearchText":                   p.Text,
		"dialogFloatingButton":               p.Accent,
		"dialogFloatingButtonPressed":        p.AccentDeep,
		"dialogFloatingIcon":                 "#FFFFFF",
		"windowBackgroundWhite":              p.BgWindow,
		"windowBackgroundWhiteBlackText":     p.Text,
		"windowBackgroundWhiteGrayText":      p.TextDim,
		"windowBackgroundWhiteHintText":      p.TextHint,
		"windowBackgroundWhiteBlueText":      accentPrimary,
		"windowBackgroundWhiteLinkText":      accentPrimary,
		"windowBackgroundWhiteLinkSelection": accent4D,
		"windowBackgroundGray":               p.BgList,
		"windowBackgroundChecked":            p.Accent,
		"windowBackgroundUnchecked":          trackOff,
		"windowBackgroundCheckText":          "#FFFFFF",
		"graySection":                        p.BgSurface2,
		"key_graySectionText":                p.TextDim,
		"divider":                            p.Line,
		"actionBarDefault":                   actionBarBg,
		"actionBarDefaultIcon":               actionBarIcon,
		"actionBarDefaultTitle":              actionBarTitle,
		"actionBarDefaultSubtitle":           actionBarSub,
		"actionBarDefaultSearch":             actionBarTitle,
		"actionBarDefaultSearchPlaceholder":  actionBarHint,
		"actionBarDefaultSubmenuBackground":  folderBg,
		"actionBarDefaultSubmenuItem":        folderText,
		"actionBarDefaultSubmenuItemIcon":    folderTextDim,
		"actionBarDefaultSubmenuSeparator":   p.Line,
		"actionBarTabActiveText":             actionBarAccent,
		"actionBarTabUnactiveText":           actionBarSub,
		"actionBarTabLine":                   actionBarAccent,
		"chats_unreadCounter":                badgeBg,
		"chats_unreadCounterMuted":           mutedBadge,
		"chats_unreadCounterText":            "#FFFFFF",
		"chats_name":                         chatListName,
		"chats_message":                      chatListMsg,
		"chats_date":                         p.TextHint,
		"chats_menuBackground":               folderBg,
		"chats_menuTopBackground":            folderBg,
		"chats_menuTopBackgroundCats":        folderBg,
		"chats_menuItemText":                 folderText,
		"chats_menuItemIcon":                 folderTextDim,
		"chats_menuItemCheck":                folderAccent,
		"chats_menuName":                     folderText,
		"chats_menuPhone":                    folderTextDim,
		"chat_inBubble":                      p.InBubble,
		"chat_inBubbleSelected":              p.InBubbleSel,
		"chat_inBubbleSelectedOverlay":       inBubbleOvl,
		"chat_inTimeText":                    adjustForContrast(p.InTextDim, p.InBubble, 4.55, ""),
		"chat_inTimeSelectedText":            adjustForContrast(p.InText, p.InBubbleSel, 4.55, ""),
		"chat_inReplyLine":                   p.Accent,
		"chat_inCodeBackground":              inCodeLabel,
		"chat_inTextSelectionHighlight":      inTextSel,
		"chat_inFileBackground":              inSurface,
		"chat_outBubble":                     p.OutBubble,
		"chat_outBubbleSelected":             p.OutBubbleSel,
		"chat_outBubbleSelectedOverlay":      outBubbleOvl,
		"chat_outBubbleGradient":             "0",
		"chat_outBubbleGradient2":            "0",
		"chat_outBubbleGradient3":            "0",
		"chat_outBubbleGradientAnimated":     "0",
		"chat_outTimeText":                   adjustForContrast(p.OutTextDim, p.OutBubble, 4.55, ""),
		"chat_outTimeSelectedText":           adjustForContrast(p.OutText, p.OutBubbleSel, 4.55, ""),
		"chat_outReplyLine":                  outReplyLine,
		"chat_outCodeBackground":             p.OutCodeBg,
		"chat_outTextSelectionHighlight":     outTextSel,
		"chat_outSentCheck":                  outSoft,
		"chat_outSentCheckRead":              outSoft,
		"chat_outReactionButtonBackground":   outGradient,
		"chat_messageTextIn":                 p.InText,
		"chat_messageTextOut":                p.OutText,
		"chat_messageLinkIn":                 accentPrimary,
		"chat_messageLinkOut":                outSoft,
		"chat_serviceText":                   p.TextDim,
		"chat_serviceLink":                   accentPrimary,
		"chat_serviceBackground":             serviceBg,
		"chat_serviceBackgroundSelected":     hexWithARGBAlpha(p.Accent, "55"),
		"chat_selectedBackground":            accent22,
		"chat_wallpaper":                     p.BgWindow,
		"chat_wallpaper_gradient_to":         mixHex(p.BgWindow, p.OutBubble, 0.45),
		"chat_wallpaper_gradient_rotation":   "45",
		"chat_messagePanelBackground":        msgPanelBg,
		"chat_messagePanelText":              msgPanelText,
		"chat_messagePanelHint":              msgPanelHint,
		"chat_messagePanelCursor":            msgPanelSend,
		"chat_messagePanelIcons":             msgPanelIcon,
		"chat_messagePanelSend":              msgPanelSend,
		"chat_emojiPanelBackground":          msgPanelBg,
		"chat_topPanelBackground":            folderBg,
		"chat_topPanelTitle":                 folderText,
		"chat_topPanelMessage":               folderTextDim,
		"chat_topPanelClose":                 folderTextDim,
		"chat_topPanelLine":                  p.Line,
		"chat_replyPanelLine":                p.Line,
		"chat_compact_background":            p.BgWindow,
		"chat_compact_actionBackground":      compactActionBg,
		"chat_compact_actionText":            compactActionText,
		"chat_compact_actionIcon":            compactActionText,
		"chat_compact_glassOutline":          hexWithARGBAlpha(p.Line, "CC"),
		"chat_compact_inputGlassOutline":     hexWithARGBAlpha(p.Line, "CC"),
		"chat_compact_glassHairline":         hexWithARGBAlpha(p.Line, "99"),
		"code_keyword":                       p.CodeKeyword,
		"code_operator":                      p.CodeOperator,
		"code_constant":                      p.CodeFunction,
		"code_string":                        p.CodeString,
		"code_number":                        p.CodeNumber,
		"code_comment":                       p.CodeComment,
		"code_function":                      p.CodeFunction,
		"glass_defaultIcon":                  folderTextDim,
		"glass_defaultText":                  folderText,
		"glass_tabSelected":                  folderAccent,
		"glass_tabSelectedText":              folderAccent,
		"glass_tabUnselected":                folderTextDim,
		"glass_targetMainTabs":               folderBg,
		"glass_targetMainTopPanel":           actionBarBg,
		"wallet_inputCurrency":               accentPrimary,
		"avatar_text":                        "#FFFFFF",
		"avatar_backgroundPink":              p.Accent,
		"avatar_backgroundViolet":            p.Secondary,
		"avatar_backgroundGreen":             "#5FA98A",
		"avatar_backgroundCyan":              "#5F9FC8",
		"avatar_backgroundBlue":              "#6E7ED6",
		"avatar_backgroundRed":               "#C85F87",
		"avatar_backgroundOrange":            "#D98A6A",
	}

	resolve := func(name string) string {
		if v, ok := explicit[name]; ok {
			return v
		}
		if strings.HasPrefix(name, "chat_in") {
			tail := strings.TrimPrefix(name, "chat_in")
			if strings.HasPrefix(tail, "BubbleSelectedOverlay") {
				return inBubbleOvl
			}
			if strings.HasPrefix(tail, "BubbleSelected") {
				return p.InBubbleSel
			}
			if strings.HasPrefix(tail, "Bubble") {
				return p.InBubble
			}
			if strings.Contains(tail, "Text") || strings.Contains(tail, "Name") || strings.Contains(tail, "Message") {
				if strings.Contains(tail, "Message") {
					return p.InText
				}
				return p.InTextDim
			}
			if strings.Contains(tail, "Link") || strings.Contains(tail, "Selected") {
				return accentPrimary
			}
			if strings.Contains(tail, "PollCorrect") {
				return p.Green
			}
			if strings.Contains(tail, "PollWrong") {
				return p.Red
			}
			if strings.Contains(tail, "Table") || strings.Contains(tail, "Divider") {
				return inTable
			}
			if strings.Contains(tail, "CodeBackground") {
				return inCodeLabel
			}
			if strings.Contains(tail, "Background") {
				return inSurface
			}
			return p.InTextDim
		}
		if strings.HasPrefix(name, "chat_out") {
			tail := strings.TrimPrefix(name, "chat_out")
			if strings.HasPrefix(tail, "BubbleSelectedOverlay") {
				return outBubbleOvl
			}
			if strings.HasPrefix(tail, "BubbleSelected") {
				return p.OutBubbleSel
			}
			if strings.HasPrefix(tail, "BubbleGradient") {
				return "0"
			}
			if strings.HasPrefix(tail, "Bubble") {
				return p.OutBubble
			}
			if strings.Contains(tail, "Text") || strings.Contains(tail, "Name") || strings.Contains(tail, "Message") {
				if strings.Contains(tail, "Message") {
					return p.OutText
				}
				return p.OutTextDim
			}
			if strings.Contains(tail, "Link") || strings.Contains(tail, "Selected") || strings.Contains(tail, "Progress") {
				return outSoft
			}
			if strings.Contains(tail, "Table") || strings.Contains(tail, "Divider") {
				return outTable
			}
			if strings.Contains(tail, "CodeBackground") {
				return p.OutCodeBg
			}
			return p.OutTextDim
		}
		if strings.Contains(name, "Shadow") || strings.Contains(name, "_shadow") {
			if isLight {
				return "#1A000000"
			}
			return "#000000"
		}
		if strings.Contains(name, "Outline") || strings.Contains(name, "Hairline") || strings.Contains(name, "Divider") || strings.Contains(name, "Separator") || strings.Contains(name, "Border") || strings.Contains(name, "Line") {
			return p.Line
		}
		if strings.Contains(name, "unreadCounter") || strings.Contains(name, "Badge") {
			if strings.Contains(name, "Text") {
				return "#FFFFFF"
			}
			return badgeBg
		}
		if strings.Contains(name, "Selected") || strings.Contains(name, "Selector") || strings.Contains(name, "Pressed") {
			return accent33
		}
		if strings.Contains(name, "Background") || strings.Contains(name, "Panel") || strings.Contains(name, "Section") {
			return p.BgSurface
		}
		if strings.Contains(name, "Progress") || strings.Contains(name, "Seekbar") || strings.Contains(name, "Track") || strings.Contains(name, "Accent") {
			return p.Accent
		}
		if strings.Contains(name, "Disabled") {
			return trackDisabled
		}
		if strings.Contains(name, "Hint") || strings.Contains(name, "Placeholder") {
			return p.TextHint
		}
		return p.TextDim
	}

	keys := DefaultRegistry().AndroidKeys()
	out := make(map[string]string, len(keys))
	for _, k := range keys {
		out[k] = resolve(k)
	}
	androidSet, _ := DefaultRegistry().Sets()
	for k, v := range overrides {
		if androidSet[k] && strings.TrimSpace(v) != "" {
			out[k] = strings.TrimSpace(v)
		}
	}
	return out
}

func BuildAtThemeBytes(keys map[string]string, jpegBytes []byte) []byte {
	hasWP := len(jpegBytes) > 0
	names := make([]string, 0, len(keys))
	for k := range keys {
		if hasWP && AndroidWallpaperColorKeys[k] {
			continue
		}
		names = append(names, k)
	}
	sort.Strings(names)

	var buf bytes.Buffer
	for _, k := range names {
		buf.WriteString(k)
		buf.WriteByte('=')
		buf.WriteString(keys[k])
		buf.WriteByte('\n')
	}
	if hasWP {
		buf.WriteString("WPS\n")
		buf.Write(jpegBytes)
		buf.WriteString("\nWPE\n")
	}
	return buf.Bytes()
}

type parsedDesktop struct {
	order    []string
	colors   map[string]rgba
	comments map[string]string
}

func parseDesktopText(raw string) parsedDesktop {
	clean := strings.TrimPrefix(raw, "\uFEFF")
	rawVals := map[string]string{}
	comments := map[string]string{}
	order := make([]string, 0, 560)
	for _, rawLine := range strings.Split(clean, "\n") {
		line := strings.TrimSpace(rawLine)
		if line == "" || strings.HasPrefix(line, "//") {
			continue
		}
		m := desktopRe.FindStringSubmatch(line)
		if m == nil {
			continue
		}
		k := m[1]
		v := strings.TrimSpace(m[2])
		if _, exists := rawVals[k]; !exists {
			order = append(order, k)
		}
		rawVals[k] = v
		if len(m) >= 4 {
			comments[k] = strings.TrimSpace(m[3])
		}
	}
	var resolve func(k string, seen map[string]bool) (rgba, bool)
	resolve = func(k string, seen map[string]bool) (rgba, bool) {
		v, ok := rawVals[k]
		if !ok || v == "" {
			return rgba{}, false
		}
		if strings.HasPrefix(v, "#") {
			return parseRGBA(v)
		}
		if seen[k] {
			return rgba{}, false
		}
		seen[k] = true
		return resolve(v, seen)
	}
	colors := make(map[string]rgba, len(order))
	for _, k := range order {
		if c, ok := resolve(k, map[string]bool{}); ok {
			colors[k] = c
		}
	}
	return parsedDesktop{order: order, colors: colors, comments: comments}
}

func BuildDesktopKeys(p Palette, mode string, overrides map[string]string) (map[string]string, string) {
	snap := DefaultRegistry().Current()
	night := parseDesktopText(snap.DesktopNightRaw)
	dayCustom := parseDesktopText(snap.DesktopDayRaw)
	dayBlue := parseDesktopText(snap.DesktopDayBlueRaw)

	isLight := mode == "light"
	base := night
	sups := []parsedDesktop{dayCustom, dayBlue}
	if isLight {
		base = dayCustom
		sups = []parsedDesktop{dayBlue, night}
	}

	baseRGB, _ := parseRGBA(normalizeHex6(p.BgWindow, "#171226"))
	baseLum := relLum(baseRGB)
	srcBase, okSrc := base.colors["windowBg"]
	srcBaseLum := 0.05
	if okSrc {
		srcBaseLum = math.Max(0.0001, relLum(srcBase))
	}

	winHSV := hexToHSV(p.BgWindow)
	accHSV := hexToHSV(p.Accent)
	surfHue := winHSV.h
	if winHSV.s <= 0.03 {
		surfHue = accHSV.h
	}
	surfSat := math.Min(0.42, math.Max(0.18, winHSV.s))
	if isLight {
		surfSat = math.Min(0.12, winHSV.s)
	}

	badgeBg := adjustForContrast(p.AccentDeep, "#FFFFFF", 4.6, "darker")
	activeText := p.Accent
	if isLight {
		activeText = adjustForContrast(p.AccentDeep, p.BgWindow, 4.6, "")
	}
	linkBase := p.AccentSoft
	if isLight {
		linkBase = p.AccentDeep
	}
	linkIn := adjustForContrast(linkBase, p.InBubble, 4.55, "")
	outBase := p.AccentDeep
	if luminanceHex(p.OutBubble) < 0.35 {
		outBase = mixHex(p.OutText, p.AccentSoft, 0.45)
	}
	linkOut := adjustForContrast(outBase, p.OutBubble, 4.55, "")
	monoDir := "lighter"
	if isLight {
		monoDir = "darker"
	}
	monoIn := adjustForContrast(p.InCodeBg, p.InBubble, 4.55, monoDir)
	monoOutBase := p.AccentDeep
	if luminanceHex(p.OutBubble) < 0.35 {
		monoOutBase = p.OutTextDim
	}
	monoOut := adjustForContrast(monoOutBase, p.OutBubble, 4.55, "")

	dialogsBgActive := mixHex(p.BgSurface2, p.OutBubble, 0.25)
	if isLight {
		dialogsBgActive = mixHex(p.OutBubble, p.AccentSoft, 0.32)
	}
	dialogsNameFgActiveBase := "#FFFFFF"
	if isLight {
		dialogsNameFgActiveBase = p.Text
	}
	titleBg := mixHex(p.BgList, p.BgSurface, 0.6)
	titleBgActive := mixHex(p.BgSurface, p.BgSurface2, 0.6)
	if isLight {
		titleBg = p.BgSurface
		titleBgActive = p.BgSurface2
	}
	if p.HeaderBg != "" {
		titleBg = normalizeHex6(p.HeaderBg, titleBg)
		titleBgActive = normalizeHex6(p.HeaderBg, titleBgActive)
	}
	topBarBg := titleBgActive
	sideBarBg := p.BgList
	if isLight {
		sideBarBg = p.BgSurface
	}
	if p.FolderBg != "" {
		sideBarBg = normalizeHex6(p.FolderBg, sideBarBg)
	}
	sideBarBgActive := p.BgSurface2
	if p.FolderBg != "" {
		r := 0.28
		if isLight {
			r = 0.22
		}
		sideBarBgActive = mixHex(sideBarBg, p.Accent, r)
	}
	composeBg := mixHex(p.BgList, p.BgSurface, 0.5)
	if isLight {
		composeBg = p.BgWindow
	}
	if p.ComposeBg != "" {
		composeBg = normalizeHex6(p.ComposeBg, composeBg)
	}
	menuBg := p.BgSurface
	boxBg := p.BgSurface
	if isLight {
		menuBg = p.BgWindow
		boxBg = p.BgWindow
	}
	serviceBg := hexWithRGBAAlpha(mixHex(p.BgSurface2, p.OutBubble, 0.2), "D5")
	serviceFg := "#F0EAFB"
	if isLight {
		serviceBg = hexWithRGBAAlpha(mixHex(p.BgSurface, "#FFFFFF", 0.45), "D5")
		serviceFg = p.Text
	}

	explicit := map[string]string{
		"windowBg":                p.BgWindow,
		"windowBgOver":            p.BgSurface2,
		"windowBgRipple":          mixHex(p.BgSurface2, p.Line, 0.6),
		"windowFg":                p.Text,
		"windowSubTextFg":         p.TextDim,
		"windowBoldFg":            p.Text,
		"windowBgActive":          badgeBg,
		"windowActiveTextFg":      activeText,
		"windowFgOver":            p.Text,
		"windowBoldFgOver":        p.Text,
		"windowSubTextFgOver":     p.TextDim,
		"dialogsBg":               p.BgList,
		"dialogsBgActive":         dialogsBgActive,
		"dialogsBgOver":           p.BgSurface2,
		"dialogsNameFg":           p.Text,
		"dialogsNameFgActive":     adjustForContrast(dialogsNameFgActiveBase, dialogsBgActive, 4.6, ""),
		"dialogsNameFgOver":       p.Text,
		"dialogsTextFg":           p.TextDim,
		"dialogsTextFgOver":       p.TextDim,
		"dialogsDateFg":           p.TextHint,
		"dialogsDateFgOver":       p.TextDim,
		"dialogsUnreadBg":         badgeBg,
		"dialogsUnreadFg":         "#FFFFFF",
		"msgInBg":                 p.InBubble,
		"msgInBgSelected":         p.InBubbleSel,
		"msgOutBg":                p.OutBubble,
		"msgOutBgSelected":        p.OutBubbleSel,
		"historyTextInFg":         p.InText,
		"historyTextOutFg":        p.OutText,
		"historyTextInFgSelected": adjustForContrast(p.InText, p.InBubbleSel, 4.6, ""),
		"historyTextOutFgSelected": adjustForContrast(p.OutText, p.OutBubbleSel, 4.6, ""),
		"historyLinkInFg":         linkIn,
		"historyLinkOutFg":        linkOut,
		"msgInDateFg":             adjustForContrast(p.InTextDim, p.InBubble, 4.55, ""),
		"msgOutDateFg":            adjustForContrast(p.OutTextDim, p.OutBubble, 4.55, ""),
		"msgInMonoFg":             monoIn,
		"msgOutMonoFg":            monoOut,
		"msgInServiceFg":          linkIn,
		"msgOutServiceFg":         linkOut,
		"msgInReplyBarColor":      p.Secondary,
		"msgOutReplyBarColor":     linkOut,
		"msgServiceFg":            serviceFg,
		"msgServiceBg":            serviceBg,
		"msgServiceBgSelected":    hexWithRGBAAlpha(p.AccentDeep, "CC"),
		"msgSelectOverlay":        hexWithRGBAAlpha(p.Accent, "40"),
		"historyComposeAreaBg":    composeBg,
		"historyComposeAreaFg":    adjustForContrast(p.Text, composeBg, 4.6, ""),
		"historyComposeIconFg":    adjustForContrast(p.TextDim, composeBg, 4.55, ""),
		"historyComposeIconFgOver": adjustForContrast(p.Text, composeBg, 4.6, ""),
		"historySendIconFg":       adjustForContrast(p.Accent, composeBg, 4.55, ""),
		"historyToDownBg":         p.BgSurface2,
		"historyToDownFg":         adjustForContrast(p.Text, p.BgSurface2, 4.6, ""),
		"historyReplyBg":          composeBg,
		"topBarBg":                topBarBg,
		"titleBg":                 titleBg,
		"titleBgActive":           titleBgActive,
		"titleFg":                 adjustForContrast(p.TextDim, titleBg, 4.55, ""),
		"titleFgActive":           adjustForContrast(p.Text, titleBgActive, 4.6, ""),
		"activeButtonBg":          badgeBg,
		"activeButtonFg":          "#FFFFFF",
		"activeLineFg":            activeText,
		"sideBarBg":               sideBarBg,
		"sideBarBgActive":         sideBarBgActive,
		"sideBarTextFg":           adjustForContrast(p.Text, sideBarBg, 4.6, ""),
		"sideBarTextFgActive":     adjustForContrast(p.Accent, sideBarBgActive, 4.55, ""),
		"sideBarIconFg":           adjustForContrast(p.TextDim, sideBarBg, 4.55, ""),
		"sideBarIconFgActive":     adjustForContrast(p.Accent, sideBarBgActive, 4.55, ""),
		"sideBarBadgeBg":          badgeBg,
		"menuBg":                  menuBg,
		"menuBgOver":              p.BgSurface2,
		"menuIconFg":              adjustForContrast(p.TextDim, menuBg, 4.55, ""),
		"menuSeparatorFg":         p.Line,
		"windowShadowFgFallback":  p.Line,
		"boxBg":                   boxBg,
		"boxTitleFg":              adjustForContrast(p.Text, boxBg, 4.6, ""),
		"boxTextFg":               adjustForContrast(p.TextDim, boxBg, 4.55, ""),
		"boxTextFgGood":           p.Green,
		"boxTextFgError":          p.Red,
		"tooltipBg":               p.BgSurface2,
		"tooltipFg":               adjustForContrast(p.Text, p.BgSurface2, 4.6, ""),
		"importantTooltipBg":      badgeBg,
		"importantTooltipFg":      "#FFFFFF",
		"placeholderFg":           adjustForContrast(p.TextHint, p.BgWindow, 4.55, ""),
		"placeholderFgActive":     adjustForContrast(p.TextDim, p.BgWindow, 4.55, ""),
	}

	combinedOrder := make([]string, 0, len(snap.DesktopKeys))
	combinedColors := make(map[string]rgba, len(snap.DesktopKeys))
	combinedComments := make(map[string]string, len(snap.DesktopKeys))
	for _, k := range base.order {
		if c, ok := base.colors[k]; ok {
			combinedOrder = append(combinedOrder, k)
			combinedColors[k] = c
			combinedComments[k] = base.comments[k]
		}
	}
	for _, sup := range sups {
		for _, k := range sup.order {
			if _, exists := combinedColors[k]; exists {
				continue
			}
			if c, ok := sup.colors[k]; ok {
				combinedOrder = append(combinedOrder, k)
				combinedColors[k] = c
				combinedComments[k] = sup.comments[k]
			}
		}
	}

	alignOfficial := func(src rgba) rgba {
		ratio := math.Max(0.05, relLum(src)/srcBaseLum)
		targetLum := math.Min(0.99, math.Max(0.001, baseLum*ratio))
		v2 := findValueForLuminance(surfHue, surfSat, targetLum, src.a, baseRGB)
		out := hsvToRGB(surfHue, surfSat, v2)
		out.a = src.a
		return out
	}

	keys := make(map[string]string, len(combinedOrder))
	lines := make([]string, 0, len(combinedOrder)+4)
	lines = append(lines,
		"// Tema Telegram Desktop dibuat via TeleTheme Studio API/MCP",
		"// Format alpha: #RRGGBBAA (hanya kunci resmi telegramdesktop/tdesktop)",
	)

	for _, k := range combinedOrder {
		var c rgba
		if ev, ok := explicit[k]; ok {
			if parsed, pOk := parseRGBA(ev); pOk {
				c = parsed
			}
		} else {
			src := combinedColors[k]
			if !isLight {
				c = alignOfficial(src)
			} else {
				h := rgbToHSV(src)
				if h.s < 0.2 {
					c = alignOfficial(src)
				} else {
					out := hsvToRGB(accHSV.h, math.Min(0.75, h.s), h.v)
					out.a = src.a
					c = out
				}
			}
		}
		keys[k] = formatRGBA(c)
	}
	for k, v := range overrides {
		if _, ok := keys[k]; ok && strings.TrimSpace(v) != "" {
			keys[k] = strings.TrimSpace(v)
		}
	}

	fixPair := func(fgKey, bgKey string) {
		fg, ok1 := keys[fgKey]
		bg, ok2 := keys[bgKey]
		if !ok1 || !ok2 {
			return
		}
		bgRGB, okB := parseRGBA(bg)
		if !okB {
			return
		}
		fixed := adjustForContrast(fg, formatHex6(bgRGB), 4.55, "")
		if fixed != fg {
			keys[fgKey] = fixed
		}
	}
	for _, pair := range [][2]string{
		{"windowFg", "windowBg"},
		{"windowSubTextFg", "windowBg"},
		{"windowFg", "menuBg"},
		{"windowFg", "boxBg"},
		{"windowFgOver", "windowBgOver"},
		{"windowBoldFgOver", "windowBgOver"},
		{"windowSubTextFgOver", "windowBgOver"},
		{"dialogsNameFg", "dialogsBg"},
		{"dialogsTextFg", "dialogsBg"},
		{"dialogsDateFg", "dialogsBg"},
		{"dialogsNameFgOver", "dialogsBgOver"},
		{"dialogsTextFgOver", "dialogsBgOver"},
		{"dialogsDateFgOver", "dialogsBgOver"},
		{"dialogsNameFgActive", "dialogsBgActive"},
		{"historyTextInFg", "msgInBg"},
		{"historyTextOutFg", "msgOutBg"},
		{"historyTextInFgSelected", "msgInBgSelected"},
		{"historyTextOutFgSelected", "msgOutBgSelected"},
		{"msgInDateFg", "msgInBg"},
		{"msgOutDateFg", "msgOutBg"},
		{"dialogsUnreadFg", "dialogsUnreadBg"},
		{"msgServiceFg", "msgServiceBg"},
		{"titleFg", "titleBg"},
		{"titleFgActive", "titleBgActive"},
		{"historyComposeAreaFg", "historyComposeAreaBg"},
		{"historyComposeIconFg", "historyComposeAreaBg"},
		{"historySendIconFg", "historyComposeAreaBg"},
		{"placeholderFg", "windowBg"},
		{"activeButtonFg", "activeButtonBg"},
		{"historyLinkInFg", "msgInBg"},
		{"historyLinkOutFg", "msgOutBg"},
		{"msgInMonoFg", "msgInBg"},
		{"msgOutMonoFg", "msgOutBg"},
		{"msgInServiceFg", "msgInBg"},
		{"msgOutServiceFg", "msgOutBg"},
		{"menuIconFg", "menuBg"},
		{"boxTitleFg", "boxBg"},
		{"boxTextFg", "boxBg"},
		{"importantTooltipFg", "importantTooltipBg"},
		{"mediaviewMenuFg", "mediaviewMenuBg"},
		{"sideBarTextFg", "sideBarBg"},
		{"sideBarIconFg", "sideBarBg"},
		{"historyToDownFg", "historyToDownBg"},
	} {
		fixPair(pair[0], pair[1])
	}

	for _, k := range combinedOrder {
		cmt := combinedComments[k]
		if cmt != "" {
			lines = append(lines, fmt.Sprintf("%s: %s; // %s", k, keys[k], cmt))
		} else {
			lines = append(lines, fmt.Sprintf("%s: %s;", k, keys[k]))
		}
	}
	return keys, strings.Join(lines, "\n") + "\n"
}

func BuildTDesktopZip(colorsText string, jpegBytes []byte) ([]byte, error) {
	var buf bytes.Buffer
	zw := zip.NewWriter(&buf)
	w, err := zw.Create("colors.tdesktop-theme")
	if err != nil {
		return nil, err
	}
	if _, err := w.Write([]byte(colorsText)); err != nil {
		return nil, err
	}
	if len(jpegBytes) > 0 {
		bw, err := zw.Create("background.jpg")
		if err != nil {
			return nil, err
		}
		if _, err := bw.Write(jpegBytes); err != nil {
			return nil, err
		}
	}
	if err := zw.Close(); err != nil {
		return nil, err
	}
	return buf.Bytes(), nil
}

func SlugifyFilename(name string) string {
	clean := slugCleanRe.ReplaceAllString(strings.TrimSpace(name), "")
	clean = strings.Join(strings.Fields(clean), "-")
	if clean == "" {
		return "TeleTheme-Custom"
	}
	return clean
}

func BuildPreviewURL(baseURL string, spec ThemeComposeSpec, p Palette) (string, error) {
	payload := ShareThemePayload{
		Name:        spec.Name,
		Mode:        spec.Mode,
		Seed:        spec.Seed,
		Variant:     spec.Variant,
		ChromeStyle: spec.ChromeStyle,
		Contrast:    spec.Contrast,
		Palette:     p,
	}
	raw, err := json.Marshal(payload)
	if err != nil {
		return "", err
	}
	encoded := base64.RawURLEncoding.EncodeToString(raw)
	base := strings.TrimRight(baseURL, "/")
	if base == "" {
		base = "https://theme.dipo.sh"
	}
	return base + "/?theme=" + url.QueryEscape(encoded), nil
}
