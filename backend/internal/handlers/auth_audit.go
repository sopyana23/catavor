package handlers

import (
	"catavor-backend/internal/models"
	"catavor-backend/internal/services"
	"gorm.io/gorm"

	"github.com/gofiber/fiber/v2"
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
