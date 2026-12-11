---
description: "Restrict which IP addresses can reach a Typesense Cloud cluster, through the Cluster Management API."
---

# IP Allowlist API

A cluster's IP allowlist limits which IPv4 addresses and CIDR ranges can reach the cluster's hostnames, for example your application servers or your CDN's egress ranges.
Requests from any other address are refused at the network level, before they reach Typesense.
The allowlist doesn't apply to the Typesense Cloud dashboard, so you can always change the list from there.

## Get allowlist

Here's how to read a cluster's allowlist:

```shell
curl -X GET --location "https://cloud.typesense.org/api/v1/clusters/<ClusterId>/ip-allowlist" \
    -H "Accept: application/json" \
    -H "X-TYPESENSE-CLOUD-MANAGEMENT-API-KEY: YOUR-API-KEY"
```

**Response:**

```json
{
  "enabled": true,
  "change_in_progress": false,
  "last_change_failed": false,
  "entries": [
    {
      "cidr": "203.0.113.7/32",
      "description": "Office",
      "created_at": 1760054400
    },
    {
      "cidr": "198.51.100.0/24",
      "description": "Production servers",
      "created_at": 1760054400
    }
  ]
}
```

| Field                | Description                                                                                                                     |
|----------------------|---------------------------------------------------------------------------------------------------------------------------------|
| `enabled`            | The saved state: `true` when at least one entry is listed, `false` when the list is empty and every address can reach the cluster. |
| `change_in_progress` | `true` while the last change is still being applied to the cluster. This takes about a minute.                                 |
| `last_change_failed` | `true` when the last change couldn't be applied, so the saved list may not be in effect. Sending the list again retries it. |
| `entries`            | The listed addresses. `cidr` is normalized (a single address ends in `/32`). `created_at` is a Unix timestamp in seconds.     |

## Replace allowlist

This endpoint replaces the whole list, so send every address you want to allow, every time.
The list is saved even when it blocks addresses your applications are using.
So you want to [check it](#check-allowlist) first.

Here's how to set the list to two entries:

```shell
curl -X PUT --location "https://cloud.typesense.org/api/v1/clusters/<ClusterId>/ip-allowlist" \
    -H "Content-Type: application/json" \
    -H "Accept: application/json" \
    -H "X-TYPESENSE-CLOUD-MANAGEMENT-API-KEY: YOUR-API-KEY" \
    -d '{
          "entries": [
            { "cidr": "203.0.113.7", "description": "Office" },
            { "cidr": "198.51.100.0/24", "description": "Production servers" }
          ]
        }'
```

### Request Parameters

| Parameter               | Required | Description                                                                                                                                                                |
|-------------------------|----------|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| `entries`               | Required | Array of up to 25 entries. An empty array removes the allowlist.                                                                                                           |
| `entries[].cidr`        | Required | An IPv4 address (`203.0.113.7`) or CIDR range (`203.0.113.0/24`). IPv6 addresses aren't supported.                         |
| `entries[].description` | Optional | A label for the entry.                                                     |

**Response:**

You'll get back the list as saved, with `change_in_progress` set to `true` while the cluster is being updated.
The response also has `warnings` about the new list:

```json
{
  "enabled": true,
  "change_in_progress": true,
  "last_change_failed": false,
  "entries": [
    {
      "cidr": "203.0.113.7/32",
      "description": "Office",
      "created_at": 1760054400
    },
    {
      "cidr": "198.51.100.0/24",
      "description": "Production servers",
      "created_at": 1760054400
    }
  ],
  "warnings": [
    {
      "code": "blocks_recent_clients",
      "message": "2 addresses are not on your IP allowlist. They sent 1,840 requests to this cluster in the last 24 hours. So requests from them will be blocked about a minute after this list is saved.",
      "window": "24h",
      "blocked_address_count": 2,
      "blocked_requests": 1840,
      "blocked_addresses": [
        { "client_ip": "192.0.2.15", "requests": 1500 },
        { "client_ip": "192.0.2.80", "requests": 340 }
      ]
    }
  ]
}
```

### Response Parameters

#### `warnings`

Each warning has a `code` and a human-readable `message`.
`warnings` is an empty array when there's nothing to warn about.

| `code`                     | Description                                                                                                                                                       |
|----------------------------|-------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| `blocks_recent_clients`    | The new list blocks addresses that sent API requests to the cluster in the last 24 hours and that the list you're replacing allows. So their requests will be refused once the change applies. |
| `allows_every_address`     | An entry ends in `/0`, such as `0.0.0.0/0`, which allows every address. So the list doesn't block anyone.                                                         |
| `recent_clients_unchecked` | We couldn't check the new list against the cluster's recent requests, so it may block addresses your applications use.                           |

A `blocks_recent_clients` warning also has these fields:

| Field                   | Description                                                                                                                                                     |
|-------------------------|-----------------------------------------------------------------------------------------------------------------------------------------------------------------|
| `window`                | The period the requests were counted over: `24h`.                                                                                                               |
| `blocked_address_count` | How many addresses the new list blocks.                                                                                                                         |
| `blocked_requests`      | The number of requests those addresses sent to the cluster in the last 24 hours.                                                                                |
| `blocked_addresses`     | Up to 5 of those addresses, busiest first, each with its `client_ip` and its `requests`. It's included only when your key has the `metrics:read` capability. |

:::tip
To undo a save that blocked addresses you still need, wait for `change_in_progress` to turn `false`, then send the previous list.
The addresses stay blocked until that change applies.
:::

### Error Responses

- HTTP `422` when an entry isn't valid, with a message naming it. The existing list stays as it was.
- HTTP `409` when an earlier change is still being applied, or the cluster isn't in service yet. So you want to wait for `change_in_progress` to turn `false` and send the request again.

:::tip
A [cloned cluster](./cluster-cloning.md#start-a-cloning-operation) keeps the source cluster's allowlist.
:::

## Check allowlist

This endpoint shows which addresses a new list would block, without saving it.
The request body is the same as for [Replace allowlist](#request-parameters).

Here's how to check the two entries from that example:

```shell
curl -X POST --location "https://cloud.typesense.org/api/v1/clusters/<ClusterId>/ip-allowlist/check" \
    -H "Content-Type: application/json" \
    -H "Accept: application/json" \
    -H "X-TYPESENSE-CLOUD-MANAGEMENT-API-KEY: YOUR-API-KEY" \
    -d '{
          "entries": [
            { "cidr": "203.0.113.7", "description": "Office" },
            { "cidr": "198.51.100.0/24", "description": "Production servers" }
          ]
        }'
```

**Response:**

```json
{
  "warnings": [
    {
      "code": "blocks_recent_clients",
      "message": "2 addresses are not on your IP allowlist. They sent 1,840 requests to this cluster in the last 24 hours. So requests from them will be blocked about a minute after this list is saved.",
      "window": "24h",
      "blocked_address_count": 2,
      "blocked_requests": 1840,
      "blocked_addresses": [
        { "client_ip": "192.0.2.15", "requests": 1500 },
        { "client_ip": "192.0.2.80", "requests": 340 }
      ]
    }
  ]
}
```

These are the same [`warnings`](#warnings) that Replace allowlist returns.

### Error Responses

- HTTP `422` when an entry isn't valid, with a message naming it.

## Permissions

To [get](#get-allowlist), [replace](#replace-allowlist) or [check](#check-allowlist) the allowlist, you need a key with the `cluster_network:manage` capability.
The addresses in a [`blocks_recent_clients` warning](#warnings) also need `metrics:read`.
See [capabilities](./authentication.md#capabilities).
