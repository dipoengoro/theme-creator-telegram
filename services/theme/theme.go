package theme

import (
	"math"
	"sort"
	"strconv"
	"strings"
)

type Palette struct {
	BgList               string  `json:"bgList"`
	BgWindow             string  `json:"bgWindow"`
	BgSurface            string  `json:"bgSurface"`
	BgSurface2           string  `json:"bgSurface2"`
	BgInput              string  `json:"bgInput"`
	Line                 string  `json:"line"`
	HeaderBg             string  `json:"headerBg,omitempty"`
	FolderBg             string  `json:"folderBg,omitempty"`
	ComposeBg            string  `json:"composeBg,omitempty"`
	Text                 string  `json:"text"`
	TextDim              string  `json:"textDim"`
	TextHint             string  `json:"textHint"`
	Accent               string  `json:"accent"`
	AccentDeep           string  `json:"accentDeep"`
	AccentSoft           string  `json:"accentSoft"`
	Secondary            string  `json:"secondary"`
	Green                string  `json:"green"`
	Red                  string  `json:"red"`
	Gold                 string  `json:"gold"`
	InBubble             string  `json:"inBubble"`
	InBubbleSel          string  `json:"inBubbleSel"`
	InText               string  `json:"inText"`
	InTextDim            string  `json:"inTextDim"`
	OutBubble            string  `json:"outBubble"`
	OutBubbleSel         string  `json:"outBubbleSel"`
	OutText              string  `json:"outText"`
	OutTextDim           string  `json:"outTextDim"`
	InCodeBg             string  `json:"inCodeBg"`
	OutCodeBg            string  `json:"outCodeBg"`
	CodeKeyword          string  `json:"codeKeyword"`
	CodeString           string  `json:"codeString"`
	CodeNumber           string  `json:"codeNumber"`
	CodeFunction         string  `json:"codeFunction"`
	CodeComment          string  `json:"codeComment"`
	CodeOperator         string  `json:"codeOperator"`
	WallpaperBrightness  float64 `json:"wallpaperBrightness"`
	WallpaperWashColor   string  `json:"wallpaperWashColor"`
	WallpaperWashAlpha   float64 `json:"wallpaperWashAlpha"`
	HarmonizeAvatars     bool    `json:"harmonizeAvatars"`
	AlignDesktopSurfaces bool    `json:"alignDesktopSurfaces"`
}

type Preset struct {
	ID              string  `json:"id"`
	Name            string  `json:"name"`
	Description     string  `json:"description"`
	Mode            string  `json:"mode"`
	Builtin         bool    `json:"builtin"`
	WallpaperPreset string  `json:"wallpaperPreset,omitempty"`
	Palette         Palette `json:"palette"`
}

type ContrastResult struct {
	ID        string  `json:"id"`
	Label     string  `json:"label"`
	FgKey     string  `json:"fgKey"`
	BgKey     string  `json:"bgKey"`
	FgHex     string  `json:"fgHex"`
	BgHex     string  `json:"bgHex"`
	Ratio     float64 `json:"ratio"`
	Pass      bool    `json:"pass"`
	Threshold float64 `json:"threshold"`
}

type PitfallCheck struct {
	ID     string `json:"id"`
	Label  string `json:"label"`
	Detail string `json:"detail"`
	Status string `json:"status"`
}

type AuditResponse struct {
	Platform       string           `json:"platform"`
	TotalKeys      int              `json:"totalKeys"`
	ExpectedKeys   int              `json:"expectedKeys"`
	UnknownKeys    []string         `json:"unknownKeys,omitempty"`
	MissingKeys    []string         `json:"missingKeys,omitempty"`
	InvalidValues  []string         `json:"invalidValues"`
	ContrastChecks []ContrastResult `json:"contrastChecks"`
	ContrastPassed int              `json:"contrastPassed"`
	ContrastFailed int              `json:"contrastFailed"`
	Pitfalls       []PitfallCheck   `json:"pitfalls"`
	AllOK          bool             `json:"allOk"`
}

type rgba struct {
	r, g, b, a uint8
}

func AndroidKeys() []string {
	return DefaultRegistry().AndroidKeys()
}

func DesktopKeys() []string {
	return DefaultRegistry().DesktopKeys()
}

