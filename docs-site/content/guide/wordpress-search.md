---
title: "WordPress Autocomplete Search with Typesense"
description: "Add autocomplete and instant search to WordPress or WooCommerce with community Typesense plugins that index posts, pages, products, and custom post types."
---

# Search for WordPress Sites

If you are looking to implement a search-as-you-type instant search experience on a WordPress or WooCommerce website, there are three primary community-maintained integrations available:

1. **[Search With Typesense](#search-with-typesense-by-codemanas) by [CodeManas](https://www.codemanas.com/)** - A clean integration supporting standard post/page indexing, Autocomplete, and InstantSearch UI widgets.
2. **[SwiftSearch for Typesense](#swiftsearch-for-typesense-by-loopstates) by [Loopstates](https://loopstates.com/)** - An open-source, client-side, direct-to-node integration querying the Typesense cluster directly from the users' browser. Features native Custom Post Type (CPT) indexing, global Synonym Sets, visual merchandising (product pinning), facet filters and configuration, search analytics, as well as native WooCommerce catalog overrides.
3. **[Gorilla Search](#gorilla-search-by-gorilla-plugins) by [Gorilla Plugins](https://gorillaplugins.com/)** - Typo-tolerant suggestions in the theme's own search box and a results page drawn by the theme. Indexes posts, pages and custom post types, and lets WordPress's own search answer the results page when the Typesense server does not.

:::tip Third-Party Integrations
These WordPress integrations are built and maintained by members of the extended Typesense community. Please reach out to their respective support channels for setup assistance or feature requests.
:::

## Search With Typesense - by CodeManas

Built by the CodeManas team, this plugin allows you to index your posts and pages and showcase them via InstantSearch and Autocomplete.

### Minimum Requirements
You need the following minimum requirements to install this plugin:

- PHP Version 7.4
- WordPress Version 5.8

### Installation
There are two methods for installing the Typesense plugin for WordPress:

1. [Automatic Installation](#automatic-installation)
2. [Manual Installation](#manual-installation)

#### Automatic Installation
This is the preferred and most simple method to install the plugin.

1. On your WordPress website go to Plugins > Add New > Search for "Search with Typesense"
2. Click install and then activate the plugin

#### Manual Installation
1. Go to [https://wordpress.org/plugins/search-with-typesense/](https://wordpress.org/plugins/search-with-typesense/).
2. Click on the Download button, which will provide you with a zip file of the plugin.
3. Go to WordPress Admin area > Plugins > Add New and click upload plugin.
4. Click upload plugin and then choose the zip file you downloaded.
5. The plugin will then be installed, then activate the plugin.

### Setup and Configuration
Once the plugin has been installed and activated - we need to do someone initial setup.

#### Setup
If you are hosting Typesense locally or on your own server, generate your API Keys following the instructions here: <RouterLink :to="`/${$site.themeConfig.typesenseLatestVersion}/api/api-keys.html`">Generate API Keys</RouterLink>.

If you are using Typesense Cloud, once the cluster is set up, click on "Generate API Keys" from your cluster's dashboard. 
This will generate and download API Keys to be used. 
Keep this file safe and secure for future use.

![Typesense API Keys Generate](~@images/wordpress/api-keys-overview.png)

The text file will have the following information:

![Typesense DynamoDB Integration Chart](~@images/wordpress/configuration-txt.png)

- Admin API Key
- Search Only API Key
- Nodes (along with port number):

After retrieving the required info go to WordPress > Admin Area > Typesense > Settings.

Here you will need to fill in the details retrieved from the credentials file:

![Typesense DynamoDB Integration Chart](~@images/wordpress/typesense-wp-api-configuration.png)

Your WordPress install will now be able to connect to your Typesense instance.

#### Configuration
The next step is to enable and start indexing your posts/pages.

Go to WordPress Admin Area > Typesense > Search Configuration and from here you can:

- Enable Post Types
- Bulk Index
- Autocomplete Placeholder
- Autocomplete Input Delay
- Replace WordPress Search

![Typesense DynamoDB Integration Chart](~@images/wordpress/typesense-search-configuration.png)

##### Enable Post Types
This option allows you to select which post types to index. By default, the plugin allows you to index posts and pages. 
There are WordPress action hooks and filters that allow adding custom post types.

##### Bulk Index
The bulk index option allows you to index all posts (post types) at once. 
You'll find options to

- Index
- Delete and Re-index (Only required if you have modified the schema (advanced usage).

##### Replace WordPress Search
Enabling this option will replace all WordPress default search widgets and forms with an autocomplete search form, powered by Typesense.

You can see an example of this [here](https://demo.wptypesense.com/).

##### Autocomplete Placeholder
This allows you to change the placeholder text for the autocomplete search (if replace WordPress search is enabled).

##### Autocomplete Input Delay
Allows you to define delay time after input from user before retrieving results. Minimum delay time is 300 milliseconds.

And that's it - you are ready to go. 

#### Read More
There are many additional options to use the plugin with shortcodes and advanced customization options. 
Read more about them in the full documentation on [https://codemanas.github.io/cm-typesense-docs/](https://codemanas.github.io/cm-typesense-docs/).


## SwiftSearch for Typesense - by Loopstates

SwiftSearch is an open-source, direct-to-node search plugin. It queries the Typesense cluster directly from the user's browser, bypassing the WordPress database and PHP execution layers to minimize server resource consumption.

* **WordPress.org Plugin:** [SwiftSearch for Typesense](https://wordpress.org/plugins/swiftsearch-for-typesense/)
* **GitHub Repository:** [Loopstates/swiftsearch-for-typesense](https://github.com/Loopstates/swiftsearch-for-typesense)
* **Official Documentation:** [SwiftSearch Documentation](https://docs.loopstates.com/swift-search-typesense/)

### Key Capabilities
- **Direct-to-Node Queries:** Sub-millisecond browser-to-node query architecture, bypassing WordPress database and PHP layers.
- **Custom Post Type (CPT) Support:** Native indexing for Posts, Pages, Products, and custom post types or taxonomies out of the box.
- **Advanced Typesense Features:** Native support for global Synonym Sets (v0.30+ API compatible).
- **Visual Product Pinning (Merchandising):** A dedicated admin dashboard to pin specific products or posts to the top of search results for designated search queries.
- **Faceted Navigation & Metadata Mappings:** A visual drag-and-drop builder to create multi-select filters using taxonomies and metadata (ACF, price, SKU).
- **Local Search Analytics:** Displays search trends and zero-result queries directly inside the WordPress dashboard without proxy middleware.
- **WooCommerce Catalog Mode:** Replaces default WooCommerce shop and category pages with instant search and sidebar filters.
- **Page Builder Friendly:** Integrates with Elementor, Divi, and Gutenberg blocks using shortcodes (`[swift_search]`) or automatic search form replacement.
- **Developer Extensible:** Includes custom JavaScript event listeners (e.g. `swift-search:hit-rendered`) and WordPress PHP filters for query and document synchronization tuning.
- **Background Batch Syncing:** Self-scheduling indexing engine processes catalogs in batches to prevent server script timeouts.
- **GDPR & Privacy Ready:** Bypasses third-party proxy middleware, ensuring direct connectivity and complete data ownership.
- **Instant Autocomplete:** Displays matching products, posts, and custom types the moment visitors start typing.
- **Result Weighting & Tuning:** Adjust search relevance and define custom ranking weights for titles, contents, and metadata fields.
- **Automated Sync:** Real-time document indexing and synchronization triggered automatically whenever content is saved, updated, or deleted.
- **Global UI Customization:** Visually toggle results layouts, thumbnails, prices, and excerpts directly from the admin panel.
- **Translation & Multilingual Ready:** Compatible with multi-language sites and translation plugins.

### Minimum Requirements
- **PHP Version:** 8.0.0 or higher
- **WordPress Version:** 6.0 or higher

### Installation
* **Automatic:** In your WordPress Admin panel, navigate to **Plugins > Add New**, search for `SwiftSearch for Typesense`, install, and activate the plugin.
* **Manual:** Download the plugin ZIP from the [WordPress.org Plugin Directory](https://wordpress.org/plugins/swiftsearch-for-typesense/), upload it via **Plugins > Add New > Upload Plugin**, and activate it.

### Setup
Before configuring the plugin in WordPress, you need a running Typesense instance:
* **Typesense Cloud:** Set up a cluster on [Typesense Cloud](https://cloud.typesense.org). Once active, click **Generate API Keys** on your cluster dashboard to download your credentials text file.
* **Self-Hosted:** If you are running Typesense on your own server, generate your API keys following the instructions here: <RouterLink :to="`/${$site.themeConfig.typesenseLatestVersion}/api/api-keys.html`">Generate API Keys</RouterLink>.

![Typesense API Keys Generate](~@images/wordpress/api-keys-overview.png)

From the downloaded credentials file or your self-hosted setup, locate the following details:
- **Admin API Key** (required for server-side indexing).
- **Search Only API Key** (required for client-side search queries).
- **Nodes/Hostnames** (along with port number and protocol).

![Typesense Credentials File](~@images/wordpress/configuration-txt.png)

### Configuration
Once you have your credentials, navigate to **SwiftSearch** in the WordPress admin menu. The setup wizard will guide you through the configuration:

1. **Connection Settings:** Input your Typesense node host, port, protocol, and API keys. Ensure you input the **Search Only API Key** for public query requests to prevent exposing your Admin key to frontend clients.
2. **Content Settings:** Select which Post Types to index (supports Pages, Posts, Products, and Custom Post Types/CPTs). Enable the global search override to replace standard search forms.
3. **Relevance:** Define weights for your fields (e.g., matching titles higher than excerpts) and configure Synonym Sets (compatible with Typesense v0.30+ API).
4. **Search UI:** Enable or disable facets for taxonomies and custom meta fields. Choose between the standard search override or replace the WooCommerce shop catalog.
5. **Styling:** Customize colors and layout options to match your theme.
6. **Analytics:** View search logs directly inside your admin panel, including search trends and zero-result queries.
7. **Pinning (Merchandising):** Manually assign specific items to appear at the top of results for chosen keywords.
8. **Sync Management:** Perform the initial index. Future updates, deletions, and new posts sync automatically in the background.

For advanced customization (such as PHP filter hooks or custom JS event listeners), refer to the [SwiftSearch Documentation](https://docs.loopstates.com/swift-search-typesense/).

## Gorilla Search - by Gorilla Plugins

Gorilla Search adds typo-tolerant search to the search box a WordPress theme already has. Suggestions go straight from the visitor's browser to Typesense with a search-only key, and the theme itself draws the results page.

* **WordPress.org Plugin:** [Gorilla Search](https://wordpress.org/plugins/gorilla-search/)
* **Source Code:** [WordPress.org SVN, GPLv2 or later](https://plugins.svn.wordpress.org/gorilla-search/trunk/)
* **Official Documentation:** [Gorilla Search Documentation](https://docs.gorillaplugins.com/search/)

![Gorilla Search suggestions, grouped by type](~@images/wordpress/gorilla-search-suggestions.png)

### Key Capabilities
- **Uses the Theme's Search Box:** Suggestions open under search boxes made with WordPress's search form or Search block, and the theme draws the results page. No shortcode is needed.
- **Grouped Suggestions:** Posts, pages and the custom post types you choose are shown under their own headings (up to four), with one link to all results.
- **Search on Page Not Found:** The search box is already filled with the words of the missing address.
- **Fallback to WordPress Search:** WordPress's own search answers the results page until the index is complete, and whenever the Typesense server does not answer.
- **Automatic Sync:** Changes are sent to the index in the background, usually within a minute, and the index is compared with the site once a day.
- **Rebuild without Downtime:** A new index is built beside the current one, and an alias switches to it when it is complete.
- **Automatic Search-only Key:** The plugin creates a search-only key limited to the site's own collections. The admin key is never sent to the browser and can be kept in `wp-config.php`.
- **Search Insights:** The number of results-page searches of the last 7 days, and the words that found nothing, in the WordPress admin.
- **Multiple Sites on One Cluster:** Each site's collections get their own name prefix.

The free plugin searches posts, pages and custom post types. On a WooCommerce shop, product search stays with WooCommerce; searching products with Typesense is part of the paid Gorilla Search Pro.

### Minimum Requirements
- **PHP Version:** 7.4 or higher
- **WordPress Version:** 6.9 or higher
- **Typesense Version:** 30.2 recommended (the version the plugin is developed with)
- **Action Scheduler:** the free [Action Scheduler](https://wordpress.org/plugins/action-scheduler/) plugin, which runs the indexing in the background. WooCommerce already includes it.

### Installation
* **Automatic:** In your WordPress Admin panel, navigate to **Plugins > Add Plugin**, search for `Gorilla Search`, install, and activate the plugin.
* **Manual:** Download the plugin ZIP from the [WordPress.org Plugin Directory](https://wordpress.org/plugins/gorilla-search/), upload it via **Plugins > Add Plugin > Upload Plugin**, and activate it.

### Setup
Before configuring the plugin in WordPress, you need a running Typesense instance:
* **Typesense Cloud:** Set up a cluster on [Typesense Cloud](https://cloud.typesense.org). Once active, click **Generate API Keys** on your cluster dashboard to download your credentials text file.
* **Self-Hosted:** If you are running Typesense on your own server, generate your API keys following the instructions here: <RouterLink :to="`/${$site.themeConfig.typesenseLatestVersion}/api/api-keys.html`">Generate API Keys</RouterLink>. The server must be reachable from the internet over HTTPS, on port 443 or 8108, with CORS enabled, because suggestions go straight from the browser to Typesense.

![Typesense API Keys Generate](~@images/wordpress/api-keys-overview.png)

From the downloaded credentials file or your self-hosted setup, locate the following details:
- **Admin API Key** (used by your WordPress server only).
- **Node/Hostname** (with its port number, if it is not 443). For a highly available cluster, use the load-balanced hostname.

You do not need the Search Only API Key: the plugin creates its own with the Admin API Key.

### Configuration
1. As an administrator, go to **Settings > Search** in the WordPress admin (**WooCommerce > Search** if WooCommerce is active).
2. Under **Or use your own Typesense**, click **Set up** beside **I use Typesense Cloud** or **I run my own server**. The Gorilla Search plan shown above it is a hosted service of Gorilla Plugins; you do not need it with your own Typesense.
3. **Server address:** Enter the hostname with `https://` in front, for example `https://xyz.a1.typesense.net`.
4. **Admin key:** Paste the Admin API Key.
5. Click **Connect and start**. The plugin tests the address and the key before it saves them.
6. If WordPress shows a notice that Action Scheduler is needed, click **Install and activate Action Scheduler**. The index is then built in the background.
7. Answer the question about error reports with **Yes, send reports** or **No, thanks**. They are off unless you say yes, and you can change it under **Settings > Error reports**.
8. In the **Settings** tab, choose which post types to search (posts and pages are on by default) and what each suggestion shows, then click **Save settings**.

Titles and hand-written excerpts are searched by default. The switch **Search inside the text of posts and pages** adds the full text. Leave it off if a membership plugin hides text on your site: the search key in your pages can read all indexed text.

![Gorilla Search connection form for Typesense Cloud](~@images/wordpress/gorilla-search-connect.png)

![Gorilla Search settings](~@images/wordpress/gorilla-search-settings.png)

For more, including the known limitations, refer to the [Gorilla Search Documentation](https://docs.gorillaplugins.com/search/own-server/).
