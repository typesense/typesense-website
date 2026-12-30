---
title: "Typesense RAM Benchmarks for 1M to 20M Documents"
description: "Compare Typesense RAM usage for two auto parts catalogs, location search and 384-dimensional embeddings. Estimate RAM for your own schema."
---

# How Much RAM Does Typesense Use for 1M to 20M Documents?

After importing 20M synthetic auto parts listings, Typesense 30.2 used **938 MB** for title and make and **6.22 GB** for eight ecommerce fields.

[Try the interactive RAM calculator](/guide/memory-benchmarks.html#ram-calculator).

## What We Indexed

Here's one ecommerce listing.

```json
{
  "id": "6",
  "title": "Bolt brake pad series 52975",
  "sku": "P00000006",
  "description": "Replacement brake pad for select Toyota vehicles from 2018 to 2020. Sold individually with a limited warranty.",
  "make": "Toyota",
  "brand": "Bolt",
  "category": "brake pad",
  "price_cents": 11592,
  "in_stock": true,
  "image": "https://example.org/img/6.webp",
  "location": [42.80401, -73.26997]
}
```

We searched title, description and SKU separately. For exact matches on sequential SKUs like `P00000006`, we set `num_typos=0` and `prefix=false`.

At 10M listings, a search for `brake pad` timed out. We filtered for in-stock Toyota parts under $500 and sorted by price. The same query succeeded after we enabled `range_index` on `price_cents` and reimported. All ecommerce results below use that index.

Here's our <RouterLink :to="`/${$site.themeConfig.typesenseLatestVersion}/api/collections.html`">collection schema</RouterLink>.

```json
{
  "name": "parts",
  "fields": [
    { "name": "title", "type": "string" },
    { "name": "sku", "type": "string" },
    { "name": "description", "type": "string" },
    { "name": "make", "type": "string", "facet": true },
    { "name": "brand", "type": "string", "facet": true },
    { "name": "category", "type": "string", "facet": true },
    { "name": "price_cents", "type": "int32", "sort": true, "range_index": true },
    { "name": "in_stock", "type": "bool" }
  ]
}
```

Typesense recognizes `id` and stores the full document on disk. We get `image` and `location` back without indexing them. Buffers and caches still use RAM.

For the compact catalog, we indexed `title` and faceted `make`. We sent both with `id` alone or with five more fields (SKU, price, description, image and location).

Ecommerce reused those titles and makes. Descriptions shared a template with eight endings. Indexed values averaged 177 bytes per listing (170 in the example).

## RAM Calculator

For keyword search, multiply the average bytes in indexed values by the document count and by 2–3. Add 79 MB for the empty server.

Repeated words can lower RAM usage. We reused 16 brands, 32 part names, 32 makes and up to 50,000 series numbers. At 20M listings, `title` and `make` averaged 36.3 bytes together. We estimated 1.53–2.26 GB and measured 938 MB.

<RamCalculator />

## RAM Usage During and After Import

At 12M listings, the ecommerce catalog used **3.68 GB** after import and peaked at **3.93 GB**. Imports took 4.1 minutes excluding checks and waits. 1 GB = 1,000 MB.

### RAM After Import

| Search configuration | 1M | 5M | 10M | 20M |
| --- | ---: | ---: | ---: | ---: |
| Compact (3 fields sent) | 182 MB | 320 MB | 520 MB | 861 MB |
| Compact (8 fields sent) | 188 MB | 375 MB | 551 MB | 938 MB |
| Compact + location | 975 MB | 1.46 GB | 2.03 GB | 3.11 GB |
| Ecommerce | 457 MB | 1.65 GB | 3.15 GB | 6.22 GB |

### Peak RAM Through Each Checkpoint

| Search configuration | 1M | 5M | 10M | 20M |
| --- | ---: | ---: | ---: | ---: |
| Compact (3 fields sent) | 246 MB | 371 MB | 563 MB | 907 MB |
| Compact (8 fields sent) | 389 MB | 500 MB | 707 MB | 1.04 GB |
| Compact + location | 1.13 GB | 1.59 GB | 2.11 GB | 3.24 GB |
| Ecommerce | 669 MB | 1.85 GB | 3.45 GB | 6.53 GB |

## Location Search

We indexed `location` as a `geopoint` in the compact catalog. At 1M listings, we measured **230 MB** locally (1° square), **975 MB** regionally (25°–49° N, 67°–124° W) and **2.40 GB** worldwide (60° S to 60° N, all longitudes).

The calculator estimates location RAM only for 10K–1M documents (Local and Worldwide) or 10K–20M (Regional).

## Vector Search

Importing 1M compact listings with `title` embeddings and no location index took 26 minutes. With `ts/all-MiniLM-L12-v2` running in Typesense, we measured **2.17 GB** after import and **3.72 GB** peak (384 dimensions, cosine distance, `M=16`, `ef_construction=200`).

Allow 7 bytes × dimensions × documents for vectors. Loading this model added about 170 MB to an empty collection.

## Measuring Your Own Collection

We ran each [configuration](https://github.com/typesense/typesense-website/tree/master/docs-site/test/fixtures/memory) once in a fresh Docker container (Linux ARM64, 15 vCPUs, `--thread-pool-size=8`, swap off), without sustained traffic.

1. Import in stages. We used five workers, 4,000 documents per request and `batch_size=1000`.
2. Check counts and searches. Read `VmRSS` (current RAM) and `VmHWM` (peak since startup) in `/proc/<pid>/status` for Typesense. We waited 10 seconds and took the median of five RSS readings a second apart.
3. For [production sizing](./system-requirements.md#choosing-ram), test searches during updates. When reindexing, budget for both collections on each node.
