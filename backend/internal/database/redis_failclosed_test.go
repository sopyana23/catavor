package database

import (
	"testing"
	"time"

	"github.com/alicebob/miniredis/v2"
	"github.com/redis/go-redis/v9"
)

// TestRedisMidRuntimeOutage_FailsClosedInProduction verifies AUDIT-CRIT-03:
// when Redis was initially connected (isRedisUp=true) and suffers a mid-runtime
// transport failure, security checks (JWT blacklist and login lockout) MUST fail
// closed in production/staging rather than silently falling back to an empty
// in-memory map.
func TestRedisMidRuntimeOutage_FailsClosedInProduction(t *testing.T) {
	mr, err := miniredis.Run()
	if err != nil {
		t.Fatalf("miniredis.Run: %v", err)
	}
	client := redis.NewClient(&redis.Options{
		Addr:        mr.Addr(),
		DialTimeout: 200 * time.Millisecond,
		ReadTimeout: 200 * time.Millisecond,
		MaxRetries:  0,
	})
	t.Cleanup(func() { _ = client.Close() })

	restore := SetRedisClientForTesting(client, true)
	t.Cleanup(restore)

	// Trigger mid-runtime outage while isRedisUp remains true.
	mr.Close()

	t.Run("production_fails_closed", func(t *testing.T) {
		t.Setenv("APP_ENV", "production")
		if !IsTokenBlacklisted("jti-active-mid-outage") {
			t.Fatal("IsTokenBlacklisted harus fail-closed (true) saat Redis transport gagal di production")
		}
		locked, ttl := IsAccountLoginLocked("victim@example.com")
		if !locked || ttl <= 0 {
			t.Fatalf("IsAccountLoginLocked harus fail-closed (locked=true, ttl>0) saat Redis gagal di production; got locked=%v ttl=%v", locked, ttl)
		}
	})

	t.Run("staging_fails_closed", func(t *testing.T) {
		t.Setenv("APP_ENV", "staging")
		if !IsTokenBlacklisted("jti-staging-mid-outage") {
			t.Fatal("IsTokenBlacklisted harus fail-closed (true) saat Redis gagal di staging")
		}
		locked, ttl := IsAccountLoginLocked("staging@example.com")
		if !locked || ttl <= 0 {
			t.Fatalf("IsAccountLoginLocked harus fail-closed di staging; got locked=%v ttl=%v", locked, ttl)
		}
	})

	t.Run("local_dev_graceful_fallback", func(t *testing.T) {
		t.Setenv("APP_ENV", "local")
		if IsTokenBlacklisted("jti-unlisted-local") {
			t.Fatal("IsTokenBlacklisted di APP_ENV=local tidak boleh fail-closed untuk JTI yang tidak di-blacklist")
		}
		locked, _ := IsAccountLoginLocked("fresh-local@example.com")
		if locked {
			t.Fatal("IsAccountLoginLocked di APP_ENV=local tidak boleh mengunci akun baru saat Redis mati")
		}
	})
}
