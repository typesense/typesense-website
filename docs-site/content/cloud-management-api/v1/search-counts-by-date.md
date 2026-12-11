---
description: "Turn a cluster's search analytics by date on or off through the Typesense Cloud Cluster Management API."
---

# Search Analytics By Date API

Search analytics by date lets the Search Analytics page in the Typesense Cloud dashboard, and [search insights for a date range](./search-insights.md#search-insights-for-a-date-range), show the searches for the days you pick.
They're on by default.

While they're on, we keep our own <RouterLink :to="`/${$site.themeConfig.typesenseLatestVersion}/api/analytics-query-suggestions.html`">analytics rule</RouterLink> beside each `popular_queries` or `nohits_queries` rule that records searches.
Each one is named `typesense_cloud_daily_<rule name>` and writes to a collection of the same name.
We read and reset its counts every night, and we recreate it if it's missing.

You can also turn them on or off in the Typesense Cloud dashboard, under Search Analytics > Rules.

## Get search analytics by date

Here's how to check whether search analytics by date is on for a cluster:

```shell
curl -X GET --location "https://cloud.typesense.org/api/v1/clusters/<ClusterId>/search-counts-by-date-settings" \
    -H "Accept: application/json" \
    -H "X-TYPESENSE-CLOUD-MANAGEMENT-API-KEY: YOUR-API-KEY"
```

**Response:**

```json
{
  "enabled": true
}
```

| Field     | Description                                                       |
|-----------|-------------------------------------------------------------------|
| `enabled` | `true` when search analytics by date is on, so new days are recorded each night. |

## Turn search analytics by date on or off

Here's how to turn them off:

```shell
curl -X PUT --location "https://cloud.typesense.org/api/v1/clusters/<ClusterId>/search-counts-by-date-settings" \
    -H "Content-Type: application/json" \
    -H "Accept: application/json" \
    -H "X-TYPESENSE-CLOUD-MANAGEMENT-API-KEY: YOUR-API-KEY" \
    -d '{
          "enabled": false
        }'
```

| Parameter | Required | Description                                    |
|-----------|----------|------------------------------------------------|
| `enabled` | Required | `true` to turn search analytics by date on, `false` to turn it off. |

**Response:**

```json
{
  "enabled": false
}
```

When you turn them off, we remove our `typesense_cloud_daily_` rules and their collections on Typesense Server `v30` or later, and stop creating them.
On `v29`, they stay until the cluster runs `v30` or later, because removing one there stops every rule on that collection from counting. We no longer record their counts though.

The days already recorded stay readable.
When you turn them back on, the rules come back at the next nightly run, and new days are counted from the night after that.

### Error Responses

- HTTP `400` when `enabled` is missing or isn't `true` or `false`.
- HTTP `404` when the cluster doesn't exist on your account.

## Permissions

To [get](#get-search-counts-by-date) or [change](#turn-search-counts-by-date-on-or-off) this setting, you need a key with the `cluster_parameters:manage` capability.
See [capabilities](./authentication.md#capabilities).
