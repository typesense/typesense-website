---
description: "Typesense Cloud Invoice API endpoints list billing invoices and retrieve detailed invoice records, including line items, costs, and billing periods."
---

# Invoices API

The Invoices API allows you to programmatically retrieve billing invoices for your Typesense Cloud account. 
You can list all invoices and fetch detailed information including line items for individual invoices.

All amounts are in US cents, and timestamps are Unix timestamps in seconds.

## List all invoices

This endpoint returns a paginated list of invoices for your account, excluding each invoice's line items.

```shell
curl -X GET --location "https://cloud.typesense.org/api/v1/invoices?page=1&per_page=10" \
    -H "Accept: application/json" \
    -H "X-TYPESENSE-CLOUD-MANAGEMENT-API-KEY: YOUR-API-KEY"
```

### Request Parameters

| Parameter | Required | Type    | Default | Description                                      |
|-----------|----------|---------|---------|--------------------------------------------------|
| page      | Optional | integer | 1       | Page number for pagination                       |
| per_page  | Optional | integer | 10      | Number of invoices per page (maximum 50)         |

**Response:**

```json
{
  "page": 1,
  "per_page": 10,
  "total": 25,
  "invoices": [
    {
      "id": "inv_abc123def456",
      "number": 12345,
      "status": "paid",
      "amount_cents": 125000,
      "invoice_date": 1702857600,
      "period_starts_at": 1700179200,
      "period_ends_at": 1702857599,
      "line_items_path": "/api/v1/invoices/inv_abc123def456",
      "invoice_html_url": "https://cloud.typesense.org/invoices/inv_abc123def456",
      "account": {
        "owner_name": "Acme Corp",
        "owner_type": "Team",
        "billing_email": "billing@acme.com",
        "additional_billing_information": "123 Main St\nSan Francisco, CA 94102"
      },
      "payment": {
        "paid_via_card_cents": 100000,
        "paid_via_credits_cents": 25000,
        "credit_balance_snapshot_cents": 475000
      }
    },
    {
      "id": "inv_xyz789ghi012",
      "number": 12344,
      "status": "due",
      "amount_cents": 87500,
      "invoice_date": 1700179200,
      "period_starts_at": 1697500800,
      "period_ends_at": 1700179199,
      "line_items_path": "/api/v1/invoices/inv_xyz789ghi012",
      "invoice_html_url": "https://cloud.typesense.org/invoices/inv_xyz789ghi012",
      "account": {
        "owner_name": "Acme Corp",
        "owner_type": "Team",
        "billing_email": "billing@acme.com",
        "additional_billing_information": "123 Main St\nSan Francisco, CA 94102"
      },
      "payment": {
        "paid_via_card_cents": 0,
        "paid_via_credits_cents": 0,
        "credit_balance_snapshot_cents": 500000
      }
    }
  ]
}
```

## Get a single invoice

This endpoint retrieves detailed information about a specific invoice, including all line items.

```shell
curl -X GET --location "https://cloud.typesense.org/api/v1/invoices/inv_abc123def456" \
    -H "Accept: application/json" \
    -H "X-TYPESENSE-CLOUD-MANAGEMENT-API-KEY: YOUR-API-KEY"
```

**Response:**

```json
{
  "id": "inv_abc123def456",
  "number": 12345,
  "status": "paid",
  "amount_cents": 125000,
  "invoice_date": 1702857600,
  "period_starts_at": 1700179200,
  "period_ends_at": 1702857599,
  "line_items_path": "/api/v1/invoices/inv_abc123def456",
  "invoice_html_url": "https://cloud.typesense.org/invoices/inv_abc123def456",
  "account": {
    "owner_name": "Acme Corp",
    "owner_type": "Team",
    "billing_email": "billing@acme.com",
    "additional_billing_information": "123 Main St\nSan Francisco, CA 94102"
  },
  "payment": {
    "paid_via_card_cents": 100000,
    "paid_via_credits_cents": 25000,
    "credit_balance_snapshot_cents": 475000
  },
  "line_items": [
    {
      "description": "Node -- 0197kdlrfsubahw4p (acme-production) -- 4 GB RAM, 2 vCPUs, GPU:No, HiPerfDisk:No, HA:Yes, SDN:3 Regions, LoadBalanced:No, Oregon (per node hour)",
      "unit_price_cents": 2500,
      "quantity": 720,
      "price_cents": 1800000,
      "line_item_type": "node",
      "price_tier_id": "59e21f1e-ccf8-11f1-baf2-d6db8e0b3c14",
      "parameters": {
        "cluster_id": "0197kdlrfsubahw4p",
        "cluster_name": "acme-production",
        "memory_option": "4_gb",
        "vcpu_option": "2_vcpus",
        "gpu_option": "no",
        "high_performance_disk_option": "no",
        "high_availability_option": "yes",
        "search_delivery_network_option": "3_regions",
        "load_balancing_option": "no",
        "region": "oregon"
      }
    },
    {
      "description": "Bandwidth -- 0197kdlrfsubahw4p (acme-production) -- 4 GB RAM, 2 vCPUs, GPU:No, HiPerfDisk:No, HA:Yes, SDN:3 Regions, LoadBalanced:No, Oregon (per GB)",
      "unit_price_cents": 120,
      "quantity": 50,
      "price_cents": 6000,
      "line_item_type": "bandwidth",
      "price_tier_id": "59e1cd5c-ccf8-11f1-baf2-d6db8e0b3c14",
      "parameters": {
        "cluster_id": "0197kdlrfsubahw4p",
        "cluster_name": "acme-production",
        "memory_option": "4_gb",
        "vcpu_option": "2_vcpus",
        "gpu_option": "no",
        "high_performance_disk_option": "no",
        "high_availability_option": "yes",
        "search_delivery_network_option": "3_regions",
        "load_balancing_option": "no",
        "region": "oregon"
      }
    },
    {
      "description": "Typesense Cloud Support - Business Plan - 2025-01-01 00:00:00 UTC to 2025-01-31 23:59:59 UTC",
      "unit_price_cents": 50000,
      "quantity": 1,
      "price_cents": 50000,
      "line_item_type": "support",
      "price_tier_id": null,
      "parameters": {
        "plan_name": "Business",
        "starts_at": 1735689600,
        "ends_at": 1738367999
      }
    },
    {
      "description": "Prepaid Credit Purchase",
      "unit_price_cents": 10000,
      "quantity": 100,
      "price_cents": 1000000,
      "line_item_type": "prepaid_credit_purchase",
      "price_tier_id": null,
      "parameters": {}
    }
  ]
}
```

