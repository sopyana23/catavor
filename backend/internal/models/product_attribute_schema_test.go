package models

import "testing"

// TestProductAttributeSchemaCoverage memastikan setiap key yang dikirim frontend
// untuk sebuah tipe diizinkan skema. Bila frontend menambah medan baru tanpa
// memperbarui kontrak, key itu akan diam-diam dibuang di sini -> test gagal.
func TestProductAttributeSchemaCoverage(t *testing.T) {
	// Key yang benar-benar dipakai frontend mobile (acuan) per tipe.
	frontend := map[string][]string{
		"physical": {"brand", "material", "condition", "weight", "weight_unit", "length_cm", "width_cm", "height_cm", "min_order", "max_order", "variant", "stock", "stock_qty"},
		"food":     {"halal_status", "expired_info", "storage_temp", "variant", "min_order", "max_order", "portion_size", "prep_time", "delivery_condition", "stock", "stock_qty"},
		"service": {"duration", "service_area", "service_location", "price_unit", "service_hours",
			"response_time", "service_notes", "warranty_info", "min_order", "max_order", "stock", "stock_qty"},
		"digital":  {"file_format", "file_size", "license_type", "min_order", "max_order", "delivery_condition", "stock", "stock_qty"},
		"fauna":    {"habitat", "diet", "min_order", "max_order", "age", "lifespan", "native_region", "weight", "length", "width", "height", "delivery_condition", "stock", "stock_qty"},
		"plant": {"habitat", "diet", "sunlight", "watering", "light_requirement", "growing_media",
			"watering_frequency", "plant_legality", "plant_size", "plant_height", "pot_size", "planting_medium", "water_source",
			"protection_status", "delivery_condition", "min_order", "max_order", "stock", "stock_qty"},
		"property": {"property_type", "transaction_type", "land_area", "building_area", "bedrooms",
			"bathrooms", "carport", "floors", "facing", "certificate", "furnishing", "electricity",
			"water_source", "facilities", "property_location", "min_order", "max_order", "stock", "stock_qty"},
		"automotive": {"vehicle_type", "transaction_type", "vehicle_condition", "brand", "model_name", "variant_trim",
			"year", "color", "mileage_km", "transmission", "fuel_type", "engine_cc", "battery_kwh",
			"stnk_status", "tax_expiry", "bpkb_status", "plate_code", "ownership_history",
			"vehicle_location", "warranty_info", "credit_info", "facilities",
			"price_unit", "rental_scheme",
			"min_order", "max_order", "stock", "stock_qty"},
	}

	for pType, keys := range frontend {
		allowed, ok := ProductAttributeSchema[pType]
		if !ok {
			t.Fatalf("tipe %q tidak ada di ProductAttributeSchema", pType)
		}
		set := make(map[string]bool, len(allowed))
		for _, k := range allowed {
			set[k] = true
		}
		for _, k := range keys {
			if !set[k] {
				t.Errorf("tipe %q: frontend mengirim %q tapi skema tidak mengizinkannya", pType, k)
			}
		}
	}
}

