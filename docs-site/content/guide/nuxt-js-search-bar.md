---
description: "Build a search interface in a Nuxt.js (Vue) app using Typesense via instantsearch.js and the typesense-instantsearch-adapter, from setup to deployed UI."
---

# Building a Search Bar in Nuxt.js

Adding full-text search capabilities to your Vue/Nuxt.js projects has never been easier. This walkthrough will take you through all the steps required to build a simple book search application using Nuxt.js and the Typesense ecosystem.

## What is Typesense?

Typesense is a modern, open-source search engine designed to deliver fast and relevant search results. It's like having a smart search bar that knows what your users want, even when they don't type it perfectly.

Picture this: you're building a digital library application. A user searches for "harrypotter sorcerers stone" (missing spaces and an apostrophe). Instead of showing "no results found" and frustrating the user, Typesense understands they're looking for "Harry Potter and the Sorcerer's Stone" and displays the exact book they want. That's the power of intelligent search!

What sets Typesense apart:

- **Speed** - Delivers search results in under 50ms, keeping your users engaged.
- **Typo tolerance** - Handles misspellings gracefully, so users always find what they need.
- **Feature-Rich** - Full-text search, Synonyms, Curation Rules, Semantic Search, Hybrid search, Conversational Search (like ChatGPT for your data), RAG, Natural Language Search, Geo Search, Vector Search and much more wrapped in a single binary for a batteries-included developer experience.
- **Simple setup** - Get started in minutes with Docker, no complex configuration needed like Elasticsearch.
- **Cost-effective** - Self-host for free, unlike expensive alternatives like Algolia.
- **Open source** - Full control over your search infrastructure, or use [Typesense Cloud](https://cloud.typesense.org) for hassle-free hosting.

## Prerequisites

This guide will use [Nuxt.js](https://nuxt.com/), a [Vue.js](https://vuejs.org/) framework for building full-stack web applications.

Please ensure you have [Node.js](https://nodejs.org/en) (version 22.22.3 or later on Node.js 22, 24.15.0 or later on Node.js 24, or Node.js 26 and later) and [Docker](https://docs.docker.com/get-docker/) installed on your machine before proceeding. You will need it to run a typesense server locally and load it with some data. This will be used as a backend for this project.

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

## Step 3: Set up your Nuxt.js project

Create a new Nuxt.js project using this command:

```shell
npm create nuxt@4.2.0 -- typesense-nuxt-search-bar --template minimal --packageManager npm --gitInit
```

This creates the project from the minimal template, installs its dependencies with npm and initializes a git repository. When it asks whether you'd like to browse and install modules, choose No: this project doesn't need any.

Once your project scaffolding is ready, navigate to the project directory:

```shell
cd typesense-nuxt-search-bar
```

Now you need to install these dependencies that will help you with implementing the search functionality. The first command also pins Nuxt, Vue and Vue Router to the versions this guide was tested with, and the second one adds the Node.js type definitions that `nuxt.config.ts` uses for `process.env`:

```shell
npm install nuxt@4.7.1 vue@3.5.47 vue-router@5.7.5 typesense@3.3.0 typesense-instantsearch-adapter@3.0.4 vue-instantsearch@4.35.0
npm install -D @types/node@20.19.43
```

Let's go over these dependencies one by one:

- **typesense**
  - Official JavaScript client for Typesense.
  - It isn't required for the UI, but it is needed if you want to interact with the Typesense server from Nuxt.js server routes.
- [**vue-instantsearch**](https://www.npmjs.com/package/vue-instantsearch?activeTab=readme)
  - A Vue library from Algolia that provides ready-to-use UI components for building search interfaces.
  - Offers components like SearchBox, Hits and others that make displaying search results easy.
  - It also abstracts state management, URL synchronization and other complex stuff.
  - By itself, it's designed to work with Algolia's hosted search service and not Typesense.
- [**typesense-instantsearch-adapter**](https://github.com/typesense/typesense-instantsearch-adapter)
  - This is the key library that acts as a bridge between `vue-instantsearch` and our self-hosted Typesense server.
  - This implements the `InstantSearch.js` adapter that `vue-instantsearch` expects.
  - Translates the `InstantSearch.js` queries to Typesense API calls.

:::tip Note
This tutorial uses vanilla CSS for styling to keep things simple and framework-agnostic. Check the full source code in the [GitHub repository](https://github.com/typesense/code-samples/tree/master/typesense-nuxt-search-bar).
:::

## Project Structure

Let's create the project structure step by step. After each step, we'll show you how the directory structure evolves.

1. After creating the basic Nuxt.js app and installing the required dependencies, your project structure should look like this:

    ```plaintext
    typesense-nuxt-search-bar/
    ├── node_modules/
    ├── app/
    │   └── app.vue
    ├── public/
    │   ├── favicon.ico
    │   └── robots.txt
    ├── .gitignore
    ├── .nuxt/
    ├── nuxt.config.ts
    ├── package-lock.json
    ├── package.json
    ├── README.md
    └── tsconfig.json
    ```

2. Update your `nuxt.config.ts` to configure environment variables:

    ```typescript
    // https://nuxt.com/docs/api/configuration/nuxt-config
    export default defineNuxtConfig({
      compatibilityDate: "2024-07-15",
      devtools: { enabled: true },
      runtimeConfig: {
        public: {
          typesense: {
            apiKey: process.env.NUXT_PUBLIC_TYPESENSE_API_KEY || "xyz",
            host: process.env.NUXT_PUBLIC_TYPESENSE_HOST || "localhost",
            port: parseInt(process.env.NUXT_PUBLIC_TYPESENSE_PORT || "8108", 10),
            protocol: process.env.NUXT_PUBLIC_TYPESENSE_PROTOCOL || "http",
            index: process.env.NUXT_PUBLIC_TYPESENSE_INDEX || "books",
          },
        },
      },
    });
    ```

    This configuration defines runtime config for Typesense connection parameters that can be overridden with environment variables.

3. Create the necessary directories:

    ```bash
    mkdir -p utils types components
    ```

4. Create the `utils/instantSearchAdapter.ts` file:

    ```bash
    touch utils/instantSearchAdapter.ts
    ```

    Your project structure should now look like this:

    ```plaintext
    typesense-nuxt-search-bar/
    ├── app/
    │   └── app.vue
    ├── components/
    ├── types/
    ├── utils/
    │   └── instantSearchAdapter.ts
    ├── public/
    │   ├── favicon.ico
    │   └── robots.txt
    ├── nuxt.config.ts
    ├── package-lock.json
    ├── package.json
    ├── README.md
    └── tsconfig.json
    ```

5. Add this code to `utils/instantSearchAdapter.ts`:

    ```typescript
    import TypesenseInstantsearchAdapter from "typesense-instantsearch-adapter";

    export const createTypesenseAdapter = (config: {
      apiKey: string;
      host: string;
      port: number;
      protocol: string;
    }) => {
      return new TypesenseInstantsearchAdapter({
        server: {
          apiKey: config.apiKey,
          nodes: [
            {
              host: config.host,
              port: config.port,
              protocol: config.protocol,
            },
          ],
        },
        additionalSearchParameters: {
          query_by: "title,authors",
          query_by_weights: "4,2",
          num_typos: 1,
          sort_by: "ratings_count:desc",
        },
      });
    };
    ```

    This utility function creates a reusable adapter that connects your Vue application to your Typesense backend. The `additionalSearchParameters` configure how Typesense searches:
    - `query_by`: Searches in both title and authors fields
    - `query_by_weights`: Prioritizes title matches (weight 4) over author matches (weight 2)
    - `num_typos`: Allows 1 typo in search queries
    - `sort_by`: Sorts results by ratings count in descending order

    :::tip Speed up the first search
    Add this `app` key to the config in `nuxt.config.ts`, with your production Typesense hostname:

    ```typescript
    app: {
      head: {
        link: [{ rel: "preconnect", href: "https://xxx.a1.typesense.net", crossorigin: "anonymous" }],
      },
    },
    ```

    The browser then opens the connection to Typesense while the page loads. More details [here](/guide/search-ui-components.md#speed-up-the-first-search).
    :::

6. Create the Book type in `types/Book.ts`:

    ```bash
    touch types/Book.ts
    ```

    Add this code:

    ```typescript
    export type Book = {
      id: string;
      title: string;
      authors: string[];
      publication_year: number;
      average_rating: number;
      image_url: string;
      ratings_count: number;
    };
    ```

7. Create the component files:

    ```bash
    touch components/Heading.vue components/SearchBar.vue components/BookList.vue components/BookCard.vue
    ```

    Your project structure should now look like this:

    ```plaintext
    typesense-nuxt-search-bar/
    ├── app/
    │   └── app.vue
    ├── components/
    │   ├── BookCard.vue
    │   ├── BookList.vue
    │   ├── Heading.vue
    │   └── SearchBar.vue
    ├── types/
    │   └── Book.ts
    ├── utils/
    │   └── instantSearchAdapter.ts
    ├── public/
    │   ├── favicon.ico
    │   └── robots.txt
    ├── nuxt.config.ts
    ├── package-lock.json
    ├── package.json
    ├── README.md
    └── tsconfig.json
    ```

8. Create the `Heading` component in `components/Heading.vue`:

    ```vue
    <template>
      <div class="Heading">
        <h1>NuxtJS Search Bar</h1>
        <div>
          powered by
          <a
            href="https://typesense.org/"
            target="_blank"
            rel="noopener noreferrer"
            id="typesense"
          >
            type<b>sense</b>|
          </a>
          &
          <svg
            id="nuxt"
            width="64"
            height="16"
            viewBox="0 0 128 32"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <path
              d="M60.32 32C60.6656 32 60.96 31.7135 60.96 31.36V16.48C60.96 16.48 61.76 17.92 63.2 20.32L69.44 31.04C69.7255 31.6384 70.359 32 70.88 32H75.2V8H70.88C70.5923 8 70.24 8.23906 70.24 8.64V23.68L67.36 18.56L61.6 8.8C61.3197 8.3026 60.7166 8 60.16 8H56V32H60.32Z"
              fill="black"
            />
            <path
              d="M116.16 14.72H118.24C118.77 14.72 119.2 14.2902 119.2 13.76V9.6H123.68V14.72H128V18.56H123.68V25.44C123.68 27.12 124.489 27.84 125.92 27.84H128V32H125.28C121.592 32 119.2 29.6114 119.2 25.6V18.56H116.16V14.72Z"
              fill="black"
            />
            <path
              d="M94.56 14.72V24.64C94.56 26.8806 93.7188 28.7695 92.48 30.08C91.2412 31.3905 89.5306 32 87.2 32C84.8694 32 82.9988 31.3905 81.76 30.08C80.5422 28.7695 79.68 26.8806 79.68 24.64V14.72H82.24C82.7859 14.72 83.3231 14.8195 83.68 15.2C84.0369 15.5593 84.16 15.7704 84.16 16.32V24.64C84.16 25.9294 84.2331 26.7259 84.8 27.36C85.3669 27.973 86.0662 28.16 87.2 28.16C88.3548 28.16 88.8731 27.973 89.44 27.36C90.0069 26.7259 90.08 25.9294 90.08 24.64V16.32C90.08 15.7704 90.2031 15.4205 90.56 15.04C90.8736 14.7057 91.2045 14.7136 91.68 14.72C91.7457 14.7209 91.9337 14.72 92 14.72H94.56Z"
              fill="black"
            />
            <path
              d="M108.16 23.04L113.6 14.72H109.44C108.916 14.72 108.45 14.9081 108.16 15.36L105.6 19.2L103.2 15.52C102.91 15.0681 102.284 14.72 101.76 14.72H97.76L103.2 22.88L97.28 32H101.44C101.96 32 102.429 31.486 102.72 31.04L105.6 26.72L108.64 31.2C108.931 31.646 109.4 32 109.92 32H114.08L108.16 23.04Z"
              fill="black"
            />
            <path
              d="M26.88 32H44.64C45.2068 32.0001 45.7492 31.8009 46.24 31.52C46.7308 31.2391 47.2367 30.8865 47.52 30.4C47.8033 29.9135 48.0002 29.3615 48 28.7998C47.9998 28.2381 47.8037 27.6864 47.52 27.2001L35.52 6.56C35.2368 6.0736 34.8907 5.72084 34.4 5.44C33.9093 5.15916 33.2066 4.96 32.64 4.96C32.0734 4.96 31.5307 5.15916 31.04 5.44C30.5493 5.72084 30.2032 6.0736 29.92 6.56L26.88 11.84L20.8 1.59962C20.5165 1.11326 20.1708 0.600786 19.68 0.32C19.1892 0.0392139 18.6467 0 18.08 0C17.5133 0 16.9708 0.0392139 16.48 0.32C15.9892 0.600786 15.4835 1.11326 15.2 1.59962L0.32 27.2001C0.0363166 27.6864 0.000246899 28.2381 3.05588e-07 28.7998C-0.000246288 29.3615 0.0367437 29.9134 0.32 30.3999C0.603256 30.8864 1.10919 31.2391 1.6 31.52C2.09081 31.8009 2.63324 32.0001 3.2 32H14.4C18.8379 32 22.068 30.0092 24.32 26.24L29.76 16.8L32.64 11.84L41.44 26.88H29.76L26.88 32ZM14.24 26.88H6.4L18.08 6.72L24 16.8L20.0786 23.636C18.5831 26.0816 16.878 26.88 14.24 26.88Z"
              fill="#00DC82"
            />
          </svg>
        </div>
      </div>
      <a
        href="https://github.com/typesense/code-samples/tree/master/typesense-nuxt-search-bar"
        target="_blank"
        rel="noopener noreferrer"
        id="githubLink"
        title="Github repo"
      >
        <svg
          stroke="currentColor"
          fill="currentColor"
          strokeWidth="0"
          viewBox="0 0 496 512"
          height="1em"
          width="1em"
          xmlns="http://www.w3.org/2000/svg"
        >
          <path
            d="M165.9 397.4c0 2-2.3 3.6-5.2 3.6-3.3.3-5.6-1.3-5.6-3.6 0-2 2.3-3.6 5.2-3.6 3-.3 5.6 1.3 5.6 3.6zm-31.1-4.5c-.7 2 1.3 4.3 4.3 4.9 2.6 1 5.6 0 6.2-2s-1.3-4.3-4.3-5.2c-2.6-.7-5.5.3-6.2 2.3zm44.2-1.7c-2.9.7-4.9 2.6-4.6 4.9.3 2 2.9 3.3 5.9 2.6 2.9-.7 4.9-2.6 4.6-4.6-.3-1.9-3-3.2-5.9-2.9zM244.8 8C106.1 8 0 113.3 0 252c0 110.9 69.8 205.8 169.5 239.2 12.8 2.3 17.3-5.6 17.3-12.1 0-6.2-.3-40.4-.3-61.4 0 0-70 15-84.7-29.8 0 0-11.4-29.1-27.8-36.6 0 0-22.9-15.7 1.6-15.4 0 0 24.9 2 38.6 25.8 21.9 38.6 58.6 27.5 72.9 20.9 2.3-16 8.8-27.1 16-33.7-55.9-6.2-112.3-14.3-112.3-110.5 0-27.5 7.6-41.3 23.6-58.9-2.6-6.5-11.1-33.3 2.6-67.9 20.9-6.5 69 27 69 27 20-5.6 41.5-8.5 62.8-8.5s42.8 2.9 62.8 8.5c0 0 48.1-33.6 69-27 13.7 34.7 5.2 61.4 2.6 67.9 16 17.7 25.8 31.5 25.8 58.9 0 96.5-58.9 104.2-114.8 110.5 9.2 7.9 17 22.9 17 46.4 0 33.7-.3 75.4-.3 83.6 0 6.5 4.6 14.4 17.3 12.1C428.2 457.8 496 362.9 496 252 496 113.3 383.5 8 244.8 8zM97.2 352.9c-1.3 1-1 3.3.7 5.2 1.6 1.6 3.9 2.3 5.2 1 1.3-1 1-3.3-.7-5.2-1.6-1.6-3.9-2.3-5.2-1zm-10.8-8.1c-.7 1.3.3 2.9 2.3 3.9 1.6 1 3.6.7 4.3-.7.7-1.3-.3-2.9-2.3-3.9-2-.6-3.6-.3-4.3.7zm32.4 35.6c-1.6 1.3-1 4.3 1.3 6.2 2.3 2.3 5.2 2.6 6.5 1 1.3-1.3.7-4.3-1.3-6.2-2.2-2.3-5.2-2.6-6.5-1zm-11.4-14.7c-1.6 1-1.6 3.6 0 5.9 1.6 2.3 4.3 3.3 5.6 2.3 1.6-1.3 1.6-3.9 0-6.2-1.4-2.3-4-3.3-5.6-2z"
          ></path>
        </svg>
      </a>
    </template>
    ```

9. Create the `SearchBar` component in `components/SearchBar.vue`:

    ```vue
    <script setup lang="ts">
    import { AisSearchBox } from "vue-instantsearch/vue3/es";
    </script>

    <template>
      <div class="search-container">
        <ais-search-box
          placeholder="Search for books by title or author..."
          :class-names="{
            'ais-SearchBox-form': 'search-form',
            'ais-SearchBox-input': 'search-input',
            'ais-SearchBox-submit': 'search-button',
            'ais-SearchBox-reset': 'reset-button',
          }"
        >
          <template #submit-icon>
            <svg
              class="search-icon"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
              xmlns="http://www.w3.org/2000/svg"
            >
              <path
                stroke-linecap="round"
                stroke-linejoin="round"
                stroke-width="2"
                d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
              />
            </svg>
          </template>
          <template #reset-icon>
            <svg
              class="close-icon"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
              xmlns="http://www.w3.org/2000/svg"
            >
              <path
                stroke-linecap="round"
                stroke-linejoin="round"
                stroke-width="2"
                d="M6 18L18 6M6 6l12 12"
              />
            </svg>
          </template>
          <template #loading-indicator>
            <div class="loading-spinner" />
          </template>
        </ais-search-box>
      </div>
    </template>
    ```

    The `AisSearchBox` component from `vue-instantsearch` handles the search query internally through the InstantSearch context. This component will be a child of the `AisInstantSearch` component and automatically passes the user's search query to the InstantSearch context. This approach automatically handles input management, debouncing, and state synchronization.

10. Create the `BookList` component in `components/BookList.vue`:

    ```vue
    <script setup lang="ts">
    import { AisHits } from "vue-instantsearch/vue3/es";
    import type { Book } from "../types/Book";
    import BookCard from "./BookCard.vue";
    </script>

    <template>
      <ais-hits>
        <template #default="{ items }">
          <div v-if="items.length === 0" class="empty-state">
            No books found. Try a different search term.
          </div>
          <div v-else class="book-list">
            <BookCard
              v-for="item in items"
              :key="item.objectID"
              :book="item as Book"
            />
          </div>
        </template>
      </ais-hits>
    </template>
    ```

    This component uses the `AisHits` component from `vue-instantsearch` which automatically connects to the nearest parent `AisInstantSearch` context and provides access to the current search results.

11. Create the `BookCard` component in `components/BookCard.vue`:

    ```vue
    <script setup lang="ts">
    import type { Book } from "../types/Book";
    import { ref } from "vue";

    const props = defineProps<{
      book: Book;
    }>();

    const imageError = ref(false);

    const handleImageError = () => {
      imageError.value = true;
    };
    </script>

    <template>
      <div class="book-card">
        <div class="book-image-container">
          <img
            v-if="book.image_url && !imageError"
            :src="book.image_url"
            :alt="book.title"
            class="book-image"
            @error="handleImageError"
          />
          <div v-else class="no-image">No Image</div>
        </div>
        <div class="book-info">
          <h3 class="book-title">{{ book.title }}</h3>
          <p class="book-author">By: {{ book.authors.join(", ") }}</p>
          <p class="book-year">Published: {{ book.publication_year }}</p>
          <div class="rating-container">
            <div class="star-rating">
              {{ "★".repeat(Math.round(book.average_rating)) }}
            </div>
            <span class="rating-text">
              {{ book.average_rating.toFixed(1) }} ({{
                book.ratings_count.toLocaleString()
              }}
              ratings)
            </span>
          </div>
        </div>
      </div>
    </template>
    ```

12. Finally, update your `app/app.vue` to use these components:

    ```vue
    <script setup lang="ts">
    import { AisInstantSearch } from "vue-instantsearch/vue3/es";
    import { createTypesenseAdapter } from "../utils/instantSearchAdapter";
    import Heading from "../components/Heading.vue";
    import SearchBar from "../components/SearchBar.vue";
    import BookList from "../components/BookList.vue";

    const config = useRuntimeConfig();
    const typesenseConfig = config.public.typesense;

    const typesenseAdapter = createTypesenseAdapter({
      apiKey: typesenseConfig.apiKey,
      host: typesenseConfig.host,
      port: typesenseConfig.port,
      protocol: typesenseConfig.protocol,
    });

    useHead({
      title: "Nuxt.js Search Bar",
      meta: [
        {
          name: "description",
          content: "Search through our collection of books",
        },
      ],
      link: [
        {
          rel: "icon",
          type: "image/png",
          href: "/favicon.png",
        },
      ],
    });
    </script>

    <template>
      <div class="app-container">
        <div class="app-content">
          <AisInstantSearch
            :search-client="typesenseAdapter.searchClient"
            :index-name="typesenseConfig.index"
          >
            <Heading />
            <SearchBar />
            <BookList />
          </AisInstantSearch>
        </div>
      </div>
    </template>
    ```

    This is the main app component that brings together all the required components. Notice that our `SearchBar` and `BookList` components are direct descendants of the `AisInstantSearch` component so that they have access to the InstantSearch context. We pass the `typesenseAdapter` that we created in the utils directory as the `searchClient` to the `AisInstantSearch` component.

    The app links to `/favicon.png`, which the minimal template doesn't include. Download it from the source code into `public/`:

    ```shell
    curl -o public/favicon.png https://raw.githubusercontent.com/typesense/code-samples/master/typesense-nuxt-search-bar/public/favicon.png
    ```

13. Create a `.env` file for local development:

    ```bash
    touch .env
    ```

    Add your Typesense configuration:

    ```bash
    NUXT_PUBLIC_TYPESENSE_API_KEY=xyz
    NUXT_PUBLIC_TYPESENSE_HOST=localhost
    NUXT_PUBLIC_TYPESENSE_PORT=8108
    NUXT_PUBLIC_TYPESENSE_PROTOCOL=http
    NUXT_PUBLIC_TYPESENSE_INDEX=books
    ```

14. Run the application:

    ```bash
    npm run dev
    ```

    This will start the development server. Open [http://localhost:3000](http://localhost:3000) in your browser and you should see the search interface with the book search results.

You've successfully built a search interface with Nuxt.js and Typesense!

## Final Output

Here's how the final output should look like:

![Nuxt.js Search Bar Final Output](~@images/nuxt-search-bar/final-output.png)

## Source Code

Here's the complete source code for this project on GitHub:

[https://github.com/typesense/code-samples/tree/master/typesense-nuxt-search-bar](https://github.com/typesense/code-samples/tree/master/typesense-nuxt-search-bar)

## Related Examples

Here's another related example that shows you how to build a search bar in a Nuxt.js application:

[Guitar Chords Search with Nuxt.js](https://github.com/typesense/showcase-guitar-chords-search-nuxt-js)

## Need Help?

Read our [Help](/help.md) section for information on how to get additional help.
