package handlers

import "catavor-backend/internal/security"

// escapeLikePattern meng-escape karakter wildcard SQL LIKE pada input pengguna.
// Dipakai bersama klausa eksplisit `ESCAPE '\'`.
func escapeLikePattern(s string) string {
	return security.EscapeLikePattern(s)
}
