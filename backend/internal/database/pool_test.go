package database

import (
	"context"
	"database/sql"
	"errors"
	"testing"
	"time"

	"github.com/glebarez/sqlite"
	"gorm.io/gorm"
)

func TestPostgresPoolCapacity(t *testing.T) {
	for _, tc := range []struct {
		env        string
		open, idle int
	}{
		{"staging", 16, 4},
		{"production", 50, 10},
		{"prod", 50, 10},
		{"local", 50, 10},
	} {
		t.Run(tc.env, func(t *testing.T) {
			// Only database/sql pooling is under test. Each handle owns an isolated in-memory database.
			mem, err := gorm.Open(sqlite.Open(":memory:"), &gorm.Config{})
			if err != nil {
				t.Fatal(err)
			}
			db, err := mem.DB()
			if err != nil {
				t.Fatal(err)
			}
			t.Cleanup(func() { db.Close() })
			configurePostgresPool(db, tc.env)
			if got := db.Stats().MaxOpenConnections; got != tc.open {
				t.Fatalf("max open = %d, want %d", got, tc.open)
			}
			var held []*sql.Conn
			defer func() {
				for _, c := range held {
					_ = c.Close()
				}
			}()
			for i := 0; i < tc.open; i++ {
				conn, err := db.Conn(t.Context())
				if err != nil {
					t.Fatal(err)
				}
				held = append(held, conn)
			}
			ctx, cancel := context.WithTimeout(t.Context(), 50*time.Millisecond)
			defer cancel()
			if conn, err := db.Conn(ctx); !errors.Is(err, context.DeadlineExceeded) {
				if conn != nil {
					conn.Close()
				}
				t.Fatalf("extra connection must wait for capacity, got %v", err)
			}
			for _, c := range held {
				if err := c.Close(); err != nil {
					t.Fatal(err)
				}
			}
			held = nil
			if got := db.Stats().Idle; got != tc.idle {
				t.Fatalf("idle = %d, want %d", got, tc.idle)
			}
			if err := db.PingContext(t.Context()); err != nil {
				t.Fatal(err)
			}
		})
	}
}
