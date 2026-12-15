package handlers

import (
	"catavor-backend/internal/models"
	"encoding/json"
	"github.com/gofiber/fiber/v2"
	"strings"
)

type masterCategoryRow struct {
	Name     string `json:"name"`
	Count    int64  `json:"count"`
	Standard bool   `json:"standard"`
}

// Master options live in a per-store JSON map. Merge legacy product classes
// before paging so categories with no products remain manageable as well.
func categoryRows(kind string, defaults map[string][]string, custom []string, used []masterCategoryRow, query string) []masterCategoryRow {
	standard, other := map[string]bool{}, map[string]bool{}
	for k, names := range defaults {
		for _, name := range names {
			if k == kind {
				standard[strings.ToLower(name)] = true
			} else {
				other[strings.ToLower(name)] = true
			}
		}
	}
	counts := map[string]int64{}
	for _, row := range used {
		counts[strings.ToLower(row.Name)] += row.Count
	}
	seen := map[string]bool{}
	rows := make([]masterCategoryRow, 0)
	needle := strings.ToLower(strings.TrimSpace(query))
	add := func(name string, system bool) {
		key := strings.ToLower(name)
		if key == "" || seen[key] || standard[key] != system || !strings.Contains(key, needle) {
			return
		}
		seen[key] = true
		rows = append(rows, masterCategoryRow{Name: name, Count: counts[key], Standard: system})
	}
	for i := len(custom) - 1; i >= 0; i-- {
		add(custom[i], false)
	}
	for _, row := range used {
		if !other[strings.ToLower(row.Name)] {
			add(row.Name, false)
		}
	}
	for _, name := range defaults[kind] {
		add(name, true)
	}
	return rows
}

func (h *StoreHandler) ListMasterCategories(c *fiber.Ctx) error {
	store, ok := extractStoreFromContext(c)
	if !ok {
		return fiber.ErrForbidden
	}
	if h.db == nil {
		return fiber.ErrServiceUnavailable
	}
	kind := c.Query("type")
	if !isValidCatalogProductType(kind) {
		return fiber.ErrBadRequest
	}
	var master map[string][]string
	if len(store.MasterCategories) > 0 && json.Unmarshal(store.MasterCategories, &master) != nil {
		return fiber.ErrInternalServerError
	}
	var used []masterCategoryRow
	db := h.db.WithContext(c.UserContext())
	if err := db.Model(&models.Product{}).Select("class AS name, COUNT(*) AS count").
		Where("store_id = ? AND product_type = ? AND class <> ''", store.ID, kind).
		Group("class").Order("class").Scan(&used).Error; err != nil {
		return fiber.ErrInternalServerError
	}
	rows := categoryRows(kind, GetMasterCategories(db), master[kind], used, c.Query("q"))
	limit := min(100, max(1, c.QueryInt("limit", 10)))
	page := min(max(1, c.QueryInt("page", 1)), max(1, (len(rows)+limit-1)/limit))
	start := (page - 1) * limit
	return c.JSON(fiber.Map{"items": rows[start:min(start+limit, len(rows))], "total": len(rows), "page": page})
}
