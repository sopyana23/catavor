package handlers

import "gorm.io/gorm"

// storeSummarySelectColumns restricts read-only store metadata lookups to columns
// needed for tenancy, public theme rendering, and status enforcement—avoiding heavy JSONB/text blobs.
const storeSummarySelectColumns = "id, user_id, slug, store_title, store_theme, store_logo_url, custom_domain, custom_domain_status, dormancy_status, is_suspended, is_blacklisted"

// productListSelectColumns returns the explicit SQL projection for catalog/admin product listings,
// intentionally omitting heavy TOAST columns (`description`, `detailed_info`) that are hydrated
// on single-item detail/edit requests via GET /api/products/:id.
func productListSelectColumns(includeModerationMeta bool) []string {
	cols := []string{
		"products.id",
		"products.store_id",
		"products.category_id",
		"products.name",
		"products.scientific_name",
		"products.class",
		"products.habitat",
		"products.diet",
		"products.conservation_status",
		"products.price",
		"products.compare_at_price",
		"products.is_featured",
		"products.min_order",
		"products.max_order",
		"products.video_url",
		"products.is_shipping_available",
		"products.image_url",
		"products.primary_image_focus",
		"products.product_type",
		"products.attributes",
		"products.is_active",
		"products.moderation_status",
		"products.view_count",
		"products.popularity_score",
		"products.trending_score_7d",
		"products.wa_clicks_count",
		"products.marketplace_clicks_count",
		"products.rekber_clicks_count",
		"products.video_views_count",
		"products.created_at",
		"products.updated_at",
	}
	if includeModerationMeta {
		cols = append(cols,
			"products.moderation_reason",
			"products.moderated_at",
			"products.resubmitted_at",
			"products.resubmit_count",
			"products.archived_at",
		)
	}
	return cols
}

// applyProductListPreloads attaches slim column projections for Category, Images (omitting storage_key),
// and active Variants on list/recommendation queries.
func applyProductListPreloads(q *gorm.DB) *gorm.DB {
	return q.
		Preload("Category", func(db *gorm.DB) *gorm.DB {
			return db.Select("id, store_id, name, slug, product_type, sort_order, is_active")
		}).
		Preload("Images", func(db *gorm.DB) *gorm.DB {
			return db.Select("id, product_id, image_url, focal_point, sort_order, is_primary").Order("sort_order ASC, id ASC")
		}).
		Preload("Variants", func(db *gorm.DB) *gorm.DB {
			return db.Select("id, product_id, variant_name, sku, price_override, stock_qty, is_active").Where("is_active = true").Order("id ASC")
		})
}
