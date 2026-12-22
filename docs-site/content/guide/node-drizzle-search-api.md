---
description: "Build a Node.js search API with Express, PostgreSQL, Drizzle ORM, and Typesense while keeping the search index synced with source data."
---

# Building a Search API with Node.js, Express, Drizzle ORM, and Typesense

This guide walks you through building a RESTful search API using Node.js, Express, PostgreSQL (via the Drizzle ORM), and Typesense. You'll build a backend server that stores data in PostgreSQL as the source of truth, keeps Typesense in sync for fast search, and exposes a clean search API to your frontend clients.

By the end of this guide, you'll have:

- A full CRUD API for a sample books dataset, backed by PostgreSQL
- Automatic database-to-Typesense sync (both real-time and periodic)
- Paginated sync that indexes a page of books at a time
- Resilient Typesense client setup
- A search endpoint that proxies queries through your backend to Typesense

You can jump to [how we sync books with Typesense](#step-8-paginated-and-incremental-sync-logic) or [try the API](#testing-the-api). If you're building along, expand each file to copy its complete contents.

## What is Typesense?

Typesense is a lightning-fast, typo-tolerant search engine that makes it easy to add powerful search to your applications. It's designed to be simple to set up and blazing fast to use.

Why developers choose Typesense:

- **Blazing fast** - Search results appear in milliseconds, even across millions of documents.
- **Typo-tolerant** - Automatically corrects spelling mistakes so users find what they need.
- **Feature-Rich** - Full-text search, Synonyms, Curation Rules, Semantic Search, Hybrid search, Conversational Search, RAG, Natural Language Search, Geo Search, Vector Search and much more.
- **Simple setup** - Get started in minutes with Docker.
- **Cost-effective** - Self-host for free, or use [Typesense Cloud](https://cloud.typesense.org) for managed hosting.

## Why Build a Backend Search API?

While Typesense can be accessed directly from frontend applications, some teams prefer to proxy requests through their backend APIs to:

- Retain full control over the exact API response structure.
- Add additional business logic on top of search results.
- Add custom conditional authentication and rate limiting.

## Architecture Overview

**PostgreSQL** is the source of truth. All writes go there first. **Typesense** is the search index. When you call `GET /search`, the API queries Typesense directly.

Let's say you add *The TypeScript Handbook* using `POST /books`. Express saves the book using Drizzle, then tries to index it in Typesense. If Typesense is down, the API still returns the saved book. The worker retries the write on its next run.

![The API saves a book in PostgreSQL and upserts it in Typesense. The scheduled worker reads changes and removes soft-deleted books from the index.](~@images/search-api/book-sync.svg)

Suppose PostgreSQL assigns the book ID `1`. The corresponding Typesense document has the string ID `"1"`. If you update the rating count while Typesense is down, the next scheduled sync can send the updated book with that same ID. If you delete the book instead, the worker uses `deleted_at` to find the row and remove the document from Typesense.

## Prerequisites

- [Node.js](https://nodejs.org/en/) (v20+)
- [Docker](https://docs.docker.com/get-docker/)
- Basic knowledge of REST APIs and TypeScript

## Step 1: Start Typesense and PostgreSQL

Run both services using Docker:

<Tabs :tabs="['Shell']">
  <template v-slot:Shell>

```bash
mkdir typesense-data

# Start Typesense
export TYPESENSE_API_KEY=xyz
docker run -d -p 8108:8108 \
  -v "$(pwd)"/typesense-data:/data \
  typesense/typesense:{{ $site.themeConfig.typesenseLatestVersion }} \
  --data-dir /data \
  --api-key=$TYPESENSE_API_KEY \
  --enable-cors

# Start PostgreSQL
docker run -d -p 5432:5432 \
  -e POSTGRES_USER=admin \
  -e POSTGRES_PASSWORD=admin123 \
  -e POSTGRES_DB=testdb \
  postgres:16
```

  </template>
</Tabs>

## Step 2: Initialize your Node.js project

Create the project and install dependencies:

```bash
mkdir typesense-node-drizzle-search-app
cd typesense-node-drizzle-search-app
npm init -y

# Install production dependencies
npm install --save-exact express@5.3.0 drizzle-orm@0.45.4 pg@8.23.1 typesense@3.3.0 dotenv@17.4.2 cors@2.8.6 node-cron@4.6.0

# Install development dependencies
npm install -D --save-exact typescript@6.0.3 drizzle-kit@0.31.11 @types/node@25.9.13 @types/express@5.0.6 @types/cors@2.8.19 @types/node-cron@3.0.11 @types/pg@8.23.1 ts-node-dev@2.0.0
```

Create `tsconfig.json` in the project root:

::: details View tsconfig.json

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "Node16",
    "moduleResolution": "Node16",
    "esModuleInterop": true,
    "strict": true,
    "skipLibCheck": true,
    "forceConsistentCasingInFileNames": true,
    "outDir": "./dist",
    "rootDir": "./src"
  },
  "include": ["src/**/*"]
}
```

:::

Then add a `dev` script to the `scripts` section of `package.json`. We'll use it to start the server later on:

```bash
npm pkg set scripts.dev="ts-node-dev --respawn --transpile-only src/server.ts"
```

What each dependency does:

- **express** - Fast web framework for Node.js
- **drizzle-orm** & **drizzle-kit** - Lightweight, performance-first TypeScript ORM
- **pg** - PostgreSQL client for Node.js
- **typesense** - Official Typesense client
- **node-cron** - Task scheduler for background sync jobs

## Step 3: Create the project structure

```plaintext
typesense-node-drizzle-search-app/
├── src/
│   ├── config/
│   │   ├── database.ts      # Drizzle instance configuration
│   │   └── env.ts           # Environment variable validation
│   ├── db/
│   │   └── schema.ts        # Database schema definitions
│   ├── routes/
│   │   ├── books.ts         # CRUD API handlers
│   │   └── search.ts        # Search API handlers
│   ├── search/
│   │   ├── client.ts        # Typesense client initialization
│   │   ├── collections.ts   # Typesense collection schema
│   │   ├── sync.ts          # DB → Typesense sync logic
│   │   └── worker.ts        # Background sync cron job
│   └── server.ts            # Application entry point
├── drizzle.config.ts        # Drizzle Kit configuration
├── .env
├── package.json
└── tsconfig.json
```

## Step 4: Set up environment configuration

Create a `.env` file in the project root:

```bash
# Server Configuration
PORT=3002

# Database Configuration (used by the app and drizzle-kit)
DATABASE_URL=postgresql://admin:admin123@localhost:5432/testdb

# Typesense Configuration
TYPESENSE_HOST=localhost
TYPESENSE_PORT=8108
TYPESENSE_PROTOCOL=http
TYPESENSE_API_KEY=xyz
TYPESENSE_COLLECTION=books
```

Create `src/config/env.ts` to safely parse and export these environment variables:

::: details View src/config/env.ts

```typescript
import * as dotenv from 'dotenv';
dotenv.config();

const requiredEnvs = [
  'DATABASE_URL',
  'TYPESENSE_HOST',
  'TYPESENSE_PORT',
  'TYPESENSE_PROTOCOL',
  'TYPESENSE_API_KEY',
  'TYPESENSE_COLLECTION',
] as const;

for (const env of requiredEnvs) {
  if (!process.env[env]) {
    throw new Error(`Missing required environment variable: ${env}`);
  }
}

export const env = {
  PORT: process.env.PORT || 3000,
  DATABASE_URL: process.env.DATABASE_URL!,
  TYPESENSE_HOST: process.env.TYPESENSE_HOST!,
  TYPESENSE_PORT: parseInt(process.env.TYPESENSE_PORT!, 10),
  TYPESENSE_PROTOCOL: process.env.TYPESENSE_PROTOCOL!,
  TYPESENSE_API_KEY: process.env.TYPESENSE_API_KEY!,
  TYPESENSE_COLLECTION: process.env.TYPESENSE_COLLECTION!,
};
```

:::

Create `src/config/database.ts` to initialize the Drizzle connection:

::: details View src/config/database.ts

```typescript
import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import { env } from './env';
import * as schema from '../db/schema';

// Create a pg pool
const pool = new Pool({
  connectionString: env.DATABASE_URL,
});

// Create the Drizzle instance
export const db = drizzle(pool, { schema });
```

:::

## Step 5: Define the Database Schema (Drizzle)

We use `withTimezone: true` so the worker can compare each book's timestamps with its last sync time even when PostgreSQL and the app use different time zones.

Define your `books` table in `src/db/schema.ts`:

::: details View src/db/schema.ts

```typescript
import { pgTable, serial, varchar, json, integer, decimal, timestamp } from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';

export const books = pgTable('books', {
  id: serial('id').primaryKey(),
  title: varchar('title', { length: 255 }).notNull(),
  authors: json('authors').default('[]').notNull(),
  publicationYear: integer('publication_year'),
  averageRating: decimal('average_rating', { precision: 3, scale: 2 }),
  imageUrl: varchar('image_url', { length: 255 }),
  ratingsCount: integer('ratings_count'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).default(sql`CURRENT_TIMESTAMP`).$onUpdate(() => sql`CURRENT_TIMESTAMP`).notNull(),
  deletedAt: timestamp('deleted_at', { withTimezone: true }),
});

export type Book = typeof books.$inferSelect;
export type NewBook = typeof books.$inferInsert;
```

:::

Set up Drizzle Kit configuration in `drizzle.config.ts`:

::: details View drizzle.config.ts

```typescript
import { defineConfig } from 'drizzle-kit';
import 'dotenv/config';

export default defineConfig({
  schema: './src/db/schema.ts',
  out: './drizzle',
  dialect: 'postgresql',
  dbCredentials: {
    url: process.env.DATABASE_URL!,
  },
});
```

:::

Push the schema to the database:

```bash
npx drizzle-kit push
```

## Step 6: Initialize the Typesense Client

Add this to `src/search/client.ts`:

::: details View src/search/client.ts

```typescript
import { Client } from 'typesense';
import { env } from '../config/env';

export const typesenseClient = new Client({
  nodes: [
    {
      host: env.TYPESENSE_HOST,
      port: env.TYPESENSE_PORT,
      protocol: env.TYPESENSE_PROTOCOL,
    },
  ],
  apiKey: env.TYPESENSE_API_KEY,
  connectionTimeoutSeconds: 5,
  retryIntervalSeconds: 1,
  numRetries: 3,
});
```

:::

## Step 7: Set up Automatic Collection Creation

### Why use a string array for authors?

If a book has two authors, we store each name as a separate element in `authors`. You can search for either name. With `facet: true`, the book also counts once under each author when you request facet counts.

```typescript
{ name: 'authors', type: 'string[]', facet: true },
```

We use `ratings_count` as the default sorting field. If two books match the search equally well, the book with more ratings comes first, even if the other book has a higher average rating.

Add this to `src/search/collections.ts`:

::: details View src/search/collections.ts

```typescript
import { typesenseClient } from './client';
import { env } from '../config/env';
import type { CollectionCreateSchema } from 'typesense/lib/Typesense/Collections';

export const BOOKS_COLLECTION_NAME = env.TYPESENSE_COLLECTION;

export async function initializeTypesense() {
  const schema: CollectionCreateSchema = {
    name: BOOKS_COLLECTION_NAME,
    fields: [
      { name: 'title', type: 'string', facet: false },
      { name: 'authors', type: 'string[]', facet: true },
      { name: 'publication_year', type: 'int32', facet: true },
      { name: 'average_rating', type: 'float', facet: true },
      { name: 'image_url', type: 'string', facet: false },
      { name: 'ratings_count', type: 'int32', facet: true },
    ],
    default_sorting_field: 'ratings_count',
  };

  try {
    await typesenseClient.collections(BOOKS_COLLECTION_NAME).retrieve();
    console.log(`Collection '${BOOKS_COLLECTION_NAME}' already exists.`);
  } catch (error: any) {
    if (error.httpStatus === 404) {
      console.log(`Collection '${BOOKS_COLLECTION_NAME}' not found. Creating...`);
      await typesenseClient.collections().create(schema);
      console.log(`Collection '${BOOKS_COLLECTION_NAME}' created successfully.`);
    } else {
      throw error;
    }
  }
}
```

:::

## Step 8: Paginated and Incremental Sync Logic

We read a page of books from PostgreSQL and import them into Typesense before fetching the next page. This keeps us from loading the entire table into memory. For **incremental syncs**, we check `updated_at` for inserts and edits and `deleted_at` for soft deletes.

### Why use an upsert?

The request handler and the background worker can both send *The TypeScript Handbook* to Typesense. A second `create` with ID `"1"` would fail. An `upsert` creates the document if it's missing or replaces it if it exists. That's why we send the complete book even when only the rating count changes.

```typescript
const results = await collection.documents().import(documents, { action: 'upsert' });
```

Typesense returns a result for each document in the batch. If Typesense rejects a book, we log the affected IDs and continue with the remaining pages and soft deletes. We keep the previous `lastSyncTime` and retry on the next run. If a field has the wrong type, you'll need to correct the data before the import can succeed.

### Which rows does Drizzle read?

For a full sync, `since` is undefined and we page through the whole table. For an incremental sync, Drizzle's `or` picks up rows where either timestamp is newer than the last sync time.

```typescript
const changes = since
  ? or(gt(books.updatedAt, since), gt(books.deletedAt, since))
  : undefined;
```

Drizzle maps `ratingsCount` to the PostgreSQL column `ratings_count`. We use the same snake_case name in the Typesense document. Drizzle's `$onUpdate` runs in the application, so if you edit a row directly in SQL, remember to set `updated_at` yourself.

Add this to `src/search/sync.ts`:

::: details View src/search/sync.ts

```typescript
import { db } from '../config/database';
import { books, type Book } from '../db/schema';
import { typesenseClient } from './client';
import { BOOKS_COLLECTION_NAME } from './collections';
import { and, gt, or } from 'drizzle-orm';

export let lastSyncTime: Date = new Date(0);

const BATCH_SIZE = 1000;

export const mapBookToTypesense = (b: Book) => ({
  id: b.id.toString(),
  title: b.title,
  authors: (Array.isArray(b.authors) ? b.authors : [b.authors]) as string[],
  publication_year: b.publicationYear || 0,
  average_rating: b.averageRating ? Number(b.averageRating) : 0,
  image_url: b.imageUrl || '',
  ratings_count: b.ratingsCount || 0,
});

export function runFullSync() {
  return syncBooks();
}

export function runIncrementalSync() {
  return syncBooks(lastSyncTime);
}

async function syncBooks(since?: Date) {
  const startedAt = new Date();
  const label = since ? 'Incremental sync' : 'Full sync';
  console.log(since ? `Running incremental sync since ${since.toISOString()}...` : 'Running full sync...');

  const collection = typesenseClient.collections(BOOKS_COLLECTION_NAME);
  let lastId = 0;
  let totalProcessed = 0;
  let importFailed = false;

  const changes = since
    ? or(gt(books.updatedAt, since), gt(books.deletedAt, since))
    : undefined;

  while (true) {
    const page = await db.select()
      .from(books)
      .where(and(gt(books.id, lastId), changes))
      .orderBy(books.id)
      .limit(BATCH_SIZE);
    if (page.length === 0) break;

    const documents = page.filter(b => !b.deletedAt).map(mapBookToTypesense);
    if (documents.length > 0) {
      try {
        const results = await collection.documents().import(documents, { action: 'upsert' });
        if (results.length !== documents.length || results.some(result => !result.success)) {
          throw new Error('Incomplete or rejected import');
        }
      } catch (error) {
        // Keep processing later pages and deletes, but retry this window next time.
        importFailed = true;
        const results = (error as { importResults?: { success: boolean }[] } | null)?.importResults;
        const ids = documents.filter((_, i) => !results?.[i]?.success).map(doc => doc.id);
        console.error('Import failed for book IDs', ids, error instanceof Error ? error.message : error);
      }
    }

    const deletedIds = page.filter(b => b.deletedAt).map(b => b.id);
    if (deletedIds.length > 0) {
      await collection.documents().delete({
        filter_by: `id:=[${deletedIds.join(',')}]`,
      });
    }

    lastId = page[page.length - 1].id;
    totalProcessed += page.length;
    console.log(`${label}: Processed ${totalProcessed} books.`);
  }

  if (importFailed) throw new Error('Book import failed. Keeping the previous sync time.');

  // Only advance after all pages succeed. Pick up concurrent writes on the next run.
  lastSyncTime = startedAt;
  console.log(`${label} completed.`);
}
```

:::

Since `lastSyncTime` is stored in memory, the server runs a full sync on startup to pick up changes made while it was offline. After a successful sync, we save the time the sync started so that the next run picks up changes made during the sync.

## Step 9: Add the Background Sync Worker

Using `node-cron`, we can trigger the incremental sync every 60 seconds automatically. Add this to `src/search/worker.ts`:

::: details View src/search/worker.ts

```typescript
import cron from 'node-cron';
import { runIncrementalSync } from './sync';

let isSyncRunning = false;

export function startBackgroundSyncWorker() {
  console.log('Starting background sync worker (every 60 seconds)...');

  cron.schedule('*/60 * * * * *', async () => {
    if (isSyncRunning) {
      console.log('Sync already running, skipping this interval.');
      return;
    }

    isSyncRunning = true;
    try {
      await runIncrementalSync();
    } catch (err) {
      console.error('Error during background incremental sync:', err);
    } finally {
      isSyncRunning = false;
    }
  });
}
```

:::

## Step 10: Build the CRUD API with real-time sync

Add this to `src/routes/books.ts`. We check that each author is a string before saving the book. The handler then attempts the Typesense write before responding. If PostgreSQL has already soft-deleted the book, `DELETE` returns `204` even if the worker has to remove it from Typesense later.

::: details View src/routes/books.ts

```typescript
import { Router, type Request, type Response } from 'express';
import { db } from '../config/database';
import { books, type Book } from '../db/schema';
import { eq, isNull, count } from 'drizzle-orm';
import { typesenseClient } from '../search/client';
import { BOOKS_COLLECTION_NAME } from '../search/collections';
import { mapBookToTypesense } from '../search/sync';

const router = Router();

// Accept a single author as shorthand, but never store non-string authors.
router.use((req, res, next) => {
  if (req.method === 'POST' || req.method === 'PUT') {
    if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
      res.status(400).json({ error: 'Expected a single book object' });
      return;
    }
    const authors = req.body.authors;
    if (typeof authors === 'string') {
      req.body.authors = [authors];
    } else if (authors !== undefined &&
        (!Array.isArray(authors) || !authors.every(author => typeof author === 'string'))) {
      res.status(400).json({ error: 'authors must be a string or an array of strings' });
      return;
    }
  }
  next();
});

const syncBookToTypesense = async (book: Book) => {
  try {
    await typesenseClient.collections(BOOKS_COLLECTION_NAME).documents().upsert(mapBookToTypesense(book));
  } catch (err) {
    console.error(`Book ${book.id} saved. The worker will retry indexing.`, err);
  }
};

const deleteBookFromTypesense = async (id: number) => {
  try {
    await typesenseClient.collections(BOOKS_COLLECTION_NAME).documents(id.toString()).delete();
  } catch (err) {
    if ((err as { httpStatus?: number }).httpStatus !== 404) {
      console.error(`Book ${id} deleted. The worker will retry removing it from Typesense.`, err);
    }
  }
};

router.get('/', async (req: Request, res: Response) => {
  const page = parseInt(req.query.page as string || '1', 10);
  const limit = parseInt(req.query.limit as string || '10', 10);
  const offset = (page - 1) * limit;

  try {
    const totalCountRes = await db.select({ value: count() }).from(books).where(isNull(books.deletedAt));
    const totalCount = totalCountRes[0].value;

    const rows = await db.select()
      .from(books)
      .where(isNull(books.deletedAt))
      .limit(limit)
      .offset(offset)
      .orderBy(books.id);

    res.json({
      total: totalCount,
      page,
      limit,
      data: rows
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Failed to fetch books' });
  }
});

router.get('/:id', async (req: Request, res: Response) => {
  try {
    const bookId = parseInt(req.params.id as string);
    const result = await db.select().from(books).where(eq(books.id, bookId));
    const book = result.find(b => b.deletedAt === null);

    if (!book) {
      return res.status(404).json({ error: 'Book not found' });
    }
    res.json(book);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch book' });
  }
});

router.post('/', async (req: Request, res: Response) => {
  try {
    const result = await db.insert(books).values(req.body).returning();
    const book = result[0];

    await syncBookToTypesense(book);

    res.status(201).json(book);
  } catch (error) {
    res.status(400).json({ error: (error as Error).message });
  }
});

router.put('/:id', async (req: Request, res: Response) => {
  try {
    const bookId = parseInt(req.params.id as string);
    const existing = await db.select().from(books).where(eq(books.id, bookId));

    if (existing.length === 0 || existing[0].deletedAt !== null) {
      return res.status(404).json({ error: 'Book not found' });
    }

    const updated = await db.update(books)
      .set({ ...req.body, updatedAt: new Date() })
      .where(eq(books.id, bookId))
      .returning();

    const updatedBook = updated[0];
    await syncBookToTypesense(updatedBook);

    res.json(updatedBook);
  } catch (error) {
    res.status(400).json({ error: (error as Error).message });
  }
});

router.delete('/:id', async (req: Request, res: Response) => {
  try {
    const bookId = parseInt(req.params.id as string);
    const existing = await db.select().from(books).where(eq(books.id, bookId));

    if (existing.length === 0 || existing[0].deletedAt !== null) {
      return res.status(404).json({ error: 'Book not found' });
    }

    await db.update(books).set({ deletedAt: new Date(), updatedAt: new Date() }).where(eq(books.id, bookId));

    await deleteBookFromTypesense(bookId);

    res.status(204).send();
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
});

export default router;
```

:::

## Step 11: Build the search and sync routes

### How does the search query work?

The caller supplies `query_by` in the URL. The route also passes through extra search parameters, which lets you request author counts with `facet_by=authors`.

```typescript
const searchResults = await typesenseClient
  .collections(BOOKS_COLLECTION_NAME)
  .documents()
  .search({
    q: q as string,
    query_by: query_by as string,
    ...otherParams,
  });
```

Add this to `src/routes/search.ts`:

::: details View src/routes/search.ts

```typescript
import { Router, type Request, type Response } from 'express';
import { typesenseClient } from '../search/client';
import { BOOKS_COLLECTION_NAME } from '../search/collections';
import { runFullSync } from '../search/sync';

const router = Router();

// Perform search
router.get('/search', async (req: Request, res: Response) => {
  const { q, query_by, ...otherParams } = req.query;

  if (!q || !query_by) {
    return res.status(400).json({ error: 'Missing required query parameters: q and query_by' });
  }

  try {
    const searchResults = await typesenseClient
      .collections(BOOKS_COLLECTION_NAME)
      .documents()
      .search({
        q: q as string,
        query_by: query_by as string,
        ...otherParams,
      });

    res.json(searchResults);
  } catch (error) {
    console.error('Search error:', error);
    res.status(500).json({ error: 'Search failed' });
  }
});

// Manual Sync endpoint
router.post('/sync', async (req: Request, res: Response) => {
  try {
    await runFullSync();
    res.json({ message: 'Sync completed successfully' });
  } catch (error) {
    console.error('Sync failed:', error);
    res.status(500).json({ error: 'Sync failed' });
  }
});

export default router;
```

:::

## Step 12: Wire it all together in the Server

Assemble the dependencies in `src/server.ts`:

::: details View src/server.ts

```typescript
import express from 'express';
import cors from 'cors';
import { env } from './config/env';
import { initializeTypesense } from './search/collections';
import { runFullSync } from './search/sync';
import { startBackgroundSyncWorker } from './search/worker';

import booksRouter from './routes/books';
import searchRouter from './routes/search';

const app = express();

app.use(cors());
app.use(express.json());

// Routes
app.use('/books', booksRouter);
app.use('/', searchRouter);

async function startServer() {
  try {
    console.log('PostgreSQL database config loaded via Drizzle.');

    console.log('Initializing Typesense...');
    await initializeTypesense();

    console.log('Running startup sync...');
    try {
      await runFullSync();
    } catch (error) {
      console.error('Startup sync failed. The worker will retry.', error);
    }

    startBackgroundSyncWorker();

    app.listen(env.PORT, () => {
      console.log(`Server is running on http://localhost:${env.PORT}`);
    });
  } catch (error) {
    console.error('Failed to start server:', error);
    process.exit(1);
  }
}

startServer();
```

:::

## Step 13: Run your server

Start your backend application:

```bash
npm run dev
```

Expected startup output:

```plaintext
◇ injected env (7) from .env // tip: ...
PostgreSQL database config loaded via Drizzle.
Initializing Typesense...
Collection 'books' not found. Creating...
Collection 'books' created successfully.
Running startup sync...
Running full sync...
Full sync completed.
Starting background sync worker (every 60 seconds)...
Server is running on http://localhost:3002
```

## Testing the API

**Create a book** - syncs to Typesense immediately:

```bash
curl -X POST http://localhost:3002/books \
  -H "Content-Type: application/json" \
  -d '{
    "title": "The TypeScript Handbook",
    "authors": ["Microsoft"],
    "publicationYear": 2020,
    "averageRating": 4.8,
    "imageUrl": "https://example.com/tsbook.jpg",
    "ratingsCount": 5000
  }'
```

The body uses the camelCase property names from `src/db/schema.ts`, because the route passes `req.body` straight to `db.insert(books).values()`.

**Search** - Typesense handles typos automatically:

```bash
curl "http://localhost:3002/search?q=typescript&query_by=title,authors"
curl "http://localhost:3002/search?q=handbuk&query_by=title,authors"   # typo - still finds Handbook
```

Both searches should find *The TypeScript Handbook*. The second query uses `handbuk`, which matches *Handbook* despite the typo. Try appending `&facet_by=authors` to either URL. With just this book in the collection, Microsoft has a count of `1`.

**Update the rating count** using the ID returned by `POST /books`. If the ID was `1`, run the following commands.

```bash
curl -X PUT http://localhost:3002/books/1 \
  -H "Content-Type: application/json" \
  -d '{"ratingsCount": 5001}'

curl "http://localhost:3002/search?q=typescript&query_by=title,authors"
```

Once indexing finishes, look for `"id": "1"` and `"ratings_count": 5001` in `hits[0].document`. You should still see just one match for the book.

**Trigger a manual sync** (useful after bulk database changes):

```bash
curl -X POST http://localhost:3002/sync
```

Response:

```json
{
  "message": "Sync completed successfully"
}
```

**Example paginated sync log** (10,000 records, 10 pages of 1,000):

```plaintext
Running full sync...
Full sync: Processed 1000 books.
Full sync: Processed 2000 books.
...
Full sync: Processed 10000 books.
Full sync completed.
```

## How the sync strategies work together

The three sync strategies complement each other:

| Strategy | When | Latency | Use case |
| --- | --- | --- | --- |
| Real-time (request handler) | On each CRUD write | Depends on indexing time | Individual creates, updates, deletes |
| Periodic (worker) | Every 60 seconds | Depends on sync duration and retries | Catch-up for any missed real-time syncs |
| Manual (`POST /sync`) | On demand | Depends on volume | After bulk DB imports, after outages |

The periodic sync is the safety net. If Typesense was briefly down when you updated a book, the worker can pick up the change on its next run. If you need to reindex all the books, call `POST /sync`.

## Production Considerations

### Restarting the app

Drizzle scans the whole table on startup, including soft-deleted rows. To resume a sync, store the start time of the last successful run in PostgreSQL. Start from scratch if you recreate the collection.

### Running multiple instances

Each instance starts a worker. Use one worker or a shared lock to keep scheduled and manual syncs from overlapping. An upsert prevents duplicate documents, but an older write can still replace a newer one. If you need ordered writes, process updates for each book ID in order.

### Limiting search parameters

The example forwards query parameters to Typesense. Before exposing the endpoint, allow only the fields and parameters your frontend needs. Apply any access filters on the server.

### Retrying a failed write

If the startup import fails, Express still starts. Check the logs for the affected IDs, fix the data and run `POST /sync` or wait for the worker. You don't need to repeat `POST /books` for a book that's already in PostgreSQL.

### Restrict CORS origins

```typescript
app.use(cors({ origin: 'https://yourdomain.com' }));
```

### Add an authentication middleware

```typescript
app.use(authMiddleware());
```

### Use production Typesense

```bash
TYPESENSE_HOST=xxx.typesense.net
TYPESENSE_PORT=443
TYPESENSE_PROTOCOL=https
TYPESENSE_API_KEY=your-production-key
```

## Source Code

The complete source code for this project is available on GitHub:

[https://github.com/typesense/code-samples/tree/master/typesense-node-drizzle-full-text-search](https://github.com/typesense/code-samples/tree/master/typesense-node-drizzle-full-text-search)

## Need Help?

Read our [Help](/help.md) section for information on how to get additional help, or join our [Slack community](https://join.slack.com/t/typesense-community/shared_invite/zt-2fetvh0pw-ft5y2YQlq4l_bPhhqpjXig) to chat with other developers.
