package main

import (
	"bytes"
	"fmt"
	"net/url"
	"strconv"
)

// The same title, make, price, ID, image and location as the compact catalog.
// Stock, brand, category, SKU format and descriptions are specific to this run.
var fields = []obj{
	{"name": "title", "type": "string"},
	{"name": "sku", "type": "string"},
	{"name": "description", "type": "string"},
	{"name": "make", "type": "string", "facet": true},
	{"name": "brand", "type": "string", "facet": true},
	{"name": "category", "type": "string", "facet": true},
	{"name": "price_cents", "type": "int32", "sort": true, "range_index": true},
	{"name": "in_stock", "type": "bool"},
}

var notes = []string{
	"Includes installation instructions.",
	"Check engine size before ordering.",
	"Compare dimensions with the original part.",
	"Check the trim level and production date.",
	"Professional installation recommended.",
	"Sold individually with a limited warranty.",
	"Verify the part number before installation.",
	"Check fitment against the original equipment.",
}

func record(b *bytes.Buffer, i int) int {
	x := mix(uint64(i))
	make, part, brand := makes[x%32], parts[x>>5%32], brands[x>>10%16]
	title := brand + " " + part + " series " + strconv.Itoa(10000+int(x>>14%50000))
	sku := fmt.Sprintf("P%08d", i)
	year := 1995 + int(mix(x+2)%26)
	desc := fmt.Sprintf("Replacement %s for select %s vehicles from %d to %d. %s", part, make, year, year+int(mix(x+3)%5)+1, notes[mix(x+4)%8])
	fmt.Fprintf(b, `{"id":"%d","title":"%s","sku":"%s","description":"%s","make":"%s","brand":"%s","category":"%s","price_cents":%d,"in_stock":%t,"image":"https://example.org/img/%d.webp","location":[%.5f,%.5f]}`+"\n", i, title, sku, desc, make, brand, part, 1000+x%75000, mix(x+5)%5 != 0, i, 25+float64(mix(x)%2400000)/1e5, -124+float64(mix(x+1)%5700000)/1e5)
	return len(title) + len(sku) + len(desc) + len(make) + len(brand) + len(part) + 4 + 1
}

func smoke(n int) obj {
	id := strconv.Itoa(n - 1)
	d := unpack(call("collections/parts/documents/"+id, nil))
	if d["image"] == nil || d["location"] == nil {
		panic("missing display fields")
	}
	q := url.Values{"q": {fmt.Sprintf("P%08d", n-1)}, "query_by": {"sku"}, "num_typos": {"0"}, "prefix": {"false"}}
	search := func() obj { return unpack(call("collections/parts/documents/search?"+q.Encode(), nil)) }
	r := search()
	if r["found"].(float64) != 1 || r["hits"].([]any)[0].(obj)["document"].(obj)["id"] != id {
		panic("SKU mismatch")
	}
	q = url.Values{"q": {"brake pad"}, "query_by": {"title"}, "filter_by": {"make:=Toyota && in_stock:=true && price_cents:<50000"}, "facet_by": {"brand,category,make"}, "sort_by": {"price_cents:asc"}, "per_page": {"10"}}
	r = search()
	hits := r["hits"].([]any)
	if len(hits) < 2 || len(r["facet_counts"].([]any)) != 3 {
		panic("missing results or facets")
	}
	var previous float64
	for _, hit := range hits {
		doc := hit.(obj)["document"].(obj)
		price := doc["price_cents"].(float64)
		if doc["make"] != "Toyota" || doc["in_stock"] != true || price >= 50000 || price < previous {
			panic("wrong stock, make or price")
		}
		previous = price
	}
	q = url.Values{"q": {"warranty"}, "query_by": {"description"}, "filter_by": {"brand:=Bolt && category:=`brake pad`"}, "per_page": {"1"}}
	if search()["found"].(float64) < 1 {
		panic("missing description or facet match")
	}
	return obj{"sku": true, "facets": true, "stock": true, "price": true, "description": true, "title": true, "stored": true}
}
