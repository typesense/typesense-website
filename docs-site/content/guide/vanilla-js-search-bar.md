---
title: "Build a JavaScript Search Bar with Typesense"
description: "Build a typo-tolerant book search interface using plain JavaScript (no framework) and the Typesense ecosystem, from project setup to a working UI."
---

# Building a Search Bar in Vanilla JavaScript

You don't need a fancy framework to work with Typesense. This walkthrough will take you through all the steps required to build a simple book search application using Vanilla JavaScript and the Typesense ecosystem.

## What is Typesense?

Typesense is a fast, typo-tolerant search engine that you can use to add search functionality to your applications. Think of it like having your own mini Google, but for your data.

Here's a simple example: imagine you're building a bookstore website with thousands of books. Without a search engine, users would have to scroll through endless pages to find what they want. With Typesense, they can simply type "hary poter" (yes, with typos!) and still find "Harry Potter" instantly.

What makes Typesense special:

- **Fast** - Returns results in milliseconds, even with millions of records.
- **Typo-tolerant** - Understands what users mean, even when they misspell words.
- **Feature-Rich** - Full-text search, Synonyms, Curation Rules, Semantic Search, Hybrid search, Conversational Search (like ChatGPT for your data), RAG, Natural Language Search, Geo Search, Vector Search and much more wrapped in a single binary for a batteries-included developer experience.
- **Easy to set up** - Get it running in minutes with Docker, unlike complex alternatives like Elasticsearch.
- **Free to self-host** - No licensing costs, unlike paid alternatives like Algolia.
- **Open source** - Free to use and self-host, or use [Typesense Cloud](https://cloud.typesense.org) for a managed experience.

## Prerequisites

This guide will use [Vite](https://vitejs.dev/), a modern build tool that provides a fast development experience for vanilla JavaScript projects.

Please ensure you have [Node.js](https://nodejs.org/en) (version `^20.19.0 || >=22.12.0`) and [Docker](https://docs.docker.com/get-docker/) installed on your machine before proceeding. You will need it to run a typesense server locally and load it with some data. This will be used as a backend for this project.

This guide will use a Linux environment, but you can adapt the commands to your operating system.

## Step 1: Setup your Typesense server

Once Docker is installed, you can run a Typesense container in the background using the following commands:

- Create a folder that will store all searchable data stored for Typesense:

  ```shell
  mkdir "$(pwd)"/typesense-data
  ```

- Run the Docker container:

  <Tabs :tabs="['Shell']">
    <template v-slot:Shell>

  ```bash
  export TYPESENSE_API_KEY=xyz
    docker run -p 8108:8108 \
      -v"$(pwd)"/typesense-data:/data typesense/typesense:{{ $site.themeConfig.typesenseLatestVersion }} \
      --data-dir /data \
      --api-key=$TYPESENSE_API_KEY \
      --enable-cors \
      -d
  ```

    </template>
  </Tabs>

- Verify if your Docker container was created properly:

  ```shell
  docker ps
  ```

- You should see the Typesense container running without any issues:

  ```shell
  CONTAINER ID   IMAGE                      COMMAND                  CREATED       STATUS       PORTS                                         NAMES
  82dd6bdfaf66   typesense/typesense:latest   "/opt/typesense-serv…"   1 min ago   Up 1 minutes   0.0.0.0:8108->8108/tcp, [::]:8108->8108/tcp   nostalgic_babbage
  ```

- That's it! You are now ready to create collections and load data into your Typesense server.

:::tip
You can also set up a managed Typesense cluster on [Typesense Cloud](https://cloud.typesense.org) for a fully managed experience with a management UI, high availability, globally distributed search nodes and more.
:::

## Step 2: Create a new books collection and load sample dataset into Typesense

Typesense needs you to create a <RouterLink :to="`/${$site.themeConfig.typesenseLatestVersion}/api/collections.html`">collection</RouterLink> in order to search through documents. A collection is a named container that defines a schema and stores indexed documents for search. Collection bundles three things together:

  1. Schema
  2. Document
  3. Index

You can create the books collection for this project using this `curl` command:

```shell
curl "http://localhost:8108/collections" \
      -X POST \
      -H "Content-Type: application/json" \
      -H "X-TYPESENSE-API-KEY: ${TYPESENSE_API_KEY}" \
      -d '{
        "name": "books",
        "fields": [
          {"name": "title", "type": "string", "facet": false},
          {"name": "authors", "type": "string[]", "facet": true},
          {"name": "publication_year", "type": "int32", "facet": true},
          {"name": "average_rating", "type": "float", "facet": true},
          {"name": "image_url", "type": "string", "facet": false},
          {"name": "ratings_count", "type": "int32", "facet": true}
        ],
        "default_sorting_field": "ratings_count"
      }'
```

Now that the collection is set up, we can load the sample dataset.

1. Download the sample dataset:

    ```shell
    curl -O https://dl.typesense.org/datasets/books.jsonl.gz
    ```

2. Unzip the dataset:

    ```shell
    gunzip books.jsonl.gz
    ```

3. Load the dataset in to Typesense:

    ```shell
    curl "http://localhost:8108/collections/books/documents/import" \
          -X POST \
          -H "X-TYPESENSE-API-KEY: ${TYPESENSE_API_KEY}" \
          --data-binary @books.jsonl
    ```

You should see a bunch of success messages if the data load is successful.

Now you're ready to actually build the application.

## Step 3: Set up your Vite project

Create a new Vite project using this command:

```shell
npm create vite@8.3.0 typesense-vanilla-js-search -- --template vanilla --no-interactive
```

This will scaffold a new vanilla JavaScript project with Vite.

Once your project scaffolding is ready, navigate to the project directory and install these three dependencies that will help you with implementing the search functionality:

```shell
cd typesense-vanilla-js-search
npm install
npm i typesense@2.1.0 typesense-instantsearch-adapter@2.9.0 instantsearch.js@4.125.0
```

Let's go over these dependencies one by one:

- **typesense**
  - Official JavaScript client for Typesense.
  - It isn't required for the UI, but it is needed if you want to interact with the Typesense server programmatically.
- [**instantsearch.js**](https://www.npmjs.com/package/instantsearch.js)
  - A vanilla JavaScript library from Algolia that provides ready-to-use UI widgets for building search interfaces.
  - Offers widgets like `searchBox`, `hits`, `stats` and others that make displaying search results easy.
  - It also abstracts state management, URL synchronization and other complex stuff.
  - By itself, it's designed to work with Algolia's hosted search service and not Typesense.
- [**typesense-instantsearch-adapter**](https://github.com/typesense/typesense-instantsearch-adapter)
  - This is the key library that acts as a bridge between `instantsearch.js` and our self-hosted Typesense server.
  - This implements the `InstantSearch.js` adapter that `instantsearch.js` expects.
  - Translates the `InstantSearch.js` queries to Typesense API calls.

## Project Structure

Let's create the project structure step by step. After each step, we'll show you how the directory structure evolves.

1. After creating the basic Vite app and installing the required dependencies, your project structure should look like this:

    ```plaintext
    typesense-vanilla-js-search/
    ├── node_modules/
    ├── public/
    │   └── vite.svg
    ├── src/
    │   ├── counter.js
    │   ├── javascript.svg
    │   ├── main.js
    │   └── style.css
    ├── .gitignore
    ├── index.html
    ├── package-lock.json
    └── package.json
    ```

2. Create the `typesense.js` file in the `src` directory:

    ```bash
    touch src/typesense.js
    ```

    Your project structure should now look like this:

    ```plaintext
    typesense-vanilla-js-search/
    ├── public/
    │   └── vite.svg
    ├── src/
    │   ├── counter.js
    │   ├── javascript.svg
    │   ├── main.js
    │   ├── style.css
    │   └── typesense.js
    ├── .gitignore
    ├── index.html
    ├── package-lock.json
    └── package.json
    ```

3. Copy this code into `src/typesense.js`:

    ```javascript
    import TypesenseInstantSearchAdapter from "typesense-instantsearch-adapter";

    export const typesenseInstantsearchAdapter = new TypesenseInstantSearchAdapter({
      server: {
        apiKey: import.meta.env.VITE_TYPESENSE_API_KEY || "xyz",
        nodes: [
          {
            host: import.meta.env.VITE_TYPESENSE_HOST || "localhost",
            port: Number(import.meta.env.VITE_TYPESENSE_PORT) || 8108,
            protocol: import.meta.env.VITE_TYPESENSE_PROTOCOL || "http",
          },
        ],
      },
      additionalSearchParameters: {
        query_by: "title,authors",
      },
    });
    ```

    This config file creates a reusable adapter that connects your application to your Typesense Backend. It can take in a bunch of additional search parameters like sort by, number of typos, etc.

    :::tip
    Note that Vite uses `import.meta.env` for environment variables, and public variables must be prefixed with `VITE_`.
    :::

4. Update the `index.html` file with the search UI structure:

    ```html
    <!doctype html>
    <html lang="en">
      <head>
        <meta charset="UTF-8" />
        <link rel="icon" type="image/png" href="/favicon.png" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <title>Book Search | Typesense + Vanilla JS</title>
        <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/instantsearch.css@8/themes/satellite-min.css" />
      </head>
      <body>
        <a
          href="https://github.com/typesense/code-samples/tree/master/typesense-vanilla-js-search"
          target="_blank"
          rel="noopener noreferrer"
          class="github-link"
          title="Github repo"
        >
          <svg
            stroke="currentColor"
            fill="currentColor"
            stroke-width="0"
            viewBox="0 0 496 512"
            height="1em"
            width="1em"
            xmlns="http://www.w3.org/2000/svg"
          >
            <path d="M165.9 397.4c0 2-2.3 3.6-5.2 3.6-3.3.3-5.6-1.3-5.6-3.6 0-2 2.3-3.6 5.2-3.6 3-.3 5.6 1.3 5.6 3.6zm-31.1-4.5c-.7 2 1.3 4.3 4.3 4.9 2.6 1 5.6 0 6.2-2s-1.3-4.3-4.3-5.2c-2.6-.7-5.5.3-6.2 2.3zm44.2-1.7c-2.9.7-4.9 2.6-4.6 4.9.3 2 2.9 3.3 5.9 2.6 2.9-.7 4.9-2.6 4.6-4.6-.3-1.9-3-3.2-5.9-2.9zM244.8 8C106.1 8 0 113.3 0 252c0 110.9 69.8 205.8 169.5 239.2 12.8 2.3 17.3-5.6 17.3-12.1 0-6.2-.3-40.4-.3-61.4 0 0-70 15-84.7-29.8 0 0-11.4-29.1-27.8-36.6 0 0-22.9-15.7 1.6-15.4 0 0 24.9 2 38.6 25.8 21.9 38.6 58.6 27.5 72.9 20.9 2.3-16 8.8-27.1 16-33.7-55.9-6.2-112.3-14.3-112.3-110.5 0-27.5 7.6-41.3 23.6-58.9-2.6-6.5-11.1-33.3 2.6-67.9 20.9-6.5 69 27 69 27 20-5.6 41.5-8.5 62.8-8.5s42.8 2.9 62.8 8.5c0 0 48.1-33.6 69-27 13.7 34.7 5.2 61.4 2.6 67.9 16 17.7 25.8 31.5 25.8 58.9 0 96.5-58.9 104.2-114.8 110.5 9.2 7.9 17 22.9 17 46.4 0 33.7-.3 75.4-.3 83.6 0 6.5 4.6 14.4 17.3 12.1C428.2 457.8 496 362.9 496 252 496 113.3 383.5 8 244.8 8zM97.2 352.9c-1.3 1-1 3.3.7 5.2 1.6 1.6 3.9 2.3 5.2 1 1.3-1 1-3.3-.7-5.2-1.6-1.6-3.9-2.3-5.2-1zm-10.8-8.1c-.7 1.3.3 2.9 2.3 3.9 1.6 1 3.6.7 4.3-.7.7-1.3-.3-2.9-2.3-3.9-2-.6-3.6-.3-4.3.7zm32.4 35.6c-1.6 1.3-1 4.3 1.3 6.2 2.3 2.3 5.2 2.6 6.5 1 1.3-1.3.7-4.3-1.3-6.2-2.2-2.3-5.2-2.6-6.5-1zm-11.4-14.7c-1.6 1-1.6 3.6 0 5.9 1.6 2.3 4.3 3.3 5.6 2.3 1.6-1.3 1.6-3.9 0-6.2-1.4-2.3-4-3.3-5.6-2z"></path>
          </svg>
        </a>
        <div id="app">
          <header class="header">
            <h1>Vanilla JS Search Bar</h1>
            <p class="subtitle">
              powered by
              <a href="https://typesense.org/" target="_blank" rel="noopener noreferrer">
                type<strong>sense</strong>|
              </a>
              &amp;
              <svg class="js-logo" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 630 630">
                <rect width="630" height="630" fill="#f7df1e"/>
                <path d="m423.2 492.19c12.69 20.72 29.2 35.95 58.4 35.95 24.53 0 40.2-12.26 40.2-29.2 0-20.3-16.1-27.49-43.1-39.3l-14.8-6.35c-42.72-18.2-71.1-41-71.1-89.2 0-44.4 33.83-78.2 86.7-78.2 37.64 0 64.7 13.1 84.2 47.4l-46.1 29.6c-10.15-18.2-21.1-25.37-38.1-25.37-17.34 0-28.33 11-28.33 25.37 0 17.76 11 24.95 36.4 35.95l14.8 6.34c50.3 21.57 78.7 43.56 78.7 93 0 53.3-41.87 82.5-98.1 82.5-54.98 0-90.5-26.2-107.88-60.54zm-209.13 5.13c9.3 16.5 17.76 30.45 38.1 30.45 19.45 0 31.72-7.61 31.72-37.2v-201.3h59.2v202.1c0 61.3-35.94 89.2-88.4 89.2-47.4 0-74.85-24.53-88.81-54.075z"/>
              </svg>
            </p>
          </header>

          <main class="search-container">
            <div class="search-box-container">
              <div id="searchbox"></div>
            </div>

            <div id="stats" class="results-count"></div>
            
            <div id="hits" class="book-grid"></div>
          </main>
        </div>
        <script type="module" src="/src/main.js"></script>
      </body>
    </html>
    ```

    The HTML structure provides container elements (`#searchbox`, `#stats`, `#hits`) that the InstantSearch widgets will mount to.

    The page loads its favicon from `public/`. Download it from the source code:

    ```bash
    curl -o public/favicon.png https://raw.githubusercontent.com/typesense/code-samples/master/typesense-vanilla-js-search/public/favicon.png
    ```

    :::tip Speed up the first search
    Add this line to the `<head>` of `index.html`, with your production Typesense hostname:

    ```html
    <link rel="preconnect" href="https://xxx.a1.typesense.net" crossorigin>
    ```

    The browser then opens the connection to Typesense while the page loads. More details [here](/guide/search-ui-components.md#speed-up-the-first-search).
    :::

5. Now let's implement the main search functionality. Replace the contents of `src/main.js` with:

    :::tip Note
    Since styling is not the main focus of this guide, we've excluded the CSS. You can find the complete stylesheet in the [source code](https://github.com/typesense/code-samples/tree/master/typesense-vanilla-js-search).
    :::

    ```javascript
    import './style.css';
    import { typesenseInstantsearchAdapter } from './typesense.js';
    import instantsearch from 'instantsearch.js';
    import { searchBox, hits, stats, configure } from 'instantsearch.js/es/widgets';

    const search = instantsearch({
      indexName: 'books',
      searchClient: typesenseInstantsearchAdapter.searchClient,
      future: {
        preserveSharedStateOnUnmount: true,
      },
    });

    search.addWidgets([
      configure({
        hitsPerPage: 12,
      }),
      searchBox({
        container: '#searchbox',
        placeholder: 'Search by title or author...',
        showReset: true,
        showSubmit: true,
        cssClasses: {
          form: 'search-form',
          input: 'search-input',
          submit: 'search-submit',
          reset: 'search-reset',
        },
      }),
      stats({
        container: '#stats',
        templates: {
          text(data, { html }) {
            if (data.hasManyResults) {
              return html`${data.nbHits.toLocaleString()} results found`;
            } else if (data.hasOneResult) {
              return html`1 result found`;
            } else {
              return html`No results found`;
            }
          },
        },
      }),
      hits({
        container: '#hits',
        templates: {
          item(hit, { html, components }) {
            const stars = '★'.repeat(Math.round(hit.average_rating || 0));
            return html`
              <div class="book-card">
                ${hit.image_url ? html`
                  <div class="book-image-container">
                    <img 
                      src="${hit.image_url}" 
                      alt="Cover of ${hit.title}" 
                      class="book-image"
                    />
                  </div>
                ` : ''}
                <div class="book-info">
                  <h3 class="book-title">${components.Highlight({ attribute: 'title', hit })}</h3>
                  <p class="book-author">${hit.authors?.join(', ') || 'Unknown Author'}</p>
                  <div class="rating-container">
                    <span class="star-rating">${stars}</span>
                    <span class="rating-text">
                      ${hit.average_rating?.toFixed(1) || '0'} (${hit.ratings_count?.toLocaleString() || 0} ratings)
                    </span>
                  </div>
                  ${hit.publication_year ? html`<p class="book-year">Published: ${hit.publication_year}</p>` : ''}
                </div>
              </div>
            `;
          },
          empty(results, { html }) {
            return html`
              <div class="no-results">
                <h3>No books found</h3>
                <p>Try adjusting your search or try different keywords.</p>
              </div>
            `;
          },
        },
      }),
    ]);

    search.start();
    ```

    Unlike React-based frameworks, vanilla JavaScript with InstantSearch uses a widget-based architecture where each widget mounts to a DOM element by its container selector. Let's break down the key parts:

    - **`instantsearch()`** - Creates the main search instance, connecting to our Typesense backend via the adapter.
    - **`configure()`** - Sets global search parameters like `hitsPerPage`.
    - **`searchBox()`** - Renders the search input field. The widget automatically handles complex parts like debouncing and state management.
    - **`stats()`** - Displays the number of results found using a custom template.
    - **`hits()`** - Renders the search results using custom HTML templates with the `html` tagged template literal.

    The `components.Highlight()` function is provided by InstantSearch to highlight matching text in the search results.

6. Your final project structure should now look like this:

    ```plaintext
    typesense-vanilla-js-search/
    ├── public/
    │   ├── favicon.png
    │   └── vite.svg
    ├── src/
    │   ├── counter.js
    │   ├── javascript.svg
    │   ├── main.js
    │   ├── style.css
    │   └── typesense.js
    ├── .gitignore
    ├── index.html
    ├── package-lock.json
    └── package.json
    ```

7. Running the application using Vite:

    ```shell
    npm run dev
    ```

    This will start a development server. Open [http://localhost:5173](http://localhost:5173) in your browser to see the application.

That's it! You've successfully built a search interface with vanilla JavaScript and Typesense!

## What if I don't want to use build tools or package managers?

If you prefer not to use Vite or npm/yarn, you can load the libraries directly from CDN and use plain HTML and JavaScript files. Here's a minimal working example:

  ```html
  <!DOCTYPE html>
  <html>
    <head>
      <title>Simple Typesense Search</title>
      <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/instantsearch.css@8/themes/satellite-min.css" />
    </head>
    <body>
      <div id="searchbox"></div>
      <div id="hits"></div>

      <script src="https://cdn.jsdelivr.net/npm/instantsearch.js@4.125.0"></script>
      <script src="https://cdn.jsdelivr.net/npm/typesense-instantsearch-adapter@2.9.0/dist/typesense-instantsearch-adapter.min.js"></script>

      <script>
        const typesenseInstantsearchAdapter = new TypesenseInstantSearchAdapter({
          server: {
            apiKey: 'xyz',
            nodes: [
              {
                host: 'localhost',
                port: 8108,
                protocol: 'http',
              },
            ],
          },
          additionalSearchParameters: {
            query_by: 'title,authors',
          },
        })

        const searchClient = typesenseInstantsearchAdapter.searchClient

        const search = instantsearch({
          searchClient,
          indexName: 'books',
        })

        search.addWidgets([
          instantsearch.widgets.searchBox({
            container: '#searchbox',
          }),
          instantsearch.widgets.hits({
            container: '#hits',
            templates: {
              item: hit => `
                <div>
                  <h3>${hit.title}</h3>
                  <p>${hit.authors?.join(', ')}</p>
                </div>
              `,
            },
          }),
        ])

        search.start()
      </script>
    </body>
  </html>
  ```

Just save this as `index.html` and open it in your browser. It will work as long as you have a Typesense server running on `localhost:8108`.

## Final Output

Here's how the final output should look like:

![Vanilla JS Search Bar Final Output](~@images/vanilla-js-search-bar/final-output.png)

## Source Code

Here's the complete source code for this project on GitHub:

[https://github.com/typesense/code-samples/tree/master/typesense-vanilla-js-search](https://github.com/typesense/code-samples/tree/master/typesense-vanilla-js-search)

## Related Examples

Here's another related example that shows you how to build a search bar with vanilla JavaScript:

[E-commerce Store with InstantSearch.js](https://github.com/typesense/typesense-instantsearch-demo)

## Need Help?

Read our [Help](/help.md) section for information on how to get additional help.
