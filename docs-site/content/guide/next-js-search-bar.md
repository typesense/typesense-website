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
    This walkthrough uses CSS Modules for styling. Since CSS is not the focus of this article, you can grab the complete stylesheets from the [source code](https://github.com/typesense/code-samples).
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

10. Create the `Heading` component, which shows the page title with the Typesense and Next.js logos. Add the two logos to `components/icons.tsx`:

    ```typescript
    import { ComponentPropsWithoutRef } from "react";
    type _svgProp = ComponentPropsWithoutRef<"svg">;

    export function GithubIcon({ ...svgProps }: _svgProp) {
      return (
        <svg
          stroke="currentColor"
          fill="currentColor"
          strokeWidth="0"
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
    export function NextJSIcon({ ...svgProps }: _svgProp) {
      return (
        <svg
          xmlns="http://www.w3.org/2000/svg"
          fill="none"
          viewBox="0 0 394 80"
          {...svgProps}
        >
          <path
            fill="#000"
            d="M262 0h68.5v12.7h-27.2v66.6h-13.6V12.7H262V0ZM149 0v12.7H94v20.4h44.3v12.6H94v21h55v12.6H80.5V0h68.7zm34.3 0h-17.8l63.8 79.4h17.9l-32-39.7 32-39.6h-17.9l-23 28.6-23-28.6zm18.3 56.7-9-11-27.1 33.7h17.8l18.3-22.7z"
          />
          <path
            fill="#000"
            d="M81 79.3 17 0H0v79.3h13.6V17l50.2 62.3H81Zm252.6-.4c-1 0-1.8-.4-2.5-1s-1.1-1.6-1.1-2.6.3-1.8 1-2.5 1.6-1 2.6-1 1.8.3 2.5 1a3.4 3.4 0 0 1 .6 4.3 3.7 3.7 0 0 1-3 1.8zm23.2-33.5h6v23.3c0 2.1-.4 4-1.3 5.5a9.1 9.1 0 0 1-3.8 3.5c-1.6.8-3.5 1.3-5.7 1.3-2 0-3.7-.4-5.3-1s-2.8-1.8-3.7-3.2c-.9-1.3-1.4-3-1.4-5h6c.1.8.3 1.6.7 2.2s1 1.2 1.6 1.5c.7.4 1.5.5 2.4.5 1 0 1.8-.2 2.4-.6a4 4 0 0 0 1.6-1.8c.3-.8.5-1.8.5-3V45.5zm30.9 9.1a4.4 4.4 0 0 0-2-3.3 7.5 7.5 0 0 0-4.3-1.1c-1.3 0-2.4.2-3.3.5-.9.4-1.6 1-2 1.6a3.5 3.5 0 0 0-.3 4c.3.5.7.9 1.3 1.2l1.8 1 2 .5 3.2.8c1.3.3 2.5.7 3.7 1.2a13 13 0 0 1 3.2 1.8 8.1 8.1 0 0 1 3 6.5c0 2-.5 3.7-1.5 5.1a10 10 0 0 1-4.4 3.5c-1.8.8-4.1 1.2-6.8 1.2-2.6 0-4.9-.4-6.8-1.2-2-.8-3.4-2-4.5-3.5a10 10 0 0 1-1.7-5.6h6a5 5 0 0 0 3.5 4.6c1 .4 2.2.6 3.4.6 1.3 0 2.5-.2 3.5-.6 1-.4 1.8-1 2.4-1.7a4 4 0 0 0 .8-2.4c0-.9-.2-1.6-.7-2.2a11 11 0 0 0-2.1-1.4l-3.2-1-3.8-1c-2.8-.7-5-1.7-6.6-3.2a7.2 7.2 0 0 1-2.4-5.7 8 8 0 0 1 1.7-5 10 10 0 0 1 4.3-3.5c2-.8 4-1.2 6.4-1.2 2.3 0 4.4.4 6.2 1.2 1.8.8 3.2 2 4.3 3.4 1 1.4 1.5 3 1.5 5h-5.8z"
          />
        </svg>
      );
    }
    ```

    Then add this to `components/Heading.tsx`:

    ```typescript
    import { GithubIcon, NextJSIcon } from "./icons";
    import s from "./Heading.module.css";

    export default function Heading() {
      return (
        <>
          <div className={s.Heading}>
            <h1>Next.js Search Bar</h1>
            <div>
              powered by{" "}
              <a
                href="https://typesense.org/"
                target="_blank"
                rel="noopener noreferrer"
                className={s.typesense}
              >
                type<b>sense</b>|
              </a>{" "}
              & <NextJSIcon className={s.nextjsLogo} />
            </div>
          </div>
          <a
            href="https://github.com/typesense/code-samples/tree/master/typesense-next-search-bar"
            target="_blank"
            rel="noopener noreferrer"
            className={s.githubLink}
            title="Github repo"
          >
            <GithubIcon />
          </a>
        </>
      );
    }
    ```

11. Create the types directory and Book type:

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

12. Finally, update your `pages/index.tsx` to use these components:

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

13. Create a `.env.local` file for local development:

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

14. Run the application:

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
