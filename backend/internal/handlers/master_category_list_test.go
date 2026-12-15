package handlers

import "testing"

func TestCategoryRows(t *testing.T) {
	defs := map[string][]string{"food": {"Roti"}, "physical": {"Buku"}}
	custom := []string{"ROTI", "Kue", "Tart"}
	used := []masterCategoryRow{{Name: "Kue", Count: 3}, {Name: "Buku", Count: 1}, {Name: "Donat", Count: 2}, {Name: "Roti", Count: 6}}
	rows := categoryRows("food", defs, custom, used, "")
	if len(rows) != 4 || rows[0].Name != "Tart" || rows[1].Count != 3 || rows[2].Name != "Donat" || !rows[3].Standard || rows[3].Count != 6 {
		t.Fatalf("bad merge %+v", rows)
	}
	if got := categoryRows("food", defs, custom, used, "  kU "); len(got) != 1 || got[0].Name != "Kue" {
		t.Fatalf("bad search %+v", got)
	}
}
