---
description: "Build a search interface in a SvelteKit app using Typesense via instantsearch.js and the typesense-instantsearch-adapter, from setup to deployed UI."
---

# Building a Search Bar in SvelteKit

This guide walks you through building a full-text search interface in SvelteKit using Typesense. You'll create a simple book search application that demonstrates how to integrate the Typesense ecosystem with your SvelteKit projects. SvelteKit gives you a component-based development experience with a compiler that keeps browser updates fast and efficient.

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

This guide will use [SvelteKit](https://svelte.dev/docs/kit), a framework for rapidly developing robust, performant web applications using Svelte.

Please ensure you have [Node.js](https://nodejs.org/en) (version `^22.22.2 || ^24.15.0 || >=26.0.0`) and [Docker](https://docs.docker.com/get-docker/) installed on your machine before proceeding. You will need it to run a typesense server locally and load it with some data. This will be used as a backend for this project.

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

## Step 3: Set up your SvelteKit project

Create a new SvelteKit project using this command:

```shell
npx sv@0.17.1 create --template minimal --types ts --no-add-ons --install npm typesense-sveltekit-search-app
```

This creates a project from the minimal SvelteKit template with TypeScript support.

Once your project scaffolding is ready, navigate to the project directory and install these three dependencies that will help you with implementing the search functionality:

```shell
cd typesense-sveltekit-search-app
npm install
npm i typesense@3.3.0 typesense-instantsearch-adapter@3.0.4 instantsearch.js@4.125.0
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

1. After creating the basic SvelteKit app and installing the required dependencies, your project structure should look like this:

   ```plaintext
   typesense-sveltekit-search-app/
   ├── node_modules/
   ├── src/
   │   ├── lib/
   │   │   ├── assets/
   │   │   │   └── favicon.svg
   │   │   └── index.ts
   │   ├── routes/
   │   │   ├── +layout.svelte
   │   │   └── +page.svelte
   │   ├── app.d.ts
   │   └── app.html
   ├── static/
   │   └── robots.txt
   ├── .gitignore
   ├── .npmrc
   ├── package-lock.json
   ├── package.json
   ├── README.md
   ├── tsconfig.json
   └── vite.config.ts
   ```

2. Create a `.env` file in the project root:

   ```shell
   PUBLIC_TYPESENSE_API_KEY=xyz
   PUBLIC_TYPESENSE_HOST=localhost
   PUBLIC_TYPESENSE_PORT=8108
   PUBLIC_TYPESENSE_PROTOCOL=http
   ```

   SvelteKit exposes public environment variables through `$env/static/public`, and their names must start with `PUBLIC_`.

3. Create the Typesense adapter in `src/lib/instantSearchAdapter.ts`:

   ```typescript
   import {
   	PUBLIC_TYPESENSE_API_KEY,
   	PUBLIC_TYPESENSE_HOST,
   	PUBLIC_TYPESENSE_PORT,
   	PUBLIC_TYPESENSE_PROTOCOL
   } from '$env/static/public';
   import TypesenseInstantsearchAdapter from 'typesense-instantsearch-adapter';

   export const typesenseInstantSearchAdapter = new TypesenseInstantsearchAdapter({
   	server: {
       apiKey: PUBLIC_TYPESENSE_API_KEY || 'xyz',
   		nodes: [
   			{
   				host: PUBLIC_TYPESENSE_HOST || 'localhost',
   				port: parseInt(PUBLIC_TYPESENSE_PORT || '8108'),
   				protocol: PUBLIC_TYPESENSE_PROTOCOL || 'http'
   			}
   		]
   	},
   	additionalSearchParameters: {
   		query_by: 'title,authors'
   	}
   });
   ```

   This config file creates a reusable adapter that connects your SvelteKit application to your Typesense backend. It can take in a bunch of additional search parameters like sort by, number of typos, etc.

   :::tip Speed up the first search
   Add this line to the `<head>` of `src/app.html`, with your production Typesense hostname:

   ```html
   <link rel="preconnect" href="https://xxx.a1.typesense.net" crossorigin>
   ```

   The browser then opens the connection to Typesense while the page loads. More details [here](/guide/search-ui-components.md#speed-up-the-first-search).
   :::

4. Create the search service in `src/lib/searchService.svelte.ts`:

   ```typescript
   import { typesenseInstantSearchAdapter } from '$lib/instantSearchAdapter';
   import instantsearch from 'instantsearch.js';
   import connectHits from 'instantsearch.js/es/connectors/hits/connectHits';
   import connectSearchBox from 'instantsearch.js/es/connectors/search-box/connectSearchBox';
   import connectStats from 'instantsearch.js/es/connectors/stats/connectStats';
   import { configure } from 'instantsearch.js/es/widgets';
   import type { Book } from './types';

   export class SearchService {
   	hits = $state<Book[]>([]);
   	query = $state('');
   	loading = $state(false);
   	hasSearched = $state(false);
   	nbHits = $state(0);

   	private searchInstance: any;
   	private searchBoxWidget: any;
   	private hitsWidget: any;
   	private statsWidget: any;
   	private refineFn: (val: string) => void = () => {};

   	constructor() {
   		if (typeof window !== 'undefined') {
   			this.searchInstance = instantsearch({
   				indexName: 'books',
   				searchClient: typesenseInstantSearchAdapter.searchClient,
   				future: {
   					preserveSharedStateOnUnmount: true
   				}
   			});
   		}
   	}

   	start() {
   		if (typeof window === 'undefined' || !this.searchInstance) return;

   		const searchBoxConnector = connectSearchBox((renderOptions) => {
   			this.query = renderOptions.query;
   			this.refineFn = renderOptions.refine;
   		});

   		const hitsConnector = connectHits((renderOptions) => {
   			this.hits = renderOptions.hits as unknown as Book[];
   			this.hasSearched = true;
   		});

   		const statsConnector = connectStats((renderOptions) => {
   			this.nbHits = renderOptions.nbHits;
   		});

   		this.searchBoxWidget = searchBoxConnector({});
   		this.hitsWidget = hitsConnector({});
   		this.statsWidget = statsConnector({});

   		this.searchInstance.addWidgets([
   			configure({ hitsPerPage: 12 }),
   			this.searchBoxWidget,
   			this.statsWidget,
   			this.hitsWidget
   		]);

   		this.searchInstance.on('render', () => {
   			const status = this.searchInstance.status;
   			const helperLoading = this.searchInstance.helper?.state?.loading;
   			this.loading = status === 'loading' || status === 'stalled' || !!helperLoading;
   		});

   		this.searchInstance.start();
   	}

   	refine(value: string) {
   		if (typeof window !== 'undefined' && this.refineFn) {
   			this.refineFn(value);
   		}
   	}

   	destroy() {
   		if (typeof window !== 'undefined' && this.searchInstance) {
   			this.searchInstance.dispose();
   		}
   	}
   }
   ```

   Svelte 5 runes make the search state reactive, while the connector widgets bridge InstantSearch.js with Svelte components. The `configure` widget keeps the result count aligned with the Solid.js version of this example.

5. Create the component and type files:

   ```bash
   mkdir -p src/lib/components
   touch src/lib/components/SearchBar.svelte
   touch src/lib/components/BookList.svelte
   touch src/lib/components/BookCard.svelte
   touch src/lib/components/Heading.svelte
   touch src/lib/components/GithubIcon.svelte
   touch src/lib/components/SvelteLogo.svelte
   touch src/lib/types.ts
   ```

   Your project structure should now look like this:

   ```plaintext
   typesense-sveltekit-search-app/
   ├── src/
   │   ├── lib/
   │   │   ├── assets/
   │   │   │   └── favicon.svg
   │   │   ├── components/
   │   │   │   ├── BookCard.svelte
   │   │   │   ├── BookList.svelte
   │   │   │   ├── GithubIcon.svelte
   │   │   │   ├── Heading.svelte
   │   │   │   ├── SearchBar.svelte
   │   │   │   └── SvelteLogo.svelte
   │   │   ├── index.ts
   │   │   ├── instantSearchAdapter.ts
   │   │   ├── searchService.svelte.ts
   │   │   └── types.ts
   │   ├── routes/
   │   │   ├── +layout.svelte
   │   │   └── +page.svelte
   │   ├── app.d.ts
   │   └── app.html
   ├── static/
   │   └── robots.txt
   ├── .env
   ├── .gitignore
   ├── .npmrc
   ├── package-lock.json
   ├── package.json
   ├── README.md
   ├── tsconfig.json
   └── vite.config.ts
   ```

6. Create the search bar component in `src/lib/components/SearchBar.svelte`:

   :::tip Note
   Since CSS is not the focus of this article, we've left the `<style>` blocks out of the components below. You can grab the complete stylesheets from the [source code](https://github.com/typesense/code-samples/tree/master/typesense-sveltekit-search-app). We've also left out the `Heading` component, which only renders the page title and logos. You can copy [`Heading.svelte`](https://github.com/typesense/code-samples/blob/master/typesense-sveltekit-search-app/src/lib/components/Heading.svelte), [`GithubIcon.svelte`](https://github.com/typesense/code-samples/blob/master/typesense-sveltekit-search-app/src/lib/components/GithubIcon.svelte) and [`SvelteLogo.svelte`](https://github.com/typesense/code-samples/blob/master/typesense-sveltekit-search-app/src/lib/components/SvelteLogo.svelte) into `src/lib/components/`.
   :::

   ```html
   <script lang="ts">
     import type { SearchService } from '../searchService.svelte';

     interface Props {
       searchService: Pick<SearchService, 'query' | 'refine'>;
     }

   	let { searchService }: Props = $props();

   	let inputValue = $state('');

   	$effect(() => {
   		inputValue = searchService.query;
   	});

   	function handleInput(e: Event) {
   		const val = (e.target as HTMLInputElement).value;
   		inputValue = val;
   		searchService.refine(val);
   	}

   	function handleSubmit(e: Event) {
   		e.preventDefault();
   		searchService.refine(inputValue);
   	}
   </script>

   <div class="searchContainer">
   	<form class="searchForm" onsubmit={handleSubmit}>
   		<input
   			type="search"
   			placeholder="Search by title or author..."
   			class="searchInput"
   			value={inputValue}
   			oninput={handleInput}
   		/>
   	</form>
   </div>
   ```

   The `$effect` block keeps the local input synchronized with InstantSearch, while `oninput` refines the results as the user types.

7. Create the book list component in `src/lib/components/BookList.svelte`:

   ```html
   <script lang="ts">
   	import type { SearchService } from '../searchService.svelte';
     import BookCard from './BookCard.svelte';

     interface Props {
       searchService: Pick<SearchService, 'hits' | 'loading' | 'hasSearched' | 'nbHits'>;
     }

   	let { searchService }: Props = $props();

   	function resultsText(nbHits: number) {
   		if (nbHits > 1) return `${nbHits.toLocaleString()} results found`;
   		if (nbHits === 1) return '1 result found';
   		return 'No results found';
   	}
   </script>

   {#if searchService.hasSearched}
   	<div class="resultsCount">{resultsText(searchService.nbHits)}</div>
   {/if}

   {#if searchService.loading}
   	<div class="loadingContainer">
   		<div class="spinner"></div>
   		<p>Searching...</p>
   	</div>
   {:else if !searchService.hasSearched}
   	<div class="emptyState">Loading search client...</div>
   {:else if searchService.hits.length === 0}
   	<div class="emptyState">
   		<h3>No books found</h3>
   		<p>Try adjusting your search or try different keywords.</p>
   	</div>
   {:else}
   	<div class="bookList">
   		{#each searchService.hits as book (book.objectID || book.id)}
   			<BookCard {book} />
   		{/each}
   	</div>
   {/if}
   ```

   Svelte's `{#if}` and `{#each}` blocks handle the loading, empty and populated states and efficiently update the list whenever InstantSearch returns new hits.

8. Create the book card component in `src/lib/components/BookCard.svelte`:

   ```html
   <script lang="ts">
   	import type { Book } from '../types';

   	interface Props {
   		book: Book;
   	}

   	let { book }: Props = $props();
   </script>

   <div class="bookCard">
     {#if book.image_url}
       <div class="bookImageContainer">
         <img src={book.image_url} alt={`Cover of ${book.title}`} class="bookImage" />
       </div>
     {/if}
   	<div class="bookInfo">
   		<h3 class="bookTitle">{book.title}</h3>
   		<p class="bookAuthor">{book.authors?.join(', ') || 'Unknown Author'}</p>
   		<div class="ratingContainer">
   			<span class="starRating">
   				{'★'.repeat(Math.round(book.average_rating || 0))}
   			</span>
   			<span class="ratingText">
   				{book.average_rating?.toFixed(1) || '0'} ({book.ratings_count?.toLocaleString() || 0} ratings)
   			</span>
   		</div>
   		{#if book.publication_year}
   			<p class="bookYear">Published: {book.publication_year}</p>
   		{/if}
   	</div>
   </div>
   ```

   This component displays each book's cover, title, author, rating count and publication year.

9. Add the book type to `src/lib/types.ts`:

   ```typescript
   export type Book = {
     id: string;
     title: string;
     authors: string[];
     publication_year: number;
     average_rating: number;
     image_url: string;
     ratings_count: number;
     objectID?: string;
   };
   ```

10. Replace the contents of `src/routes/+layout.svelte`:

    ```html
    <script lang="ts">
    	import './layout.css';

    	let { children } = $props();
    </script>

    <svelte:head>
    	<link rel="icon" type="image/png" href="/favicon.png" />
    </svelte:head>
    {@render children()}
    ```

    The layout imports a global stylesheet and loads a favicon from `static/`. Create the stylesheet as an empty file (the source code's version sets up Tailwind CSS) and download the favicon from the source code:

    ```bash
    touch src/routes/layout.css
    curl -o static/favicon.png https://raw.githubusercontent.com/typesense/code-samples/master/typesense-sveltekit-search-app/static/favicon.png
    ```

11. Finally, update `src/routes/+page.svelte` to use these components:

    ```html
    <script lang="ts">
      import { onMount, onDestroy } from 'svelte';
      import { SearchService } from '$lib/searchService.svelte';
      import Heading from '$lib/components/Heading.svelte';
      import SearchBar from '$lib/components/SearchBar.svelte';
      import BookList from '$lib/components/BookList.svelte';

      const searchService = new SearchService();

      onMount(() => {
        searchService.start();
      });

      onDestroy(() => {
        searchService.destroy();
      });
    </script>

    <svelte:head>
      <title>SvelteKit Search Bar</title>
      <meta
        name="description"
        content="Search through our collection of books"
      />
    </svelte:head>

    <div class="min-h-screen bg-gray-50 py-8 px-4">
      <div class="max-w-7xl mx-auto">
        <Heading />
        <SearchBar {searchService} />
        <BookList {searchService} />
      </div>
    </div>
    ```

    Since InstantSearch.js runs in the browser, disable server-side rendering for this route in `src/routes/+page.ts`:

    ```typescript
    export const ssr = false;
    ```

    This page creates the search service, starts it when the component mounts and disposes it when the component is destroyed.

12. Run the application:

    ```bash
    npm run dev
    ```

    This will start the development server. Open [http://localhost:5173](http://localhost:5173) in your browser and you should see the search interface with the book search results.

You've successfully built a search interface with SvelteKit and Typesense!

## Final Output

Here's how the final output should look like:

![SvelteKit Search Bar Final Output](~@images/sveltekit-search-bar/final-output.png)

## Source Code

Here's the complete source code for this project on GitHub:

[https://github.com/typesense/code-samples/tree/master/typesense-sveltekit-search-app](https://github.com/typesense/code-samples/tree/master/typesense-sveltekit-search-app)

## Related Examples

Here's the same search experience implemented with Solid.js:

[Search Bar with Solid.js](https://github.com/typesense/code-samples/tree/master/typesense-solid-js-search)

## Need Help?

Read our [Help](/help.md) section for information on how to get additional help.
