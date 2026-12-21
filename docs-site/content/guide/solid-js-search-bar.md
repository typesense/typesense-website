---
description: "Build a search interface in a Solid.js app using Typesense via instantsearch.js and the typesense-instantsearch-adapter, from setup to deployed UI."
---

# Building a Search Bar in Solid.js

This guide walks you through building a full-text search interface in Solid.js using Typesense. You'll create a simple book search application that demonstrates how to integrate the Typesense ecosystem with your Solid.js projects. Solid.js has been gaining popularity among developers for its React-like syntax and impressive performance, offering a familiar component-based approach while delivering blazing-fast updates through its reactivity system.

## What is Typesense?

Typesense is a lightning-fast, typo-tolerant search engine that makes it easy to add powerful search to your applications. Think of it as your personal search assistant that understands what users are looking for, even when they make mistakes.

Here's a real-world scenario: you're building a music streaming platform with millions of songs. A user searches for "bohemian rhapsody by qeen" (with typos). Instead of showing no results and frustrating the user, Typesense understands they meant "Bohemian Rhapsody by Queen" and instantly plays the song they love. That's the magic of intelligent search!

Why developers choose Typesense:

- **Blazing fast** - Search results appear in milliseconds, even across millions of documents.
- **Typo-tolerant** - Automatically corrects spelling mistakes so users find what they need.
- **Feature-Rich** - Full-text search, Synonyms, Curation Rules, Semantic Search, Hybrid search, Conversational Search (like ChatGPT for your data), RAG, Natural Language Search, Geo Search, Vector Search and much more wrapped in a single binary for a batteries-included developer experience.
- **Simple setup** - Get started in minutes with Docker, no complex configuration needed like Elasticsearch.
- **Cost-effective** - Self-host for free, unlike expensive alternatives like Algolia.
- **Open source** - Full control over your search infrastructure, or use [Typesense Cloud](https://cloud.typesense.org) for hassle-free hosting.

## Prerequisites

This guide will use [Solid.js](https://www.solidjs.com/), a modern JavaScript framework for building reactive user interfaces with fine-grained reactivity.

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

## Step 3: Set up your Solid.js project

Create a new Solid.js project using this command:

```shell
npm create vite@8.3.0 typesense-solid-js-search -- --template solid-ts --no-interactive
```

This will scaffold a new Solid.js project with TypeScript support.

Once your project scaffolding is ready, navigate to the project directory and install these three dependencies that will help you with implementing the search functionality:

```shell
cd typesense-solid-js-search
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

1. After creating the basic Solid.js app and installing the required dependencies, your project structure should look like this:

   ```plaintext
   typesense-solid-js-search/
   ├── node_modules/
   ├── public/
   │   └── vite.svg
   ├── src/
   │   ├── assets/
   │   │   └── solid.svg
   │   ├── App.css
   │   ├── App.tsx
   │   ├── index.css
   │   └── index.tsx
   ├── .gitignore
   ├── index.html
   ├── package-lock.json
   ├── package.json
   ├── README.md
   ├── tsconfig.app.json
   ├── tsconfig.json
   ├── tsconfig.node.json
   └── vite.config.ts
   ```

2. Create the `utils` directory and `typesense.ts` file:

   ```bash
   mkdir -p src/utils
   touch src/utils/typesense.ts
   ```

   Your project structure should now look like this:

   ```plaintext
   typesense-solid-js-search/
   ├── public/
   │   └── vite.svg
   ├── src/
   │   ├── assets/
   │   │   └── solid.svg
   │   ├── utils/
   │   │   └── typesense.ts
   │   ├── App.css
   │   ├── App.tsx
   │   ├── index.css
   │   └── index.tsx
   ├── .gitignore
   ├── index.html
   ├── package-lock.json
   ├── package.json
   ├── README.md
   ├── tsconfig.app.json
   ├── tsconfig.json
   ├── tsconfig.node.json
   └── vite.config.ts
   ```

3. Copy this code into `src/utils/typesense.ts`:

   ```typescript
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

   This config file creates a reusable adapter that connects your Solid.js application to your Typesense backend. It can take in a bunch of additional search parameters like sort by, number of typos, etc.

   :::tip Note
   Solid.js with Vite uses `import.meta.env` for environment variables, and public variables must be prefixed with `VITE_`.
   :::

   :::tip Speed up the first search
   Add this line to the `<head>` of `index.html`, with your production Typesense hostname:

   ```html
   <link rel="preconnect" href="https://xxx.a1.typesense.net" crossorigin>
   ```

   The browser then opens the connection to Typesense while the page loads. More details [here](/guide/search-ui-components.md#speed-up-the-first-search).
   :::

4. Create the components directory and files:

   ```bash
   mkdir -p src/components
   touch src/components/BookSearch.tsx src/components/BookSearch.module.css
   touch src/components/BookList.tsx src/components/BookList.module.css
   touch src/components/BookCard.tsx src/components/BookCard.module.css
   touch src/components/Heading.tsx src/components/Heading.module.css
   touch src/components/icons.tsx
   ```

   Your project structure should now look like this:

   ```plaintext
   typesense-solid-js-search/
   ├── public/
   │   └── vite.svg
   ├── src/
   │   ├── assets/
   │   │   └── solid.svg
   │   ├── components/
   │   │   ├── BookCard.tsx
   │   │   ├── BookCard.module.css
   │   │   ├── BookList.tsx
   │   │   ├── BookList.module.css
   │   │   ├── BookSearch.tsx
   │   │   ├── BookSearch.module.css
   │   │   ├── Heading.tsx
   │   │   ├── Heading.module.css
   │   │   └── icons.tsx
   │   ├── utils/
   │   │   └── typesense.ts
   │   ├── App.css
   │   ├── App.tsx
   │   ├── index.css
   │   └── index.tsx
   ├── .gitignore
   ├── index.html
   ├── package-lock.json
   ├── package.json
   ├── README.md
   ├── tsconfig.app.json
   ├── tsconfig.json
   ├── tsconfig.node.json
   └── vite.config.ts
   ```

5. Let's create the `BookSearch` component. Copy this code into `src/components/BookSearch.tsx`:

   :::tip Note
   This walkthrough uses CSS Modules for styling. Since CSS is not the focus of this article, you can grab the complete stylesheets from the [source code](https://github.com/typesense/code-samples/tree/master/typesense-solid-js-search).
   :::

   ```typescript
   import { onMount, onCleanup, createSignal } from "solid-js";
   import { typesenseInstantsearchAdapter } from "../utils/typesense";
   import instantsearch from "instantsearch.js";
   import { searchBox, hits, stats, configure } from "instantsearch.js/es/widgets";
   import { BookList } from "./BookList";
   import styles from "./BookSearch.module.css";
   import type { Book } from "../types/Book";

   export function BookSearch() {
     const [books, setBooks] = createSignal<Book[]>([]);
     const [loading, setLoading] = createSignal(false);

     let search: any;

     onMount(() => {
       search = instantsearch({
         indexName: "books",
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
           container: "#searchbox",
           placeholder: "Search by title or author...",
           showReset: false,
           showSubmit: false,
           cssClasses: {
             form: styles.searchForm,
             input: styles.searchInput,
             submit: styles.searchSubmit,
           },
         }),
         stats({
           container: "#stats",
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
           container: "#hits",
           templates: {
             item: () => {
               return "";
             },
             empty: () => {
               return "";
             },
           },
           transformItems: (items: any[]) => {
             const booksData = items.map((item) => item as Book);
             setBooks(booksData);
             return items;
           },
         }),
       ]);

       // Listen for search state changes
       search.on("render", () => {
         const helper = search.helper;
         setLoading(helper.state.loading);
       });

       search.start();
     });

     onCleanup(() => {
       if (search) {
         search.dispose();
       }
     });

     return (
       <div class={styles.searchContainer}>
         <div class={styles.searchBoxContainer}>
           <div id="searchbox"></div>
         </div>

         <div id="stats" class={styles.resultsCount}></div>

         <div id="hits" style="display: none;"></div>

         <BookList books={books()} loading={loading()} />
       </div>
     );
   }
   ```

   Solid.js's reactivity system allows us to create signals that automatically update when the search state changes. The `onMount` and `onCleanup` lifecycles ensure proper initialization and cleanup of the InstantSearch instance. The `transformItems` function allows us to intercept search results and update Solid.js signals, bridging the imperative InstantSearch.js library with Solid.js's declarative reactivity model.

6. Create the `BookList` component in `src/components/BookList.tsx`:

   ```typescript
   import { For, Show } from "solid-js";
   import { BookCard } from "./BookCard";
   import styles from "./BookList.module.css";
   import type { Book } from "../types/Book";

   interface BookListProps {
     books: Book[];
     loading: boolean;
   }

   export function BookList(props: BookListProps) {
     return (
       <div class={styles.bookList}>
         <Show when={props.loading}>
           <div class={styles.loadingContainer}>
             <div class={styles.spinner}></div>
             <p>Searching...</p>
           </div>
         </Show>

         <Show when={!props.loading && props.books.length === 0}>
           <div class={styles.noResults}>
             <h3>No books found</h3>
             <p>Try adjusting your search or try different keywords.</p>
           </div>
         </Show>

         <Show when={!props.loading && props.books.length > 0}>
           <div class={styles.bookGrid}>
             <For each={props.books}>{(book) => <BookCard book={book} />}</For>
           </div>
         </Show>
       </div>
     );
   }
   ```

   This component uses Solid.js's control flow components (`Show` and `For`) to conditionally render content based on the search state. The `Show` component handles loading and empty states, while the `For` component efficiently renders the list of search results.

7. Create the `BookCard` component in `src/components/BookCard.tsx`:

   ```typescript
   import styles from "./BookCard.module.css";
   import type { Book } from "../types/Book";

   interface BookCardProps {
     book: Book;
   }

   export function BookCard(props: BookCardProps) {
     const stars = "★".repeat(Math.round(props.book.average_rating || 0));

     return (
       <div class={styles.bookCard}>
         {props.book.image_url && (
           <div class={styles.bookImageContainer}>
             <img
               src={props.book.image_url}
               alt={`Cover of ${props.book.title}`}
               class={styles.bookImage}
             />
           </div>
         )}
         <div class={styles.bookInfo}>
           <h3 class={styles.bookTitle}>{props.book.title}</h3>
           <p class={styles.bookAuthor}>
             {props.book.authors?.join(", ") || "Unknown Author"}
           </p>
           <div class={styles.ratingContainer}>
             <span class={styles.starRating}>{stars}</span>
             <span class={styles.ratingText}>
               {props.book.average_rating?.toFixed(1) || "0"} (
               {props.book.ratings_count?.toLocaleString() || 0} ratings)
             </span>
           </div>
           {props.book.publication_year && (
             <p class={styles.bookYear}>
               Published: {props.book.publication_year}
             </p>
           )}
         </div>
       </div>
     );
   }
   ```

8. Create the types directory and Book type:

   ```bash
   mkdir -p src/types
   touch src/types/Book.ts
   ```

   Add this to `src/types/Book.ts`:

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

   Your final project structure should now look like this:

   ```plaintext
   typesense-solid-js-search/
   ├── public/
   │   └── vite.svg
   ├── src/
   │   ├── assets/
   │   │   └── solid.svg
   │   ├── components/
   │   │   ├── BookCard.tsx
   │   │   ├── BookCard.module.css
   │   │   ├── BookList.tsx
   │   │   ├── BookList.module.css
   │   │   ├── BookSearch.tsx
   │   │   ├── BookSearch.module.css
   │   │   ├── Heading.tsx
   │   │   ├── Heading.module.css
   │   │   └── icons.tsx
   │   ├── types/
   │   │   └── Book.ts
   │   ├── utils/
   │   │   └── typesense.ts
   │   ├── App.css
   │   ├── App.tsx
   │   ├── index.css
   │   └── index.tsx
   ├── .gitignore
   ├── index.html
   ├── package-lock.json
   ├── package.json
   ├── README.md
   ├── tsconfig.app.json
   ├── tsconfig.json
   ├── tsconfig.node.json
   └── vite.config.ts
   ```

9. Now let's add the page heading, which uses a GitHub icon and the Solid.js logo. Add both icons to `src/components/icons.tsx`:

   ```typescript
   import type { JSX } from "solid-js";
   type _svgProp = JSX.HTMLAttributes<SVGSVGElement>;

   export function GithubIcon({ ...svgProps }: _svgProp) {
     return (
       <svg
         stroke="currentColor"
         fill="currentColor"
         stroke-width="0"
         viewBox="0 0 496 512"
         height="1em"
         width="1em"
         xmlns="http://www.w3.org/2000/svg"
         {...svgProps}
       >
         <path d="M165.9 397.4c0 2-2.3 3.6-5.2 3.6-3.3.3-5.6-1.3-5.6-3.6 0-2 2.3-3.6 5.2-3.6 3-.3 5.6 1.3 5.6 3.6zm-31.1-4.5c-.7 2 1.3 4.3 4.3 4.9 2.6 1 5.6 0 6.2-2s-1.3-4.3-4.3-5.2c-2.6-.7-5.5.3-6.2 2.3zm44.2-1.7c-2.9.7-4.9 2.6-4.6 4.9.3 2 2.9 3.3 5.9 2.6 2.9-.7 4.9-2.6 4.6-4.6-.3-1.9-3-3.2-5.9-2.9zM244.8 8C106.1 8 0 113.3 0 252c0 110.9 69.8 205.8 169.5 239.2 12.8 2.3 17.3-5.6 17.3-12.1 0-6.2-.3-40.4-.3-61.4 0 0-70 15-84.7-29.8 0 0-11.4-29.1-27.8-36.6 0 0-22.9-15.7 1.6-15.4 0 0 24.9 2 38.6 25.8 21.9 38.6 58.6 27.5 72.9 20.9 2.3-16 8.8-27.1 16-33.7-55.9-6.2-112.3-14.3-112.3-110.5 0-27.5 7.6-41.3 23.6-58.9-2.6-6.5-11.1-33.3 2.6-67.9 20.9-6.5 69 27 69 27 20-5.6 41.5-8.5 62.8-8.5s42.8 2.9 62.8 8.5c0 0 48.1-33.6 69-27 13.7 34.7 5.2 61.4 2.6 67.9 16 17.7 25.8 31.5 25.8 58.9 0 96.5-58.9 104.2-114.8 110.5 9.2 7.9 17 22.9 17 46.4 0 33.7-.3 75.4-.3 83.6 0 6.5 4.6 14.4 17.3 12.1C428.2 457.8 496 362.9 496 252 496 113.3 383.5 8 244.8 8zM97.2 352.9c-1.3 1-1 3.3.7 5.2 1.6 1.6 3.9 2.3 5.2 1 1.3-1 1-3.3-.7-5.2-1.6-1.6-3.9-2.3-5.2-1zm-10.8-8.1c-.7 1.3.3 2.9 2.3 3.9 1.6 1 3.6.7 4.3-.7.7-1.3-.3-2.9-2.3-3.9-2-.6-3.6-.3-4.3.7zm32.4 35.6c-1.6 1.3-1 4.3 1.3 6.2 2.3 2.3 5.2 2.6 6.5 1 1.3-1.3.7-4.3-1.3-6.2-2.2-2.3-5.2-2.6-6.5-1zm-11.4-14.7c-1.6 1-1.6 3.6 0 5.9 1.6 2.3 4.3 3.3 5.6 2.3 1.6-1.3 1.6-3.9 0-6.2-1.4-2.3-4-3.3-5.6-2z"></path>
       </svg>
     );
   }
   export function SolidJSIcon({ ...svgProps }: _svgProp) {
     const style = ` .a {
       fill: #76b3e1;
     }

     .b, .d {
       isolation: isolate;
       opacity: 0.3;
     }

     .b {
       fill: url(#a);
     }

     .c {
       fill: #518ac8;
     }

     .d {
       fill: url(#b);
     }

     .e {
       fill: url(#c);
     }

     .f {
       fill: url(#d);
     }

     .g {
       fill: #58595b;
     }`;
     return (
       <svg
         xmlns="http://www.w3.org/2000/svg"
         viewBox="0 0 382.23 70.7"
         {...svgProps}
       >
         <defs>
           <style>{style}</style>
           <linearGradient
             id="a"
             x1="11.67"
             y1="73.36"
             x2="70.61"
             y2="44.72"
             gradientTransform="matrix(1, 0, 0, -1, 0, 73.4)"
             gradientUnits="userSpaceOnUse"
           >
             <stop offset="0.1" stop-color="#76b3e1" />
             <stop offset="0.3" stop-color="#dcf2fd" />
             <stop offset="1" stop-color="#76b3e1" />
           </linearGradient>
           <linearGradient
             id="b"
             x1="44"
             y1="59.33"
             x2="33.68"
             y2="24.96"
             gradientTransform="matrix(1, 0, 0, -1, 0, 73.4)"
             gradientUnits="userSpaceOnUse"
           >
             <stop offset="0" stop-color="#76b3e1" />
             <stop offset="0.5" stop-color="#4377bb" />
             <stop offset="1" stop-color="#1f3b77" />
           </linearGradient>
           <linearGradient
             id="c"
             x1="7.34"
             y1="44.34"
             x2="66.94"
             y2="3.82"
             gradientTransform="matrix(1, 0, 0, -1, 0, 73.4)"
             gradientUnits="userSpaceOnUse"
           >
             <stop offset="0" stop-color="#315aa9" />
             <stop offset="0.5" stop-color="#518ac8" />
             <stop offset="1" stop-color="#315aa9" />
           </linearGradient>
           <linearGradient
             id="d"
             x1="34.25"
             y1="39.49"
             x2="10.2"
             y2="-48.7"
             gradientTransform="matrix(1, 0, 0, -1, 0, 73.4)"
             gradientUnits="userSpaceOnUse"
           >
             <stop offset="0" stop-color="#4377bb" />
             <stop offset="0.5" stop-color="#1a336b" />
             <stop offset="1" stop-color="#1a336b" />
           </linearGradient>
         </defs>
         <g>
           <path
             class="a"
             d="M75.81,15.35S50.86-3.49,31.5.91l-1.7.47A12.35,12.35,0,0,0,23.22,6a11.18,11.18,0,0,0-.71,1.18L15.36,19.33l12.35,2.41A22,22,0,0,0,45.32,25.2l22,4.3Z"
           />
           <path
             class="b"
             d="M75.81,15.35S50.86-3.49,31.5.91l-1.7.47A12.35,12.35,0,0,0,23.22,6a11.18,11.18,0,0,0-.71,1.18L15.36,19.33l12.35,2.41A22,22,0,0,0,45.32,25.2l22,4.3Z"
           />
           <path
             class="c"
             d="M23,15.11l-1.71.48c-7.9,2.55-10.6,9.94-6.06,16.42a21.12,21.12,0,0,0,22.54,7.1L67.29,29.5S42.39,10.71,23,15.11Z"
           />
           <path
             class="d"
             d="M23,15.11l-1.71.48c-7.9,2.55-10.6,9.94-6.06,16.42a21.12,21.12,0,0,0,22.54,7.1L67.29,29.5S42.39,10.71,23,15.11Z"
           />
           <path
             class="e"
             d="M61.89,36.42a21.11,21.11,0,0,0-22.58-7.15L9.82,38.83.54,55.35l52.83,9,9.47-16.85C64.73,44.27,64.54,40.2,61.89,36.42Z"
           />
           <path
             class="f"
             d="M52.61,52.94a21.14,21.14,0,0,0-22.53-7.15L.54,55.35s25,18.84,44.31,14.44l1.7-.47C54.46,66.81,57.16,59.42,52.61,52.94Z"
           />
         </g>
         <g>
           <path
             class="g"
             d="M109.71,45a12,12,0,0,0,8.1,3.4c3.4,0,6.2-2,6.2-5.4,0-7.8-15.5-5.9-15.5-15.5,0-4.5,4-8.3,9.7-8.3a12,12,0,0,1,8.3,3L125,24.8a10.38,10.38,0,0,0-6.8-2.7c-4,0-6.5,2.6-6.6,5.3,0,7.4,15.5,5.3,15.5,15.5,0,4.6-3.6,8.4-9.4,8.4a13.36,13.36,0,0,1-9.8-4Zm49.1-25.6a15.73,15.73,0,0,1,15.8,15.9,16,16,0,0,1-15.8,16.2h-.1a16,16,0,0,1-15.8-16.2v-.1A15.73,15.73,0,0,1,158.81,19.4Zm-.1,29.3a13,13,0,0,0,12.7-13.29V35.3c0-7.4-5.6-13.1-12.6-13.1a12.72,12.72,0,0,0-12.7,13C146.11,42.8,151.71,48.6,158.71,48.7ZM192.61,20h3l-.1,28.3h14.4V51h-17.5Zm33.9.1h3l-.1,31.1h-3Zm23.2,0h10c9.3,0,15.6,5.7,15.6,15.6s-6.3,15.5-15.6,15.5h-10Zm9.6,28.4c7.6,0,12.7-4.5,12.8-12.8s-5.1-12.8-12.7-12.8h-6.7l-.1,25.6Z"
           />
           <g>
             <path
               class="g"
               d="M301.48,51.2a10.27,10.27,0,0,0,7.06-2.52,9,9,0,0,0,2.86-7.1h0V20.47h-6.25V41.12a4.2,4.2,0,0,1-1,3,3.61,3.61,0,0,1-2.77,1.07q-2.94,0-4.29-3.45h0l-5.29,2.95Q294.39,51.2,301.48,51.2Z"
             />
             <path
               class="g"
               d="M338.94,51.27c3.47,0,6.19-.86,8.14-2.59A8.61,8.61,0,0,0,350,41.89a7.09,7.09,0,0,0-2.5-5.67c-1.68-1.44-4.37-2.68-8.07-3.74a11.76,11.76,0,0,1-3.76-1.57,2.57,2.57,0,0,1-1.1-2.15,2.7,2.7,0,0,1,1.1-2.25,4.6,4.6,0,0,1,2.91-.85,5.67,5.67,0,0,1,5.71,3.72h0l5.17-2.83a10.05,10.05,0,0,0-4.07-4.84A12.17,12.17,0,0,0,338.86,20a11.11,11.11,0,0,0-7.45,2.6,8.11,8.11,0,0,0-3.09,6.55,7.5,7.5,0,0,0,2.32,5.61q2.08,2.1,7.37,3.69a16.51,16.51,0,0,1,4.52,1.82,2.33,2.33,0,0,1,1.19,2.09,2.74,2.74,0,0,1-1.29,2.31,5.64,5.64,0,0,1-3.3.91,7,7,0,0,1-6.6-4.23h0l-5.4,2.79a10.85,10.85,0,0,0,4.49,5.23A13.74,13.74,0,0,0,338.94,51.27Z"
             />
           </g>
         </g>
       </svg>
     );
   }
   ```

   Then create the `Heading` component in `src/components/Heading.tsx`:

   ```typescript
   import { GithubIcon, SolidJSIcon } from "./icons";
   import s from "./Heading.module.css";

   export default function Heading() {
     return (
       <>
         <div class={s.Heading}>
           <h1>Solid JS Search Bar</h1>
           <div>
             powered by{" "}
             <a
               href="https://typesense.org/"
               target="_blank"
               rel="noopener noreferrer"
               class={s.typesense}
             >
               type<b>sense</b>|
             </a>{" "}
             & <SolidJSIcon class={s.solidJSLogo} />
           </div>
         </div>
         <a
           href="https://github.com/typesense/code-samples/tree/master/typesense-solid-js-search"
           target="_blank"
           rel="noopener noreferrer"
           class={s.githubLink}
           title="Github repo"
         >
           <GithubIcon />
         </a>
       </>
     );
   }
   ```

10. Replace the contents of `index.html` in the project root:

    ```html
    <!doctype html>
    <html lang="en">
      <head>
        <meta charset="UTF-8" />
        <link rel="icon" type="image/png" href="/favicon.png" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <title>Typesense Solid.js Search</title>
      </head>
      <body>
        <div id="root"></div>
        <script type="module" src="/src/index.tsx"></script>
      </body>
    </html>
    ```

    The page loads its favicon from `public/`. Download it from the source code:

    ```bash
    curl -o public/favicon.png https://raw.githubusercontent.com/typesense/code-samples/master/typesense-solid-js-search/public/favicon.png
    ```

11. Finally, update your `src/App.tsx` to use these components:

    ```typescript
    import "./App.css";
    import Heading from "./components/Heading";
    import { BookSearch } from "./components/BookSearch";

    function App() {
      return (
        <>
          <Heading />
          <BookSearch />
        </>
      );
    }

    export default App;
    ```

    This is the main app component that brings together all the required components. The `BookSearch` component contains the entire search interface.

12. Run the application:

    ```bash
    npm run dev
    ```

    This will start the development server. Open [http://localhost:5173](http://localhost:5173) in your browser and you should see the search interface with the book search results.

You've successfully built a search interface with Solid.js and Typesense!

## Final Output

Here's how the final output should look like:

![Solid.js Search Bar Final Output](~@images/solidjs-search-bar/final-output.png)

## Source Code

Here's the complete source code for this project on GitHub:

[https://github.com/typesense/code-samples/tree/master/typesense-solid-js-search](https://github.com/typesense/code-samples/tree/master/typesense-solid-js-search)

## Related Examples

Here's another related example that shows you how to build a search bar in a Solid.js application:

[Guitar Chords Search with Solid.js](https://github.com/typesense/showcase-guitar-chords-search-solid-js)

## Need Help?

Read our [Help](/help.md) section for information on how to get additional help.
