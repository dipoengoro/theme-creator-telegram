# Stage 1: Build Svelte 5 + Vite+ frontend assets (node:22-slim for glibc native binaries)
FROM node:22-slim AS frontend
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY vite.config.ts svelte.config.js tsconfig.json ./
COPY resources ./resources
RUN npm run build

# Stage 2: Build Laravel Go binary
FROM golang:1.27-alpine AS backend
WORKDIR /app
RUN apk add --no-cache git ca-certificates
COPY go.mod go.sum ./
RUN go mod download
COPY . .
COPY --from=frontend /app/public/build ./public/build
RUN CGO_ENABLED=0 GOOS=linux go build -ldflags="-s -w" -o /theme-creator .

# Stage 3: Minimal runtime image
FROM alpine:3.21
WORKDIR /app
RUN apk add --no-cache ca-certificates tzdata && \
    mkdir -p /app/storage/logs /app/storage/app /app/storage/framework
COPY --from=backend /theme-creator /usr/local/bin/theme-creator
COPY --from=frontend /app/public/build ./public/build
COPY public/favicon.ico public/favicon.svg ./public/
ENV SERVER_HOST=0.0.0.0 \
    SERVER_PORT=3000 \
    APP_BASE_PATH=/app
EXPOSE 3000
CMD ["/usr/local/bin/theme-creator"]