### Line Item Fields

| Field            | Type    | Description                                                                                                                                                                                                |
|------------------|---------|------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| description      | string  | Human-readable description of the line item                                                                                                                                                                |
| unit_price_cents | integer | Unit price in cents                                                                                                                                                                                        |
| quantity         | number  | Quantity (can be fractional for some line items)<br><br>For bandwidth line items, the `quantity` GB transferred with rounding applied. For node line items, the `quantity` represents node-hours of usage. For backup storage and extra disk line items, it's GB-months, rounded up to 0.01. |
| price_cents      | integer | Total price for this line item in cents (`quantity * unit_price_cents`).                                                                                                                                   |
| line_item_type   | string  | Type of line item (see table [below](#line-item-types)).                                                                                                                                                   |
| parameters       | object  | Structured metadata specific to the line item type (see table [below](#line-item-types)).                                                                                                                  |
| price_tier_id    | string  | For `node` and `bandwidth` line items, the price tier this line groups usage under. It's the same `price_tier_id` as on the matching rows from [List usage](cluster-usage-and-costs.md#list-usage). `null` for other line items. |


### Line Item Types

Each line item in an invoice has a `line_item_type` field that indicates what the charge is for. The following table describes each type:

| Line Item Type            | Description                       | Parameters Included                                                                                                                                                                         |
|---------------------------|-----------------------------------|---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| `node`                    | Cluster node usage charges        | `cluster_id`, `cluster_name`, `memory_option`, `vcpu_option`, `gpu_option`, `high_performance_disk_option`, `high_availability_option`, `search_delivery_network_option`, `load_balancing_option`, `region` |
| `bandwidth`               | Bandwidth usage charges           | `cluster_id`, `cluster_name`, `memory_option`, `vcpu_option`, `gpu_option`, `high_performance_disk_option`, `high_availability_option`, `search_delivery_network_option`, `load_balancing_option`, `region` |
| `backup_storage`          | [Backup](./cluster-backups.md) storage, per GB-month | `cluster_id`, `cluster_name`, `region` |
| `extra_disk`              | [Extra disk](./cluster-configuration-changes.md#new-disk-gb-per-node) per node, per GB-month | `cluster_id`, `cluster_name`, `region` |
| `support`                 | Support plan subscription charges | `plan_name`, `starts_at` (Unix timestamp), `ends_at` (Unix timestamp)                                                                                                                       |
| `prepaid_credit_purchase` | Prepaid credit purchases          | None                                                                                                                                                                                        |

`cluster_name` is the cluster's name, or `null` if it has none. A closed invoice keeps the names it showed when it closed, even if a cluster is renamed later. Drafts, and invoices closed before names were recorded, show the cluster's current name. A cluster your account no longer owned at that point shows `null`. The line items for one cluster are listed together.


## Download an invoice as a PDF

Here's how to download an invoice and save it to disk:

```shell
curl -X GET --location "https://cloud.typesense.org/api/v1/invoices/inv_abc123def456/pdf" \
    -H "X-TYPESENSE-CLOUD-MANAGEMENT-API-KEY: YOUR-API-KEY" \
    --output typesense-cloud-invoice.pdf
```

**Response:**

You'll get a `200` response with `Content-Type: application/pdf` and a `Content-Disposition: attachment` header that names the file `typesense-cloud-invoice-<number>.pdf`.

You can download due and paid invoices.
A draft invoice, a voided invoice or an invoice that belongs to another account returns a `404`.

If you get a `503`, retry after the number of seconds in its `Retry-After` header.

## Permissions

To [list](#list-all-invoices), [get](#get-a-single-invoice) or [download](#download-an-invoice-as-a-pdf) invoices, you need a key with the `billing:read` capability.
See [capabilities](./authentication.md#capabilities).
