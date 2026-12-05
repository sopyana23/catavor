package handlers

import (
	"bytes"
	"errors"
	"strconv"
	"strings"

	"catavor-backend/internal/models"
	"catavor-backend/internal/services"

	"github.com/gofiber/fiber/v2"
	"github.com/rs/zerolog/log"
	"gorm.io/gorm"
)

func rbacErrStatus(err error) int {
	switch {
	case errors.Is(err, services.ErrRBACForbidden):
		return fiber.StatusForbidden
	case errors.Is(err, services.ErrRBACNotFound):
		return fiber.StatusNotFound
	case errors.Is(err, services.ErrRBACConflict):
		return fiber.StatusConflict
	case errors.Is(err, services.ErrRBACValidation):
		return fiber.StatusBadRequest
	default:
		return fiber.StatusBadRequest
	}
}

type RBACHandler struct {
	rbacService *services.RBACService
	db          *gorm.DB
}

func NewRBACHandler(db *gorm.DB) *RBACHandler {
	return &RBACHandler{
		rbacService: services.GetRBACServiceForDB(db),
		db:          db,
	}
}

func (h *RBACHandler) rbac() *services.RBACService {
	if h != nil && h.rbacService != nil {
		return h.rbacService
	}
	var db *gorm.DB
	if h != nil {
		db = h.db
	}
	return services.GetRBACServiceForDB(db)
}

// GetMyPermissions returns current user's role and permission keys.
func (h *RBACHandler) GetMyPermissions(c *fiber.Ctx) error {
	user, ok := c.Locals("user").(*models.User)
	if !ok || user == nil {
		return c.Status(fiber.StatusUnauthorized).JSON(fiber.Map{
			"success": false,
			"message": "Autentikasi diperlukan.",
		})
	}

	rbac := h.rbac()
	perms := rbac.GetUserPermissions(user)
	isSuper := user.IsSuperadmin()
	isAdmin := user.IsPlatformStaff() || rbac.IsRegisteredStaffRole(user.PlatformRole)

	return c.JSON(fiber.Map{
		"success": true,
		"data": fiber.Map{
			"user_id":       user.ID,
			"name":          user.Name,
			"email":         user.Email,
			"platform_role": user.PlatformRole,
			"is_superadmin": isSuper,
			"is_admin":      isAdmin,
			"permissions":   perms,
		},
	})
}

// GetMatrix returns the full role-permission matrix.
func (h *RBACHandler) GetMatrix(c *fiber.Ctx) error {
	matrix, err := h.rbac().GetMatrix()
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"success": false,
			"message": "Gagal memuat matriks hak akses.",
		})
	}

	return c.JSON(fiber.Map{
		"success": true,
		"data":    matrix,
	})
}

type UpdateMatrixRequest struct {
	RoleSlug       string   `json:"role_slug"`
	PermissionKeys []string `json:"permission_keys"`
}

// UpdateMatrix modifies permissions assigned to a role.
func (h *RBACHandler) UpdateMatrix(c *fiber.Ctx) error {
	var actor *models.User
	if u, ok := c.Locals("user").(*models.User); ok {
		actor = u
	}

	var req UpdateMatrixRequest
	if err := c.BodyParser(&req); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"success": false,
			"message": "Format payload tidak valid.",
		})
	}

	if strings.TrimSpace(req.RoleSlug) == "" {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"success": false,
			"message": "Role slug wajib ditentukan.",
		})
	}

	if err := h.rbac().UpdateRolePermissions(req.RoleSlug, req.PermissionKeys, actor); err != nil {
		log.Error().Err(err).Msg("rbac: UpdateRolePermissions gagal")
		return c.Status(rbacErrStatus(err)).JSON(fiber.Map{
			"success": false,
			"message": safeErrMsg(err, "Gagal memperbarui izin role."),
		})
	}

	return c.JSON(fiber.Map{
		"success": true,
		"message": "Matriks hak akses role berhasil diperbarui secara realtime.",
	})
}

// GetStaff returns all platform admin staff.
func (h *RBACHandler) GetStaff(c *fiber.Ctx) error {
	staff, err := h.rbac().GetStaffList()
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"success": false,
			"message": "Gagal mengambil daftar staf admin.",
		})
	}

	return c.JSON(fiber.Map{
		"success": true,
		"data":    staff,
	})
}

