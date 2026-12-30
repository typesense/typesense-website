# Ecommerce RAM benchmark

This fixture backs the Ecommerce example in the RAM calculator. It uses the same title, make, ID, price, image and location generator as the compact catalog in `../benchmark.zip`. It changes the description template and SKU format and adds brand, category and stock. Each SKU is a unique nine-character string. SKU prefix and typo matching are off for the exact lookup check.

## Repeat the run

Use an ARM64 Docker host with Go 1.22 or newer, Bash, spare disk space and enough memory for the benchmark and client. From this directory, run the following in a shell.

```sh
go test bench.go storefront.go bench_test.go
script="$PWD/run.sh"
output=$(mktemp -d)
(cd "$output" && bash "$script")
echo "$output"
```

The runner starts an isolated Typesense 30.2 server with a fresh volume, 10,800 MiB memory limit, no swap and no published ports. The original Docker VM had 15 vCPUs. A separate client shares the PID and network namespaces. The script removes its own server and volume on exit.

`readings.jsonl` starts with the schema returned by Typesense, followed by the empty collection and five checkpoints of one growing collection. At each size we checked every import response, document count, stored fields, exact SKU, title and description queries, facets, stock and price filtering, and ascending prices. We used `range_index: true` on price throughout this run. An earlier attempt without it timed out on the combined price, stock and make query at 10M. None of those earlier readings are included.

For each checkpoint take the median of five process VmRSS readings and the maximum VmHWM in bytes. The high-water mark includes startup, earlier imports and the verification queries. The client counts UTF-8 bytes in the six strings plus four bytes for price and one for stock. No vector or location index was built in this profile. This is a memory test, with no sustained traffic or simultaneous rebuild.

From the docs-site directory, run `node --test test/ram-estimate.test.mjs` to compare the recorded samples to both guides and the calculator.
