---
description: "Build an Angular search UI with Typesense using standalone components, instantsearch.js connectors, and the typesense-instantsearch-adapter, end to end."
---

# Building a Search Bar in Angular

In this guide, you'll learn how to integrate Typesense into an Angular application by building a book search interface from scratch. We'll use Angular 22's standalone components along with `instantsearch.js` connectors and the `typesense-instantsearch-adapter` to wire up a fast, typo-tolerant search experience.

## What is Typesense?

Typesense is a modern, open-source search engine designed to deliver fast and relevant search results. It's like having a smart search bar that knows what your users want, even when they don't type it perfectly.

Imagine you're building an online bookstore. A visitor searches for "haryr poter" (with typos). Instead of returning zero results, Typesense figures out they meant "Harry Potter" and instantly shows the right books. That's the kind of search experience users expect. Typesense makes it easy to deliver.

What sets Typesense apart:

- **Speed** - Delivers search results in under 50ms, keeping your users engaged.
- **Typo tolerance** - Handles misspellings gracefully, so users always find what they need.
- **Feature-Rich** - Full-text search, Synonyms, Curation Rules, Semantic Search, Hybrid search, Conversational Search (like ChatGPT for your data), RAG, Natural Language Search, Geo Search, Vector Search and much more wrapped in a single binary for a batteries-included developer experience.
- **Simple setup** - Get started in minutes with Docker, no complex configuration needed like Elasticsearch.
- **Cost-effective** - Self-host for free, unlike expensive alternatives like Algolia.
- **Open source** - Full control over your search infrastructure, or use [Typesense Cloud](https://cloud.typesense.org) for hassle-free hosting.

## Prerequisites

This guide will use [Angular](https://angular.dev/) 22, a TypeScript-based framework for building web applications.

Please ensure you have [Node.js](https://nodejs.org/en) 24 LTS and [Docker](https://docs.docker.com/get-docker/) installed on your machine before proceeding. You will need it to run a typesense server locally and load it with some data. This will be used as a backend for this project.

Angular 22 supports Node.js `^22.22.3 || ^24.15.0 || ^26.0.0`, and the [source code](https://github.com/typesense/code-samples/tree/master/typesense-angular-search-bar) for this guide pins Node.js 24.24.0 in its `.nvmrc`.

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

3. Load the dataset into Typesense:

    ```shell
    curl "http://localhost:8108/collections/books/documents/import" \
          -X POST \
          -H "X-TYPESENSE-API-KEY: ${TYPESENSE_API_KEY}" \
          --data-binary @books.jsonl
    ```

You should see a bunch of success messages if the data load is successful, one per book:

```json
{"success":true}
{"success":true}
{"success":true}
```

Now you're ready to actually build the application.

## Step 3: Set up your Angular project

Create a new Angular project using version 22.3.2 of the Angular CLI:

```shell
npx @angular/cli@22.3.2 new typesense-angular-search-bar --style=css --ssr=false --routing=false --zoneless=false --file-name-style-guide=2016 --skip-tests --ai-config=none
```

This will scaffold a new Angular 22 project with standalone components (the default since Angular 19). A few of these flags matter for this guide:

- `--zoneless=false` keeps `zone.js` and registers zone-based change detection in `src/app/app.config.ts`. The components we'll write rely on it to show new search results.
- `--file-name-style-guide=2016` keeps the `.component.ts` file names that this guide uses, instead of the shorter `app.ts` style that Angular 22 generates by default.
- `--skip-tests` and `--ai-config=none` skip the spec files and the AI tool configuration files, which this project doesn't need.

Once your project scaffolding is ready, navigate into the project directory and install the search dependencies:

```shell
cd typesense-angular-search-bar
npm i typesense@3.3.0 typesense-instantsearch-adapter@3.0.4 instantsearch.js@4.125.0 algoliasearch@5.68.0 zone.js@0.15.1
```

Let's go over these dependencies one by one:

- **typesense**
  - Official JavaScript client for Typesense.
  - It isn't required for the UI directly, but `typesense-instantsearch-adapter` depends on it to communicate with your Typesense server.
- **instantsearch.js**
  - A vanilla JavaScript library from Algolia that provides low-level connectors for building search interfaces.
  - Offers connectors like `connectSearchBox` and `connectHits` that let you wire search logic into any UI framework.
  - By itself, it's designed to work with Algolia's hosted search service and not Typesense.
- [**typesense-instantsearch-adapter**](https://github.com/typesense/typesense-instantsearch-adapter)
  - This is the key library that acts as a bridge between `instantsearch.js` and our self-hosted Typesense server.
  - Implements the `InstantSearch.js` search client adapter.
  - Translates the `InstantSearch.js` queries to Typesense API calls.
- **algoliasearch**
  - A peer dependency of `instantsearch.js`. The app never sends a request to Algolia, since the adapter replaces the search client.
- **zone.js**
  - Angular uses it to run change detection after asynchronous work, like a search response coming back.
  - The CLI scaffolds `zone.js` 0.16, and we pin 0.15.1 to match the source code. Angular 22 supports both.

:::tip Note
Unlike React or Vue, there is no official `angular-instantsearch` library maintained for Angular 22. Instead, we use the low-level `instantsearch.js` connectors directly, which gives us full control and works perfectly with Angular's standalone components.
:::

## Project Structure

Let's create the project structure step by step. After each step, we'll show you how the directory structure evolves.

1. After creating the basic Angular app and installing the required dependencies, your project structure should look like this:

    ```plaintext
    typesense-angular-search-bar/
    ├── node_modules/
    ├── public/
    │   └── favicon.ico
    ├── src/
    │   ├── app/
    │   │   ├── app.component.css
    │   │   ├── app.component.html
    │   │   ├── app.component.ts
    │   │   └── app.config.ts
    │   ├── index.html
    │   ├── main.ts
    │   └── styles.css
    ├── angular.json
    ├── package.json
    ├── tsconfig.app.json
    └── tsconfig.json
    ```

2. Create the environment configuration file:

    ```bash
    mkdir -p src/environments
    touch src/environments/environment.ts
    ```

    Add your Typesense connection details to `src/environments/environment.ts`:

    ```typescript
    export const environment = {
      typesense: {
        apiKey: 'xyz',
        host: 'localhost',
        port: 8108,
        protocol: 'http',
        index: 'books',
      },
    };
    ```

    The source code keeps this file out of Git, since it holds your API key, and ships an `environment.example.ts` template with a placeholder key instead.

    Angular supports multiple environment files for different deployment targets. For example, you can create `environment.prod.ts` for production and `environment.local.ts` for local development, each with different Typesense connection details:

    ```typescript
    // src/environments/environment.prod.ts
    export const environment = {
      typesense: {
        apiKey: 'your-search-only-api-key',
        host: 'xxx.a1.typesense.net',
        port: 443,
        protocol: 'https',
        index: 'books',
      },
    };
    ```

    Then configure `angular.json` to swap the file at build time using the `fileReplacements` option under the appropriate build configuration:

    ```json
    "configurations": {
      "production": {
        "fileReplacements": [
          {
            "replace": "src/environments/environment.ts",
            "with": "src/environments/environment.prod.ts"
          }
        ]
      }
    }
    ```

    This way, `ng build --configuration production` automatically uses `environment.prod.ts`, while `ng serve` uses the default `environment.ts`. You can add as many configurations as you need (e.g., `staging`, `local`) following the same pattern.

3. `instantsearch.js` and the Typesense client ship a few CommonJS modules, and the Angular builder prints a warning for each one when you build. Add this list to the `options` of the `build` target in `angular.json` (under `projects` > `typesense-angular-search-bar` > `architect` > `build`):

    ```json
    "allowedCommonJsDependencies": [
      "algoliasearch-helper",
      "@algolia/events",
      "typesense",
      "qs"
    ]
    ```

4. Create the `lib` directory and the adapter file:

    ```bash
    mkdir -p src/app/lib
    touch src/app/lib/instantsearch-adapter.ts
    ```

5. Copy this code into `src/app/lib/instantsearch-adapter.ts`:

    ```typescript
    import TypesenseInstantsearchAdapter from 'typesense-instantsearch-adapter';
    import { environment } from '../../environments/environment';

    export const typesenseInstantSearchAdapter = new TypesenseInstantsearchAdapter({
      server: {
        apiKey: environment.typesense.apiKey,
        nodes: [
          {
            host: environment.typesense.host,
            port: environment.typesense.port,
            protocol: environment.typesense.protocol,
          },
        ],
      },
      additionalSearchParameters: {
        query_by: 'title,authors',
        query_by_weights: '4,2',
        num_typos: 1,
        sort_by: 'ratings_count:desc',
      },
    });
    ```

    This config file creates a reusable adapter that connects your Angular application to your Typesense backend. It reads the connection details from the environment file and configures additional search parameters like which fields to search and how to sort results.

    :::tip Speed up the first search
    Add this line to the `<head>` of `src/index.html`, with your production Typesense hostname:

    ```html
    <link rel="preconnect" href="https://xxx.a1.typesense.net" crossorigin>
    ```

    The browser then opens the connection to Typesense while the page loads. More details [here](/guide/search-ui-components.md#speed-up-the-first-search).
    :::

6. Create the `SearchService` that manages the InstantSearch instance:

    ```bash
    mkdir -p src/app/services
    touch src/app/services/search.service.ts
    ```

    Add this to `src/app/services/search.service.ts`:

    ```typescript
    import { Injectable, OnDestroy } from '@angular/core';
    import instantsearch from 'instantsearch.js';
    import { typesenseInstantSearchAdapter } from '../lib/instantsearch-adapter';
    import { environment } from '../../environments/environment';

    @Injectable({ providedIn: 'root' })
    export class SearchService implements OnDestroy {
      readonly searchInstance = instantsearch({
        indexName: environment.typesense.index,
        searchClient: typesenseInstantSearchAdapter.searchClient,
      });

      constructor() {
        this.searchInstance.start();
      }

      ngOnDestroy(): void {
        this.searchInstance.dispose();
      }
    }
    ```

    This service is the heart of the search integration. It creates a single `instantsearch` instance that is shared across all components via Angular's dependency injection. The instance is started in the constructor and disposed when the service is destroyed. Being `providedIn: 'root'` ensures there's only one instance across the entire app.

7. Create the types directory and Book interface:

    ```bash
    mkdir -p src/app/types
    touch src/app/types/book.ts
    ```

    Add this to `src/app/types/book.ts`:

    ```typescript
    export interface Book {
      id: string;
      title: string;
      authors: string[];
      publication_year: number;
      average_rating: number;
      image_url: string;
      ratings_count: number;
    }
    ```

8. Create the component directories:

    ```bash
    mkdir -p src/app/components/heading
    mkdir -p src/app/components/search-bar
    mkdir -p src/app/components/book-list
    mkdir -p src/app/components/book-card
    touch src/app/components/heading/heading.component.css
    touch src/app/components/search-bar/search-bar.component.css
    touch src/app/components/book-list/book-list.component.css
    touch src/app/components/book-card/book-card.component.css
    ```

    Each component points its `styleUrl` at one of these stylesheets, so the files need to exist for the build.

    :::tip Note
    This walkthrough uses component-scoped CSS for styling. Since CSS is not the focus of this article, you can grab the complete stylesheets from the [source code](https://github.com/typesense/code-samples/tree/master/typesense-angular-search-bar). We've also left out the `HeadingComponent`, which only renders the page title and logos. You can copy its files from [`src/app/components/heading`](https://github.com/typesense/code-samples/tree/master/typesense-angular-search-bar/src/app/components/heading) into the `heading` folder you just created.
    :::

    Your project structure should now look like this:

    ```plaintext
    typesense-angular-search-bar/
    ├── src/
    │   ├── app/
    │   │   ├── components/
    │   │   │   ├── heading/
    │   │   │   ├── search-bar/
    │   │   │   ├── book-list/
    │   │   │   └── book-card/
    │   │   ├── lib/
    │   │   │   └── instantsearch-adapter.ts
    │   │   ├── services/
    │   │   │   └── search.service.ts
    │   │   ├── types/
    │   │   │   └── book.ts
    │   │   ├── app.component.*
    │   │   └── app.config.ts
    │   ├── environments/
    │   │   └── environment.ts
    │   ├── index.html
    │   ├── main.ts
    │   └── styles.css
    ├── angular.json
    ├── package.json
    ├── tsconfig.app.json
    └── tsconfig.json
    ```

9. Let's start with the `SearchBarComponent`. Add the TypeScript file at `src/app/components/search-bar/search-bar.component.ts`:

    ```typescript
    import { Component, NgZone, OnInit, OnDestroy, ChangeDetectionStrategy } from '@angular/core';
    import connectSearchBox from 'instantsearch.js/es/connectors/search-box/connectSearchBox';
    import { SearchService } from '../../services/search.service';

    @Component({
      selector: 'app-search-bar',
      templateUrl: './search-bar.component.html',
      changeDetection: ChangeDetectionStrategy.Eager,
      styleUrl: './search-bar.component.css',
    })
    export class SearchBarComponent implements OnInit, OnDestroy {
      query = '';
      private refineFn: (value: string) => void = () => {};
      private widget: ReturnType<ReturnType<typeof connectSearchBox>> | null = null;

      constructor(
        private searchService: SearchService,
        private ngZone: NgZone,
      ) {}

      ngOnInit(): void {
        const searchBoxConnector = connectSearchBox((renderOptions) => {
          this.ngZone.run(() => {
            this.query = renderOptions.query;
            this.refineFn = renderOptions.refine;
          });
        });
        this.widget = searchBoxConnector({});
        this.searchService.searchInstance.addWidgets([this.widget]);
      }

      onSearch(event: Event): void {
        const value = (event.target as HTMLInputElement).value;
        this.refineFn(value);
      }

      onReset(): void {
        this.refineFn('');
      }

      ngOnDestroy(): void {
        if (this.widget) {
          this.searchService.searchInstance.removeWidgets([this.widget]);
        }
      }
    }
    ```

    Components are standalone by default since Angular 19, so none of the components in this guide set `standalone: true`. Angular 22 also makes `OnPush` the default change detection strategy, and every component here sets `ChangeDetectionStrategy.Eager` to opt back into the classic behavior, where Angular checks the component on every change detection run.

    The key concept here is the `connectSearchBox` connector from `instantsearch.js`. Instead of using a pre-built UI component (like React InstantSearch's `<SearchBox>`), we use the low-level connector to get the search state and a `refine` function. The connector's render callback fires whenever the search state changes, and we wrap it in `NgZone.run()` so Angular knows to trigger change detection. Since the component uses the `Eager` strategy, that change detection run picks up the plain `query` property. On component destroy, we clean up by removing the widget from the search instance.

    Add the template at `src/app/components/search-bar/search-bar.component.html`:

    ```html
    <div class="search-container">
      <div class="search-form">
        <button class="search-button" type="button">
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
            ></path>
          </svg>
        </button>

        <input
          type="search"
          class="search-input"
          [value]="query"
          (input)="onSearch($event)"
          placeholder="Search for books by title or author..."
        />

        @if (query) {
          <button class="reset-button" type="button" (click)="onReset()">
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
              ></path>
            </svg>
          </button>
        }
      </div>
    </div>
    ```

    The template uses Angular's `@if` control flow (new in Angular 17) to conditionally show the reset button when there's a query. The input binds its value to the `query` property and calls `onSearch()` on every keystroke.

10. Create the `BookListComponent` at `src/app/components/book-list/book-list.component.ts`:

    ```typescript
    import { Component, NgZone, OnInit, OnDestroy, ChangeDetectionStrategy } from '@angular/core';
    import connectHits from 'instantsearch.js/es/connectors/hits/connectHits';
    import { SearchService } from '../../services/search.service';
    import { BookCardComponent } from '../book-card/book-card.component';
    import { Book } from '../../types/book';

    @Component({
      selector: 'app-book-list',
      imports: [BookCardComponent],
      templateUrl: './book-list.component.html',
      changeDetection: ChangeDetectionStrategy.Eager,
      styleUrl: './book-list.component.css',
    })
    export class BookListComponent implements OnInit, OnDestroy {
      hits: Book[] = [];
      hasSearched = false;
      private widget: ReturnType<ReturnType<typeof connectHits>> | null = null;

      constructor(
        private searchService: SearchService,
        private ngZone: NgZone,
      ) {}

      ngOnInit(): void {
        const hitsConnector = connectHits((renderOptions) => {
          this.ngZone.run(() => {
            this.hits = renderOptions.hits as unknown as Book[];
            this.hasSearched = true;
          });
        });
        this.widget = hitsConnector({});
        this.searchService.searchInstance.addWidgets([this.widget]);
      }

      ngOnDestroy(): void {
        if (this.widget) {
          this.searchService.searchInstance.removeWidgets([this.widget]);
        }
      }
    }
    ```

    Similar to the search bar, this component uses the `connectHits` connector to receive the current search results. Every time the search state changes (e.g., the user types a new query), the render callback fires with the updated hits.

    Add the template at `src/app/components/book-list/book-list.component.html`:

    ```html
    @if (hasSearched && hits.length === 0) {
      <div class="empty-state">No books found. Try a different search term.</div>
    } @else {
      <div class="book-list">
        @for (hit of hits; track hit.id) {
          <app-book-card [book]="hit" />
        }
      </div>
    }
    ```

    The template uses Angular's `@for` control flow with `track hit.id` for efficient DOM updates when the results list changes.

11. Create the `BookCardComponent` at `src/app/components/book-card/book-card.component.ts`:

    ```typescript
    import { Component, Input, ChangeDetectionStrategy } from '@angular/core';
    import { Book } from '../../types/book';

    @Component({
      selector: 'app-book-card',
      templateUrl: './book-card.component.html',
      changeDetection: ChangeDetectionStrategy.Eager,
      styleUrl: './book-card.component.css',
    })
    export class BookCardComponent {
      @Input({ required: true }) book!: Book;

      get stars(): string {
        return '\u2605'.repeat(Math.round(this.book.average_rating || 0));
      }

      get formattedRating(): string {
        return (this.book.average_rating || 0).toFixed(1);
      }

      get formattedRatingsCount(): string {
        return (this.book.ratings_count || 0).toLocaleString();
      }

      get authorList(): string {
        return this.book.authors?.join(', ') ?? '';
      }

      onImageError(event: Event): void {
        (event.target as HTMLImageElement).style.display = 'none';
      }
    }
    ```

    Add the template at `src/app/components/book-card/book-card.component.html`:

    ```html
    <div class="book-card">
      <div class="book-image-container">
        @if (book.image_url) {
          <img
            [src]="book.image_url"
            [alt]="book.title"
            class="book-image"
            (error)="onImageError($event)"
          />
        } @else {
          <div class="no-image">No Image</div>
        }
      </div>

      <div class="book-info">
        <h3 class="book-title">{{ book.title }}</h3>
        <p class="book-author">By: {{ authorList }}</p>

        @if (book.publication_year) {
          <p class="book-year">Published: {{ book.publication_year }}</p>
        }

        <div class="rating-container">
          <div class="star-rating">{{ stars }}</div>
          <span class="rating-text">
            {{ formattedRating }} ({{ formattedRatingsCount }} ratings)
          </span>
        </div>
      </div>
    </div>
    ```

12. Finally, update the root `AppComponent` to bring everything together. Replace the contents of `src/app/app.component.ts`:

    ```typescript
    import { Component, ChangeDetectionStrategy } from '@angular/core';
    import { HeadingComponent } from './components/heading/heading.component';
    import { SearchBarComponent } from './components/search-bar/search-bar.component';
    import { BookListComponent } from './components/book-list/book-list.component';

    @Component({
      selector: 'app-root',
      imports: [HeadingComponent, SearchBarComponent, BookListComponent],
      templateUrl: './app.component.html',
      changeDetection: ChangeDetectionStrategy.Eager,
      styleUrl: './app.component.css',
    })
    export class AppComponent {}
    ```

    Replace the contents of `src/app/app.component.html`:

    ```html
    <div class="app-container">
      <app-heading />
      <app-search-bar />
      <app-book-list />
    </div>
    ```

    Notice how the root component simply composes the child components. Unlike React InstantSearch where you wrap components in an `<InstantSearch>` provider, in Angular the `SearchService` handles the shared search instance via dependency injection. All components that inject `SearchService` automatically share the same InstantSearch instance.

    The CLI's `src/main.ts` bootstraps a class called `App`, so replace its contents to bootstrap `AppComponent` instead:

    ```typescript
    import { bootstrapApplication } from '@angular/platform-browser';
    import { appConfig } from './app/app.config';
    import { AppComponent } from './app/app.component';

    bootstrapApplication(AppComponent, appConfig).catch((err) =>
      console.error(err),
    );
    ```

    The CLI's `src/app/app.config.ts` also registers browser error listeners, which this project leaves out. Replace its contents:

    ```typescript
    import { ApplicationConfig, provideZoneChangeDetection } from '@angular/core';

    export const appConfig: ApplicationConfig = {
      providers: [provideZoneChangeDetection({ eventCoalescing: true })],
    };
    ```

    Then replace the contents of `src/index.html`, which sets the page title and description:

    ```html
    <!doctype html>
    <html lang="en">
      <head>
        <meta charset="utf-8" />
        <title>Angular Search Bar</title>
        <base href="/" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta name="description" content="Search through our collection of books" />
        <link rel="icon" type="image/png" href="favicon.png" />
      </head>
      <body>
        <app-root></app-root>
      </body>
    </html>
    ```

    The page loads its favicon from `public/`. Download it from the source code:

    ```bash
    curl -o public/favicon.png https://raw.githubusercontent.com/typesense/code-samples/master/typesense-angular-search-bar/public/favicon.png
    ```

13. Run the application:

    ```bash
    npm start
    ```

    This will start the development server at [http://localhost:4200](http://localhost:4200). You should see the search interface with the book search results.

You've successfully built a search interface with Angular and Typesense!

## Final Output

Here's how the final output should look like:

![Angular Search Bar Final Output](~@images/angular-search-bar/final-output.png)

## Source Code

Here's the complete source code for this project on GitHub:

[https://github.com/typesense/code-samples/tree/master/typesense-angular-search-bar](https://github.com/typesense/code-samples/tree/master/typesense-angular-search-bar)

## Related Examples

Here's another related example that shows you how to build a search bar in an Angular application:

[Guitar Chords Search with Angular](https://github.com/typesense/showcase-guitar-chords-search-angular/tree/master)

## Need Help?

Read our [Help](/help.md) section for information on how to get additional help.