type CreateStaffRequest struct {
	Name     string `json:"name"`
	Email    string `json:"email"`
	Password string `json:"password"`
	RoleSlug string `json:"role_slug"`
}

// CreateStaff creates a brand new user account directly as a platform staff member.
func (h *RBACHandler) CreateStaff(c *fiber.Ctx) error {
	var actor *models.User
	if u, ok := c.Locals("user").(*models.User); ok {
		actor = u
	}

	var req CreateStaffRequest
	if err := c.BodyParser(&req); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"success": false,
			"message": "Format data tidak valid.",
		})
	}

	createdUser, err := h.rbac().CreateStaffUser(services.CreateStaffParams{
		Name:     req.Name,
		Email:    req.Email,
		Password: req.Password,
		RoleSlug: req.RoleSlug,
		Actor:    actor,
	})
	if err != nil {
		log.Error().Err(err).Msg("rbac: CreateStaff gagal")
		return c.Status(rbacErrStatus(err)).JSON(fiber.Map{
			"success": false,
			"message": safeErrMsg(err, "Gagal membuat akun petugas baru."),
		})
	}

	return c.Status(fiber.StatusCreated).JSON(fiber.Map{
		"success": true,
		"message": "Akun petugas baru berhasil dibuat.",
		"data": fiber.Map{
			"id":            createdUser.ID,
			"name":          createdUser.Name,
			"email":         createdUser.Email,
			"platform_role": createdUser.PlatformRole,
			"created_at":    createdUser.CreatedAt,
		},
	})
}

type AssignStaffRequest struct {
	EmailOrID string `json:"email_or_id"`
	Email     string `json:"email"`
	RoleSlug  string `json:"role_slug"`
	Role      string `json:"role"`
}

// AssignStaff assigns or updates a staff member's role.
func (h *RBACHandler) AssignStaff(c *fiber.Ctx) error {
	var actor *models.User
	if u, ok := c.Locals("user").(*models.User); ok {
		actor = u
	}

	var req AssignStaffRequest
	if err := c.BodyParser(&req); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"success": false,
			"message": "Format data tidak valid.",
		})
	}

	target := strings.TrimSpace(req.EmailOrID)
	if target == "" {
		target = strings.TrimSpace(req.Email)
	}

	role := strings.TrimSpace(req.RoleSlug)
	if role == "" {
		role = strings.TrimSpace(req.Role)
	}

	if target == "" || role == "" {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"success": false,
			"message": "Email/ID staf dan Role slug wajib diisi.",
		})
	}

	if err := h.rbac().AssignStaffRole(target, role, actor); err != nil {
		log.Error().Err(err).Msg("rbac: AssignStaffRole gagal")
		return c.Status(rbacErrStatus(err)).JSON(fiber.Map{
			"success": false,
			"message": safeErrMsg(err, "Gagal menetapkan role staf."),
		})
	}

	return c.JSON(fiber.Map{
		"success": true,
		"message": "Role staf admin berhasil diperbarui.",
	})
}

type RevokeStaffRequest struct {
	UserID uint   `json:"user_id"`
	Email  string `json:"email"`
}

// RevokeStaff revokes admin access from a staff member.
func (h *RBACHandler) RevokeStaff(c *fiber.Ctx) error {
	if h.db == nil {
		return c.Status(fiber.StatusServiceUnavailable).JSON(fiber.Map{
			"success": false,
			"message": "Database belum diinisialisasi.",
		})
	}
	var actor *models.User
	if u, ok := c.Locals("user").(*models.User); ok {
		actor = u
	}

	var req RevokeStaffRequest
	if idParam := strings.TrimSpace(c.Params("id")); idParam != "" {
		if uID, err := strconv.ParseUint(idParam, 10, 64); err == nil {
			req.UserID = uint(uID)
		}
	}

	if len(bytes.TrimSpace(c.Body())) > 0 {
		var bodyReq RevokeStaffRequest
		if err := c.BodyParser(&bodyReq); err != nil {
			return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
				"success": false,
				"message": "Format data tidak valid.",
			})
		}
		if req.UserID == 0 {
			req.UserID = bodyReq.UserID
		}
		if strings.TrimSpace(req.Email) == "" {
			req.Email = bodyReq.Email
		}
	}

	if req.UserID == 0 && strings.TrimSpace(req.Email) != "" {
		var targetUser models.User
		if err := h.db.Where("LOWER(email) = ?", strings.ToLower(strings.TrimSpace(req.Email))).First(&targetUser).Error; err == nil {
			req.UserID = targetUser.ID
		}
	}

	if req.UserID == 0 {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"success": false,
			"message": "User ID staf wajib ditentukan.",
		})
	}

	if err := h.rbac().RevokeStaffRole(req.UserID, actor); err != nil {
		log.Error().Err(err).Msg("rbac: RevokeStaffRole gagal")
		return c.Status(rbacErrStatus(err)).JSON(fiber.Map{
			"success": false,
			"message": safeErrMsg(err, "Gagal mencabut role staf."),
		})
	}

	return c.JSON(fiber.Map{
		"success": true,
		"message": "Hak akses staf admin berhasil dicabut. Akun kembali menjadi merchant biasa.",
	})
}