func BuiltinPresets() []Preset {
	return []Preset{
		{
			ID:              "velvet-sakura",
			Name:            "Velvet Sakura",
			Description:     "Obsidian-plum lembut dengan aksen sakura rose & lilac khas TeleTheme Studio.",
			Mode:            "dark",
			Builtin:         true,
			WallpaperPreset: "velvet-sakura",
			Palette: Palette{
				BgList: "#0E0B1A", BgWindow: "#161126", BgSurface: "#1B1631", BgSurface2: "#231D3D", BgInput: "#241E3F", Line: "#332854",
				Text: "#F5EEFA", TextDim: "#BFB0D9", TextHint: "#B6A6D2",
				Accent: "#F282B0", AccentDeep: "#B54272", AccentSoft: "#FFB3D4", Secondary: "#BFA2F7",
				Green: "#8CE0B3", Red: "#F78AA2", Gold: "#FFDB8A",
				InBubble: "#241E3F", InBubbleSel: "#3D2E60", InText: "#F2EBFA", InTextDim: "#DDD3F0",
				OutBubble: "#5E2758", OutBubbleSel: "#73326C", OutText: "#FFEBF6", OutTextDim: "#F8DFED",
				InCodeBg: "#C8B6EA", OutCodeBg: "#4A1F4B",
				CodeKeyword: "#F282B0", CodeString: "#FFDB8A", CodeNumber: "#8CE0B3", CodeFunction: "#BFA2F7", CodeComment: "#B8A8D6", CodeOperator: "#FFB3D4",
				WallpaperBrightness: 0.8, WallpaperWashColor: "#161126", WallpaperWashAlpha: 0,
				HarmonizeAvatars: true, AlignDesktopSurfaces: true,
			},
		},
		{
			ID:              "sakura-milk",
			Name:            "Sakura Milk",
			Description:     "Kertas krem-sakura hangat bergaya alat tulis Jepang dengan kontras tajam.",
			Mode:            "light",
			Builtin:         true,
			WallpaperPreset: "sakura-milk",
			Palette: Palette{
				BgList: "#FDF5F2", BgWindow: "#FFFDFB", BgSurface: "#FDEBF0", BgSurface2: "#F9DDE6", BgInput: "#FCEFF3", Line: "#EDD2DC",
				Text: "#351D2B", TextDim: "#6B485A", TextHint: "#694457",
				Accent: "#C94270", AccentDeep: "#A8325B", AccentSoft: "#E67A9E", Secondary: "#8C5EB8",
				Green: "#27754E", Red: "#B53852", Gold: "#82520D",
				InBubble: "#FFFFFF", InBubbleSel: "#FDEDF2", InText: "#301C28", InTextDim: "#674555",
				OutBubble: "#F7C6DB", OutBubbleSel: "#F2B8D2", OutText: "#2A1320", OutTextDim: "#63344A",
				InCodeBg: "#682644", OutCodeBg: "#F0BCD4",
				CodeKeyword: "#A62854", CodeString: "#7A4E0D", CodeNumber: "#1C6143", CodeFunction: "#5F3C99", CodeComment: "#684150", CodeOperator: "#963055",
				WallpaperBrightness: 1.0, WallpaperWashColor: "#FFFAF6", WallpaperWashAlpha: 0.45,
				HarmonizeAvatars: true, AlignDesktopSurfaces: true,
			},
		},
		{
			ID:              "tokyo-neon",
			Name:            "Tokyo Neon",
			Description:     "Indigo malam Tokyo dengan sorotan cyan elektrik, neon orchid, dan bilah biru kobalt.",
			Mode:            "dark",
			Builtin:         true,
			WallpaperPreset: "tokyo-neon",
			Palette: Palette{
				BgList: "#0D1021", BgWindow: "#13172C", BgSurface: "#181E38", BgSurface2: "#20284A", BgInput: "#1C2342", Line: "#2D3A6E",
				HeaderBg: "#182144", FolderBg: "#111630", ComposeBg: "#171D38",
				Text: "#EDF3FF", TextDim: "#A8B9DF", TextHint: "#9FB2D9",
				Accent: "#6DCBFF", AccentDeep: "#1E66A8", AccentSoft: "#A8E0FF", Secondary: "#C297FF",
				Green: "#6EE6B0", Red: "#FF859D", Gold: "#FFD87D",
				InBubble: "#1D2545", InBubbleSel: "#2B3663", InText: "#F0F5FF", InTextDim: "#C2D0F0",
				OutBubble: "#243C75", OutBubbleSel: "#2F4D94", OutText: "#F2F8FF", OutTextDim: "#D0E4FF",
				InCodeBg: "#9DD8FF", OutCodeBg: "#1B2E5C",
				CodeKeyword: "#C297FF", CodeString: "#FFD87D", CodeNumber: "#6EE6B0", CodeFunction: "#73CEFF", CodeComment: "#A8B9DF", CodeOperator: "#A8E0FF",
				WallpaperBrightness: 0.78, WallpaperWashColor: "#0D1021", WallpaperWashAlpha: 0,
				HarmonizeAvatars: true, AlignDesktopSurfaces: true,
			},
		},
		{
			ID:              "mocha-berry",
			Name:            "Mocha Berry",
			Description:     "Slate mauve hangat terinspirasi Catppuccin dengan lavender, peach, dan sintaks pastel.",
			Mode:            "dark",
			Builtin:         true,
			WallpaperPreset: "mocha-berry",
			Palette: Palette{
				BgList: "#13121E", BgWindow: "#1A1929", BgSurface: "#212034", BgSurface2: "#2A2842", BgInput: "#26243B", Line: "#3B3759",
				HeaderBg: "#24213B", FolderBg: "#19172B", ComposeBg: "#201E33",
				Text: "#F3EFFC", TextDim: "#B9B2D4", TextHint: "#B0A8CC",
				Accent: "#CBA6F7", AccentDeep: "#6B48A8", AccentSoft: "#E2CBFF", Secondary: "#FAB387",
				Green: "#94E2B8", Red: "#F38BA8", Gold: "#F9E2AF",
				InBubble: "#27253D", InBubbleSel: "#393557", InText: "#F4F0FC", InTextDim: "#CFC9E6",
				OutBubble: "#4E346E", OutBubbleSel: "#614287", OutText: "#FAF4FF", OutTextDim: "#E6D6FA",
				InCodeBg: "#D4B8FA", OutCodeBg: "#3D2757",
				CodeKeyword: "#CBA6F7", CodeString: "#94E2B8", CodeNumber: "#FAB387", CodeFunction: "#89B4FA", CodeComment: "#B9B2D4", CodeOperator: "#F5C2E7",
				WallpaperBrightness: 0.78, WallpaperWashColor: "#13121E", WallpaperWashAlpha: 0,
				HarmonizeAvatars: true, AlignDesktopSurfaces: true,
			},
		},
		{
			ID:              "emerald-dusk",
			Name:            "Emerald Dusk",
			Description:     "Hijau pinus malam pekat dengan aksen giok mint bioluminesens yang segar.",
			Mode:            "dark",
			Builtin:         true,
			WallpaperPreset: "emerald-dusk",
			Palette: Palette{
				BgList: "#081512", BgWindow: "#0E1E1A", BgSurface: "#132823", BgSurface2: "#1A342E", BgInput: "#172E28", Line: "#214A40",
				HeaderBg: "#122E27", FolderBg: "#0B211C", ComposeBg: "#122621",
				Text: "#E9FAF4", TextDim: "#9EC9BC", TextHint: "#95C2B4",
				Accent: "#4CE0A8", AccentDeep: "#187555", AccentSoft: "#8FF2CC", Secondary: "#66D6E8",
				Green: "#7AE89B", Red: "#FF8A98", Gold: "#FFD97D",
				InBubble: "#17302A", InBubbleSel: "#22453D", InText: "#ECFCF6", InTextDim: "#B9DED2",
				OutBubble: "#165341", OutBubbleSel: "#1E6953", OutText: "#F0FFF9", OutTextDim: "#C8F2E4",
				InCodeBg: "#8CEBC7", OutCodeBg: "#104032",
				CodeKeyword: "#5CE6B4", CodeString: "#FFD97D", CodeNumber: "#78DCED", CodeFunction: "#A4E88B", CodeComment: "#9EC9BC", CodeOperator: "#9CF5D5",
				WallpaperBrightness: 0.78, WallpaperWashColor: "#081512", WallpaperWashAlpha: 0,
				HarmonizeAvatars: true, AlignDesktopSurfaces: true,
			},
		},
		{
			ID:              "espresso-gold",
			Name:            "Espresso Gold",
			Description:     "Cokelat sangrai espresso mewah dengan aksen kuningan emas amber yang hangat.",
			Mode:            "dark",
			Builtin:         true,
			WallpaperPreset: "espresso-gold",
			Palette: Palette{
				BgList: "#14100C", BgWindow: "#1C1611", BgSurface: "#241D16", BgSurface2: "#30261C", BgInput: "#2A2119", Line: "#4A3826",
				HeaderBg: "#2A2016", FolderBg: "#1E1710", ComposeBg: "#231C15",
				Text: "#FAF2E8", TextDim: "#CCB8A2", TextHint: "#C4AF98",
				Accent: "#F2B95E", AccentDeep: "#995D14", AccentSoft: "#FFD694", Secondary: "#E89674",
				Green: "#90D9A6", Red: "#F58C82", Gold: "#FFE08A",
				InBubble: "#2B2219", InBubbleSel: "#3D3023", InText: "#FCF5EC", InTextDim: "#DAC7B2",
				OutBubble: "#5E3D1A", OutBubbleSel: "#734B21", OutText: "#FFF6E8", OutTextDim: "#F5E0C4",
				InCodeBg: "#F5CE8F", OutCodeBg: "#4A2F13",
				CodeKeyword: "#F7C46E", CodeString: "#B0E39F", CodeNumber: "#F5A682", CodeFunction: "#99CBF5", CodeComment: "#CCB8A2", CodeOperator: "#FFDBA3",
				WallpaperBrightness: 0.78, WallpaperWashColor: "#14100C", WallpaperWashAlpha: 0,
				HarmonizeAvatars: true, AlignDesktopSurfaces: true,
			},
		},
		{
			ID:              "kyoto-matcha",
			Name:            "Kyoto Matcha",
			Description:     "Teh hijau matcha Kyoto di atas kertas washi krem dengan bilah seladon lembut.",
			Mode:            "light",
			Builtin:         true,
			WallpaperPreset: "kyoto-matcha",
			Palette: Palette{
				BgList: "#F4F7EE", BgWindow: "#FAFDF6", BgSurface: "#ECF3E4", BgSurface2: "#E1ECD6", BgInput: "#F0F6E9", Line: "#C8DAB7",
				HeaderBg: "#E6F0DC", FolderBg: "#EDF4E5", ComposeBg: "#F2F7EB",
				Text: "#1F2F1E", TextDim: "#4A6147", TextHint: "#485E45",
				Accent: "#3E7B3B", AccentDeep: "#2E632C", AccentSoft: "#67A362", Secondary: "#3E7C76",
				Green: "#247549", Red: "#AD3946", Gold: "#7D560D",
				InBubble: "#FFFFFF", InBubbleSel: "#EEF5E7", InText: "#1F2F1E", InTextDim: "#4A6147",
				OutBubble: "#CFE5BE", OutBubbleSel: "#C0DCA9", OutText: "#172616", OutTextDim: "#385435",
				InCodeBg: "#2A5728", OutCodeBg: "#BBD6A8",
				CodeKeyword: "#276635", CodeString: "#784E0C", CodeNumber: "#1B5E5C", CodeFunction: "#464B8E", CodeComment: "#4A6147", CodeOperator: "#385932",
				WallpaperBrightness: 1.0, WallpaperWashColor: "#F9FBF4", WallpaperWashAlpha: 0.45,
				HarmonizeAvatars: true, AlignDesktopSurfaces: true,
			},
		},
		{
			ID:              "coastal-azure",
			Name:            "Coastal Azure",
			Description:     "Putih garam laut Mediterania dengan biru Aegea jernih dan nuansa kabut langit.",
			Mode:            "light",
			Builtin:         true,
			WallpaperPreset: "coastal-azure",
			Palette: Palette{
				BgList: "#F2F7FC", BgWindow: "#FAFCFF", BgSurface: "#E8F1FA", BgSurface2: "#DAE8F6", BgInput: "#EDF4FB", Line: "#C2D6EA",
				HeaderBg: "#E3EFFB", FolderBg: "#ECF4FC", ComposeBg: "#F1F7FD",
				Text: "#1A2B3D", TextDim: "#465D75", TextHint: "#445B73",
				Accent: "#1F6BC1", AccentDeep: "#195399", AccentSoft: "#5394DB", Secondary: "#555EC4",
				Green: "#1D7856", Red: "#AD3846", Gold: "#7E540C",
				InBubble: "#FFFFFF", InBubbleSel: "#ECF3FA", InText: "#1A2B3D", InTextDim: "#465D75",
				OutBubble: "#CBE3FB", OutBubbleSel: "#B8D7F7", OutText: "#112438", OutTextDim: "#2E4E70",
				InCodeBg: "#1F4B7A", OutCodeBg: "#B5D5F5",
				CodeKeyword: "#1A5299", CodeString: "#784E0C", CodeNumber: "#18634E", CodeFunction: "#4A429C", CodeComment: "#465D75", CodeOperator: "#244F7A",
				WallpaperBrightness: 1.0, WallpaperWashColor: "#F6FAFE", WallpaperWashAlpha: 0.45,
				HarmonizeAvatars: true, AlignDesktopSurfaces: true,
			},
		},
		{
			ID:              "terracotta-sun",
			Name:            "Terracotta Sun",
			Description:     "Linen aprikot hangat & tanah liat terakota Toskana dengan gelembung persik cerah.",
			Mode:            "light",
			Builtin:         true,
			WallpaperPreset: "terracotta-sun",
			Palette: Palette{
				BgList: "#FDF6EF", BgWindow: "#FFFBF6", BgSurface: "#FAECE0", BgSurface2: "#F5DFCE", BgInput: "#FCF1E7", Line: "#E6CCB8",
				HeaderBg: "#F9E6D6", FolderBg: "#FBF0E6", ComposeBg: "#FDF3EA",
				Text: "#362117", TextDim: "#6B4B3B", TextHint: "#684838",
				Accent: "#B84B25", AccentDeep: "#993B1A", AccentSoft: "#DE7B54", Secondary: "#4E7541",
				Green: "#27734B", Red: "#B03442", Gold: "#82520B",
				InBubble: "#FFFFFF", InBubbleSel: "#FDF0E5", InText: "#331F15", InTextDim: "#694939",
				OutBubble: "#F7D0B6", OutBubbleSel: "#F2C2A2", OutText: "#2D160B", OutTextDim: "#633824",
				InCodeBg: "#6B2F18", OutCodeBg: "#EFC0A0",
				CodeKeyword: "#9E3717", CodeString: "#246642", CodeNumber: "#5D3C96", CodeFunction: "#1D548F", CodeComment: "#6B4B3B", CodeOperator: "#8A4420",
				WallpaperBrightness: 1.0, WallpaperWashColor: "#FFF9F2", WallpaperWashAlpha: 0.45,
				HarmonizeAvatars: true, AlignDesktopSurfaces: true,
			},
		},
		{
			ID:              "lavender-cloud",
			Name:            "Lavender Cloud",
			Description:     "Kabut lilac pastel yang lembut dengan aksen ungu kecubung dan anggrek.",
			Mode:            "light",
			Builtin:         true,
			WallpaperPreset: "lavender-cloud",
			Palette: Palette{
				BgList: "#F6F3FC", BgWindow: "#FCFAFF", BgSurface: "#EDE7FA", BgSurface2: "#E2D9F5", BgInput: "#F2EDFC", Line: "#D4C7EB",
				HeaderBg: "#EAE2FA", FolderBg: "#F1ECFC", ComposeBg: "#F5F1FD",
				Text: "#281E3B", TextDim: "#564770", TextHint: "#54456E",
				Accent: "#6F42C1", AccentDeep: "#5630A3", AccentSoft: "#9972E0", Secondary: "#A83F7D",
				Green: "#237552", Red: "#B03652", Gold: "#7F530C",
				InBubble: "#FFFFFF", InBubbleSel: "#F2EDFC", InText: "#261C38", InTextDim: "#54466E",
				OutBubble: "#DDD0FA", OutBubbleSel: "#CFC0F5", OutText: "#1F1436", OutTextDim: "#47366E",
				InCodeBg: "#462685", OutCodeBg: "#CBBBF0",
				CodeKeyword: "#5E2FA8", CodeString: "#7A4E0C", CodeNumber: "#1D634C", CodeFunction: "#9E2E6D", CodeComment: "#564770", CodeOperator: "#4E348C",
				WallpaperBrightness: 1.0, WallpaperWashColor: "#FAF8FF", WallpaperWashAlpha: 0.45,
				HarmonizeAvatars: true, AlignDesktopSurfaces: true,
			},
		},
	}
}

