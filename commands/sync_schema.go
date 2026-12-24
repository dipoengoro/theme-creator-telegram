package commands

import (
	"context"
	"fmt"

	laravel "go.laravel.com"
	"go.laravel.com/console"

	"app/services/theme"
)

var All = []laravel.Command{
	&SyncSchema{},
}

type SyncSchema struct{}

func (*SyncSchema) Name() string { return "theme:sync-schema" }
func (*SyncSchema) Description() string {
	return "Sinkronkan daftar kunci tema resmi dari repo Telegram (Android & Desktop)"
}

func (*SyncSchema) Run(ctx context.Context, c *console.Console) error {
	snap, _, err := theme.DefaultRegistry().SyncNow(ctx, true)
	if err != nil {
		return fmt.Errorf("gagal sinkronisasi skema Telegram: %w", err)
	}
	c.Info(fmt.Sprintf(
		"OK: Android=%d (+%d/-%d), Desktop=%d (+%d/-%d), source=%s",
		snap.Meta.AndroidCount, len(snap.Meta.AndroidAdded), len(snap.Meta.AndroidRemoved),
		snap.Meta.DesktopCount, len(snap.Meta.DesktopAdded), len(snap.Meta.DesktopRemoved),
		snap.Meta.Source,
	))
	return nil
}