type CreateRoleRequest struct {
	Slug           string   `json:"slug"`
	Name           string   `json:"name"`
	Description    string   `json:"description"`
	PermissionKeys []string `json:"permission_keys"`
}

type UpdateRoleRequest struct {
	Name           string   `json:"name"`
	Description    string   `json:"description"`
	PermissionKeys []string `json:"permission_keys,omitempty"`
	HasPermissions bool     `json:"has_permissions,omitempty"`
}

// CreateRole creates a new custom platform role.
func (h *RBACHandler) CreateRole(c *fiber.Ctx) error {
	var actor *models.User
	if u, ok := c.Locals("user").(*models.User); ok {
		actor = u
	}

	var req CreateRoleRequest
	if err := c.BodyParser(&req); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"success": false,
			"message": "Format data tidak valid.",
		})
	}

	role, err := h.rbac().CreateCustomRole(req.Slug, req.Name, req.Description, req.PermissionKeys, actor)
	if err != nil {
		log.Error().Err(err).Msg("rbac: CreateCustomRole gagal")
		return c.Status(rbacErrStatus(err)).JSON(fiber.Map{
			"success": false,
			"message": safeErrMsg(err, "Gagal membuat role kustom."),
		})
	}

	return c.Status(fiber.StatusCreated).JSON(fiber.Map{
		"success": true,
		"message": "Custom role baru berhasil dibuat.",
		"data":    role,
	})
}

// UpdateRole edits metadata (and optionally permissions) for a custom non-system role.
func (h *RBACHandler) UpdateRole(c *fiber.Ctx) error {
	var actor *models.User
	if u, ok := c.Locals("user").(*models.User); ok {
		actor = u
	}

	slug := strings.TrimSpace(c.Params("slug"))
	if slug == "" {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"success": false,
			"message": "Slug role wajib diisi.",
		})
	}

	var req UpdateRoleRequest
	if err := c.BodyParser(&req); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"success": false,
			"message": "Format data tidak valid.",
		})
	}

	var permKeysPtr *[]string
	if req.HasPermissions || req.PermissionKeys != nil {
		permKeysPtr = &req.PermissionKeys
	}

	role, err := h.rbac().UpdateCustomRole(slug, req.Name, req.Description, permKeysPtr, actor)
	if err != nil {
		log.Error().Err(err).Msg("rbac: UpdateCustomRole gagal")
		return c.Status(rbacErrStatus(err)).JSON(fiber.Map{
			"success": false,
			"message": safeErrMsg(err, "Gagal memperbarui role kustom."),
		})
	}

	return c.JSON(fiber.Map{
		"success": true,
		"message": "Custom role berhasil diperbarui.",
		"data":    role,
	})
}

// DeleteRole removes a custom non-system role when no active staff holds it.
func (h *RBACHandler) DeleteRole(c *fiber.Ctx) error {
	var actor *models.User
	if u, ok := c.Locals("user").(*models.User); ok {
		actor = u
	}

	slug := strings.TrimSpace(c.Params("slug"))
	if slug == "" {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"success": false,
			"message": "Slug role wajib diisi.",
		})
	}

	if err := h.rbac().DeleteCustomRole(slug, actor); err != nil {
		log.Error().Err(err).Msg("rbac: DeleteCustomRole gagal")
		return c.Status(rbacErrStatus(err)).JSON(fiber.Map{
			"success": false,
			"message": safeErrMsg(err, "Gagal menghapus role kustom."),
		})
	}

	return c.JSON(fiber.Map{
		"success": true,
		"message": "Custom role berhasil dihapus.",
	})
}
