---
title: "Natural Language Search API"
description: "Use the Typesense Natural Language Search API to turn plain-English requests into structured query, filter, and sort parameters with an LLM."
sitemap:
  priority: 0.7
---

# Natural Language Search

Natural Language Search in Typesense allows you to transform any free-form sentences a user might type into your search bar, into a structured set of search parameters. 

This feature leverages the magic of Large Language Models (LLMs) to interpret user intent and generate appropriate search parameters like filter conditions, sort orders, and query terms that work with Typesense's search syntax.

## Use-case

Let's take an example of a cars dataset indexed in Typesense. 

Here's a sample record from this dataset for context:

```json
{
  "city_mpg": 13,
  "driven_wheels": "rear wheel drive",
  "engine_cylinders": 8,
  "engine_fuel_type": "premium unleaded (recommended)",
  "engine_hp": 707,
  "highway_mpg": 22,
  "id": "1480",
  "make": "Dodge",
  "market_category": ["Factory Tuner", "High-Performance"],
  "model": "Charger",
  "msrp": 65945,
  "number_of_doors": 4,
  "popularity": 1851,
  "transmission_type": "AUTOMATIC",
  "vehicle_size": "Large",
  "vehicle_style": "Sedan",
  "year": 2017
}
```

Using Typesense's built-in Natural Language Search feature, your users can now query this dataset using natural language queries like this:

```markdown
- A honda or BMW with at least 200hp, rear-wheel drive, from 20K to 50K
- Show me the most powerful car you have
- High performance Italian cars, above 700hp
- I don't know how to drive a manual 
```

Notice how in some queries there might be multiple criteria mentioned, and in some cases the keyword itself might not be present in the dataset.

Typesense will automatically use an LLM to parse the natural language queries into filters, sorts and/or text-based queries, and execute the search for you using those parameters.