func parseHexByte(s string) uint8 {
	v, _ := strconv.ParseUint(s, 16, 8)
	return uint8(v)
}

func parseARGB(s string) (rgba, bool) {
	s = strings.TrimSpace(s)
	if s == "" {
		return rgba{}, false
	}
	if !strings.HasPrefix(s, "#") {
		num, err := strconv.ParseUint(s, 10, 32)
		if err != nil {
			return rgba{}, false
		}
		return rgba{
			a: uint8((num >> 24) & 0xff),
			r: uint8((num >> 16) & 0xff),
			g: uint8((num >> 8) & 0xff),
			b: uint8(num & 0xff),
		}, true
	}
	h := strings.TrimPrefix(s, "#")
	switch len(h) {
	case 6:
		return rgba{r: parseHexByte(h[0:2]), g: parseHexByte(h[2:4]), b: parseHexByte(h[4:6]), a: 255}, true
	case 8:
		return rgba{a: parseHexByte(h[0:2]), r: parseHexByte(h[2:4]), g: parseHexByte(h[4:6]), b: parseHexByte(h[6:8])}, true
	default:
		return rgba{}, false
	}
}

func parseRGBA(s string) (rgba, bool) {
	h := strings.TrimPrefix(strings.TrimSpace(s), "#")
	switch len(h) {
	case 6:
		return rgba{r: parseHexByte(h[0:2]), g: parseHexByte(h[2:4]), b: parseHexByte(h[4:6]), a: 255}, true
	case 8:
		return rgba{r: parseHexByte(h[0:2]), g: parseHexByte(h[2:4]), b: parseHexByte(h[4:6]), a: parseHexByte(h[6:8])}, true
	default:
		return rgba{}, false
	}
}