// TestFilterProductAttributes — allow-list menegakkan kontrak.
func TestFilterProductAttributes(t *testing.T) {
	t.Run("key sah dipertahankan (kontrol positif)", func(t *testing.T) {
		in := map[string]interface{}{"brand": "Acme", "weight": "500", "material": "kayu"}
		out := FilterProductAttributes("physical", in)
		if len(out) != 3 || out["brand"] != "Acme" || out["weight"] != "500" {
			t.Fatalf("atribut sah hilang: %#v", out)
		}
	})

	t.Run("key milik tipe lain dibuang", func(t *testing.T) {
		// portion_size/prep_time hanya milik food -> wajib hilang di physical.
		in := map[string]interface{}{"brand": "Acme", "portion_size": "1 porsi", "prep_time": "15 menit"}
		out := FilterProductAttributes("physical", in)
		if _, bad := out["portion_size"]; bad {
			t.Error("portion_size (milik food) lolos ke physical")
		}
		if _, bad := out["prep_time"]; bad {
			t.Error("prep_time (milik food) lolos ke physical")
		}
		if out["brand"] != "Acme" {
			t.Error("key sah ikut terbuang")
		}
	})

	t.Run("key hanya-mobile dibuang untuk desktop-parity", func(t *testing.T) {
		in := map[string]interface{}{"growing_media": "tanah", "plant_legality": "legal"}
		out := FilterProductAttributes("physical", in)
		if len(out) != 0 {
			t.Errorf("key khusus plant lolos ke physical: %#v", out)
		}
	})

	t.Run("tipe tak dikenal fail closed", func(t *testing.T) {
		in := map[string]interface{}{"brand": "Acme"}
		if out := FilterProductAttributes("superadminx", in); len(out) != 0 {
			t.Errorf("tipe tak dikenal harus menghasilkan kosong, dapat %#v", out)
		}
		if out := FilterProductAttributes("", in); len(out) != 0 {
			t.Errorf("tipe kosong harus menghasilkan kosong, dapat %#v", out)
		}
	})

	t.Run("input tidak dimutasi", func(t *testing.T) {
		in := map[string]interface{}{"brand": "Acme", "portion_size": "1 porsi"}
		_ = FilterProductAttributes("physical", in)
		if len(in) != 2 {
			t.Errorf("input termutasi: %#v", in)
		}
	})

	t.Run("automotive mempertahankan key sah dan menolak key tipe lain", func(t *testing.T) {
		in := map[string]interface{}{
			"vehicle_type": "Mobil", "year": 2022, "mileage_km": 28500, "transmission": "CVT",
			"land_area": "120", "portion_size": "1 porsi",
		}
		out := FilterProductAttributes("automotive", in)
		if out["vehicle_type"] != "Mobil" || out["year"] != 2022 || out["mileage_km"] != 28500 || out["transmission"] != "CVT" {
			t.Fatalf("atribut sah automotive hilang: %#v", out)
		}
		if _, bad := out["land_area"]; bad {
			t.Error("land_area (milik property) lolos ke automotive")
		}
		if _, bad := out["portion_size"]; bad {
			t.Error("portion_size (milik food) lolos ke automotive")
		}
	})

	t.Run("service mempertahankan key global baru dan menolak key tipe lain", func(t *testing.T) {
		in := map[string]interface{}{
			"service_location": "Panggilan ke Lokasi Klien (On-Site)",
			"service_hours":    "Siaga 24 Jam",
			"price_unit":       "Mulai Dari",
			"response_time":    "30-45 menit",
			"service_notes":    "Tarif dasar belum termasuk tol",
			"mileage_km":       28500,
		}
		out := FilterProductAttributes("service", in)
		if out["service_hours"] != "Siaga 24 Jam" || out["price_unit"] != "Mulai Dari" || out["response_time"] != "30-45 menit" || out["service_notes"] != "Tarif dasar belum termasuk tol" {
			t.Fatalf("atribut global service hilang: %#v", out)
		}
		if _, bad := out["mileage_km"]; bad {
			t.Error("mileage_km (milik automotive) lolos ke service")
		}
	})

	t.Run("automotive mempertahankan price_unit dan rental_scheme", func(t *testing.T) {
		in := map[string]interface{}{
			"transaction_type": "Sewa / Rental",
			"price_unit":       "Per Hari",
			"rental_scheme":    "Dengan Supir",
			"service_hours":    "24 Jam",
		}
		out := FilterProductAttributes("automotive", in)
		if out["price_unit"] != "Per Hari" || out["rental_scheme"] != "Dengan Supir" {
			t.Fatalf("atribut rental automotive hilang: %#v", out)
		}
		if _, bad := out["service_hours"]; bad {
			t.Error("service_hours (milik service) lolos ke automotive")
		}
	})

	t.Run("input nil aman", func(t *testing.T) {
		if out := FilterProductAttributes("physical", nil); len(out) != 0 {
			t.Errorf("nil harus jadi kosong, dapat %#v", out)
		}
	})
}

// TestValidProductType — tipe resmi ada, sampah tidak.
func TestValidProductType(t *testing.T) {
	for _, p := range []string{"physical", "food", "service", "digital", "fauna", "plant", "property", "automotive"} {
		if !ValidProductType(p) {
			t.Errorf("%q seharusnya valid", p)
		}
	}
	for _, p := range []string{"", "FISIK", "superadminx", "physical "} {
		if ValidProductType(p) {
			t.Errorf("%q seharusnya tidak valid", p)
		}
	}
}
