---
description: "Typesense Cloud cluster management API endpoints provision, retrieve, list, update, and terminate clusters through a programmatic workflow."
---

# Cluster Management API

This section talks about how to use the [Typesense Cloud **Cluster Management API**](README.md).

If you're looking for the Typesense Server API docs, see <RouterLink :to="`/${$site.themeConfig.typesenseLatestVersion}/api/`">here</RouterLink>.

## Workflow

Here's a typical sequence of API Calls you'd perform when using this API:

1. [Create a new cluster](#create-new-cluster) (which is an asynchronous process: a free-tier cluster is usually ready within seconds and other configurations take 2 to 3 minutes).
2. Poll the [single cluster info endpoint](#get-single-cluster) to get the status of the cluster.
3. Once the cluster has `status: in_service`, save the `hostnames` field returned by the cluster info endpoint.
4. [Generate Typesense API keys](#generate-api-key) for the cluster and store these keys in a secrets store on your side.
5. Now, you can make <RouterLink :to="`/${$site.themeConfig.typesenseLatestVersion}/api/`">Typesense API calls</RouterLink> directly to your new cluster using the hostnames in Step 3 and API Keys in Step 4.
6. Once you're done with the cluster, you can terminate it using the [lifecycle](#terminate-cluster) endpoint.

The rest of this document will talk about the individual endpoints.

## Create new cluster

This endpoint lets you provision a new cluster under your Typesense Cloud account.

```shell
curl -X POST --location "https://cloud.typesense.org/api/v1/clusters" \
    -H "Content-Type: application/json" \
    -H "Accept: application/json" \
    -H "X-TYPESENSE-CLOUD-MANAGEMENT-API-KEY: YOUR-API-KEY" \
    -d '{
          "memory": "0.5_gb",
          "vcpu": "2_vcpus_1_hr_burst_per_day",
          "regions": ["oregon"]
        }'
```

**Response:**

```json
{
  "success": true,
  "cluster": {
    "id": "az9p28gwxfdsye40d",
    "name": null,
    "external_reference": null,
    "tags": {},
    "memory": "0.5_gb",
    "vcpu": "2_vcpus_1_hr_burst_per_day",
    "gpu": "no",
    "high_performance_disk": "no",
    "disk_gb_per_node": 8,
    "extra_disk_gb_per_node": 0,
    "typesense_server_version": "0.23.1",
    "typesense_server_version_end_of_support_at": null,
    "high_availability": "no",
    "high_availability_node_count": null,
    "search_delivery_network": "off",
    "load_balancing": "no",
    "regions": [
      "oregon"
    ],
    "region_node_counts": {
      "oregon": 1
    },
    "auto_upgrade_capacity": null,
    "usage": {
      "runtime_hours": 0,
      "used_bandwidth_kb": {
        "last_7_days": {}
      }
    },
    "provisioned_by": {
      "user_name": "API Key: YOUR-API-KEY*****",
      "user_type": "API Key"
    },
    "provisioned_at": 1663382519,
    "status": "provisioning"
  }
}
```

### Request Parameters

You can use any of the following parameters inside the payload of the above API call. The [Get cluster options](#get-cluster-options) endpoint also returns the values each one accepts, and which regions are available right now.

- [memory](#memory) <Badge type="warning" text="Required" vertical="top"/>
- [vcpu](#vcpu) <Badge type="warning" text="Required" vertical="top"/>
- [regions](#regions) <Badge type="warning" text="Required" vertical="top"/>
- [region_node_counts](#region-node-counts)
- [high_availability_node_count](#high-availability-node-count)
- [gpu](#gpu)
- [high_availability](#high-availability)
- [search_delivery_network](#search-delivery-network)
- [high_performance_disk](#high-performance-disk)
- [typesense_server_version](#typesense-server-version)
- [name](#name)
- [external_reference](#external-reference)
- [tags](#tags)
- [auto_upgrade_capacity](#auto-upgrade-capacity)

#### `memory`

How much [RAM](../../guide/system-requirements.md) this cluster should have. <Badge type="warning" text="Required" vertical="top"/>

You can use any of the following values:

| `memory` |
|----------|
| 0.5_gb   |
| 1_gb     |
| 2_gb     |
| 4_gb     |
| 8_gb     |
| 16_gb    |
| 32_gb    |
| 64_gb    |
| 96_gb    |
| 128_gb   |
| 192_gb   |
| 256_gb   |
| 384_gb   |
| 512_gb   |
| 768_gb   |
| 1024_gb  |

#### `vcpu`

How many [CPU](../../guide/system-requirements.md) cores this cluster should have. <Badge type="warning" text="Required" vertical="top"/>

Only certain CPU configurations are available with particular RAM configurations. The table below lists all available configurations:

| `memory` | `vcpu`                                                             |
|----------|--------------------------------------------------------------------|
| 0.5_gb   | 2_vcpus_1_hr_burst_per_day                                         |
| 1_gb     | 2_vcpus_2_hr_burst_per_day                                         |
| 2_gb     | 2_vcpus_4_hr_burst_per_day                                         |
| 4_gb     | 2_vcpus_4_hr_burst_per_day <br> 2_vcpus                            |
| 8_gb     | 2_vcpus_7_hr_burst_per_day <br> 2_vcpus <br> 4_vcpus               |
| 16_gb    | 2_vcpus <br> 4_vcpus_5_hr_burst_per_day <br> 4_vcpus <br> 8_vcpus  |
| 32_gb    | 4_vcpus <br> 8_vcpus_4_hr_burst_per_day <br> 8_vcpus <br> 16_vcpus |
| 64_gb    | 4_vcpus <br> 8_vcpus <br> 16_vcpus <br> 32_vcpus                   |
| 96_gb    | 12_vcpus <br> 24_vcpus <br> 48_vcpus                               |
| 128_gb   | 4_vcpus <br> 8_vcpus <br> 16_vcpus <br> 32_vcpus <br> 64_vcpus     |
| 192_gb   | 24_vcpus <br> 48_vcpus <br> 96_vcpus                               |
| 256_gb   | 8_vcpus <br> 16_vcpus <br> 32_vcpus <br> 64_vcpus <br> 128_vcpus   |
| 384_gb   | 48_vcpus <br> 96_vcpus <br> 192_vcpus                              |
| 512_gb   | 16_vcpus <br> 32_vcpus <br> 64_vcpus <br> 128_vcpus                |
| 768_gb   | 24_vcpus <br> 48_vcpus <br> 96_vcpus <br> 192_vcpus                |
| 1024_gb  | 32_vcpus <br> 64_vcpus <br> 128_vcpus                              |

You can also get this list from the [cluster options](#get-cluster-options) endpoint, under `vcpu_by_memory`.

#### `regions`

An array with one or more regions where the nodes should be geographically placed. <Badge type="warning" text="Required" vertical="top"/>

This field is required unless you provide [`region_node_counts`](#region-node-counts) instead.

- For a non-Search-Delivery-Network cluster, the array should have only one region.
- For a Search Delivery Network (SDN) cluster with the `3_regions` or `5_regions` option, the array should have 3 or 5 regions respectively, with one node placed in each region.

If you want to place more than one node in a region (for example, a highly available cluster with more than 3 nodes, or a [Multi-Nodes Per Region](#search-delivery-network) SDN cluster), use [`region_node_counts`](#region-node-counts) instead of `regions`. You can only specify one of `regions` or `region_node_counts`.

The table below lists all available regions:

| `regions`    |
|--------------|
| n_california |
| oregon       |
| n_virginia   |
| ohio         |
| canada       |
| sao_paulo    |
| ireland      |
| london       |
| paris        |
| zurich       |
| frankfurt    |
| stockholm    |
| milan        |
| spain        |
| cape_town    |
| bahrain      |
| uae          |
| mumbai       |
| hyderabad    |
| singapore    |
| jakarta      |
| seoul        |
| osaka        |
| tokyo        |
| melbourne    |
| sydney       |

#### `region_node_counts`

An object that maps region names to the number of nodes you want placed in each region. Use this instead of [`regions`](#regions) when you want to control how many nodes go into each region.

For example, to provision a Multi-Nodes Per Region SDN cluster with 2 nodes in Oregon and 1 node in Frankfurt:

```json
{
  "high_availability": "yes",
  "search_delivery_network": "multi_nodes_per_region",
  "region_node_counts": {
    "oregon": 2,
    "frankfurt": 1
  }
}
```

The region names are the same values listed in the [`regions`](#regions) table above, and each node count must be a positive integer.

The number of regions and nodes you can specify depends on the cluster's [`high_availability`](#high-availability) and [`search_delivery_network`](#search-delivery-network) options:

| Configuration                                          | Regions          | Nodes                              |
|--------------------------------------------------------|------------------|------------------------------------|
| Single region, High Availability off                   | Exactly 1 region | Exactly 1 node                     |
| Single region, High Availability on                    | Exactly 1 region | Between 3 and 7 nodes              |
| `search_delivery_network`: `3_regions`                 | Exactly 3 regions | 1 node per region                 |
| `search_delivery_network`: `5_regions`                 | Exactly 5 regions | 1 node per region                 |
| `search_delivery_network`: `multi_nodes_per_region`    | Between 2 and 7 regions | Between 3 and 7 nodes in total |

You can only specify one of `regions` or `region_node_counts`. To set the number of nodes for a single-region highly available cluster, use [`high_availability_node_count`](#high-availability-node-count) together with a single [`regions`](#regions) value instead.

#### `high_availability_node_count`

The number of nodes to provision for a single-region highly available cluster. This is a shorthand for specifying [`region_node_counts`](#region-node-counts) with a single region.

This option:

- Can only be used when [`high_availability`](#high-availability) is `yes`.
- Can only be used when [`search_delivery_network`](#search-delivery-network) is `off`.
- Requires exactly one region (specified via [`regions`](#regions)).
- Must be between 3 and 7.

For example, to provision a 5-node highly available cluster in Oregon:

```json
{
  "high_availability": "yes",
  "regions": ["oregon"],
  "high_availability_node_count": 5
}
```

You can only specify one of `high_availability_node_count` or [`region_node_counts`](#region-node-counts).

#### `gpu`

When set to `yes`, it enables the use of a GPU to accelerate embedding generation when using built-in ML models both during indexing and searching.

This option is only available with the following RAM / CPU configurations:

| `ram`  | `vcpu`   |
|--------|----------|
| 8_gb   | 4_vcpus  |
| 16_gb  | 4_vcpus  |
| 16_gb  | 8_vcpus  |
| 32_gb  | 8_vcpus  |
| 32_gb  | 16_vcpus |
| 64_gb  | 16_vcpus |
| 64_gb  | 32_vcpus |
| 128_gb | 32_vcpus |
| 128_gb | 64_vcpus |
| 192_gb | 48_vcpus |
| 256_gb | 64_vcpus |
| 384_gb | 96_vcpus |

Default: `no`

#### `high_availability`

When set to `yes`, at least 3 nodes are provisioned in 3 different data centers to form a highly available (HA) cluster and your data is automatically replicated between all nodes.

By default, an HA cluster has 3 nodes. To provision more than 3 nodes (up to 7) in a single region, use [`high_availability_node_count`](#high-availability-node-count).

Default: `no`

#### `search_delivery_network`

When not `off`, nodes are provisioned in different regions and the node that's closest to it's originating location serves the traffic.

Default: `off`

The table below lists all available options:

| `search_delivery_network` | Description                                                                                                                  |
|---------------------------|------------------------------------------------------------------------------------------------------------------------------|
| off                       | Search Delivery Network is disabled.                                                                                          |
| 3_regions                 | One node is placed in each of 3 regions.                                                                                      |
| 5_regions                 | One node is placed in each of 5 regions.                                                                                      |
| multi_nodes_per_region    | Place multiple nodes across 2 to 7 regions, with a custom number of nodes in each region (3 to 7 nodes in total).            |

When using `multi_nodes_per_region`, specify the number of nodes for each region using [`region_node_counts`](#region-node-counts).

**IMPORTANT:** Make sure you set `high_availability` to `yes` when you turn on Search Delivery Network.

#### `high_performance_disk`

When set to `yes`, the provisioned hard disk will be co-located on the same physical server that runs the node.

Default: `no`

**IMPORTANT:** This option is only available when:

- The cluster has High Availability turned on
- The cluster does not have a burst CPU type.

#### `typesense_server_version`

The Typesense Server version to use for this cluster.

Default: Latest GA release version.

#### `name`

A string to identify the cluster for your reference in the Typesense Cloud Web console.

Default: `null`

#### `external_reference`

Your own ID for the cluster, which also makes a create request safe to retry. Up to 128 characters.

Only one cluster in your account can have a given `external_reference`. So if a create request times out, you can retry it with the same `external_reference`. If a cluster in your account already has it, the API returns an HTTP `409` with that cluster in the response. (If your API key doesn't have the `clusters:read` permission, the response leaves out `cluster`, and the `message` still has the cluster's ID.) Here's an example:

```json
{
  "success": false,
  "error": "external_reference_in_use",
  "message": "Cluster az9p28gwxfdsye40d already has this external_reference.",
  "cluster": {
    "id": "az9p28gwxfdsye40d",
    "name": null,
    "external_reference": "env-1234",
    "tags": {},
    "memory": "0.5_gb",
    "vcpu": "2_vcpus_1_hr_burst_per_day",
    "gpu": "no",
    "high_performance_disk": "no",
    "disk_gb_per_node": 8,
    "extra_disk_gb_per_node": 0,
    "typesense_server_version": "0.23.1",
    "typesense_server_version_end_of_support_at": null,
    "high_availability": "no",
    "high_availability_node_count": null,
    "search_delivery_network": "off",
    "load_balancing": "no",
    "regions": [
      "oregon"
    ],
    "region_node_counts": {
      "oregon": 1
    },
    "auto_upgrade_capacity": null,
    "usage": {
      "runtime_hours": 0,
      "used_bandwidth_kb": {
        "last_7_days": {}
      }
    },
    "provisioned_by": {
      "user_name": "API Key: YOUR-API-KEY*****",
      "user_type": "API Key"
    },
    "provisioned_at": 1663382519,
    "status": "provisioning"
  }
}
```

The existing cluster could still be provisioning. So you want to check its `status` before you use it.

Once you terminate a cluster, its `external_reference` can be used for a new cluster. If the existing cluster never came up, set its `external_reference` to `null` with [Update cluster attributes](#update-cluster-attributes) to free it.

Default: `null`

#### `tags`

Your own key/value labels for the cluster, such as the client or team it belongs to. You can [list only the clusters that have a tag](#list-all-clusters), and add up [each cluster's costs](./cluster-usage-and-costs.md#list-costs-by-cluster) by tag.

Here's an example:

```json
{
  "tags": {
    "client": "acme",
    "env": "prod"
  }
}
```

A cluster can have up to 50 tags. Keys can be 1 to 128 characters long and values 0 to 256. Both are case-sensitive and can use letters, numbers, spaces and `+ - = . _ : / @`, but can't start or end with a space.

If a tag isn't valid, the API returns HTTP `400` with `"error": "invalid_tags"`.

A [clone](./cluster-cloning.md) or a cluster [restored from a backup](./cluster-backups.md#restore-a-backup) starts with the source cluster's tags.

Default: `{}`

#### `auto_upgrade_capacity`

When set to `true`, your cluster will be automatically upgraded when best-practice RAM/CPU thresholds are exceeded in a 12-hour rolling window.

Default: `false`

### Response Parameters

Most response parameters are similar to the request parameters above. 

We've documented response-specific parameters below:

#### `disk_gb_per_node`

The disk per node in GB: what the cluster's memory size includes, plus [`extra_disk_gb_per_node`](#extra-disk-gb-per-node).
It's `null` when the cluster uses High Performance Disk.

#### `extra_disk_gb_per_node`

The disk per node in GB beyond what the memory size includes, billed per GB per month on every node.
You can change it with [`new_disk_gb_per_node`](./cluster-configuration-changes.md#new-disk-gb-per-node) in a configuration change.

#### `typesense_server_version_end_of_support_at`

The Unix timestamp (00:00 UTC) of the day Typesense stops supporting the cluster's Typesense Server version, or `null` if no date is set.
We only set one when a version has a security issue, see [Version Support Policy](../../guide/updating-typesense.md#version-support-policy).
To upgrade, use [`new_typesense_server_version`](./cluster-configuration-changes.md#new-typesense-server-version) in a configuration change.

#### `regions` (response)

In the response, `regions` is a flat list with one entry per node. For example, a 3-node cluster in Oregon returns `["oregon", "oregon", "oregon"]`.

During a topology change, this list reflects the nodes that are currently live, which can differ from the target topology reported in [`region_node_counts`](#region-node-counts-response).

#### `region_node_counts` (response)

An object that maps each region to the number of nodes configured for that region, for example `{ "oregon": 2, "frankfurt": 1 }`. This reflects the cluster's target topology.

#### `high_availability_node_count` (response)

The number of nodes for a single-region highly available cluster. This is `null` when High Availability is off, or when Search Delivery Network is enabled. In those cases, refer to [`region_node_counts`](#region-node-counts-response) for the number of nodes per region.

#### `cpu_burst`

This is only set for clusters on a burst vCPU option (for example `2_vcpus_4_hr_burst_per_day`).

| `cpu_burst`  | Description                                                                    |
|--------------|--------------------------------------------------------------------------------|
| `ok`         | The cluster has burst CPU left                                                 |
| `low`        | The cluster is about to run out of burst CPU                                   |
| `throttled`  | The cluster has run out of burst CPU, and its CPU is throttled until usage drops |
| `null`       | Not a burst vCPU option, or too early to tell. The status updates about every 30 minutes |

#### `write_backlog`

This is `null` unless the cluster's write queue has grown past what the cluster can keep up with, because of the way data is being written to it.
While it's set, writes are rejected with a `503` until the queue drains.
We also email the account's cluster alert recipients when this happens.

Here's an example:

```json
"write_backlog": {
  "kind": "single_document_writes",
  "since": 1761600000
}
```

| Field   | Description |
|---------|-------------|
| `kind`  | `single_document_writes`: a high rate of single-document writes instead of batched <RouterLink :to="`/${$site.themeConfig.typesenseLatestVersion}/api/documents.html#index-multiple-documents`">imports</RouterLink>. `import_call_flood`: import calls arriving faster than the cluster can index them, with too few documents per call or too many calls in parallel. |
| `since` | Unix timestamp, in seconds, of when the condition was first detected. |

#### `search_delivery_recommendation`

This field recommends a [Search Delivery Network](../../guide/typesense-cloud/search-delivery-network.md) change that would make searches faster for the cluster's users, based on where its searches came from in the last 7 days.
It updates weekly, and it's `null` when there's nothing to recommend.
It's included only when your key has the `metrics:read` capability.

Here's an example:

```json
"search_delivery_recommendation": {
  "kind": "far_users",
  "measured_from": 1794700800,
  "measured_to": 1795305600,
  "other_continent_search_share": 0.56,
  "top_country": {
    "code": "AR",
    "search_share": 0.54
  },
  "suggested_continent": "SA",
  "round_trip_saving_ms": 40,
  "farthest_region": null
}
```

| Field | Description |
|-------|-------------|
| `kind` | `far_users`: Search Delivery Network is off, and many searches come from continents other than the cluster's. `clients_rotating_regions`: Search Delivery Network is on, but your client isn't sending searches to the region nearest each user. You want to use the Nearest Node hostname, as described in [client configuration](../../guide/typesense-cloud/search-delivery-network.md#client-configuration). |
| `measured_from`, `measured_to` | Unix timestamps, in seconds, of the period the numbers cover. |
| `other_continent_search_share` | The share of searches, from 0 to 1, from continents other than the cluster's. It's `null` for `clients_rotating_regions`. |
| `top_country` | The country with the most searches: its ISO 3166-1 alpha-2 `code` and its `search_share`. For `far_users`, only countries on other continents count. |
| `suggested_continent` | The two-letter code of the continent where adding a region would help most, for example `SA` for South America, or `null`. |
| `round_trip_saving_ms` | The minimum number of milliseconds a region nearer to these users would save on an average search. It's `null` for `clients_rotating_regions`. |
| `farthest_region` | For `clients_rotating_regions`, the cluster region farthest from the users whose searches it served (`region`), and its share of searches (`search_share`). Otherwise it's `null`. |

#### `status`

The state of the cluster. 

It can have the following values:

| `status`         | Description                                 |
|------------------|---------------------------------------------|
| `provisioning`   | The cluster's nodes are being provisioned   |
| `initializing`   | Typesense cluster is being setup            |
| `in_service`     | Cluster is ready for use                    |
| `deprovisioning` | Cluster is being deprovisioned              |
| `suspended`      | Cluster was suspended due to billing issues |
| `terminated`     | Cluster was terminated                      |

#### `incoming_copy`

This is set while a [backup restore](./cluster-backups.md#restore-a-backup) or a [clone](./cluster-cloning.md) is still copying data into a new cluster, and `null` otherwise.
The cluster stays `provisioning` or `initializing` until the copy is done. That usually takes a few minutes, and can take several hours for a large amount of data.

| `incoming_copy`  | Description                                             |
|------------------|---------------------------------------------------------|
| `backup_restore` | A backup is being restored into the cluster             |
| `clone`          | Another cluster's data is being copied into the cluster |
| `null`           | No data is being copied into the cluster                |

## Get cluster options

This endpoint lists the values you can use when [creating a cluster](#create-new-cluster), and which regions are available right now.

```shell
curl -X GET --location "https://cloud.typesense.org/api/v1/cluster-options" \
    -H "Accept: application/json" \
    -H "X-TYPESENSE-CLOUD-MANAGEMENT-API-KEY: YOUR-API-KEY"
```

**Response:**

```json
{
  "regions": [
    {"name": "oregon", "available": true},
    {"name": "n_virginia", "available": true},
    {"name": "frankfurt", "available": true},
    {"name": "bahrain", "available": false}
  ],
  "memory": ["0.5_gb", "1_gb", "2_gb", "4_gb", "8_gb", "16_gb", "32_gb", "64_gb", "96_gb", "128_gb", "192_gb", "256_gb", "384_gb", "512_gb", "768_gb", "1024_gb"],
  "vcpu_by_memory": {
    "0.5_gb": ["2_vcpus_1_hr_burst_per_day"],
    "4_gb": ["2_vcpus_4_hr_burst_per_day", "2_vcpus"]
  },
  "gpu": ["yes", "no"],
  "high_performance_disk": ["yes", "no"],
  "high_availability": ["yes", "no"],
  "search_delivery_network": ["off", "3_regions", "5_regions", "multi_nodes_per_region"],
  "free_tier": {
    "memory": "0.5_gb",
    "vcpu": "2_vcpus_1_hr_burst_per_day"
  },
  "typesense_server_versions": [
    {"version": "30.2", "ga_release": true, "end_of_support_at": null},
    {"version": "29.1", "ga_release": true, "end_of_support_at": null},
    {"version": "31.0.rc25", "ga_release": false, "end_of_support_at": null}
  ]
}
```

The response above is shortened. The actual response lists every region, every memory option and every version.

- `regions[].name` is the value to use for `regions` in [Create new cluster](#create-new-cluster). A region with `"available": false` can't be used right now.
- `vcpu_by_memory` shows which `vcpu` values go with each `memory` value. For example, `2_vcpus` is available with `4_gb` but not with `0.5_gb`.
- `free_tier` is the configuration you can create without adding a payment method.
- `typesense_server_versions` lists the values you can use for [`typesense_server_version`](#typesense-server-version). GA releases come first, and `ga_release` is `false` for a release candidate. `end_of_support_at` is the Unix timestamp (00:00 UTC) of the day Typesense stops supporting that version, or `null` if no date is set. A date applies to one version only, so 29.0 can have one while 29.1 has none. For a cluster you already have, read [`typesense_server_version_end_of_support_at`](#typesense-server-version-end-of-support-at) on the cluster instead.

### Check which memory options fit an existing cluster

Before you change an existing cluster's memory with a [configuration change](./cluster-configuration-changes.md#schedule-a-configuration-change), you want to pass its id as `cluster_id` to this endpoint.
The response then also tells you how much memory, CPU and disk the cluster used in the last 7 days and which memory options can hold its data.

```shell
curl -X GET --location "https://cloud.typesense.org/api/v1/cluster-options?cluster_id=<ClusterID>" \
    -H "Accept: application/json" \
    -H "X-TYPESENSE-CLOUD-MANAGEMENT-API-KEY: YOUR-API-KEY"
```

The response has the fields above, plus these:

```json
{
  "usage_last_7_days": {
    "peak_memory_used_gb": 3.1,
    "latest_memory_used_gb": 2.8,
    "peak_cpu_percentage": 38.0,
    "vcpus": 4,
    "peak_disk_used_gb": 9.4,
    "window_started_at": "2026-10-06T04:00:00Z"
  },
  "memory_fit": {
    "2_gb": {"fits_current_data": false, "fits_peak_last_7_days": false, "room_to_load_data": false, "spare_gb": -0.8},
    "4_gb": {"fits_current_data": true, "fits_peak_last_7_days": true, "room_to_load_data": true, "spare_gb": 1.2},
    "8_gb": {"fits_current_data": true, "fits_peak_last_7_days": true, "room_to_load_data": true, "spare_gb": 5.2}
  },
  "disk_fit": {
    "2_gb": {"disk_gb": 10, "fits_peak_last_7_days": false},
    "4_gb": {"disk_gb": 20, "fits_peak_last_7_days": true}
  },
  "usage_last_7_days_unavailable_reason": null
}
```


- `usage_last_7_days.peak_memory_used_gb` is the peak RAM plus swap used on any node, in GB, rounded up to 0.1.
- `usage_last_7_days.latest_memory_used_gb` is the RAM plus swap used on any node in the latest complete hour and the current one, in GB, rounded up to 0.1. It's `null` when those hours have no metrics.
- `usage_last_7_days.peak_cpu_percentage` is the CPU use in the busiest hour (95th percentile) on any node, as a percentage of the cluster's current vCPUs. It's `null` until the window has a full hour in it.
- `usage_last_7_days.vcpus` is the cluster's current number of vCPUs per node.
- `usage_last_7_days.peak_disk_used_gb` is the peak disk used on any node, in GB, rounded up to 0.1. It's `null` when the window has no disk metrics.
- `usage_last_7_days.window_started_at` is where the window starts: 7 days ago, or the first full hour after the cluster's last memory or vCPU change if that's more recent.
- `memory_fit` has an entry for every memory option:
  - `fits_current_data` is `true` when the option is larger than `latest_memory_used_gb` (or `peak_memory_used_gb` when that's `null`). A configuration change to a memory option that doesn't fit is rejected when the change starts.
  - `fits_peak_last_7_days` is `true` when the option is larger than `peak_memory_used_gb`.
  - `room_to_load_data` is `true` when `fits_current_data` is `true` and the data takes up at most 85% of the RAM a node of that size can use, which is a little less than the size itself. A configuration change will start new nodes that load the data from scratch, and loading needs extra RAM. A `false` value doesn't block the change, but a new node may run out of RAM while loading and the change may not complete. For `0.5_gb` and `1_gb` it's the same as `fits_current_data`.
  - `spare_gb` is what would be left over at `latest_memory_used_gb` against the option's full size, rounded down to 0.1. It's negative when the data doesn't fit.
- `disk_fit` has an entry for each memory option available with the cluster's current configuration. It's `null` when the cluster uses high performance disk or when `peak_disk_used_gb` is `null`.
  - `disk_gb` is the disk each node gets with that memory option.
  - `fits_peak_last_7_days` is `true` when that disk can hold `peak_disk_used_gb` without triggering a low disk alert. A configuration change isn't refused because of it.
- `usage_last_7_days_unavailable_reason` is `null`, `no_metrics` (the cluster reported no metrics in the last 7 days) or `metrics_unavailable` (metrics couldn't be read right now, so you want to retry). When it isn't `null`, `usage_last_7_days`, `memory_fit` and `disk_fit` are all `null`.

## Generate API key

This endpoint can be used to generate <RouterLink :to="`/${$site.themeConfig.typesenseLatestVersion}/api/`">Typesense Server API</RouterLink> Keys for your cluster.

You can only generate API keys for a cluster, once its status changes to `in_service`.
A free-tier cluster is usually `in_service` within seconds.
Other configurations take 2 to 3 minutes to go from `provisioning` to `in_service`.
So you want to poll [Get single cluster](#get-single-cluster) about every 60 seconds until then.

```shell
curl -X POST --location "https://cloud.typesense.org/api/v1/clusters/<ClusterID>/api-keys" \
    -H "Accept: application/json" \
    -H "X-TYPESENSE-CLOUD-MANAGEMENT-API-KEY: YOUR-API-KEY"
```

**Response:**

```json
{
  "success": true,
  "api_keys": {
    "admin_key": "cBKqFPEcGRAS7RIKi3h3FuJbj4Q9Rprk",
    "search_only_key": "y7CFw2zEgu09FFhoDgLzC99j0RwKi0kL",
    "admin_key_id": 4,
    "search_only_key_id": 5
  }
}
```

You can use the two ids to [revoke these keys](./cluster-api-keys.md#revoke-an-api-key) later.

This API endpoint is the equivalent of clicking on the "Generate API Keys" button in the Cluster Dashboard on Typesense Cloud Web console.

The [Cluster API Keys](./cluster-api-keys.md) endpoints also let you [list the keys on a cluster](./cluster-api-keys.md#list-all-api-keys) or [create a key that's limited to certain actions or collections](./cluster-api-keys.md#create-an-api-key-with-a-given-scope). That page also covers when to use which way of creating keys.

## Get single cluster

This endpoint can be used to get information about a single cluster.

```shell
curl -X GET --location "https://cloud.typesense.org/api/v1/clusters/<ClusterID>" \
    -H "Accept: application/json" \
    -H "X-TYPESENSE-CLOUD-MANAGEMENT-API-KEY: YOUR-API-KEY"
```

**Response:**

```json
{
  "id": "nuj9s7k6vplrg15yp",
  "name": null,
  "external_reference": null,
  "tags": {
    "client": "acme",
    "env": "prod"
  },
  "memory": "0.5_gb",
  "vcpu": "2_vcpus_1_hr_burst_per_day",
  "gpu": "no",
  "high_performance_disk": "no",
  "disk_gb_per_node": 24,
  "extra_disk_gb_per_node": 16,
  "typesense_server_version": "0.23.1",
  "typesense_server_version_end_of_support_at": null,
  "high_availability": "yes",
  "high_availability_node_count": 3,
  "search_delivery_network": "off",
  "load_balancing": "yes",
  "regions": [
    "mumbai",
    "mumbai",
    "mumbai"
  ],
  "region_node_counts": {
    "mumbai": 3
  },
  "auto_upgrade_capacity": null,
  "cpu_burst": null,
  "write_backlog": null,
  "search_delivery_recommendation": null,
  "hostnames": {
    "load_balanced": "nuj9s7k6vplrg15yp.a1.typesense.net",
    "nodes": [
      "nuj9s7k6vplrg15yp-1.a1.typesense.net",
      "nuj9s7k6vplrg15yp-2.a1.typesense.net",
      "nuj9s7k6vplrg15yp-3.a1.typesense.net"
    ]
  },
  "usage": {
    "runtime_hours": 1,
    "used_bandwidth_kb": {
      "last_7_days": {}
    }
  },
  "provisioned_by": {
    "user_name": "API Key: sc4DyvAzf*****",
    "user_type": "API Key"
  },
  "provisioned_at": 1663616196,
  "status": "in_service"
}
```

## List all clusters

This endpoint can be used to list all clusters under this account.
Clusters terminated more than a week ago only show up here while their [backups](./cluster-backups.md#backups-and-terminated-clusters) are still kept, and only for a key with `backups:read`.

```shell
curl -X GET --location "https://cloud.typesense.org/api/v1/clusters" \
    -H "Accept: application/json" \
    -H "X-TYPESENSE-CLOUD-MANAGEMENT-API-KEY: YOUR-API-KEY"
```

**Response:**

```json
{
  "page": 1,
  "per_page": 1,
  "total": 2,
  "clusters": [
    {
      "id": "az9p28gwxfdsye40d",
      "name": null,
      "external_reference": null,
      "tags": {},
      "memory": "0.5_gb",
      "vcpu": "2_vcpus_1_hr_burst_per_day",
      "gpu": "no",
      "high_performance_disk": "no",
      "disk_gb_per_node": 8,
      "extra_disk_gb_per_node": 0,
      "typesense_server_version": "0.23.1",
      "typesense_server_version_end_of_support_at": null,
      "high_availability": "no",
      "high_availability_node_count": null,
      "search_delivery_network": "off",
      "load_balancing": "no",
      "regions": [
        "oregon"
      ],
      "region_node_counts": {
        "oregon": 1
      },
      "auto_upgrade_capacity": false,
      "usage": {
        "runtime_hours": 5643,
        "used_bandwidth_kb": {
          "last_7_days": {}
        }
      },
      "provisioned_by": {
        "user_name": "John Doe",
        "user_type": "User"
      },
      "provisioned_at": 1663382520,
      "status": "initializing"
    }
  ]
}
```

### Request Parameters

| Parameter  | Required | Description |
|------------|----------|-------------|
| `per_page` | Optional | The number of results per page. Default: `10` |
| `page`     | Optional | Page number to fetch. Default: `1` |
| `external_reference` | Optional | Only return clusters with this [`external_reference`](#external-reference), including terminated ones that had it. |
| `tags[<key>]` | Optional | Only return clusters where the [tag](#tags) `<key>` has exactly this value (case-sensitive). Pass more than one to return only clusters that have all of them, for example `tags[client]=acme&tags[env]=prod`. |

## Update cluster attributes

This endpoint can be used to update select cluster attributes.

```shell
curl -X PATCH --location "https://cloud.typesense.org/api/v1/clusters/<ClusterID>" \
    -H "Content-Type: application/json" \
    -H "Accept: application/json" \
    -H "X-TYPESENSE-CLOUD-MANAGEMENT-API-KEY: YOUR-API-KEY" \
    -d '{
          "auto_upgrade_capacity": true,
          "name": "New Name"
        }'
```

### Request Parameters

| Parameter               | Required | Description |
|-------------------------|----------|-------------|
| `auto_upgrade_capacity` | Optional | See [`auto_upgrade_capacity`](#auto-upgrade-capacity). |
| `name`                  | Optional | See [`name`](#name). |
| `external_reference`    | Optional | See [`external_reference`](#external-reference). Set it to `null` to clear it. |
| `tags`                  | Optional | See [`tags`](#tags) and [Update tags](#update-tags). |

**Response:**

```json
{
  "success": true,
  "cluster": {
    "id": "az9p28gwxfdsye40d",
    "name": "New Name",
    "external_reference": null,
    "tags": {},
    "memory": "0.5_gb",
    "vcpu": "2_vcpus_1_hr_burst_per_day",
    "gpu": "no",
    "high_performance_disk": "no",
    "disk_gb_per_node": 8,
    "extra_disk_gb_per_node": 0,
    "typesense_server_version": "0.23.1",
    "typesense_server_version_end_of_support_at": null,
    "high_availability": "no",
    "high_availability_node_count": null,
    "search_delivery_network": "off",
    "load_balancing": "no",
    "regions": ["oregon"],
    "region_node_counts": {
      "oregon": 1
    },
    "auto_upgrade_capacity": true,
    "usage": {
      "runtime_hours": 5643,
      "used_bandwidth_kb": {
        "last_7_days": {}
      }
    },
    "provisioned_by": {
      "user_name": "John Doe",
      "user_type": "User"
    },
    "provisioned_at": 1663382520,
    "status": "in_service"
  }
}
```

### Update tags

Only the tags you send change: a key with a value adds or changes that tag, and a key set to `null` removes it.

Here's an example that changes `env` to `prod` and removes `team`:

```json
{
  "tags": {
    "env": "prod",
    "team": null
  }
}
```

To remove every tag, send `"tags": null`.

The [limits](#tags) apply to the tags after the update, so adding a tag to a cluster that already has 50 returns HTTP `400` with `"error": "invalid_tags"` and changes nothing in the request.

## Terminate cluster

This endpoint terminates a running cluster. 

:::warning
This action can't be undone. Once a cluster is terminated, all data in it is destroyed permanently as a security and privacy measure.
:::

```shell
curl -X POST --location "https://cloud.typesense.org/api/v1/clusters/<ClusterID>/lifecycle" \
    -H "Content-Type: application/json" \
    -H "Accept: application/json" \
    -H "X-TYPESENSE-CLOUD-MANAGEMENT-API-KEY: YOUR-API-KEY" \
    -d '{
          "lifecycle_action": "terminate"
        }'
```

**Response:**

```json
{
  "success": true,
  "message": "Cluster termination has been initiated"
}
```

### Request Parameters

| Parameter          | Required | Description |
|--------------------|----------|-------------|
| `lifecycle_action` | Required | Must be `terminate`. |
| `delete_backups`   | Optional | When `true`, the cluster's kept [backups](./cluster-backups.md) are deleted along with it. When `false`, they're kept until they expire. Default: `false` |
| `final_backup`     | Optional | When `true`, a backup of the cluster is taken before it's torn down and kept until you delete it. See [Final backup on terminate](./cluster-backups.md#final-backup-on-terminate). Default: `false` |

### Error Responses

With `"final_backup": true`, the API returns HTTP `402` when the account has neither a payment method nor prepaid credits.
It returns HTTP `409` when a backup or another operation is running on the cluster, or when the cluster isn't In Service.
The cluster isn't terminated in either case.

:::warning
You're billed for the storage of kept backups until they expire, and for a final backup until you delete it.
:::

## Permissions

To [create a cluster](#create-new-cluster), you need a key with the `clusters:create` capability.
To [get cluster options](#get-cluster-options), [get a cluster](#get-single-cluster) or [list clusters](#list-all-clusters), you need `clusters:read`. [Checking which memory options fit an existing cluster](#check-which-memory-options-fit-an-existing-cluster) also needs `metrics:read`.
To [generate API keys](#generate-api-key), you need `cluster_credentials:issue`.
To [update cluster attributes](#update-cluster-attributes), you need `clusters:configure`.
To [terminate a cluster](#terminate-cluster), you need `clusters:terminate`.
See [capabilities](./authentication.md#capabilities).
