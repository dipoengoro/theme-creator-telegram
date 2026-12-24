# TeleTheme Studio

**v1.0.0** — An artisan Telegram theme creator for **Android (`.attheme`)** and **Desktop (`.tdesktop-theme`)**, built with **Laravel Go (`go.laravel.com`)**, **Inertia**, **Svelte 5**, and **Material You (`@material/material-color-utilities`)**.

Live studio: **[https://theme.dipo.sh](https://theme.dipo.sh)**

---

## Features

- **Dual-platform native export**
  - **Telegram Android (`.attheme`)** — 862 official `DrKLO/Telegram` keys, solid out-bubbles without accidental gradient glitches, and embedded JPEG wallpaper properly wrapped in `WPS`/`WPE` markers (with `chat_wallpaper*` keys omitted so Telegram renders the embedded image).
  - **Telegram Desktop (`.tdesktop-theme`)** — 564 official `tdesktop` keys in a valid ZIP archive with `colors.tdesktop-theme` and `background.jpg`, respecting `#RRGGBBAA` alpha ordering and day/night base alignment.
- **Material You Dynamic Color Engine**
  - Powered by `@material/material-color-utilities` (`HCT`, `Scheme*`, `Score`).
  - Extract cohesive multi-hue palettes directly from uploaded or procedural wallpapers, or pick from a custom seed hex.
  - **8 scheme variants** (`Tonal Spot`, `Vibrant`, `Expressive`, `Fidelity`, `Neutral`, `Monochrome`, `Rainbow`, `Fruit Salad`), **3 contrast levels** (`Standard`, `Medium`, `High`), and **3 UI chrome styles** (`Kalem`, `Berwarna`, `Berani`) for headers, folder tabs, compose bars, and borders.
- **10 Curated Dark & Light Presets**
  - **Dark:** Velvet Sakura, Tokyo Neon, Mocha Berry, Emerald Dusk, Espresso Gold.
  - **Light:** Sakura Milk, Kyoto Matcha, Coastal Azure, Terracotta Sun, Lavender Cloud.
  - Visual 2-column preset gallery with 3-tone color emblems, mode filters (`Semua` / `Gelap` / `Terang`), and local browser preset saving (`localStorage`).
- **Real-time WCAG & Schema Audit**
  - Instant contrast ratio checks (`>= 4.5:1`) and 1-click auto-fix for both Android and Desktop.
  - Pitfall guards (selected-overlay opacity, wallpaper color conflicts, missing/unknown keys).
  - Syncs against upstream `DrKLO/Telegram` & `tdesktop` schemas with live diff counts.
- **Live Interactive Preview**
  - Viewport-fitted Android phone (Chat & Chat List with folder tabs) and Desktop window mockups with side-by-side comparison mode and state toggles (`Semua`, `Normal`, `Blok Kode`, `Tersorot`, `Teks Dipilih`).
  - Full key inspector & per-key override modal, plus drag-and-drop import for existing `.attheme` and `.tdesktop-theme` files.
- **1-Click Telegram Bot Delivery (No PIN / No Registration)**
  - Deep-link `/start` connect flow using stateless HMAC-SHA256 session tokens — open the bot, tap **Start**, and receive compiled `.attheme` and `.tdesktop-theme` files straight in chat.
  - Fail-closed when `TELEGRAM_BOT_TOKEN` is unset.
- **AI-Agent Ready & Public No-Auth MCP Server**
  - Shareable URL state via `/?theme=<base64url>` so agents or users can open generated themes straight in the studio.
  - Discovery & API endpoints: `GET /llms.txt`, `GET /openapi.json`, `GET /api/presets`, `POST /theme/compose`, `POST /theme/build`.
  - Streamable HTTP MCP server at `POST /mcp` exposing `list_presets`, `compose_theme`, `build_theme_files`, `audit_theme`, and `get_official_keys` with zero authentication required.

---

## Tech Stack

- **Backend:** Go `1.27`, `go.laravel.com` (`v0.3.0`), Inertia adapter
- **Frontend:** Svelte 5, TypeScript, Tailwind CSS v4, Vite+, `lucide-svelte`, `fflate`, `@material/material-color-utilities`
- **Storage:** Stateless (browser `localStorage` for drafts, custom presets, and Telegram connect session)

---

## Local Development

### Prerequisites
- Node.js `>= 22.18` (or `24.11+`)
- Go `1.27+`

### Setup & Run
```bash
cp .env.example .env
npm ci
npm run build
go run .
```

The server listens on `http://127.0.0.1:3000` by default.

### Tests & Checks
```bash
# Frontend unit tests (engine + Material You 720-combo WCAG matrix)
npm test

# Svelte & TypeScript diagnostics
npm run types:check

# Production frontend bundle
npm run build

# Go feature & MCP integration tests
go test -v ./tests/feature/...
```

---

## Self-Hosting with Docker

```bash
docker build -t teletheme-studio .
docker run -d --name teletheme-studio -p 3000:3000 --env-file .env teletheme-studio
```

### Optional Telegram Bot Configuration
Set the following in your `.env` file to enable 1-click Telegram delivery (leave blank to keep it disabled):

```env
TELEGRAM_BOT_TOKEN=123456789:ABCdef...
TELEGRAM_BOT_USERNAME=YourBotUsername   # optional, auto-detected via getMe
TELEGRAM_SESSION_SECRET=random-secret   # optional HMAC key for session tokens
```

---

## License

Released under the [MIT License](LICENSE). Copyright (c) 2026 Dipoengoro.

Built with Google Antigravity & Gemini.
