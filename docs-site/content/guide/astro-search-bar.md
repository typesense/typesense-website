---
title: "Build an Astro Search Bar with Typesense"
description: "Build a typo-tolerant book search interface in an Astro site using Typesense and the typesense-instantsearch-adapter, from project setup to a working UI."
---

# Building a Search Bar in Astro

This guide walks you through building a full-text search interface in Astro using Typesense. You'll create a simple book search application that demonstrates how to integrate the Typesense ecosystem with your Astro projects.

## What is Typesense?

Typesense is a lightning-fast, typo-tolerant search engine that makes it easy to add powerful search to your applications. Think of it as your personal search assistant that understands what users are looking for, even when they make mistakes.

Here's a real-world scenario: you're building an online recipe site with thousands of recipes. Without search, users would need to browse through categories and pages hoping to find what they need. With Typesense, they can type "choclate cake" (notice the typo?) and instantly get results for "chocolate cake" - no frustration, no lost users!

Why developers choose Typesense:

- **Blazing fast** - Search results appear in milliseconds, even across millions of documents.
- **Typo-tolerant** - Automatically corrects spelling mistakes so users find what they need.
- **Feature-Rich** - Full-text search, Synonyms, Curation Rules, Semantic Search, Hybrid search, Conversational Search (like ChatGPT for your data), RAG, Natural Language Search, Geo Search, Vector Search and much more wrapped in a single binary for a batteries-included developer experience.
- **Simple setup** - Get started in minutes with Docker, no complex configuration needed like Elasticsearch.
- **Cost-effective** - Self-host for free, unlike expensive alternatives like Algolia.
- **Open source** - Full control over your search infrastructure, or use [Typesense Cloud](https://cloud.typesense.org) for hassle-free hosting.

## Prerequisites

This guide will use [Astro](https://astro.build/), a modern web framework for building fast, content-focused websites with any UI framework or none at all.

Please ensure you have [Node.js](https://nodejs.org/en) (version 22.19.0 or later) and [Docker](https://docs.docker.com/get-docker/) installed on your machine before proceeding. You will need it to run a typesense server locally and load it with some data. This will be used as a backend for this project.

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

## Step 3: Set up your Astro project

Create a new Astro project using this command:

```shell
npm create astro@4.13.2 -- typesense-astro-search --template minimal --ref astro@5.18.2 --yes
```

This uses the minimal (empty) template from the Astro 5.18.2 release. We will be creating our own folder structure and files. The `--yes` flag accepts the default values for the rest of the options.

Once your project scaffolding is ready, navigate to the project directory:

```shell
cd typesense-astro-search
```

Now you need to install these three dependencies that will help you with implementing the search functionality. Use this command to install them:

```shell
npm i typesense@2.1.0 typesense-instantsearch-adapter@2.9.0 instantsearch.js@4.125.0
```

Let's go over these dependencies one by one:

- **typesense**
  - Official JavaScript client for Typesense.
  - It isn't required for the UI, but it is needed if you want to interact with the Typesense server from Astro API routes.
- [**instantsearch.js**](https://www.npmjs.com/package/instantsearch.js)
  - A vanilla JavaScript library from Algolia that provides ready-to-use UI widgets for building search interfaces.
  - Offers widgets like `searchBox`, `hits`, `stats` and others that make displaying search results easy.
  - It also abstracts state management, URL synchronization and other complex stuff.
  - By itself, it's designed to work with Algolia's hosted search service and not Typesense.
- [**typesense-instantsearch-adapter**](https://github.com/typesense/typesense-instantsearch-adapter)
  - This is the key library that acts as a bridge between `instantsearch.js` and our self-hosted Typesense server.
  - This implements the adapter that `instantsearch.js` expects.
  - Translates the `instantsearch.js` queries to Typesense API calls.

## Project Structure

Let's create the project structure step by step. After each step, we'll show you how the directory structure evolves.

1. After creating the basic Astro app and installing the required dependencies, your project structure should look like this:

   ```plaintext
   typesense-astro-search/
   ├── .vscode/
   ├── node_modules/
   ├── public/
   │   ├── favicon.ico
   │   └── favicon.svg
   ├── src/
   │   └── pages/
   │       └── index.astro
   ├── .gitignore
   ├── astro.config.mjs
   ├── package-lock.json
   ├── package.json
   ├── README.md
   └── tsconfig.json
   ```

2. Replace the contents of `tsconfig.json` with this:

   ```json
   {
     "extends": "astro/tsconfigs/strict",
     "include": [".astro/types.d.ts", "**/*"],
     "exclude": ["dist"],
     "compilerOptions": {
       "module": "ESNext",
       "moduleResolution": "bundler",
       "jsx": "react-jsx",
       "jsxImportSource": "react"
     }
   }
   ```

3. Create `src/env.d.ts`, which types the environment variables the app reads:

   ```bash
   touch src/env.d.ts
   ```

   Add this to `src/env.d.ts`:

   ```typescript
   interface ImportMetaEnv {
     readonly PUBLIC_TYPESENSE_API_KEY: string;
     readonly PUBLIC_TYPESENSE_HOST: string;
     readonly PUBLIC_TYPESENSE_PORT: number;
     readonly PUBLIC_TYPESENSE_PROTOCOL: string;
     readonly PUBLIC_TYPESENSE_COLLECTION: string;
   }

   interface ImportMeta {
     readonly env: ImportMetaEnv;
   }
   ```

4. Create the `utils` directory and `typesense.ts` file:

   ```bash
   mkdir -p src/utils
   touch src/utils/typesense.ts
   ```

   Your project structure should now look like this:

   ```plaintext
   typesense-astro-search/
   ├── public/
   │   ├── favicon.ico
   │   └── favicon.svg
   ├── src/
   │   ├── pages/
   │   │   └── index.astro
   │   ├── utils/
   │   │   └── typesense.ts
   │   └── env.d.ts
   ├── astro.config.mjs
   ├── package-lock.json
   ├── package.json
   └── tsconfig.json
   ```

5. Copy this code into `src/utils/typesense.ts`:

   ```typescript
   import TypesenseInstantSearchAdapter from "typesense-instantsearch-adapter";

   export const typesenseInstantsearchAdapter = new TypesenseInstantSearchAdapter({
     server: {
       apiKey: import.meta.env.PUBLIC_TYPESENSE_API_KEY || "xyz",
       nodes: [
         {
           host: import.meta.env.PUBLIC_TYPESENSE_HOST || "localhost",
           port: Number(import.meta.env.PUBLIC_TYPESENSE_PORT) || 8108,
           protocol: import.meta.env.PUBLIC_TYPESENSE_PROTOCOL || "http",
         },
       ],
     },
     additionalSearchParameters: {
       query_by: "title,authors",
     },
   });
   ```

   This config file creates a reusable adapter that connects your Astro application to your Typesense backend. It also accepts additional search parameters like sort by, number of typos, etc.

    :::tip Note
    Astro uses `import.meta.env` for environment variables, and public variables must be prefixed with `PUBLIC_`.
    :::

6. Create the components directory and files:

   ```bash
   mkdir -p src/components
   touch src/components/BookSearch.astro
   touch src/components/BookCard.astro
   touch src/components/Heading.astro
   ```

   Your project structure should now look like this:

   ```plaintext
   typesense-astro-search/
   ├── public/
   │   ├── favicon.ico
   │   └── favicon.svg
   ├── src/
   │   ├── components/
   │   │   ├── BookCard.astro
   │   │   ├── BookSearch.astro
   │   │   └── Heading.astro
   │   ├── pages/
   │   │   └── index.astro
   │   ├── utils/
   │   │   └── typesense.ts
   │   └── env.d.ts
   ├── astro.config.mjs
   ├── package-lock.json
   ├── package.json
   └── tsconfig.json
   ```

7. Let's create the `BookSearch` component. Copy this code into `src/components/BookSearch.astro`:

   :::tip Note
   This walkthrough will not include CSS for the Astro components since it's not the intent of this guide. You can grab the complete source code from the [source code](https://github.com/typesense/code-samples).
   :::

   ```typescript
   ---
   ---

   <div class="search-container">
     <div class="search-box-container">
       <div id="searchbox"></div>
     </div>

     <div id="stats" class="results-count"></div>

     <div id="hits" class="book-grid"></div>
   </div>

   <script>
     import { typesenseInstantsearchAdapter } from '../utils/typesense';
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
   </script>
   ```

   Unlike React-based frameworks that ship JavaScript for the entire component tree, Astro components render to static HTML by default and only include client-side JavaScript when explicitly needed via `<script>` tags. The `instantsearch.js` library provides vanilla JavaScript widgets that mount to DOM elements by their container selectors (e.g., `#searchbox`, `#hits`). This approach is perfect for Astro's [islands architecture](https://docs.astro.build/en/concepts/islands/) where you only ship JavaScript where needed. If you need to build more complex interactive frontends, Astro also supports UI frameworks like React, Vue, Svelte, and Solid.js through its [integrations](https://docs.astro.build/en/guides/integrations-guide/). 

8. Create the `BookCard` component in `src/components/BookCard.astro`:

   ```typescript
   ---
   import type { Book } from "../types/Book";

   interface Props {
     book: Book;
   }

   const { book } = Astro.props;
   const stars = "★".repeat(Math.round(book.average_rating || 0));
   ---

   <div class="book-card">
     {book.image_url && (
       <div class="book-image-container">
         <img
           src={book.image_url}
           alt={`Cover of ${book.title}`}
           class="book-image"
         />
       </div>
     )}
     <div class="book-info">
       <h3 class="book-title">{book.title}</h3>
       <p class="book-author">{book.authors?.join(", ") || "Unknown Author"}</p>
       <div class="rating-container">
         <span class="star-rating">{stars}</span>
         <span class="rating-text">
           {book.average_rating?.toFixed(1)} ({book.ratings_count?.toLocaleString() || 0} ratings)
         </span>
       </div>
       {book.publication_year && <p class="book-year">Published: {book.publication_year}</p>}
     </div>
   </div>
   ```

   This component is used for server-side rendering of book cards. Note that for the search results, we use the `hits` widget template directly in `BookSearch.astro` since those are rendered client-side by InstantSearch. Also, any code inside the fenced code block `---` ([frontmatter](https://docs.astro.build/en/basics/astro-components/#the-component-script)) is executed only on the server side.

9. Create the `Heading` component in `src/components/Heading.astro`:

   ```html
   <div class='Heading'>
     <h1>Astro Search Bar</h1>
     <div class='flex'>
       powered by
       <a
         href='https://typesense.org/'
         target='_blank'
         rel='noopener noreferrer'
         id='typesense'
       >
         type<b>sense</b>|
       </a>
       & <svg
         id='astro-logo'
         xmlns='http://www.w3.org/2000/svg'
         viewBox='0 0 460 160'
         fill='none'
       >
         <path
           d='M65.7845 121.175C61.2669 117.045 59.9481 108.368 61.8302 102.082C65.0938 106.045 69.6158 107.301 74.2996 108.009C81.5305 109.103 88.6318 108.694 95.3489 105.389C96.1173 105.011 96.8275 104.507 97.6671 103.998C98.2974 105.826 98.4614 107.672 98.2413 109.551C97.706 114.127 95.4288 117.662 91.8069 120.341C90.3586 121.413 88.8261 122.371 87.3303 123.382C82.7349 126.487 81.4916 130.129 83.2184 135.427C83.2594 135.556 83.2961 135.685 83.3889 136C81.0427 134.95 79.3288 133.421 78.023 131.411C76.6437 129.289 75.9876 126.942 75.953 124.403C75.9358 123.167 75.9358 121.92 75.7696 120.702C75.3638 117.732 73.9694 116.402 71.3426 116.325C68.6466 116.247 66.5141 117.913 65.9486 120.538C65.9054 120.739 65.8428 120.938 65.7802 121.172L65.7845 121.175Z'
           fill='#17191E'></path>
         <path
           d='M40 101.034C40 101.034 53.3775 94.5177 66.7924 94.5177L76.9068 63.2155C77.2855 61.7017 78.3911 60.6729 79.6393 60.6729C80.8875 60.6729 81.9932 61.7017 82.3719 63.2155L92.4862 94.5177C108.374 94.5177 119.279 101.034 119.279 101.034C119.279 101.034 96.5558 39.133 96.5114 39.0088C95.8592 37.1787 94.7583 36 93.274 36H66.007C64.5227 36 63.4662 37.1787 62.7696 39.0088C62.7205 39.1307 40 101.034 40 101.034Z'
           fill='#17191E'></path>
         <path
           d='M181.043 81.1227C181.043 86.6079 174.22 89.8838 164.773 89.8838C158.624 89.8838 156.45 88.3601 156.45 85.1604C156.45 81.8083 159.149 80.2085 165.297 80.2085C170.846 80.2085 175.569 80.2846 181.043 80.9703V81.1227ZM181.118 74.3423C177.744 73.5805 172.645 73.1234 166.572 73.1234C148.877 73.1234 140.555 77.3135 140.555 87.065C140.555 97.1975 146.253 101.083 159.449 101.083C170.621 101.083 178.193 98.2641 180.968 91.3313H181.417C181.342 93.0074 181.267 94.6834 181.267 95.9785C181.267 99.5592 181.867 99.8639 184.791 99.8639H198.587C197.837 97.7308 197.387 91.7122 197.387 86.5317C197.387 80.9703 197.612 76.7802 197.612 71.1426C197.612 59.6388 190.715 52.3251 169.121 52.3251C159.824 52.3251 149.477 53.925 141.605 56.2867C142.354 59.4102 143.404 65.7335 143.929 69.8474C150.752 66.6477 160.424 65.2764 167.922 65.2764C178.268 65.2764 181.118 67.6381 181.118 72.4377V74.3423Z'
           fill='#17191E'></path>
         <path
           d='M218.971 84.3224C217.097 84.5509 214.547 84.5509 211.923 84.5509C209.149 84.5509 206.6 84.4748 204.875 84.2462C204.875 84.8557 204.8 85.5413 204.8 86.1508C204.8 95.6738 211.023 101.235 232.917 101.235C253.535 101.235 260.208 95.75 260.208 86.0746C260.208 76.9325 255.785 72.4377 236.216 71.4473C220.995 70.7616 219.646 69.0856 219.646 67.181C219.646 64.9717 221.595 63.8289 231.792 63.8289C242.364 63.8289 245.213 65.2764 245.213 68.3238V69.0094C246.712 68.9332 249.412 68.8571 252.186 68.8571C254.81 68.8571 257.659 68.9332 259.309 69.0856C259.309 68.3999 259.384 67.7905 259.384 67.2572C259.384 56.0581 250.086 52.4013 232.092 52.4013C211.848 52.4013 205.025 57.3533 205.025 67.0286C205.025 75.7136 210.499 81.1227 229.918 81.9607C244.238 82.4178 245.813 84.0177 245.813 86.227C245.813 88.5887 243.488 89.6553 233.442 89.6553C221.895 89.6553 218.971 88.0554 218.971 84.7795V84.3224Z'
           fill='#17191E'></path>
         <path
           d='M284.955 44.1734C279.482 49.2778 269.66 54.3821 264.187 55.7534C264.262 58.5722 264.262 63.7527 264.262 66.5715L269.285 66.6477C269.21 72.0568 269.135 78.6086 269.135 82.9511C269.135 93.0835 274.458 100.702 291.028 100.702C298.001 100.702 302.65 99.9401 308.423 98.7212C307.823 94.9881 307.148 89.2743 306.923 84.9319C303.474 86.0746 299.126 86.6841 294.327 86.6841C287.654 86.6841 284.955 84.8557 284.955 79.599C284.955 75.028 284.955 70.7616 285.03 66.8001C293.578 66.8763 302.125 67.0286 307.148 67.181C307.073 63.2194 307.223 57.5056 307.448 53.6964C300.175 53.8488 292.003 53.925 285.255 53.925C285.33 50.5729 285.405 47.3732 285.48 44.1734H284.955Z'
           fill='#17191E'></path>
         <path
           d='M329.736 64.286C329.811 60.3244 329.886 56.9724 329.961 53.6964H314.89C315.115 60.2483 315.115 66.9525 315.115 76.7802C315.115 86.6079 315.04 93.3883 314.89 99.8639H332.135C331.835 95.2929 331.76 87.5983 331.76 81.0465C331.76 70.6855 335.959 67.7143 345.481 67.7143C349.905 67.7143 353.054 68.2476 355.828 69.238C355.903 65.3526 356.653 57.8104 357.102 54.4583C354.253 53.6203 351.104 53.087 347.28 53.087C339.108 53.0108 333.11 56.3629 330.336 64.3622L329.736 64.286Z'
           fill='#17191E'></path>
         <path
           d='M404.808 76.4754C404.808 84.7795 398.81 88.6649 389.363 88.6649C379.991 88.6649 373.993 85.008 373.993 76.4754C373.993 67.9428 380.066 64.7431 389.363 64.7431C398.735 64.7431 404.808 68.1714 404.808 76.4754ZM420.478 76.0945C420.478 59.5626 407.582 52.1728 389.363 52.1728C371.069 52.1728 358.622 59.5626 358.622 76.0945C358.622 92.5503 370.244 101.388 389.288 101.388C408.482 101.388 420.478 92.5503 420.478 76.0945Z'
           fill='#17191E'></path>
       </svg>
     </div>
   </div>
   <a
     href='https://github.com/typesense/code-samples/tree/master/typesense-astro-search'
     target='_blank'
     rel='noopener noreferrer'
     id='githubLink'
     title='Github repo'
     aria-label='Github repo'
   >
     <svg
       stroke='currentColor'
       fill='currentColor'
       stroke-width='0'
       viewBox='0 0 496 512'
       height='1em'
       width='1em'
       xmlns='http://www.w3.org/2000/svg'
     >
       <path
         d='M165.9 397.4c0 2-2.3 3.6-5.2 3.6-3.3.3-5.6-1.3-5.6-3.6 0-2 2.3-3.6 5.2-3.6 3-.3 5.6 1.3 5.6 3.6zm-31.1-4.5c-.7 2 1.3 4.3 4.3 4.9 2.6 1 5.6 0 6.2-2s-1.3-4.3-4.3-5.2c-2.6-.7-5.5.3-6.2 2.3zm44.2-1.7c-2.9.7-4.9 2.6-4.6 4.9.3 2 2.9 3.3 5.9 2.6 2.9-.7 4.9-2.6 4.6-4.6-.3-1.9-3-3.2-5.9-2.9zM244.8 8C106.1 8 0 113.3 0 252c0 110.9 69.8 205.8 169.5 239.2 12.8 2.3 17.3-5.6 17.3-12.1 0-6.2-.3-40.4-.3-61.4 0 0-70 15-84.7-29.8 0 0-11.4-29.1-27.8-36.6 0 0-22.9-15.7 1.6-15.4 0 0 24.9 2 38.6 25.8 21.9 38.6 58.6 27.5 72.9 20.9 2.3-16 8.8-27.1 16-33.7-55.9-6.2-112.3-14.3-112.3-110.5 0-27.5 7.6-41.3 23.6-58.9-2.6-6.5-11.1-33.3 2.6-67.9 20.9-6.5 69 27 69 27 20-5.6 41.5-8.5 62.8-8.5s42.8 2.9 62.8 8.5c0 0 48.1-33.6 69-27 13.7 34.7 5.2 61.4 2.6 67.9 16 17.7 25.8 31.5 25.8 58.9 0 96.5-58.9 104.2-114.8 110.5 9.2 7.9 17 22.9 17 46.4 0 33.7-.3 75.4-.3 83.6 0 6.5 4.6 14.4 17.3 12.1C428.2 457.8 496 362.9 496 252 496 113.3 383.5 8 244.8 8zM97.2 352.9c-1.3 1-1 3.3.7 5.2 1.6 1.6 3.9 2.3 5.2 1 1.3-1 1-3.3-.7-5.2-1.6-1.6-3.9-2.3-5.2-1zm-10.8-8.1c-.7 1.3.3 2.9 2.3 3.9 1.6 1 3.6.7 4.3-.7.7-1.3-.3-2.9-2.3-3.9-2-.6-3.6-.3-4.3.7zm32.4 35.6c-1.6 1.3-1 4.3 1.3 6.2 2.3 2.3 5.2 2.6 6.5 1 1.3-1.3.7-4.3-1.3-6.2-2.2-2.3-5.2-2.6-6.5-1zm-11.4-14.7c-1.6 1-1.6 3.6 0 5.9 1.6 2.3 4.3 3.3 5.6 2.3 1.6-1.3 1.6-3.9 0-6.2-1.4-2.3-4-3.3-5.6-2z'
       ></path>
     </svg>
   </a>
   ```

10. Create the types directory and Book type:

    ```bash
    mkdir -p src/types
    touch src/types/Book.ts
    ```

    Add this to `src/types/Book.ts`:

    ```typescript
    export interface Book {
      objectID: string;
      title: string;
      authors: string[];
      publication_year: number;
      average_rating: number;
      image_url: string;
      ratings_count: number;
    }
    ```

    Your final project structure should now look like this:

    ```plaintext
    typesense-astro-search/
    ├── public/
    │   ├── favicon.ico
    │   ├── favicon.png
    │   └── favicon.svg
    ├── src/
    │   ├── components/
    │   │   ├── BookCard.astro
    │   │   ├── BookSearch.astro
    │   │   └── Heading.astro
    │   ├── pages/
    │   │   └── index.astro
    │   ├── types/
    │   │   └── Book.ts
    │   ├── utils/
    │   │   └── typesense.ts
    │   └── env.d.ts
    ├── astro.config.mjs
    ├── package-lock.json
    ├── package.json
    └── tsconfig.json
    ```

11. Finally, update your `src/pages/index.astro` to use these components:

    ```typescript
    ---
    import BookSearch from "../components/BookSearch.astro";
    import Heading from "../components/Heading.astro";
    ---

    <html lang="en">
    	<head>
    		<meta charset="utf-8" />
    		<link rel="icon" type="image/png" href="/favicon.png" />
    		<meta name="viewport" content="width=device-width" />
    		<meta name="generator" content={Astro.generator} />
    		<title>Book Search | Typesense + Astro</title>
    		<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/instantsearch.css@8/themes/satellite-min.css" />
    	</head>
    	<body>
    		<Heading/>
    		<BookSearch />
    	</body>
    </html>
    ```

    This is the main page that brings together all the required components. The `Heading` and `BookSearch` components are imported and rendered directly in the page.

    The page links to `/favicon.png`, which the minimal template doesn't include. Download it from the source code into `public/`:

    ```shell
    curl -o public/favicon.png https://raw.githubusercontent.com/typesense/code-samples/master/typesense-astro-search/public/favicon.png
    ```

    :::tip Speed up the first search
    Add this line to the `<head>` in `src/pages/index.astro`, with your production Typesense hostname:

    ```html
    <link rel="preconnect" href="https://xxx.a1.typesense.net" crossorigin>
    ```

    The browser then opens the connection to Typesense while the page loads. More details [here](/guide/search-ui-components.md#speed-up-the-first-search).
    :::

12. Run the application:

    ```bash
    npm run dev
    ```

    This will start the development server. Open [http://localhost:4321](http://localhost:4321) in your browser and you should see the search interface with the book search results.

You've successfully built a search interface with Astro and Typesense!

## Final Output

Here's how the final output should look like:

![Astro Search Bar Final Output](~@images/astro-search-bar/final-output.png)

## Source Code

Here's the complete source code for this project on GitHub:

[https://github.com/typesense/code-samples/tree/master/typesense-astro-search](https://github.com/typesense/code-samples/tree/master/typesense-astro-search)

## Related Examples

Here's another related example that shows you how to build a search bar in an Astro application:

[Guitar Chords Search with Astro](https://github.com/typesense/showcase-guitar-chords-search-astro)

## Need Help?

Read our [Help](/help.md) section for information on how to get additional help.