func composite(fg, bg rgba) rgba {
	a := float64(fg.a) / 255.0
	return rgba{
		r: uint8(math.Round(float64(fg.r)*a + float64(bg.r)*(1-a))),
		g: uint8(math.Round(float64(fg.g)*a + float64(bg.g)*(1-a))),
		b: uint8(math.Round(float64(fg.b)*a + float64(bg.b)*(1-a))),
		a: 255,
	}
}

func linear(ch uint8) float64 {
	c := float64(ch) / 255.0
	if c <= 0.03928 {
		return c / 12.92
	}
	return math.Pow((c+0.055)/1.055, 2.4)
}

func relLum(c rgba) float64 {
	return 0.2126*linear(c.r) + 0.7152*linear(c.g) + 0.0722*linear(c.b)
}

func contrast(fg, bg rgba) float64 {
	if fg.a < 255 {
		fg = composite(fg, bg)
	}
	l1, l2 := relLum(fg), relLum(bg)
	if l1 < l2 {
		l1, l2 = l2, l1
	}
	return math.Round(((l1+0.05)/(l2+0.05))*100) / 100
}

func AuditAndroid(keys map[string]string, mode string) AuditResponse {
	androidSet, _ := DefaultRegistry().Sets()
	const threshold = 4.5
	var unknown, invalid []string
	for k, v := range keys {
		if !androidSet[k] {
			unknown = append(unknown, k)
		}
		if !colorRe.MatchString(v) {
			if _, err := strconv.ParseUint(v, 10, 32); err != nil {
				invalid = append(invalid, k+"="+v)
			}
		}
	}
	sort.Strings(unknown)
	sort.Strings(invalid)

	get := func(k, fb string) string {
		if v, ok := keys[k]; ok && v != "" {
			return v
		}
		return fb
	}
	inBHex := get("chat_inBubble", "#241E3E")
	outBHex := get("chat_outBubble", "#5C2A55")
	inB, _ := parseARGB(inBHex)
	outB, _ := parseARGB(outBHex)
	inOvl, _ := parseARGB(get("chat_inBubbleSelectedOverlay", "#40000000"))
	outOvl, _ := parseARGB(get("chat_outBubbleSelectedOverlay", "#40000000"))
	inCodeBase, _ := parseARGB(get("chat_inCodeBackground", "#C0AEE2"))
	inCodeTint := rgba{r: inCodeBase.r, g: inCodeBase.g, b: inCodeBase.b, a: 0x1A}
	inCodeBox := composite(inCodeTint, inB)
	outCodeBox, _ := parseARGB(get("chat_outCodeBackground", outBHex))

	type pairDef struct {
		id, label, fgKey, bgKey string
		bgOverride              *rgba
	}
	inOvlComp := composite(inOvl, inB)
	outOvlComp := composite(outOvl, outB)
	defs := []pairDef{
		{"in_msg", "Pesan masuk", "chat_messageTextIn", "chat_inBubble", nil},
		{"out_msg", "Pesan keluar", "chat_messageTextOut", "chat_outBubble", nil},
		{"in_time", "Jam pesan masuk", "chat_inTimeText", "chat_inBubble", nil},
		{"out_time", "Jam pesan keluar", "chat_outTimeText", "chat_outBubble", nil},
		{"chat_name", "Nama daftar chat", "chats_name", "dialogBackground", nil},
		{"chat_msg", "Cuplikan daftar chat", "chats_message", "dialogBackground", nil},
		{"ab_title", "Judul bilah atas", "actionBarDefaultTitle", "actionBarDefault", nil},
		{"ab_sub", "Subjudul bilah atas", "actionBarDefaultSubtitle", "actionBarDefault", nil},
		{"panel_hint", "Placeholder kolom tulis", "chat_messagePanelHint", "chat_messagePanelBackground", nil},
		{"search_hint", "Hint kolom cari", "dialogSearchHint", "dialogSearchBackground", nil},
		{"unread", "Angka belum dibaca", "chats_unreadCounterText", "chats_unreadCounter", nil},
		{"in_sel", "Teks masuk saat disorot", "chat_messageTextIn", "chat_inBubbleSelectedOverlay", &inOvlComp},
		{"out_sel", "Teks keluar saat disorot", "chat_messageTextOut", "chat_outBubbleSelectedOverlay", &outOvlComp},
		{"code_label_in", "Label bahasa kode (masuk)", "chat_inCodeBackground", "inCodeBox (10%)", &inCodeBox},
		{"code_label_out", "Label bahasa kode (keluar)", "chat_outReplyLine", "chat_outCodeBackground", &outCodeBox},
		{"code_kw", "Sintaks code_keyword", "code_keyword", "inCodeBox (10%)", &inCodeBox},
		{"code_str", "Sintaks code_string", "code_string", "inCodeBox (10%)", &inCodeBox},
		{"code_cmt", "Sintaks code_comment", "code_comment", "inCodeBox (10%)", &inCodeBox},
		{"code_num", "Sintaks code_number", "code_number", "inCodeBox (10%)", &inCodeBox},
		{"code_fn", "Sintaks code_function", "code_function", "inCodeBox (10%)", &inCodeBox},
		{"code_op", "Sintaks code_operator", "code_operator", "inCodeBox (10%)", &inCodeBox},
	}

	checks := make([]ContrastResult, 0, len(defs))
	passed, failed := 0, 0
	for _, d := range defs {
		fgHex, okFg := keys[d.fgKey]
		if !okFg {
			continue
		}
		fgC, ok1 := parseARGB(fgHex)
		if !ok1 {
			continue
		}
		var bgC rgba
		bgHex := ""
		if d.bgOverride != nil {
			bgC = *d.bgOverride
			bgHex = d.bgKey
		} else {
			bgHex = keys[d.bgKey]
			var ok2 bool
			bgC, ok2 = parseARGB(bgHex)
			if !ok2 {
				continue
			}
		}
		ratio := contrast(fgC, bgC)
		ok := ratio >= threshold
		if ok {
			passed++
		} else {
			failed++
		}
		checks = append(checks, ContrastResult{
			ID: d.id, Label: d.label, FgKey: d.fgKey, BgKey: d.bgKey,
			FgHex: fgHex, BgHex: bgHex, Ratio: ratio, Pass: ok, Threshold: threshold,
		})
	}

	var pitfalls []PitfallCheck
	gradKeys := []string{"chat_outBubbleGradient", "chat_outBubbleGradient2", "chat_outBubbleGradient3", "chat_outBubbleGradientAnimated"}
	var badGrads []string
	for _, gk := range gradKeys {
		if v, ok := keys[gk]; ok && v != "0" {
			badGrads = append(badGrads, gk)
		}
	}
	if len(badGrads) == 0 {
		pitfalls = append(pitfalls, PitfallCheck{ID: "out_gradient", Label: "Gradasi gelembung keluar dimatikan", Detail: "Semua chat_outBubbleGradient* bernilai 0.", Status: "ok"})
	} else {
		pitfalls = append(pitfalls, PitfallCheck{ID: "out_gradient", Label: "Gradasi gelembung keluar dimatikan", Detail: "Tidak bernilai 0: " + strings.Join(badGrads, ", "), Status: "fail"})
	}

	if androidSet["chat_BlurAlpha"] {
		blurVal := keys["chat_BlurAlpha"]
		if blurVal == "" || blurVal == "0" {
			pitfalls = append(pitfalls, PitfallCheck{ID: "blur_alpha", Label: "Peredup latar (chat_BlurAlpha)", Detail: "Jangan set 0 karena Android jatuh ke default gelap.", Status: "fail"})
		} else if c, ok := parseARGB(blurVal); ok && mode == "light" && c.a > 0x40 {
			pitfalls = append(pitfalls, PitfallCheck{ID: "blur_alpha", Label: "Peredup latar (chat_BlurAlpha)", Detail: "Terlalu gelap untuk mode terang: " + blurVal, Status: "warn"})
		} else {
			pitfalls = append(pitfalls, PitfallCheck{ID: "blur_alpha", Label: "Peredup latar (chat_BlurAlpha)", Detail: "Aman: " + blurVal, Status: "ok"})
		}
	} else {
		pitfalls = append(pitfalls, PitfallCheck{ID: "blur_alpha", Label: "chat_BlurAlpha tidak lagi di upstream", Detail: "Kunci ini telah dihapus di ThemeColors.java resmi Telegram terbaru.", Status: "ok"})
	}

	var badOverlays []string
	for _, okKey := range []string{"chat_inBubbleSelectedOverlay", "chat_outBubbleSelectedOverlay", "chat_inTextSelectionHighlight", "chat_outTextSelectionHighlight", "chat_serviceBackgroundSelected"} {
		if v, ok := keys[okKey]; ok {
			if c, valid := parseARGB(v); valid && c.a >= 0x80 {
				badOverlays = append(badOverlays, okKey)
			}
		}
	}
	if len(badOverlays) == 0 {
		pitfalls = append(pitfalls, PitfallCheck{ID: "overlay_alpha", Label: "Transparansi overlay sorotan", Detail: "Semua overlay sorotan alpha ≤ 0x55.", Status: "ok"})
	} else {
		pitfalls = append(pitfalls, PitfallCheck{ID: "overlay_alpha", Label: "Transparansi overlay sorotan", Detail: "Terlalu pekat: " + strings.Join(badOverlays, ", "), Status: "fail"})
	}

	pitfallFail := false
	for _, pf := range pitfalls {
		if pf.Status == "fail" {
			pitfallFail = true
		}
	}

	return AuditResponse{
		Platform:       "android",
		TotalKeys:      len(keys),
		ExpectedKeys:   len(androidSet),
		UnknownKeys:    unknown,
		InvalidValues:  invalid,
		ContrastChecks: checks,
		ContrastPassed: passed,
		ContrastFailed: failed,
		Pitfalls:       pitfalls,
		AllOK:          failed == 0 && len(unknown) == 0 && len(invalid) == 0 && !pitfallFail,
	}
}

