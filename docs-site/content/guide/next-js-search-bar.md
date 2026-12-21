---
description: "Build a search interface in a Next.js (React) app using Typesense via instantsearch.js and the typesense-instantsearch-adapter, from setup to deployed UI."
---

# Building a Search Bar in Next.JS

Adding full-text search capabilities to your React/Next.js projects has never been easier. This walkthrough will take you through all the steps required to build a simple book search application using Next.js and the Typesense ecosystem.

## What is Typesense?

Typesense is a modern, open-source search engine designed to deliver fast and relevant search results. It's like having a smart search bar that knows what your users want, even when they don't type it perfectly.

Picture this: you're running an e-commerce store selling electronic gadgets. A customer searches for "ipone 13 pro" (with a typo). Instead of showing "no results found" and losing a potential sale, Typesense understands they meant "iPhone 13 Pro" and shows them exactly what they're looking for. That's the power of intelligent search!

What sets Typesense apart:

- **Speed** - Delivers search results in under 50ms, keeping your users engaged.
- **Typo tolerance** - Handles misspellings gracefully, so users always find what they need.
- **Feature-Rich** - Full-text search, Synonyms, Curation Rules, Semantic Search, Hybrid search, Conversational Search (like ChatGPT for your data), RAG, Natural Language Search, Geo Search, Vector Search and much more wrapped in a single binary for a batteries-included developer experience.
- **Simple setup** - Get started in minutes with Docker, no complex configuration needed like Elasticsearch.
- **Cost-effective** - Self-host for free, unlike expensive alternatives like Algolia.
- **Open source** - Full control over your search infrastructure, or use [Typesense Cloud](https://cloud.typesense.org) for hassle-free hosting.

## Prerequisites

This guide will use [NextJS](https://nextjs.org/), a [React](https://react.dev/) framework for building full-stack web applications.

Please ensure you have [Node.js](https://nodejs.org/en) (version 20.19 or later on Node.js 20, 22.13 or later on Node.js 22, or Node.js 24 and later) and [Docker](https://docs.docker.com/get-docker/) installed on your machine before proceeding. You will need it to run a typesense server locally and load it with some data. This will be used as a backend for this project.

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

## Step 3: Set up your Next.js project

Create a new Next.js project using this command:

```shell
npx create-next-app@16.1.1 typesense-next-search-bar --ts --eslint --no-tailwind --no-src-dir --no-app --no-react-compiler --import-alias "@/*" --use-npm
```

The flags answer the setup questions for you: TypeScript, ESLint, no Tailwind CSS, no `src/` directory, the Pages Router instead of the App Router (`--no-app`), no React Compiler and the default `@/*` import alias. This walkthrough uses the Pages Router, so you want to keep `--no-app`.

Once your project scaffolding is ready, navigate to the project directory:

```shell
cd typesense-next-search-bar
```

Now you need to install these three dependencies that will help you with implementing the search functionality. Use this command to install them:

```shell
npm i typesense@2.1.0 typesense-instantsearch-adapter@2.9.0 react-instantsearch@7.57.0
```

Let's go over these dependencies one by one:

- **typesense**
  - Official JavaScript client for Typesense.
  - It isn't required for the UI, but it is needed if you want to interact with the Typesense server from Next.js API routes.
- **react-instantsearch**
  - A react library from Algolia that provides ready-to-use UI components for building search interfaces.
  - Offers components like SearchBox, Hits and others that make displaying search results easy.
  - It also abstracts state management, URL synchronization and other complex stuff.
  - By itself, it's designed to work with Algolia's hosted search service and not Typesense.
- [**typesense-instantsearch-adapter**](https://github.com/typesense/typesense-instantsearch-adapter)
  - This is the key library that acts as a bridge between the `react-instantsearch` and our self-hosted Typesense server.
  - This implements the `InstantSearch.js` adapter that `react-instantsearch` expects.
  - Translates the `InstantSearch.js` queries to Typesense API calls.

## Project Structure

Let's create the project structure step by step. After each step, we'll show you how the directory structure evolves.

1. After creating the basic Next.js app and installing the required dependencies, your project structure should look like this:

    ```
    typesense-next-search-bar/
    ├── .next/
    ├── node_modules/
    ├── pages/
    │   ├── api/
    │   │   └── hello.ts
    │   ├── _app.tsx
    │   ├── _document.tsx
    │   └── index.tsx
    ├── public/
    │   ├── favicon.ico
    │   ├── file.svg
    │   ├── globe.svg
    │   ├── next.svg
    │   ├── vercel.svg
    │   └── window.svg
    ├── styles/
    │   ├── globals.css
    │   └── Home.module.css
    ├── .gitignore
    ├── eslint.config.mjs
    ├── next-env.d.ts
    ├── next.config.ts
    ├── package-lock.json
    ├── package.json
    ├── README.md
    └── tsconfig.json
    ```

2. Replace the contents of `next.config.ts` with this:

    ```typescript
    import type { NextConfig } from "next";

    const nextConfig: NextConfig = {
      /* config options here */
    };

    export default nextConfig;
    ```

3. Replace the contents of `tsconfig.json` with this:

    ```json
    {
      "compilerOptions": {
        "target": "ES2017",
        "lib": ["dom", "dom.iterable", "esnext"],
        "allowJs": true,
        "skipLibCheck": true,
        "strict": true,
        "noEmit": true,
        "esModuleInterop": true,
        "module": "esnext",
        "moduleResolution": "bundler",
        "resolveJsonModule": true,
        "isolatedModules": true,
        "jsx": "react-jsx",
        "incremental": true,
        "plugins": [
          {
            "name": "next"
          }
        ],
        "paths": {
          "@/*": ["./*"]
        }
      },
      "include": [
        "next-env.d.ts",
        "**/*.ts",
        "**/*.tsx",
        ".next/types/**/*.ts",
        ".next/dev/types/**/*.ts",
        "**/*.mts"
      ],
      "exclude": ["node_modules"]
    }
    ```

4. Create the `lib` directory and `instantSearchAdapter.ts` file:

    ```bash
    mkdir -p lib
    touch lib/instantSearchAdapter.ts
    ```

    Your project structure should now look like this:

    ```
    typesense-next-search-bar/
    ├── lib/
    │   └── instantSearchAdapter.ts
    ├── pages/
    │   ├── api/
    │   │   └── hello.ts
    │   ├── _app.tsx
    │   ├── _document.tsx
    │   └── index.tsx
    ├── public/
    │   ├── favicon.ico
    │   ├── file.svg
    │   ├── globe.svg
    │   ├── next.svg
    │   ├── vercel.svg
    │   └── window.svg
    ├── styles/
    │   ├── globals.css
    │   └── Home.module.css
    ├── .gitignore
    ├── eslint.config.mjs
    ├── next-env.d.ts
    ├── next.config.ts
    ├── package-lock.json
    ├── package.json
    ├── README.md
    └── tsconfig.json
    ```

5. Copy this code into `lib/instantSearchAdapter.ts`:

    ```typescript
    import TypesenseInstantsearchAdapter from "typesense-instantsearch-adapter";

    export const typesenseInstantSearchAdapter = new TypesenseInstantsearchAdapter({
      server: {
        apiKey: process.env.NEXT_PUBLIC_TYPESENSE_API_KEY || "xyz",
        nodes: [
          {
            host: process.env.NEXT_PUBLIC_TYPESENSE_HOST || "localhost",
            port: parseInt(process.env.NEXT_PUBLIC_TYPESENSE_PORT || "8108"),
            protocol: process.env.NEXT_PUBLIC_TYPESENSE_PROTOCOL || "http",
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
    ```

    This config file creates a reusable adapter that connects your React application to your Typesense Backend. It can take in a bunch of additional search parameters like sort by, number of typos, etc.

6. Create the components directory and files:

    ```bash
    mkdir -p components
    touch components/SearchBar.tsx components/Searchbar.module.css
    touch components/BookList.tsx components/BookList.module.css
    touch components/BookCard.tsx components/BookCard.module.css
    touch components/Heading.tsx components/Heading.module.css components/icons.tsx
    ```

    Your project structure should now look like this:

    ```
    typesense-next-search-bar/
    ├── components/
    │   ├── BookCard.module.css
    │   ├── BookCard.tsx
    │   ├── BookList.module.css
    │   ├── BookList.tsx
    │   ├── Heading.module.css
    │   ├── Heading.tsx
    │   ├── icons.tsx
    │   ├── SearchBar.tsx
    │   └── Searchbar.module.css
    ├── lib/
    │   └── instantSearchAdapter.ts
    ├── pages/
    │   ├── api/
    │   │   └── hello.ts
    │   ├── _app.tsx
    │   ├── _document.tsx
    │   └── index.tsx
    ├── public/
    │   ├── favicon.ico
    │   ├── file.svg
    │   ├── globe.svg
    │   ├── next.svg
    │   ├── vercel.svg
    │   └── window.svg
    ├── styles/
    │   ├── globals.css
    │   └── Home.module.css
    ├── .gitignore
    ├── eslint.config.mjs
    ├── next-env.d.ts
    ├── next.config.ts
    ├── package-lock.json
    ├── package.json
    ├── README.md
    └── tsconfig.json
    ```

7. Let's create the `SearchBar` component. Add this to `components/SearchBar.tsx`:

    :::tip Note
    This walkthrough uses CSS Modules for styling. Since CSS is not the focus of this article, you can grab the complete stylesheets from the [source code](https://github.com/typesense/code-samples). We've also left out the `Heading` component, which only renders the page title and logos. You can copy [`Heading.tsx`](https://github.com/typesense/code-samples/blob/master/typesense-next-search-bar/components/Heading.tsx) and [`icons.tsx`](https://github.com/typesense/code-samples/blob/master/typesense-next-search-bar/components/icons.tsx) into `components/`.
    :::

    ```typescript
    import { SearchBox } from "react-instantsearch";
    import styles from "./Searchbar.module.css";

    export const SearchBar = () => {
      return (
        <div className={styles.searchContainer}>
          <SearchBox
            placeholder="Search for books by title or author..."
            classNames={{
              form: styles.searchForm,
              input: styles.searchInput,
              submit: styles.searchButton,
              reset: styles.resetButton,
            }}
            submitIconComponent={() => (
              <svg
                className={styles.searchIcon}
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
                xmlns="http://www.w3.org/2000/svg"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
                />
              </svg>
            )}
            resetIconComponent={() => (
              <svg
                className={styles.closeIcon}
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
                xmlns="http://www.w3.org/2000/svg"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M6 18L18 6M6 6l12 12"
                />
              </svg>
            )}
            loadingIconComponent={() => <div className={styles.loadingSpinner} />}
          />
        </div>
      );
    };
    ```

    The `SearchBox` component from `react-instantsearch` handles the search query internally through the InstantSearch [context](https://react.dev/learn/passing-data-deeply-with-context). This component will be a child of the `InstantSearch` component and automatically passes the user's search query to the `InstantSearch` context. This approach automatically handles input management, debouncing, and state synchronization.

8. Create the `BookList` component in `components/BookList.tsx`:

    ```typescript
    import { useHits } from "react-instantsearch";
    import type { Book } from "../types/Book";
    import { BookCard } from "./BookCard";
    import styles from "./BookList.module.css";

    export const BookList = () => {
      const { items } = useHits<Book>();

      if (!items || items.length === 0) {
        return (
          <div className={styles.emptyState}>
            {items
              ? "No books found. Try a different search term."
              : "Start typing to search for books."}
          </div>
        );
      }

      return (
        <div className={styles.bookList}>
          {items.map((item) => (
            <BookCard key={item.objectID} book={item as unknown as Book} />
          ))}
        </div>
      );
    };
    ```

    This is a fairly simple component that will list all the search results obtained by the `useHits` hook. The `useHits` hook automatically connects to the nearest parent `InstantSearch` context and is subscribed to the state changes. It provides access to the current search results and additional metadata about the current search state.

9. Create the `BookCard` component in `components/BookCard.tsx`:

    ```typescript
    import type { Book } from "../types/Book";
    import styles from "./BookCard.module.css";

    interface BookCardProps {
      book: Book;
    }

    export const BookCard = ({ book }: BookCardProps) => {
      const {
        title,
        authors,
        publication_year,
        image_url,
        average_rating,
        ratings_count,
      } = book;

      return (
        <div className={styles.bookCard}>
          <div className={styles.bookImageContainer}>
            {image_url ? (
              <img
                src={image_url}
                alt={title}
                className={styles.bookImage}
                onError={(e) => {
                  (e.target as HTMLImageElement).style.display = "none";
                }}
              />
            ) : (
              <div className={styles.noImage}>No Image</div>
            )}
          </div>
          <div className={styles.bookInfo}>
            <h3 className={styles.bookTitle}>{title}</h3>
            <p className={styles.bookAuthor}>By: {authors?.join(", ")}</p>
            {publication_year && (
              <p className={styles.bookYear}>Published: {publication_year}</p>
            )}
            <div className={styles.ratingContainer}>
              <div className={styles.starRating}>
                {"★".repeat(Math.round(average_rating || 0))}
              </div>
              <span className={styles.ratingText}>
                {average_rating?.toFixed(1)} ({ratings_count?.toLocaleString()}{" "}
                ratings)
              </span>
            </div>
          </div>
        </div>
      );
    };
    ```

10. Create the types directory and Book type:

    ```bash
    mkdir -p types
    touch types/Book.ts
    ```
    
    Add this to `types/Book.ts`:
    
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

    ```
    typesense-next-search-bar/
    ├── components/
    │   ├── BookCard.module.css
    │   ├── BookCard.tsx
    │   ├── BookList.module.css
    │   ├── BookList.tsx
    │   ├── Heading.module.css
    │   ├── Heading.tsx
    │   ├── icons.tsx
    │   ├── SearchBar.tsx
    │   └── Searchbar.module.css
    ├── lib/
    │   └── instantSearchAdapter.ts
    ├── pages/
    │   ├── api/
    │   │   └── hello.ts
    │   ├── _app.tsx
    │   ├── _document.tsx
    │   └── index.tsx
    ├── public/
    │   ├── favicon.ico
    │   ├── favicon.png
    │   ├── file.svg
    │   ├── globe.svg
    │   ├── next.svg
    │   ├── vercel.svg
    │   └── window.svg
    ├── styles/
    │   ├── globals.css
    │   └── Home.module.css
    ├── types/
    │   └── Book.ts
    ├── .gitignore
    ├── eslint.config.mjs
    ├── next-env.d.ts
    ├── next.config.ts
    ├── package-lock.json
    ├── package.json
    ├── README.md
    └── tsconfig.json
    ```

11. Finally, update your `pages/index.tsx` to use these components:

    ```typescript
    import { InstantSearch } from "react-instantsearch";
    import { typesenseInstantSearchAdapter } from "../lib/instantSearchAdapter";
    import { SearchBar } from "../components/SearchBar";
    import { BookList } from "../components/BookList";
    import Head from "next/head";
    import Heading from "../components/Heading";

    export default function Home() {
      return (
        <div className="min-h-screen bg-gray-50 py-8 px-4">
          <Head>
            <title>Next.js Search Bar</title>
            <link rel="icon" type="image/png" href="/favicon.png" />
            <meta
              name="description"
              content="Search through our collection of books"
            />
          </Head>

          <div className="max-w-7xl mx-auto">
            <InstantSearch
              searchClient={typesenseInstantSearchAdapter.searchClient}
              indexName={process.env.NEXT_PUBLIC_TYPESENSE_INDEX || "books"}
            >
              <Heading />
              <SearchBar />
              <BookList />
            </InstantSearch>
          </div>
        </div>
      );
    }
    ```

    This is the main page that brings together all the required components. Notice that our `SearchBar` and `BookList` component are direct descendants of the `InstantSearch` component so that they have access to the `InstantSearch` context and vice-versa. Also notice that we pass the `typesenseInstantSearchAdapter` that we created in the lib directory as the `searchClient` to the `InstantSearch` component.

    The page links to `/favicon.png`, which the scaffold doesn't include. Download it from the source code into `public/`:

    ```shell
    curl -o public/favicon.png https://raw.githubusercontent.com/typesense/code-samples/master/typesense-next-search-bar/public/favicon.png
    ```

    :::tip Speed up the first search
    Add this line to the `<Head>` in `pages/index.tsx`, with your production Typesense hostname:

    ```tsx
    <link rel="preconnect" href="https://xxx.a1.typesense.net" crossOrigin="anonymous" />
    ```

    The browser then opens the connection to Typesense while the page loads. More details [here](/guide/search-ui-components.md#speed-up-the-first-search).
    :::

12. Create a `.env.local` file for local development:

    ```bash
    touch .env.local
    ```

    Add your Typesense configuration. The adapter reads these variables, and the API key has to match the `xyz` key we started Typesense with:

    ```bash
    NEXT_PUBLIC_TYPESENSE_API_KEY=xyz
    NEXT_PUBLIC_TYPESENSE_HOST=localhost
    NEXT_PUBLIC_TYPESENSE_PORT=8108
    NEXT_PUBLIC_TYPESENSE_PROTOCOL=http
    NEXT_PUBLIC_TYPESENSE_INDEX=books
    ```

13. Run the application:

    ```bash
    npm run dev
    ```

    This will start the development server. Open [http://localhost:3000](http://localhost:3000) in your browser and you should see the search interface with the book search results.

You've successfully built a search interface with Next.js and Typesense!

## Final Output

Here's how the final output should look like:

![NextJS Search Bar Final Output](~@images/next-search-bar/final-output.png)

## Source Code

Here's the complete source code for this project on GitHub:

[https://github.com/typesense/code-samples/tree/master/typesense-next-search-bar](https://github.com/typesense/code-samples/tree/master/typesense-next-search-bar)

## Related Examples

Here's another related example that shows you how to build a search bar in a Next.JS application:

[Guitar Chords Search with Next.js](https://github.com/typesense/showcase-guitar-chords-search-next-js/tree/master)

## Need Help?

Read our [Help](/help.md) section for information on how to get additional help.
