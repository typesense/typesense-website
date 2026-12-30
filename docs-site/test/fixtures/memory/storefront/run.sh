#!/bin/bash
# Run from an empty directory. This client shares only the benchmark container's
# PID and network namespaces, so /proc/1 is the server and excludes the client.
set -euo pipefail
src=$(cd "$(dirname "$0")" && pwd)
for file in storefront.log storefront.server.log memory.events readings.jsonl; do
  if [[ -e "$file" ]]; then echo "Choose a new output directory." >&2; exit 1; fi
done
image=typesense/typesense@sha256:610f2d34b1f93d00762869da2c67736775e5798d19a2c8b91b014b8a0cc1e110
bin=$(mktemp -d)
id=
cleanup() {
  if [[ -n "$id" ]]; then
    docker logs "$id" > storefront.server.log 2>&1 || true
    docker rm -fv "$id" >/dev/null
  fi
  rm -f "$bin/client"
  rmdir "$bin"
}
trap cleanup EXIT
GOOS=linux GOARCH=arm64 CGO_ENABLED=0 go build -o "$bin/client" "$src/bench.go" "$src/storefront.go"
id=$(docker run -d --network=none --mount type=volume,destination=/store \
  --memory=10800m --memory-swap=10800m "$image" --api-key=local-bench \
  --api-address=127.0.0.1 --data-dir=/store --thread-pool-size=8 --snapshot-interval-seconds=3600)
for i in {1..60}; do
  if docker run --rm --network="container:$id" alpine:latest wget -qO- http://127.0.0.1:8108/health 2>/dev/null | grep -q '"ok":true'; then
    docker run --rm --pid="container:$id" --network="container:$id" \
      --mount "type=bind,src=$bin/client,dst=/client,readonly" alpine:latest \
      /client 1000000 5000000 10000000 12000000 20000000 | tee storefront.log
    docker exec "$id" cat /sys/fs/cgroup/memory.events > memory.events
    grep '^{' storefront.log > readings.jsonl
    exit 0
  fi
  sleep 1
done
exit 1
