package handlers

import (
	"catavor-backend/internal/models"
	"catavor-backend/internal/services"
	"strings"

	"github.com/gofiber/fiber/v2"
	"gorm.io/gorm"
)

func resolveUserAuditStoreID(db *gorm.DB, c *fiber.Ctx, user *models.User) *uint {
	if c != nil {
		if sid, ok := c.Locals("store_id").(uint); ok && sid > 0 {
			if user == nil || !user.IsPlatformStaff() {
				v := sid
				return &v
			}
			if st, ok := c.Locals("store").(*models.Store); ok && st != nil && st.UserID == user.ID {
				v := sid
				return &v
			}
		}
		if st, ok := c.Locals("store").(*models.Store); ok && st != nil && st.ID > 0 {
			if user == nil || !user.IsPlatformStaff() || st.UserID == user.ID {
				v := st.ID
				return &v
			}
		}
	}
	if user == nil || user.ID == 0 || user.IsPlatformStaff() {
		return nil
	}
	if user.Store != nil && user.Store.ID > 0 {
		v := user.Store.ID
		return &v
	}
	if len(user.Stores) > 0 && user.Stores[0].ID > 0 {
		v := user.Stores[0].ID
		return &v
	}
	if db == nil {
		return nil
	}
	var st models.Store
	if err := db.Select("id").
		Where("user_id = ? AND dormancy_status NOT IN ('banned','purged') AND is_blacklisted = false", user.ID).
		Order("id ASC").
		First(&st).Error; err == nil && st.ID > 0 {
		v := st.ID
		return &v
	}
	return nil
}

// logAuthEvent mencatat peristiwa autentikasi ke audit log platform (N-35).
//
// Sebelum ini, login sukses/gagal tidak pernah masuk activity log sehingga
// tidak ada jejak governansi "siapa masuk kapan dari mana" -- hanya
// user_sessions yang merekam IP/UA untuk keperluan forensik. Helper ini
// menyatukan pencatatan agar kelima titik login (kredensial, Google, pasca
// registrasi, verifikasi OTP) berperilaku sama tanpa menduplikasi logika.
//
// PRINSIP KEAMANAN: JANGAN pernah menaruh password, token, OTP, atau hash
// apa pun ke dalam Changes/Description. Audit log dibaca admin dan bisa
// diekspor, jadi hanya metadata non-sensitif yang boleh masuk.
func logAuthEvent(db *gorm.DB, c *fiber.Ctx, action, description string, user *models.User, extra map[string]interface{}) {
	if db == nil {
		return
	}

	changes := map[string]interface{}{}
	for k, v := range extra {
		changes[k] = v
	}

	params := services.RecordActivityParams{
		DB:          db,
		StoreID:     resolveUserAuditStoreID(db, c, user),
		Action:      action,
		Category:    "security",
		EntityType:  "user",
		Description: description,
		Changes:     changes,
		IPAddress:   c.IP(),
		UserAgent:   c.Get("User-Agent"),
		ActorRole:   "system",
	}

	if user != nil {
		uid := user.ID
		params.UserID = &uid
		params.EntityID = &uid
		params.ActorName = user.Name
		params.ActorEmail = user.Email
		params.EntityTitle = user.Email
		if user.PlatformRole != "" {
			params.ActorRole = user.PlatformRole
		}
	}

	services.RecordActivity(params)
}

// recordStoreMerchantActivity mencatat aksi CRUD toko/katalog ke activity_logs agar konsisten di semua handler.
func recordStoreMerchantActivity(db *gorm.DB, c *fiber.Ctx, store *models.Store, action, category, entityType string, entityID *uint, entityTitle, description string, changes interface{}) {
	if db == nil {
		return
	}

	var storeID *uint
	if store != nil && store.ID > 0 {
		sid := store.ID
		storeID = &sid
	}

	var userID *uint
	actorRole := "merchant"
	actorName := ""
	actorEmail := ""
	ipAddr := ""
	userAgent := ""

	if c != nil {
		ipAddr = c.IP()
		userAgent = c.Get("User-Agent")
		if u, ok := c.Locals("user").(*models.User); ok && u != nil {
			if u.ID > 0 {
				uid := u.ID
				userID = &uid
			}
			actorName = strings.TrimSpace(u.Name)
			actorEmail = strings.TrimSpace(u.Email)
			if u.IsPlatformStaff() {
				actorRole = u.PlatformStaffRoleLabel()
			}
		}
		if userID == nil {
			if uid, ok := c.Locals("user_id").(uint); ok && uid > 0 {
				v := uid
				userID = &v
			}
		}
		if storeID == nil {
			if sid, ok := c.Locals("store_id").(uint); ok && sid > 0 {
				v := sid
				storeID = &v
			}
		}
	}

	if userID == nil && store != nil && store.UserID > 0 {
		uid := store.UserID
		userID = &uid
	}

	services.RecordActivity(services.RecordActivityParams{
		DB:          db,
		StoreID:     storeID,
		UserID:      userID,
		ActorRole:   actorRole,
		ActorName:   actorName,
		ActorEmail:  actorEmail,
		Action:      action,
		Category:    category,
		EntityType:  entityType,
		EntityID:    entityID,
		EntityTitle: entityTitle,
		Description: description,
		Changes:     changes,
		IPAddress:   ipAddr,
		UserAgent:   userAgent,
	})
}