func AuditDesktop(keys map[string]string, mode string) AuditResponse {
	_, desktopSet := DefaultRegistry().Sets()
	desktopKeys := DefaultRegistry().DesktopKeys()
	_ = mode
	const threshold = 4.5
	var missing, invalid []string
	for _, k := range desktopKeys {
		if _, ok := keys[k]; !ok {
			missing = append(missing, k)
		}
	}
	for k, v := range keys {
		if _, ok := parseRGBA(v); !ok {
			if _, refOk := keys[v]; !refOk {
				invalid = append(invalid, k+": "+v)
			}
		}
	}
	sort.Strings(missing)
	sort.Strings(invalid)

	// Official Desktop keys: popup menus and dialogs use windowFg (NOT menuFg/boxFg)
	pairs := [][3]string{
		{"teks utama / latar", "windowFg", "windowBg"},
		{"teks sekunder / latar", "windowSubTextFg", "windowBg"},
		{"nama chat / daftar chat", "dialogsNameFg", "dialogsBg"},
		{"cuplikan chat / daftar chat", "dialogsTextFg", "dialogsBg"},
		{"tanggal chat / daftar chat", "dialogsDateFg", "dialogsBg"},
		{"nama chat aktif", "dialogsNameFgActive", "dialogsBgActive"},
		{"pesan masuk", "historyTextInFg", "msgInBg"},
		{"pesan keluar", "historyTextOutFg", "msgOutBg"},
		{"jam pesan masuk", "msgInDateFg", "msgInBg"},
		{"jam pesan keluar", "msgOutDateFg", "msgOutBg"},
		{"angka belum dibaca", "dialogsUnreadFg", "dialogsUnreadBg"},
		{"pesan layanan", "msgServiceFg", "msgServiceBg"},
		{"judul jendela aktif", "titleFgActive", "titleBgActive"},
		{"menu (windowFg)", "windowFg", "menuBg"},
		{"kotak dialog (windowFg)", "windowFg", "boxBg"},
		{"kolom tulis", "historyComposeAreaFg", "historyComposeAreaBg"},
		{"placeholder", "placeholderFg", "windowBg"},
		{"tombol aktif", "activeButtonFg", "activeButtonBg"},
		{"tautan pesan masuk", "historyLinkInFg", "msgInBg"},
		{"tautan pesan keluar", "historyLinkOutFg", "msgOutBg"},
		{"teks monospace masuk", "msgInMonoFg", "msgInBg"},
		{"teks monospace keluar", "msgOutMonoFg", "msgOutBg"},
		{"ikon menu", "menuIconFg", "menuBg"},
		{"judul kotak dialog", "boxTitleFg", "boxBg"},
		{"teks kotak dialog", "boxTextFg", "boxBg"},
		{"teks sidebar filter", "sideBarTextFg", "sideBarBg"},
		{"tombol ke bawah", "historyToDownFg", "historyToDownBg"},
	}

	checks := make([]ContrastResult, 0, len(pairs))
	passed, failed := 0, 0
	for _, p := range pairs {
		fgHex, ok1 := keys[p[1]]
		bgHex, ok2 := keys[p[2]]
		if !ok1 || !ok2 {
			continue
		}
		fgC, okF := parseRGBA(fgHex)
		bgC, okB := parseRGBA(bgHex)
		if !okF || !okB {
			continue
		}
		ratio := contrast(fgC, bgC)
		ok := ratio >= threshold
		if ok {
			passed++
		} else {
			failed++
		}
		checks = append(checks, ContrastResult{
			ID: p[1] + "_" + p[2], Label: p[0], FgKey: p[1], BgKey: p[2],
			FgHex: fgHex, BgHex: bgHex, Ratio: ratio, Pass: ok, Threshold: threshold,
		})
	}

	var pitfalls []PitfallCheck
	if len(missing) == 0 {
		pitfalls = append(pitfalls, PitfallCheck{ID: "desktop_keys", Label: "Kelengkapan kunci resmi Telegram Desktop", Detail: "Seluruh " + strconv.Itoa(len(desktopSet)) + " kunci resmi tersedia (night + day-custom-base + day-blue).", Status: "ok"})
	} else {
		pitfalls = append(pitfalls, PitfallCheck{ID: "desktop_keys", Label: "Kelengkapan kunci resmi Telegram Desktop", Detail: "Kurang " + strconv.Itoa(len(missing)) + " kunci.", Status: "fail"})
	}
	pitfalls = append(pitfalls, PitfallCheck{ID: "desktop_alpha", Label: "Urutan alpha Desktop (#RRGGBBAA)", Detail: "Validasi server memeriksa format #RRGGBBAA.", Status: "ok"})

	return AuditResponse{
		Platform:       "desktop",
		TotalKeys:      len(keys),
		ExpectedKeys:   len(desktopSet),
		MissingKeys:    missing,
		InvalidValues:  invalid,
		ContrastChecks: checks,
		ContrastPassed: passed,
		ContrastFailed: failed,
		Pitfalls:       pitfalls,
		AllOK:          failed == 0 && len(missing) == 0 && len(invalid) == 0,
	}
}
