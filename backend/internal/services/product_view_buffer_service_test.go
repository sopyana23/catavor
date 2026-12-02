package services

import (
	"context"
	"testing"

	"catavor-backend/internal/database"
	"catavor-backend/internal/models"

	"github.com/alicebob/miniredis/v2"
	"github.com/glebarez/sqlite"
	"github.com/redis/go-redis/v9"
	"gorm.io/gorm"
	"gorm.io/gorm/logger"
)

func TestFlushProductViewDeltas_BatchesRedisToDB(t *testing.T) {
	db, err := gorm.Open(sqlite.Open("file::memory:"), &gorm.Config{
		Logger: logger.Default.LogMode(logger.Silent),
	})
	if err != nil {
		t.Fatalf("open sqlite: %v", err)
	}
	if err := db.AutoMigrate(&models.User{}, &models.Store{}, &models.Product{}); err != nil {
		t.Fatalf("migrate: %v", err)
	}

	p1 := models.Product{StoreID: 1, Name: "Item Satu", ProductType: "physical", IsActive: true, ViewCount: 10, PopularityScore: 5}
	p2 := models.Product{StoreID: 1, Name: "Item Dua", ProductType: "physical", IsActive: true, ViewCount: 3, PopularityScore: 1}
	if err := db.Create(&p1).Error; err != nil {
		t.Fatalf("seed p1: %v", err)
	}
	if err := db.Create(&p2).Error; err != nil {
		t.Fatalf("seed p2: %v", err)
	}

	mr := miniredis.RunT(t)
	rc := redis.NewClient(&redis.Options{Addr: mr.Addr()})
	restore := database.SetRedisClientForTesting(rc, true)
	defer func() {
		restore()
		_ = rc.Close()
	}()

	ctx := context.Background()
	for i := 0; i < 4; i++ {
		if !database.BufferProductViewIncrement(ctx, p1.ID) {
			t.Fatal("failed buffering p1 increment")
		}
	}
	for i := 0; i < 2; i++ {
		if !database.BufferProductViewIncrement(ctx, p2.ID) {
			t.Fatal("failed buffering p2 increment")
		}
	}

	flushed, err := FlushProductViewDeltas(ctx, db)
	if err != nil {
		t.Fatalf("FlushProductViewDeltas err=%v", err)
	}
	if flushed != 2 {
		t.Fatalf("flushed count = %d, want 2", flushed)
	}

	var got1, got2 models.Product
	_ = db.First(&got1, p1.ID).Error
	_ = db.First(&got2, p2.ID).Error
	if got1.ViewCount != 14 || got1.PopularityScore != 9 {
		t.Fatalf("p1 counts = (%d,%d), want (14,9)", got1.ViewCount, got1.PopularityScore)
	}
	if got2.ViewCount != 5 || got2.PopularityScore != 3 {
		t.Fatalf("p2 counts = (%d,%d), want (5,3)", got2.ViewCount, got2.PopularityScore)
	}
}
