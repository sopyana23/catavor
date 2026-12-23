package models

// ProductAttributeSchema adalah KONTRAK TUNGGAL (single source of truth) untuk
// atribut dinamis per tipe item. Frontend mobile & desktop wajib mengikuti peta
// ini; backend memakainya untuk memvalidasi dan menyaring payload.
//
// Aturan: allow-list eksplisit, TIDAK permissive. Key di luar daftar dibuang,
// sehingga dua klien tidak bisa lagi menyimpan medan yang hanya dikenal salah
// satu sisi (akar masalah data hilang saat edit lintas perangkat).
//
// Bila menambah medan: tambahkan di sini, lalu tambahkan di KEDUA frontend.
var ProductAttributeSchema = map[string][]string{
	"physical": {"brand", "material", "condition", "weight", "weight_unit", "length_cm", "width_cm", "height_cm", "min_order", "max_order", "variant", "stock", "stock_qty"},
	"food":     {"halal_status", "expired_info", "storage_temp", "variant", "min_order", "max_order", "portion_size", "prep_time", "delivery_condition", "stock", "stock_qty"},
	"service": {"duration", "service_area", "service_location", "price_unit", "service_hours",
		"response_time", "service_notes", "warranty_info", "min_order", "max_order", "stock", "stock_qty"},
	"digital":  {"file_format", "file_size", "license_type", "min_order", "max_order", "delivery_condition", "stock", "stock_qty"},
	"fauna":    {"habitat", "diet", "min_order", "max_order", "age", "lifespan", "native_region", "weight", "length", "width", "height", "delivery_condition", "stock", "stock_qty"},
	"plant":    {"habitat", "diet", "sunlight", "watering", "light_requirement", "growing_media", "watering_frequency", "plant_legality", "plant_size", "plant_height", "pot_size", "planting_medium", "water_source", "protection_status", "delivery_condition", "min_order", "max_order", "stock", "stock_qty"},
	"property": {"property_type", "transaction_type", "land_area", "building_area", "bedrooms", "bathrooms",
		"carport", "floors", "facing", "certificate", "furnishing", "electricity", "water_source", "facilities",
		"property_location", "min_order", "max_order", "stock", "stock_qty"},
	"automotive": {"vehicle_type", "transaction_type", "vehicle_condition", "brand", "model_name", "variant_trim",
		"year", "color", "mileage_km", "transmission", "fuel_type", "engine_cc", "battery_kwh",
		"stnk_status", "tax_expiry", "bpkb_status", "plate_code", "ownership_history",
		"vehicle_location", "warranty_info", "credit_info", "facilities",
		"price_unit", "rental_scheme",
		"min_order", "max_order", "stock", "stock_qty"},
}

// ValidProductType melaporkan apakah tipe item dikenal skema.
func ValidProductType(t string) bool {
	_, ok := ProductAttributeSchema[t]
	return ok
}

// FilterProductAttributes menyaring attributes agar hanya berisi key yang
// diizinkan untuk tipe tersebut. Tipe tak dikenal -> hasil kosong (fail closed).
// Mengembalikan peta baru; input tidak dimutasi.
func FilterProductAttributes(t string, in map[string]interface{}) map[string]interface{} {
	allowed, ok := ProductAttributeSchema[t]
	if !ok {
		return map[string]interface{}{}
	}
	out := make(map[string]interface{}, len(in))
	for _, k := range allowed {
		if v, exists := in[k]; exists {
			out[k] = v
		}
	}
	return out
}
