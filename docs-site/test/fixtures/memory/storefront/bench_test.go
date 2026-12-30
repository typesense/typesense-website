package main

import (
	"bytes"
	"encoding/json"
	"os"
	"reflect"
	"strings"
	"testing"
)

func TestGuideExample(t *testing.T) {
	md, err := os.ReadFile("../../../../content/guide/memory-benchmarks.md")
	if err != nil {
		t.Fatal(err)
	}
	blocks := strings.Split(string(md), "```json\n")
	if len(blocks) < 3 {
		t.Fatal("document and schema examples missing")
	}
	var b bytes.Buffer
	size := record(&b, 6)
	var doc, schema obj
	for i, v := range []*obj{&doc, &schema} {
		if err := json.Unmarshal([]byte(strings.Split(blocks[i+1], "```")[0]), v); err != nil {
			t.Fatal(err)
		}
	}
	if size != 170 || !reflect.DeepEqual(doc, unpack(b.Bytes())) {
		t.Fatal("document differs from generated listing 6")
	}
	if !reflect.DeepEqual(schema, unpack(encode(obj{"name": "parts", "fields": fields}))) {
		t.Fatal("schema differs from benchmark")
	}
}
