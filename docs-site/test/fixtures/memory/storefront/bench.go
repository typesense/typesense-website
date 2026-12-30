// Run in a separate cgroup with the Typesense PID and network namespaces.
package main

import (
	"bytes"
	"encoding/json"
	"fmt"
	"io"
	"net/http"

	"os"
	"strconv"
	"strings"
	"sync"
	"sync/atomic"
	"time"
)

type obj = map[string]any

const profile = "storefront"

var client = http.Client{Timeout: 10 * time.Minute}

func check(e error) {
	if e != nil {
		panic(e)
	}
}
func call(path string, data []byte) []byte {
	method := "GET"
	if data != nil {
		method = "POST"
	}
	r, e := http.NewRequest(method, "http://127.0.0.1:8108/"+path, bytes.NewReader(data))
	check(e)
	r.Header.Set("X-TYPESENSE-API-KEY", "local-bench")
	r.Header.Set("Content-Type", "application/json")
	res, e := client.Do(r)
	check(e)
	defer res.Body.Close()
	b, e := io.ReadAll(res.Body)
	check(e)
	if res.StatusCode >= 300 {
		panic(string(b))
	}
	return b
}
func unpack(b []byte) obj { var v obj; check(json.Unmarshal(b, &v)); return v }
func encode(v any) []byte { b, e := json.Marshal(v); check(e); return b }
func stat() map[string]int {
	b, e := os.ReadFile("/proc/1/status")
	check(e)
	m := map[string]int{}
	for _, l := range strings.Split(string(b), "\n") {
		k, r, _ := strings.Cut(l, ":")
		switch k {
		case "VmRSS", "VmHWM", "VmSwap", "RssAnon", "RssFile":
			n, e := strconv.Atoi(strings.Fields(r)[0])
			check(e)
			m[k] = n * 1024
		}
	}
	if m["VmRSS"] == 0 || m["VmSwap"] != 0 {
		panic(fmt.Sprint(m))
	}
	return m
}

var makes = strings.Fields("Toyota Honda Ford Nissan BMW Audi Chevrolet Volkswagen Hyundai Subaru Mazda Volvo Mercedes Kia Porsche Renault Peugeot Fiat Tesla Suzuki Skoda Seat Lexus Jeep Buick Dodge Cadillac GMC Jaguar Mitsubishi Infiniti Acura")
var parts = strings.Split("brake pad|wheel bearing|oil filter|fuel pump|spark plug|brake disc|cabin filter|timing belt|water pump|air filter|clutch kit|shock absorber|control arm|wiper blade|ignition coil|valve gasket|door handle|engine mount|coil spring|belt tensioner|radiator hose|headlight bulb|tie rod|exhaust pipe|parking sensor|axle shaft|fog lamp|oxygen sensor|fan motor|oil seal|wheel hub|mirror cover", "|")
var brands = strings.Fields("Apex Ridge Granite Everroad Pioneer Forge Summit Crest Bolt Atlas Arrow Vertex Peak Orbit Metro Premier")

func mix(x uint64) uint64 {
	x += 0x9e3779b97f4a7c15
	x = (x ^ (x >> 30)) * 0xbf58476d1ce4e5b9
	x = (x ^ (x >> 27)) * 0x94d049bb133111eb
	return x ^ (x >> 31)
}

var raw, indexed, done atomic.Int64

func load(start, end int) {
	var wg sync.WaitGroup
	jobs := make(chan int)
	for w := 0; w < 5; w++ {
		wg.Add(1)
		go func() {
			defer wg.Done()
			var b bytes.Buffer
			for start := range jobs {
				b.Reset()
				sz := 0
				n := min(4000, end-start)
				for i := start; i < start+n; i++ {
					sz += record(&b, i)
				}
				out := call("collections/parts/documents/import?action=create&batch_size=1000", b.Bytes())
				if bytes.Count(out, []byte(`"success":true`)) != n {
					for _, l := range bytes.Split(out, []byte("\n")) {
						if bytes.Contains(l, []byte("false")) {
							panic(string(l))
						}
					}
					panic("wrong result count")
				}
				raw.Add(int64(b.Len()))
				indexed.Add(int64(sz))
				done.Add(int64(n))
			}
		}()
	}
	for i := start; i < end; i += 4000 {
		jobs <- i
	}
	close(jobs)
	wg.Wait()
}
func main() {
	schema := call("collections", encode(obj{"name": "parts", "fields": fields}))
	fmt.Println(string(schema))
	start := time.Now()
	prior := 0
	go func() {
		for {
			time.Sleep(10 * time.Second)
			s := stat()
			fmt.Printf("%s %s %d docs RSS %.3f GiB peak %.3f GiB\n", time.Now().UTC().Format(time.RFC3339), profile, done.Load(), float64(s["VmRSS"])/(1<<30), float64(s["VmHWM"])/(1<<30))
		}
	}()
	for _, arg := range append([]string{"0"}, os.Args[1:]...) {
		n, e := strconv.Atoi(arg)
		check(e)
		before := time.Now()
		load(prior, n)
		elapsed := time.Since(before).Seconds()
		c := unpack(call("collections/parts", nil))
		if int(c["num_documents"].(float64)) != n {
			panic("count mismatch")
		}
		var tests obj
		if n > 0 {
			tests = smoke(n)
		}
		time.Sleep(10 * time.Second)
		samples := []map[string]int{}
		for i := 0; i < 5; i++ {
			samples = append(samples, stat())
			time.Sleep(time.Second)
		}
		metrics := unpack(call("metrics.json", nil))
		for k := range metrics {
			if !strings.HasPrefix(k, "typesense_memory_") {
				delete(metrics, k)
			}
		}
		fmt.Println(string(encode(obj{"profile": profile, "count": n, "batch_seconds": elapsed, "total_seconds": time.Since(start).Seconds(), "raw_bytes": raw.Load(), "indexed_value_bytes": indexed.Load(), "samples": samples, "metrics": metrics, "verified": tests, "utc": time.Now().UTC().Format(time.RFC3339)})))
		prior = n
	}
}
