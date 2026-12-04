package models

import (
	"sort"
	"strings"

	"gorm.io/gorm"
)

// ListActivePlatformStaffRoleSlugs returns the canonical sorted list of platform
// staff role slugs combining built-in roles, legacy "admin" rows (so MFA policy
// sweeps and go-live checks never miss legacy records), and every custom role
// registered in the platform_roles table.
func ListActivePlatformStaffRoleSlugs(db *gorm.DB) ([]string, error) {
	seen := make(map[string]struct{}, len(PlatformStaffRoles)+4)
	for role := range PlatformStaffRoles {
		seen[role] = struct{}{}
	}
	// Keep legacy "admin" in policy sweeps / go-live checks for backward safety.
	seen["admin"] = struct{}{}

	if db != nil && db.Migrator().HasTable(&PlatformRole{}) {
		var customSlugs []string
		if err := db.Model(&PlatformRole{}).Pluck("slug", &customSlugs).Error; err != nil {
			return nil, err
		}
		for _, raw := range customSlugs {
			if strings.ContainsRune(raw, '\x00') {
				continue
			}
			norm := NormalizePlatformRole(raw)
			if norm == "" {
				continue
			}
			if _, reserved := ReservedNonStaffRoles[norm]; reserved && norm != "admin" {
				continue
			}
			seen[norm] = struct{}{}
		}
	}

	out := make([]string, 0, len(seen))
	for slug := range seen {
		out = append(out, slug)
	}
	sort.Strings(out)
	return out, nil
}
