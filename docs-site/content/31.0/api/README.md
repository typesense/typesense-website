---
title: "Typesense API Documentation v{{ $page.typesenseVersion }}"
description: "Typesense v31.0 API reference covers endpoints, parameters, release changes, and guidance for upgrading or downgrading Typesense Server."
sitemap:
  priority: 0.7
---

# Typesense API Reference for v{{ $page.typesenseVersion }}

This section of the documentation details all the API Endpoints available in Typesense and all the parameters you can use with them.

Use the links on the side navigation bar to get to the appropriate section you're looking for.

To learn how to install and run Typesense, see the [Guide section](https://typesense.org/docs/guide/) instead.

To provision and manage Typesense Cloud clusters programmatically, see the [Typesense Cloud Management API](../../cloud-management-api/v1/README.md).

<br/>

## What's new

This release contains new features, enhancements, performance improvements, bug fixes and important changes to schema updates and API key actions. It also includes security fixes, so we strongly recommend upgrading.

### New Features

- **Facets in Union Search**: You can now use `facet_by` in Union search, with facet counts merged across the searches. Searches that use `facet_by` must use the same faceting parameters. [(Docs)](https://typesense.org/docs/31.0/api/federated-multi-search.html#faceting-with-union)
- **Infix Filtering**: You can now filter on a substring of a string field with `field:*value*` in `filter_by`. The field needs the `infix: true` field property in the collection schema, and the value must be a single word. [(Docs)](https://typesense.org/docs/31.0/api/search.html#filter_by)
- **Filtering on Missing Values**: You can now filter for documents where an optional field is missing with `field:_missing`, or present with `field:!_missing`. The field needs the new `track_missing_values` field property in the collection schema. [(Docs)](https://typesense.org/docs/31.0/api/search.html#filter_by)
- **JOIN Access Control for API Keys**: You can now limit which collections and fields an API key can reach through JOINs, using the new `joins` property on the key. [(Docs)](https://typesense.org/docs/31.0/api/api-keys.html#restricting-joins)

### Enhancements

- Support for updating an API key with the new `PATCH /keys/:id` endpoint. [(Docs)](https://typesense.org/docs/31.0/api/api-keys.html#update-an-api-key)
- New `mode: sum` option for `_eval()` in `sort_by`, which adds up the scores of every matching expression. [(Docs)](https://typesense.org/docs/31.0/api/search.html#sorting-based-on-filter-score)
- Support for the `facet_return_parent` search parameter on JOIN reference fields. [(Docs)](https://typesense.org/docs/31.0/api/search.html#facet-referencing)
- Support for updating an alias that `async_reference` fields point to, with their references moved to the alias's new collection. [(Docs)](https://typesense.org/docs/31.0/api/joins.html#using-aliases-with-joins)
- New `nl_facet_fields`, `nl_max_facet_values` and related search parameters that control which facet values Natural Language Search sends to the model. [(Docs)](https://typesense.org/docs/31.0/api/natural-language-search.html#facet-values-used-to-generate-filters)
- New `max-query-len` server-side parameter that truncates search queries to a configurable number of characters. [(Docs)](https://typesense.org/docs/31.0/api/server-configuration.html#search-limits)
- New `write-priority-max-percentage` server-side parameter that sets the maximum share of time searches may wait behind pending document writes. [(Docs)](https://typesense.org/docs/31.0/api/server-configuration.html#resource-usage)
- New `max-limit-hits` and `max-multi-searches` server-side parameters that set the server's caps on `limit_hits` and on the number of searches in a `multi_search` request. [(Docs)](https://typesense.org/docs/31.0/api/server-configuration.html#search-limits)
- New `http-idle-timeout-ms` server-side parameter that sets how long an HTTP connection can stay idle before Typesense closes it. [(Docs)](https://typesense.org/docs/31.0/api/server-configuration.html#networking)
- New `shutdown-delay-seconds` server-side parameter that sets how long Typesense waits after a `SIGHUP` signal before it shuts down. [(Docs)](https://typesense.org/docs/31.0/api/server-configuration.html#networking)
- New log lines for API key creation and deletion, and the API key prefix in the access log. [(Docs)](https://typesense.org/docs/31.0/api/server-configuration.html#logging)
- New log lines with the build commit and with the first document that fails to index on startup.
- Improved responsiveness of `/metrics.json` and `/stats.json` under heavy search load.
- Improved performance and memory use of `group_by` queries, including with vector and hybrid search.
- Improved performance of `filter_by` with long value lists, many matching values or one highly selective side of `&&`.
- Improved performance of negated JOIN filters and `geopolygon` filters on large collections.
- Improved search performance on collections with large curation sets.
- Improved import performance on collections with many fields.
- Improved memory use of searches that fetch deep pages of results.
- Improved memory use on Linux when a vector index grows.
- Improved latency of calls to remote embedding models and LLMs.
- Support for X25519 and post-quantum X25519MLKEM768 key exchange over HTTPS, so most clients connect in one round trip instead of two.
- Support for the `ts/siglip-base-patch16-224` SigLIP model in image search. [(Docs)](https://typesense.org/docs/31.0/api/image-search.html#create-a-collection)

### Bug Fixes

- Fixed queries with several quoted phrases returning documents that match only some of them.
- Fixed a few ranking bugs with `prioritize_token_position`, multiple `_eval()` sort expressions or synonyms that share a long prefix.
- Fixed some Japanese queries not matching identical text in fields with `locale: ja`.
- Fixed string and numeric filters dropping or duplicating hits in some cases.
- Fixed hangs and wrong matches with some nested object filters, including on values an update removed.
- Fixed prefix filters matching too few documents in export and delete-by-filter requests.
- Fixed exports with `include_fields` or `exclude_fields` returning error lines for documents deleted during the export.
- Fixed searches with a scoped API key failing with `Collection not found` when the key's preset supplies the collection.
- Fixed searches failing on unknown JOIN reference fields in `query_by` or `group_by` when the `validate_field_names` search parameter is `false`.
- Fixed analytics events with missing or invalid fields not getting a response.
- Fixed missing groups, facets and counts for `group_by` with vector or hybrid search.
- Fixed Union search returning fewer hits than `found`, or a `found` that changes between pages.
- Fixed a few highlighting bugs with exact phrases and multibyte characters.
- Fixed crashes when a synonym set, curation set or collection `metadata` is changed during searches.
- Fixed a few bugs in curation rules with pinned hits, `filter_by` and stemmed fields.
- Fixed curation rules not matching the query in semantic search on auto-embedding fields.
- Fixed a few bugs in synonym and curation set updates, including `PUT` keeping old items that the new set leaves out.
- Fixed a few crashes, hangs and missing fields with nested JOINs, JOIN filters and JOIN facets.
- Fixed JOINs failing or document counts drifting after concurrent writes to related collections, or a restart during an import.
- Fixed JOINs on reference fields that point to a collection alias breaking after a restart, or when the alias is created later.
- Fixed follower nodes stalling while replaying writes to collections with `async_reference` fields.
- Fixed import lines that fail an `async_reference` update staying in the collection.
- Fixed a few bugs in conversational search with `multi_search`, Union search and grouped results.
- Fixed conversational search answers missing words, or hanging on errors, with some LLM providers.
- Fixed conversational search returning a cached answer when `use_cache` is set.
- Fixed Natural Language Search running the original query instead of the generated one.
- Fixed Natural Language Search failing with newer OpenAI models or crashing on some model responses.
- Fixed Natural Language Search models going missing after a restart or a snapshot restore.
- Fixed updates and upserts regenerating embeddings when the request already includes the vector.
- Fixed auto-embedding fields being dropped on restart while the remote model is unreachable.
- Fixed remote embedding queries using the wrong GCP region, or an old `api_key` after the model's `api_key` is updated.
- Fixed slow and inaccurate transcription of stereo recordings in voice queries.
- Fixed crashes during an import when a snapshot is taken or a collection with nested fields is read.
- Fixed gzip-compressed imports failing on ARM64.
- Fixed searches returning fewer hits than `found` while an import is running.
- Fixed deleted or updated documents still counting in `found` when searching fields with stemming or field-level `token_separators`.
- Fixed documents with a required `store: false` field, or updated stemming dictionary words, going missing after a restart.
- Fixed large deletes by filter bringing documents back after a restart.
- Fixed stale values left behind when a schema update drops or re-adds a field.
- Fixed a rejected schema change still being applied to the collection.
- Fixed a few crashes under concurrent search load.
- Fixed occasional crashes and index corruption when collections load in parallel at startup.
- Fixed the server crashing at startup under WSL, or hanging when the data directory or a collection fails to load.
- Fixed document writes stalling under sustained search load, during an on-disk compaction or behind a stalled import.
- Fixed writes staying rejected with `OUT_OF_MEMORY` after memory is freed.
- Fixed the `typesense_memory_resident_bytes` metric in `/metrics.json` reporting the wrong value.
- Fixed a node staying unhealthy after restoring a snapshot taken during writes.
- Fixed nodes failing to start or losing peers when peer hostnames don't resolve.
- Fixed writes sent to a follower being rejected by strict HTTP proxies such as Envoy.
- Fixed search analytics not counting searches served from the response cache or made through Union search.
- Fixed search analytics memory growing with the number of distinct users.

### Deprecations / behavior changes

- ⚠️ **Field type changes** in a schema update are now limited to `int32` to `int64` and `int32[]` to `int64[]`, except for `auto`, `string*` and dynamic fields. Any other type change returns `400`, and needs a reindex into a new collection. [(Docs)](https://typesense.org/docs/31.0/api/collections.html#modifying-an-existing-field)
- ⚠️ The **API key action** for `GET /operations/schema_changes` is now `operations/schema_changes:get`. Keys that grant `operations/schema_changes:list` need the new action. [(Docs)](https://typesense.org/docs/31.0/api/api-keys.html#operations)
- ⚠️ Typesense now verifies the **TLS certificates** of remote embedding endpoints, LLM endpoints and model downloads. Endpoints with a private CA need its bundle set in the new `http-client-ca-certificate` server-side parameter. [(Docs)](https://typesense.org/docs/31.0/api/server-configuration.html#ssl-https)
- With `facet_by=*`, facet values found in fewer than half of the matching documents are no longer returned. Setting the new `facet_min_occurrence_ratio` search parameter to `0` returns all of them. [(Docs)](https://typesense.org/docs/31.0/api/search.html#facet_min_occurrence_ratio)
- A `q` made only of punctuation or symbols now returns no results. Previously it matched every document. [(Docs)](https://typesense.org/docs/31.0/api/search.html#q)
- Creating a collection so that two collections reference each other now returns `400`, and an alias update that would do so is rejected. Previously the request succeeded and the reference field was left unindexed, as announced in [v30.0](https://typesense.org/docs/30.0/api/#deprecations-behavior-changes). [(Docs)](https://typesense.org/docs/31.0/api/joins.html#mutual-references)
- In Linux containers with a memory limit, Typesense now measures memory use against that limit. Low-memory write rejection and the `system_memory_*` values in `/metrics.json` now use that limit. [(Docs)](https://typesense.org/docs/31.0/api/server-configuration.html#resource-usage)
- New DEB and RPM installs run Typesense as a `typesense` system user. Existing installs will keep running as root. [(Docs)](https://typesense.org/docs/guide/install-typesense.html#deb-package-on-ubuntu-debian)
- Typesense now applies default limits to request body size, query length, `limit_hits`, the number of searches in a `multi_search` request and a few other request parameters. Search queries longer than 512 words are now truncated, and a `multi_search` request over its limit returns `400`. [(Docs)](https://typesense.org/docs/31.0/api/server-configuration.html#search-limits)
- A gzip-compressed write request now returns `422` when any one chunk of its body decompresses past 64 MiB. A request that hits this limit has to be sent uncompressed.
- A negated prefix filter now returns `400` when its prefix matches more words than the `max_filter_by_candidates` search parameter allows. [(Docs)](https://typesense.org/docs/31.0/api/search.html#max_filter_by_candidates)
- Popular queries rules with `filter_by` or `analytics_tag` in `meta_fields` now count a query separately for each `filter_by` and `analytics_tag` value, and store its `filter_by` value. Previously they were counted together. After upgrading, these queries will be counted in new documents in the destination collection, starting from zero. [(Docs)](https://typesense.org/docs/31.0/api/analytics-query-suggestions.html#search-analytics-with-meta-fields)
- Some malformed `filter_by` and `vector_query` values that were previously accepted now return `400`.
- API key restrictions are now enforced more strictly in a few cases. We recommend testing your scoped keys on staging before upgrading.

## Upgrading

Before upgrading your existing Typesense cluster to v{{ $page.typesenseVersion }}, please review the behavior
changes above to prepare your application for the upgrade.

We'd recommend testing on your development / staging environments before upgrading.

Follow this [upgrade guide](https://typesense.org/docs/guide/updating-typesense.html), depending on your mode of deployment.

:::warning ⚠️ Breaking Changes
Please review the documentation links provided above and make any required changes to your code base before upgrading to this version.
:::

## Downgrading

If you use synonyms, overrides (curation rules) or analytics rules in previous versions of Typesense, we will auto-migrate them to the new resources (Synonym Sets, Curation Sets and the new format for analytics rules) on upgrading. However, if you make any changes to these resources, and then downgrade later, those changes will not be ported back to the old version after downgrade.

Earlier versions ignore the new `joins` API key property, so a key that sets it will lose its JOIN restrictions after a downgrade. We recommend deleting those keys before downgrading.

Besides the above caveats, you can safely downgrade to any version above `v27`.


<RedirectOldLinks />
