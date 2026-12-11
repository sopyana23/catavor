package handlers

import (
	"fmt"
	"strings"
	"time"

	"catavor-backend/internal/database"
	"catavor-backend/internal/models"
	"catavor-backend/internal/security"

	"github.com/gofiber/fiber/v2"
	"golang.org/x/sync/singleflight"
	"gorm.io/datatypes"
)

const (
	publicCatalogCacheControl = "public, max-age=15, stale-while-revalidate=60"
	publicMetricsCacheControl = "public, max-age=30, stale-while-revalidate=120"
	publicDetailCacheControl  = "public, max-age=15, stale-while-revalidate=60"
	privateNoStoreControl     = "private, no-store, max-age=0"
)

// publicReadSF collapses concurrent cache-miss bursts on identical public storefront keys
// into a single PostgreSQL query (anti cache-stampede on viral links).
var publicReadSF singleflight.Group

// PublicProductCardDTO is the slim public catalog listing projection.
// It omits empty TOAST fields (`description`, `detailed_info`), soft-delete markers,
// moderation internals, and internal click/view analytics counters that public visitors never need.
type PublicProductCardDTO struct {
	ID                  uint                    `json:"id"`
	StoreID             uint                    `json:"store_id"`
	CategoryID          *uint                   `json:"category_id,omitempty"`
	Name                string                  `json:"name"`
	ScientificName      string                  `json:"scientific_name,omitempty"`
	Class               string                  `json:"class"`
	Habitat             string                  `json:"habitat,omitempty"`
	Diet                string                  `json:"diet,omitempty"`
	ConservationStatus  string                  `json:"conservation_status"`
	Price               security.Money          `json:"price"`
	CompareAtPrice      *security.Money         `json:"compare_at_price,omitempty"`
	IsFeatured          bool                    `json:"is_featured"`
	MinOrder            int                     `json:"min_order,omitempty"`
	MaxOrder            *int                    `json:"max_order,omitempty"`
	VideoURL            string                  `json:"video_url,omitempty"`
	IsShippingAvailable bool                    `json:"is_shipping_available"`
	ImageURL            string                  `json:"image_url"`
	PrimaryImageFocus   string                  `json:"primary_image_focus,omitempty"`
	ProductType         string                  `json:"product_type"`
	Attributes          datatypes.JSON          `json:"attributes,omitempty"`
	IsActive            bool                    `json:"is_active"`
	CreatedAt           time.Time               `json:"created_at"`
	UpdatedAt           time.Time               `json:"updated_at"`
	Category            *models.Category        `json:"category,omitempty"`
	Images              []models.ProductImage   `json:"images,omitempty"`
	Variants            []models.ProductVariant `json:"variants,omitempty"`
}

func toPublicProductCardDTOs(products []models.Product) []PublicProductCardDTO {
	if len(products) == 0 {
		return []PublicProductCardDTO{}
	}
	out := make([]PublicProductCardDTO, 0, len(products))
	for _, p := range products {
		out = append(out, PublicProductCardDTO{
			ID:                  p.ID,
			StoreID:             p.StoreID,
			CategoryID:          p.CategoryID,
			Name:                p.Name,
			ScientificName:      p.ScientificName,
			Class:               p.Class,
			Habitat:             p.Habitat,
			Diet:                p.Diet,
			ConservationStatus:  p.ConservationStatus,
			Price:               p.Price,
			CompareAtPrice:      p.CompareAtPrice,
			IsFeatured:          p.IsFeatured,
			MinOrder:            p.MinOrder,
			MaxOrder:            p.MaxOrder,
			VideoURL:            p.VideoURL,
			IsShippingAvailable: p.IsShippingAvailable,
			ImageURL:            p.ImageURL,
			PrimaryImageFocus:   p.PrimaryImageFocus,
			ProductType:         p.ProductType,
			Attributes:          p.Attributes,
			IsActive:            p.IsActive,
			CreatedAt:           p.CreatedAt,
			UpdatedAt:           p.UpdatedAt,
			Category:            p.Category,
			Images:              p.Images,
			Variants:            p.Variants,
		})
	}
	return out
}

// buildWeakStoreETag creates a deterministic weak HTTP ETag scoped to a store epoch version.
func buildWeakStoreETag(scope string, storeID uint, version uint64, extra string) string {
	fingerprint := database.HashCachePart(fmt.Sprintf("%s|%d|%d|%s", scope, storeID, version, extra))
	return fmt.Sprintf(`W/"%s-s%d-v%d-%s"`, scope, storeID, version, fingerprint[:12])
}

func buildWeakSlugETag(scope string, slug string, version uint64) string {
	clean := strings.ToLower(strings.TrimSpace(slug))
	fingerprint := database.HashCachePart(fmt.Sprintf("%s|%s|%d", scope, clean, version))
	return fmt.Sprintf(`W/"%s-%s-v%d-%s"`, scope, clean, version, fingerprint[:12])
}

func normalizeWeakTag(tag string) string {
	t := strings.TrimSpace(tag)
	if strings.HasPrefix(t, "W/") || strings.HasPrefix(t, "w/") {
		t = strings.TrimSpace(t[2:])
	}
	return t
}

func matchIfNoneMatch(headerVal string, currentETag string) bool {
	if strings.TrimSpace(headerVal) == "" || strings.TrimSpace(currentETag) == "" {
		return false
	}
	target := normalizeWeakTag(currentETag)
	for _, part := range strings.Split(headerVal, ",") {
		cand := strings.TrimSpace(part)
		if cand == "*" {
			return true
		}
		if normalizeWeakTag(cand) == target {
			return true
		}
	}
	return false
}

func writePublicCacheHeaders(c *fiber.Ctx, etag string, cacheControl string) {
	if etag != "" {
		c.Set("ETag", etag)
	}
	if cacheControl != "" {
		c.Set("Cache-Control", cacheControl)
	}
	c.Vary("Accept-Encoding")
}

func tryRespondNotModified(c *fiber.Ctx, etag string, cacheControl string) bool {
	writePublicCacheHeaders(c, etag, cacheControl)
	if matchIfNoneMatch(c.Get("If-None-Match"), etag) {
		c.Set("X-Cache", "HIT-304")
		return true
	}
	return false
}

func writePrivateNoStoreHeaders(c *fiber.Ctx) {
	c.Set("Cache-Control", privateNoStoreControl)
}
