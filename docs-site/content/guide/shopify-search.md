---
title: "Shopify Search with Typesense"
description: "Replace a Shopify store's search with Typesense using Typesense Search for Shopify, an open source tool that syncs the catalog and adds autocomplete and a search results page to the theme."
---

# Search for Shopify Sites

[Typesense Search for Shopify](https://github.com/typesense/typesense-shopify-app) is an open source tool we've built that syncs a Shopify store's catalog into a Typesense cluster and replaces the storefront's search with Typesense. It adds search-as-you-type suggestions under the theme's own search box, and swaps the products on the theme's search and collection pages for Typesense's results, with filters, sorts and pagination.

It's not an App Store app. You create a Shopify app for your store, run the tool as one Docker container behind https and connect it to a Typesense cluster. One deployment serves one store.

The tool reads the catalog through Shopify's Admin API and keeps the index current from webhooks and scheduled checks. It then publishes a search-only key into the theme, and shoppers' browsers search Typesense directly with it. No search goes through Shopify or the tool.

In this walk-through, we'll set the tool up for one store, from a Typesense cluster to search working on the storefront.

![Typesense search suggestions under a Shopify theme's search box](~@images/shopify-search/suggestions.png)

## Prerequisites

- **Node** 22.12 or newer, with corepack. Node 25 and later no longer ship corepack and need `npm install -g corepack` first.
- **The [Shopify CLI](https://shopify.dev/docs/api/shopify-cli)**, installed with `npm install -g @shopify/cli@latest`.
- **Git** and **Docker**.
- **A Shopify store** on an Online Store 2.0 theme, and access to the organization that owns it in Shopify's Dev Dashboard. A vintage theme gets the suggestions, but not the results pages.
- **A host** that runs a Docker container behind an https URL Shopify can reach.

## Step 1: Run Typesense

The tool needs Typesense 30 or newer, at an https address shoppers' browsers can reach.

The easiest way to get that is [Typesense Cloud](https://cloud.typesense.org/), where we run the cluster and its TLS for you. Launch a cluster on version 30 or newer, then click on **Generate API Keys**. The file it downloads has the cluster's hostname, say `xxx.a1.typesense.net`, and an admin API key, which we'll use in Step 3.

If you'd rather self-host, follow the [installation guide](./install-typesense.md#option-2-local-machine-self-hosting), and either start Typesense with an <RouterLink :to="`/${$site.themeConfig.typesenseLatestVersion}/api/server-configuration.html#ssl-https`">SSL certificate</RouterLink> or put it behind a proxy that terminates TLS. A self-hosted Typesense answers cross-origin requests from any origin by default, and you can limit them to your storefront's origins with <RouterLink :to="`/${$site.themeConfig.typesenseLatestVersion}/api/server-configuration.html#cors`">`--cors-domains`</RouterLink>.

## Step 2: Create the Shopify app

The tool reads your store with a token from Shopify's [client credentials grant](https://shopify.dev/docs/apps/build/authentication-authorization/access-tokens/client-credentials-grant), which only works when the app and the store belong to the same organization. Let's create the app in the organization that owns the store:

1. Open the [Dev Dashboard](https://dev.shopify.com/dashboard/) and pick the store's organization. From the store's admin, **Settings > Apps > Develop apps** takes you there.
2. Click on **Create app**, then **Create app manually**. Name the app (say "Typesense Search"), leave the other fields as they are and click on **Create app**, then on **Release**. We'll replace this first version with the real config in Step 5.
3. Open the app's **Settings**, and keep its **Client ID** and **Client secret** handy.
4. On the same page, under **Access requests**, click on **Enable bulk queries**.

The tool reads the whole catalog through Shopify's bulk exports, and Shopify now asks every Dev Dashboard app to turn those on first. Without that access, every build on the status page fails with `Access denied for bulkOperationRunQuery field`. (Shopify turns the access off again after 31 days without a bulk query, but the tool runs one every week.)

:::tip
If you're setting this up for a client, create the app in the client's organization, not in your own. A legacy custom app made in the store's admin won't work either. Those authenticate with a fixed token, not the client credentials grant.
:::

## Step 3: Create an admin key for the tool

Rather than hand the tool your cluster's admin key, let's create a key limited to the actions the tool calls and to the collections of one namespace.

The namespace prefixes every collection and alias the tool creates. It's a lowercase letter followed by up to 23 lowercase letters or digits, and we'll use `mystore`. Save this as `admin-key.json`:

```json
{
  "description": "typesense-shopify",
  "actions": [
    "collections:*",
    "documents:*",
    "aliases:*",
    "keys:create",
    "keys:delete",
    "keys:list",
    "keys:get",
    "debug:list"
  ],
  "collections": ["^mystore_.*"]
}
```

Then create the key with the cluster's hostname and the admin key from Step 1:

```bash
export TYPESENSE_HOST=xxx.a1.typesense.net
export TYPESENSE_API_KEY=<admin key from Step 1>

curl "https://${TYPESENSE_HOST}/keys" -X POST \
  -H "X-TYPESENSE-API-KEY: ${TYPESENSE_API_KEY}" \
  -H "Content-Type: application/json" \
  -d @admin-key.json
```

The response holds the new key in `value`. Store it now, because Typesense won't show it again. We'll call it the tool's admin key from here on.

This key stays on your server, in the tool's environment. The tool then creates its own <RouterLink :to="`/${$site.themeConfig.typesenseLatestVersion}/api/api-keys.html#search-only-api-key`">search-only key</RouterLink> for the storefront, and every storefront page carries a scoped copy of it. That copy leaves stock levels out of every response, and the README's [section on the storefront's key](https://github.com/typesense/typesense-shopify-app/tree/v0.2.0#the-storefronts-key) lists what it can still read.

:::warning
Typesense applies a key's collection pattern only to requests that name a collection. This key can still list and delete any alias and any key on the cluster, and `keys:create` can mint a key for any collection. If the cluster holds other data the tool mustn't reach, give the store a cluster of its own.
:::

## Step 4: Get the code and configure it

Before configuring anything, you want to decide where the tool will run, since its URL goes into both the app config and the container. Any host that runs a Docker container behind an https URL Shopify can reach will do. We'll use `https://search.example.com`.

Clone the repository at the release you deploy, and install the dependencies:

```bash
git clone https://github.com/typesense/typesense-shopify-app
cd typesense-shopify-app
git checkout v0.2.0
corepack enable
pnpm install
```

Next, copy the example config file:

```bash
cp typesense-shopify.example.json typesense-shopify.json
```

In `typesense-shopify.json`, set `shop` to your store's domain, add the namespace from Step 3, and set `typesense.nodes` to your cluster:

```json{2,3,10}
{
  "shop": "your-store.myshopify.com",
  "namespace": "mystore",
  "shopify": {
    "bulk": { "poll_seconds": 60 },
    "refetch": { "ids_per_request": 50, "quiet_seconds": 5, "max_wait_seconds": 30 },
    "reconcile": { "content_interval_minutes": 15 }
  },
  "typesense": {
    "nodes": [{ "host": "xxx.a1.typesense.net", "port": 443, "protocol": "https" }],
    "connection_timeout_seconds": 10,
    "import": { "documents_per_request": 1000, "timeout_seconds": 3600, "retry_seconds": 300 }
  },
  "settings": {
    "indexing": {
      "collections": true,
      "articles": false,
      "pages": false,
      "namedTags": false,
      "ignoreTags": ["typesense-ignore", "algolia-ignore"]
    }
  },
  "cleanup_on_uninstall": true
}
```

The [configuration reference](https://github.com/typesense/typesense-shopify-app/blob/v0.2.0/docs/configuration.md) describes every key, such as `articles` and `pages`, which turn on indexing for blog posts and pages.

Now for the Shopify app config. The repository's `shopify.app.toml` is a template with the scopes and webhooks the tool needs. Let's copy it:

```bash
cp shopify.app.toml shopify.app.production.toml
```

In the copy, set `client_id` to the Client ID from Step 2, and point `application_url` and `redirect_urls` at the tool's URL. Then add a `[network_access]` section at the end of the file, with your cluster's host:

```toml
client_id = "<client id>"
name = "Typesense Search"
application_url = "https://search.example.com"

[auth]
redirect_urls = ["https://search.example.com/auth/callback"]

[network_access]
allowed_sources = ["https://xxx.a1.typesense.net"]
```

Shopify wants every app that runs code on the online store to [declare the servers](https://shopify.dev/docs/apps/build/security/storefront/declare-network-access) that code talks to. For the tool, that's every node in `typesense.nodes`, each with `https://` in front of its host.

Then make the copy the Shopify CLI's default:

```bash
pnpm config:use production
```

The CLI prints `Using configuration file shopify.app.production.toml`. (You want to avoid `shopify app config link` here. It overwrites the file with the config the Dev Dashboard holds, which has none of the template's scopes and webhooks.)

## Step 5: Release the app

`pnpm deploy` builds the storefront bundle and releases an app version with the scopes, the webhook subscriptions and the theme app extension:

```bash
pnpm deploy
```

The Shopify CLI asks you to log in the first time, and then to confirm the release. The app's **Versions** page in the Dev Dashboard now shows the new version as active.

## Step 6: Run the container

We don't publish an image yet, so let's build one from the release:

```bash
docker build -t typesense-shopify .
```

Make the config file readable to the image's `node` user (uid 1000), then start the container with the app's credentials from Step 2, the tool's URL, the tool's admin key from Step 3 and the config file:

```bash
chmod 644 typesense-shopify.json

docker run -d --name typesense-shopify -p 3000:3000 \
  -e SHOPIFY_API_KEY="<client id>" \
  -e SHOPIFY_API_SECRET="<client secret>" \
  -e SHOPIFY_APP_URL="https://search.example.com" \
  -e TYPESENSE_ADMIN_API_KEY="<the tool's admin key>" \
  -e CONFIG_PATH=/config/typesense-shopify.json \
  -v "$PWD/typesense-shopify.json:/config/typesense-shopify.json:ro" \
  typesense-shopify
```

Run exactly one container per store. A second one cancels the first one's builds. Then serve the tool's URL over https through your host's proxy, in front of port 3000. `https://search.example.com/healthz` answers `ok`.

Until the app is installed, `docker logs typesense-shopify` shows `startup step failed` for the steps that need Shopify. That's expected. Shopify gives the tool no token until the install.

## Step 7: Install the app

Open this link, with your store's handle (the part before `.myshopify.com`) and the Client ID from Step 2:

```
https://admin.shopify.com/store/your-store/oauth/install?client_id=<client id>
```

Shopify lists the store data the app reads, all of it read-only. Click on **Install**.

Shopify then opens the app in the store's admin, on the tool's status page. It shows the cluster's health and a running build for each index the tool syncs, products and collections by default. Wait until each one shows **done**:

![The status page's Indexing card with the products and collections builds done](~@images/shopify-search/status-page.png)

## Step 8: Turn on search in your theme

The theme shows nothing from the tool until you turn it on in the theme editor. The quickest way is through these three links, with your store's domain and the Client ID from Step 2. Each one opens the theme editor with the change already made, ready for you to click on **Save**:

1. Turn on the **Search** app embed, which loads the suggestions on every page:

   ```
   https://your-store.myshopify.com/admin/themes/current/editor?context=apps&template=index&activateAppId=<client id>/search
   ```

2. Add the **Search results** app block to the search page:

   ```
   https://your-store.myshopify.com/admin/themes/current/editor?template=search&addAppBlockId=<client id>/instantsearch&target=newAppsSection
   ```

3. Add it to the collection pages:

   ```
   https://your-store.myshopify.com/admin/themes/current/editor?template=collection&addAppBlockId=<client id>/instantsearch&target=newAppsSection
   ```

Each block goes into a new section of its own, and before you save, you want to check that it sits right after the section that lists the products. If your theme has more collection templates, or you'd rather click through it yourself, go to **Online Store > Themes > Edit theme**, turn on **Search** under **App embeds**, and add the **Search results** block the same way on each template. While you're under **App embeds**, turn off the embeds of any other search app.

Now let's search for a product on the storefront, say `snowbaord` (notice the typo!). The search page shows the tool's results, with the filters from Shopify's Search & Discovery app, or availability and price on a store that hasn't set any up:

![The storefront's search page showing Typesense results for a misspelled query](~@images/shopify-search/search-results.png)

And typing in the header's search box opens the suggestions:

![Search suggestions under the theme's search box](~@images/shopify-search/suggestions.png)

The README describes [every setting](https://github.com/typesense/typesense-shopify-app/tree/v0.2.0#theme-settings) on the **Search** embed.

## What's Different from Shopify's Search

A store that sells in one market on an Online Store 2.0 theme keeps what Shopify's search and Search & Discovery give it, with a few differences:

- Search matches the words a shopper types. It doesn't find related words or concepts.
- Products are indexed in the store's primary language. A translated storefront still searches and shows them in that language.
- The suggestions don't include search terms, and the results list products only.
- The results use the tool's own product cards, which show no compare-at price, badges or quick add.
- There are no merchandising rules, synonyms or analytics yet.

The README lists [every difference](https://github.com/typesense/typesense-shopify-app/tree/v0.2.0#differences-from-shopifys-search). If you're moving from Algolia's Shopify app, it also maps the `algolia-ignore` tag, `[hidden]` titles and named tags in [Moving from Algolia's Shopify app](https://github.com/typesense/typesense-shopify-app/tree/v0.2.0#moving-from-algolias-shopify-app).

## Need Help?

The README covers [running the tool](https://github.com/typesense/typesense-shopify-app/tree/v0.2.0#operating) day to day and [upgrading](https://github.com/typesense/typesense-shopify-app/tree/v0.2.0#upgrading) it. If something doesn't work, open an issue on the [GitHub repo](https://github.com/typesense/typesense-shopify-app/issues), and for anything else, see [help](/help.md).