:::tip Under the hood
Read more about how this works under the hood in [this guide article](../../guide/natural-language-search.md#data-flow).
:::

Let's see how we can set this up.

## Create a Natural Language Search Model

First, let's configure a model that will process natural language queries:

```bash
curl -X POST http://localhost:8108/nl_search_models \
      -H "X-TYPESENSE-API-KEY: ${TYPESENSE_API_KEY}" \
      -H "Content-Type: application/json" \
      -d '{
            "id": "gemini-model",
            "model_name": "google/gemini-2.5-flash",
            "api_key": "YOUR_GOOGLE_AI_STUDIO_API_KEY",
            "max_bytes": 16000,
            "temperature": 0.0
          }'
```

`id` can be any string you choose. You'll be using this same `id` to reference this model later in a search request.

### Supported Model Types

1. **OpenAI Models**:
   ```json{3}
   {
     "id": "You-can-use-any-string-here-to-reference-this-model-later-in-a-search-request",
     "model_name": "openai/gpt-4.1",
     "api_key": "YOUR_OPENAI_API_KEY",
     "max_bytes": 16000,
     "temperature": 0.0,
     "system_prompt": "Optional custom system prompt to append to the one that Typesense generates based on your dataset"
   }
   ```

2. **Azure OpenAI Models**:

   ```json{3}
   {
     "id": "model-test",
     "model_name": "azure/gpt-35-turbo",
     "api_key": "YOUR_AZURE_OPENAI_API_KEY",
     "url": "https://myresource.openai.azure.com/openai/deployments/mygpt35deployment/chat/completions?api-version=2024-02-15-preview",
     "max_bytes": 16000,
     "temperature": 0.0,
     "system_prompt": "Optional custom system prompt to append to the one that Typesense generates based on your dataset"
   }
   ```

3. **Cloudflare Workers AI**:
   ```json{3}
   {
     "id": "You-can-either-specify-a-custom-id-or-have-one-auto-generated-for-you-by-leaving-out-the-id-field",
     "model_name": "cloudflare/@cf/meta/llama-2-7b-chat-int8",
     "api_key": "YOUR_CLOUDFLARE_API_KEY",
     "account_id": "YOUR_CLOUDFLARE_ACCOUNT_ID",
     "max_bytes": 16000,
     "system_prompt": "Optional custom system prompt to append to the one that Typesense generates based on your dataset"
   }
   ```

3. **vLLM Self-hosted Models**:
   ```json{2}
   {
     "model_name": "vllm/mistral-7b-instruct",
     "api_url": "http://your-vllm-server:8000/generate",
     "max_bytes": 16000,
     "temperature": 0.0,
     "system_prompt": "Optional custom system prompt to append to the one that Typesense generates based on your dataset"
   }
   ```

4. **Google Gemini Models**:
   ```json{3}
   {
     "id": "gemini-flash",
     "model_name": "google/gemini-2.5-flash",
     "api_key": "YOUR_GOOGLE_API_KEY_FROM_AI_STUDIO",
     "max_bytes": 16000,
     "temperature": 0.0,
     "system_prompt": "Optional custom system prompt to append to the one that Typesense generates based on your dataset"
   }
   ```
   
   Optional Google-specific parameters:
   - `top_p`: Nucleus sampling parameter (0.0-1.0)
   - `top_k`: Top-k sampling parameter
   - `stop_sequences`: Array of strings that stop generation
   - `api_version`: API version to use (defaults to "v1beta")
   
   :::tip
   Get your Google Gemini API key from [Google AI Studio](https://aistudio.google.com/app/apikey)
   :::

5. **GCP Vertex AI Models**:
   Typesense supports two authentication methods for GCP Vertex AI:

   1. **OAuth Authentication** - Using access tokens and refresh tokens
   2. **Service Account Authentication** - Using service account credentials

   #### OAuth Authentication
   You would need the following authentication information to use this method:

   - GCP access token (must be valid while creating the model)
   - GCP refresh token
   - GCP application client ID
   - GCP application client secret
   - GCP project ID

   Please refer to the Vertex AI docs for more information on how to fetch these values.

   ```json{3}
   {
     "id": "gcp-gemini",
     "model_name": "gcp/gemini-2.5-flash",
     "project_id": "your-gcp-project-id",
     "access_token": "initial-access-token",
     "refresh_token": "your-refresh-token",
     "client_id": "your-oauth-client-id",
     "client_secret": "your-oauth-client-secret",
     "max_bytes": 16000,
     "temperature": 0.0,
     "region": "us-central1",
     "system_prompt": "Optional custom system prompt to append to the one that Typesense generates based on your dataset"
   }
   ```

   Required OAuth2 credentials:
   - `project_id`: Your GCP project ID
   - `access_token`: Initial access token (will be refreshed automatically)
   - `refresh_token`: OAuth2 refresh token
   - `client_id`: OAuth2 client ID
   - `client_secret`: OAuth2 client secret

   :::tip
   Follow [Google's OAuth2 guide](https://developers.google.com/identity/protocols/oauth2) to get the above credentials.
   :::

   #### Service Account Authentication
   Alternatively, you can use GCP service account credentials for authentication. This method is more secure for
   server-side applications and doesn't require managing refresh tokens.

   ```json{3}
   {
     "id": "gcp-gemini",
     "model_name": "gcp/gemini-2.5-flash",
     "project_id": "your-gcp-project-id",
     "service_account": {
       "client_email": "service-account@your-project.iam.gserviceaccount.com",
       "private_key": "-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----\n"
     },
     "max_bytes": 16000,
     "temperature": 0.0,
     "region": "us-central1",
     "system_prompt": "Optional custom system prompt to append to the one that Typesense generates based on your dataset"
   }
   ```

   Required service account credentials:
   - `project_id`: Your GCP project ID
   - `service_account.client_email`: Service account email
   - `service_account.private_key`: Service account private key (PEM string; `\n` is supported)
   - `service_account.token_uri`: Optional token URI (defaults to `https://oauth2.googleapis.com/token`)
   
   Optional parameters:
   - `region`: GCP region (defaults to "us-central1")
   - `temperature`: Controls randomness (0.0-2.0)
   - `top_p`: Nucleus sampling parameter (0.0-1.0)
   - `top_k`: Top-k sampling parameter
   - `max_output_tokens`: Maximum response length

## Perform a Natural Language Search Query

Once you've set up a model, you can use natural language queries in your search requests:

### Single-Search

```bash
curl "http://localhost:8108/collections/products/documents/search" \
      -H "X-TYPESENSE-API-KEY: ${TYPESENSE_API_KEY}" \
      -G \
      --data-urlencode "q=show me red shirts under 50" \
      --data-urlencode "nl_query=true" \
      --data-urlencode "query_by=name,description,color,category" \
      --data-urlencode "nl_model_id=gemini-model"
```

`gemini-model` is the `id` of the model you created in the step above when you created the NL Search Model. 

You can combine natural language queries with traditional search parameters:

```bash
curl "http://localhost:8108/collections/products/documents/search" \
      -H "X-TYPESENSE-API-KEY: ${TYPESENSE_API_KEY}" \
      -G \
      --data-urlencode "q=show me red shirts under 50" \
      --data-urlencode "nl_query=true" \
      --data-urlencode "query_by=name,description,color,category" \
      --data-urlencode "filter_by=in_stock:true" \
      --data-urlencode "nl_model_id=gemini-model"
```

The LLM-generated filter (e.g., `color:red && category:shirt && price:<50`) will be combined with your explicit filter (`in_stock:true`) using the AND operator, resulting in `in_stock:true && color:red && category:shirt && price:<50` as the final filter that gets applied to the search.

### Multi-Search

You can also use natural language queries in multi-search requests:

```bash
curl -X POST "http://localhost:8108/multi_search" \
-H "X-TYPESENSE-API-KEY: ${TYPESENSE_API_KEY}" \
-H "Content-Type: application/json" \
-d '
{
  "searches": [
    {
      "collection": "products",
      "q": "affordable red shirts",
      "nl_query": true,
      "query_by": "name,description,color,category",
      "nl_model_id": "gemini-model"
    },
    {
      "collection": "products",
      "q": "blue jeans on sale",
      "nl_query": true,
      "query_by": "name,description,color,category",
      "nl_model_id": "gemini-model"
    }
  ]
}'
```

## Response Structure

Here's an example response structure when using natural language search:

```json
{
  "found": 42,
  "hits": [
    {
      "document": {
        "id": "124",
        "name": "Classic Red Shirt",
        "description": "Comfortable cotton shirt in vibrant red",
        "price": 24.99,
        "color": "red",
        "category": "shirt"
      },
      "highlights": [
        {
          "field": "name",
          "snippet": "Classic <mark>Red</mark> T-<mark>Shirt</mark>"
        }
      ]
    },
    // ... more hits
  ],
  "parsed_nl_query": {
    "parse_time_ms": 428,
    "generated_params": {
      "filter_by": "color:red && category:shirt && price:<50",
      "sort_by": "price:asc"
    },
    "augmented_params": {
      "q": "*",
      "filter_by": "in_stock:true && color:red && category:shirt && price:<50",
      "sort_by": "price:asc",
      "query_by": "name,description,color,category"
    }
  },
  "request_params": {
    "q": "show me red shirts under $50",
    "nl_query": true,
    "query_by": "name,description,color,category",
    "filter_by": "in_stock:true"
  }
}
```

:::tip
You can exclude the `parsed_nl_query` from the response, by setting `exclude_fields=parsed_nl_query` as a search parameter.
:::

### Response Fields

- **parsed_nl_query**: Contains information about the natural language processing
  - **parse_time_ms**: Time taken to process the natural language query (in milliseconds)
  - **generated_params**: Parameters generated solely by the LLM from the natural language query
    - **q**: Generated search query text (if needed)
    - **filter_by**: Generated filter conditions
    - **sort_by**: Generated sort order
  - **augmented_params**: The final parameters used for the search (combination of LLM-generated and explicitly provided search parameters)

- **request_params**: The original request parameters including the natural language query

## Example Use Cases with Sample Dataset

Let's use a product catalog as an example, with the following documents:

```json
[
  {
    "id": "1",
    "name": "Men's Red Cotton Shirt",
    "description": "Comfortable casual shirt",
    "price": 24.99,
    "category": "Apparel",
    "color": "Red",
    "in_stock": true,
    "rating": 4.5
  },
  {
    "id": "2",
    "name": "Women's Blue Denim Jeans",
    "description": "Classic straight-cut denim jeans",
    "price": 49.99,
    "category": "Apparel",
    "color": "Blue",
    "in_stock": true,
    "rating": 4.2
  },
  {
    "id": "3",
    "name": "Running Shoes - Green",
    "description": "Lightweight shoes perfect for running",
    "price": 89.99,
    "category": "Footwear",
    "color": "Green",
    "in_stock": false,
    "rating": 4.8
  }
]
```

Let's now see how various natural language search queries are transformed into structured search parameters: 

1. **"Find red shirts under $30"**

   Search request:
   ```json
   {
     "collection": "products",
     "q": "Find red shirts under $30",
     "nl_query": true,
     "query_by": "name,description,color,category"
   }
   ```

   Generated parameters:
   ```json
   {
     "filter_by": "color:Red && category:Apparel && price:<30"
   }
   ```

2. **"Show me available footwear sorted by price"**

   Search request:
   ```json
   {
     "collection": "products",
     "q": "Show me available footwear sorted by price",
     "nl_query": true,
     "query_by": "name,description,category"
   }
   ```

   Generated parameters:
   ```json
   {
     "filter_by": "category:Footwear && in_stock:true",
     "sort_by": "price:asc"
   }
   ```

3. **"What's the highest rated apparel?"**

   Search request:
   ```json
   {
     "collection": "products",
     "q": "What's the highest rated apparel?",
     "nl_query": true,
     "query_by": "name,description,category"
   }
   ```

   Generated parameters:
   ```json
   {
     "filter_by": "category:Apparel",
     "sort_by": "rating:desc"
   }
   ```

4. **Combining explicit filter_by and LLM-generated filter_by**

   Search request:
   ```json
   {
     "collection": "products",
     "q": "red items",
     "nl_query": true,
     "query_by": "name,description,color",
     "filter_by": "in_stock:true"
   }
   ```

   Generated parameters from LLM:
   ```json
   {
     "filter_by": "color:Red"
   }
   ```

   Final combined filter used for search:
   ```
   in_stock:true && color:Red
   ```

## Managing Natural Language Search Models

### List All Models

```bash
curl -X GET "http://localhost:8108/nl_search_models" \
-H "X-TYPESENSE-API-KEY: ${TYPESENSE_API_KEY}"
```

### Get Model Details

```bash
curl -X GET "http://localhost:8108/nl_search_models/{model_id}" \
-H "X-TYPESENSE-API-KEY: ${TYPESENSE_API_KEY}"
```

### Update Model

```bash
curl -X PUT "http://localhost:8108/nl_search_models/{model_id}" \
-H "X-TYPESENSE-API-KEY: ${TYPESENSE_API_KEY}" \
-H "Content-Type: application/json" \
-d '{
  "temperature": 0.2,
  "system_prompt": "New system prompt instructions"
}'
```

You can also update the `id` field. If the new `id` already exists, the API returns a `409` conflict error.

### Delete Model

```bash
curl -X DELETE "http://localhost:8108/nl_search_models/{model_id}" \
-H "X-TYPESENSE-API-KEY: ${TYPESENSE_API_KEY}"
```

## Troubleshooting

If natural language processing fails (e.g., due to API errors or timeouts), Typesense falls back to:

1. Using the original natural language query as the `q` parameter if no `q` parameter was explicitly provided
2. Using any explicitly provided search parameters (`filter_by`, `sort_by`, etc.)
3. Including an `error` field in the response with details about the failure

### Debug Mode

In development, use the `nl_query_debug=true` parameter to see the raw LLM responses.

```bash{7}
curl "http://localhost:8108/collections/products/documents/search" \
      -H "X-TYPESENSE-API-KEY: ${TYPESENSE_API_KEY}" \
      -G \
      --data-urlencode "q=red shirts under 50" \
      --data-urlencode "nl_query=true" \
      --data-urlencode "query_by=name,description,color,category" \
      --data-urlencode "nl_query_debug=true" \
      --data-urlencode "nl_model_id=gemini-model"
```

This will return the following additional response structure:

```json{13-17}
{
  "parsed_nl_query": {
    "augmented_params": {
      "filter_by": "color:Red && price:<50 && category:Apparel",
      "q": "shirts",
      "sort_by": ""
    },
    "generated_params": {
      "filter_by": "color:Red && price:<50 && category:Apparel",
      "q": "shirts",
      "sort_by": ""
    },
    "llm_response": {
      "content": "```json\n{\n  \"q\": \"shirts\",\n  \"filter_by\": \"color:Red && price:<50 && category:Apparel\",\n  \"sort_by\": \"\"\n}\n```",
      "extraction_method": "regex",
      "model": "gpt-4o"
    },
    "parse_time_ms": 1289
  }
}
```

Use custom system prompts to tune the behavior for specific collections or use cases, or provide more domain knowledge about terminology in your dataset to the LLM.

### Schema Prompt Cache

Typesense caches the schema prompts used for natural language processing to improve performance. You can control the cache TTL (time-to-live) with the `nl_query_prompt_cache_ttl` parameter:

```bash
curl "http://localhost:8108/collections/products/documents/search" \
-H "X-TYPESENSE-API-KEY: ${API_KEY}" \
-G \
--data-urlencode "q=red shirts" \
--data-urlencode "nl_query=true" \
--data-urlencode "query_by=name,description,color,category" \
--data-urlencode "nl_query_prompt_cache_ttl=60"
```

The default `value nl_query_prompt_cache_ttl` is 86400, or 24 hours. You can set it to `0` to disable the schema cache temporarily.

:::tip First Request Latency
For large datasets, generating the initial prompt based on your collection schema, requires doing a series of `facet_by` queries on your dataset.
Depending on the size of your dataset, this can take several seconds. But once it's generated it's [cached](#schema-prompt-cache) and re-used for subsequent requests.
:::

### Facet Values Used to Generate Filters

Natural language search uses the most frequent values of your faceted `string` and `string[]` fields, so the filters it generates use values that exist in your data.
For example, a query for "saloon" can be filtered on `vehicle_style:Sedan`.

You can control which fields and how many of their values are used with the following search parameters:

| Parameter                 | Required | Description                                                                                                                                                                                       |
|---------------------------|----------|---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| nl_facet_fields           | no       | A comma-separated list of the fields whose values are used. Each field must be a faceted `string` or `string[]` field.<br><br>Default: all faceted `string` and `string[]` fields.                 |
| nl_max_facet_values       | no       | Number of the most frequent values Typesense looks up for each field.<br><br>Default: `20`                                                                                                        |
| nl_schema_sample_values   | no       | Number of values used for each field. Typesense uses at most `nl_max_facet_values` values, so to use more than 20, raise both parameters.<br><br>Default: `10`                                   |
| nl_facet_sample_percent   | no       | Percentage of matching documents used to estimate the most frequent values, when more than `nl_facet_sample_threshold` documents match. Set it to `100` to count every document.<br><br>Default: `20` |
| nl_facet_sample_threshold | no       | Number of matching documents above which the most frequent values are estimated from a sample.<br><br>Default: `1000`                                                                             |

More values help match what a user means, but make the first search with a new combination of these parameters slower (later searches use the [cache](#schema-prompt-cache)).

Here's a search that uses up to 50 values from three fields:

```bash
curl "http://localhost:8108/collections/cars/documents/search" \
      -H "X-TYPESENSE-API-KEY: ${TYPESENSE_API_KEY}" \
      -G \
      --data-urlencode "q=a honda or BMW with rear-wheel drive" \
      --data-urlencode "nl_query=true" \
      --data-urlencode "query_by=make,model" \
      --data-urlencode "nl_model_id=gemini-model" \
      --data-urlencode "nl_facet_fields=make,driven_wheels,vehicle_style" \
      --data-urlencode "nl_max_facet_values=50" \
      --data-urlencode "nl_schema_sample_values=50"
```
