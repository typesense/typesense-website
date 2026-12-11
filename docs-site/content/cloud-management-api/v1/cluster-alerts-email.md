---
description: "Read and change the email address that receives cluster alerts for a Typesense Cloud account, through the Cluster Management API."
---

# Cluster Alerts Email API

These endpoints read and change your account's Cluster Alerts Email.
That's the address we email when a cluster is running low on memory, disk or CPU, and with other notices about your clusters.

## Get cluster alerts email

```shell
curl -X GET --location "https://cloud.typesense.org/api/v1/account/cluster-alerts-email" \
    -H "Accept: application/json" \
    -H "X-TYPESENSE-CLOUD-MANAGEMENT-API-KEY: YOUR-API-KEY"
```

**Response:**

```json
{
  "cluster_alerts_email": "oncall@example.com"
}
```

### Response Parameters

| Field                  | Description |
|------------------------|-------------|
| `cluster_alerts_email` | The address that receives cluster alerts, or `null` if none is set. When it's `null`, cluster alerts go to the account owner and, on a team account, to its Administrators, Super Users and Developers. |

## Change cluster alerts email

```shell
curl -X PUT --location "https://cloud.typesense.org/api/v1/account/cluster-alerts-email" \
    -H "Accept: application/json" \
    -H "Content-Type: application/json" \
    -H "X-TYPESENSE-CLOUD-MANAGEMENT-API-KEY: YOUR-API-KEY" \
    -d '{
      "cluster_alerts_email": "oncall@example.com"
    }'
```

### Request Parameters

| Parameter              | Required | Description |
|------------------------|----------|-------------|
| `cluster_alerts_email` | Required | The new address. Send `null` to clear it, and cluster alerts will go to the account owner and, on a team account, to its Administrators, Super Users and Developers. |

This endpoint returns the new address, in the same format as [Get cluster alerts email](#get-cluster-alerts-email).

### Error Responses

| Status | When |
|--------|------|
| `400`  | `cluster_alerts_email` is missing, or is neither a string nor `null`. |
| `422`  | `cluster_alerts_email` isn't valid. |

## Permissions

To [get](#get-cluster-alerts-email) or [change](#change-cluster-alerts-email) the cluster alerts email, you need a key with the `cluster_alerts_email:manage` capability.
See [capabilities](./authentication.md#capabilities).

AI agents connected through the Typesense Cloud MCP server need the same permission to [work with the cluster alerts email](../../guide/typesense-cloud/mcp-server.md#what-the-agent-works-with).
