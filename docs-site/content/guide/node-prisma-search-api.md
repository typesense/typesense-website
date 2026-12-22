---
description: "Build a Node.js search API with Express, PostgreSQL, Prisma, and Typesense while keeping the search index synced with source data."
---

# Building a Search API with Node.js, Express, Prisma, and Typesense

This guide walks you through building a RESTful search API using Node.js, Express, PostgreSQL (via the Prisma ORM), and Typesense. You'll build a backend server that stores data in PostgreSQL as the source of truth, keeps Typesense in sync for fast search, and exposes a clean search API to your frontend clients.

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
- **Feature-Rich** - Full-text search, Synonyms, Curation Rules, Semantic Search, Hybrid search, Conversational Search (like ChatGPT for your data), RAG, Natural Language Search, Geo Search, Vector Search and much more wrapped in a single binary for a batteries-included developer experience.
- **Simple setup** - Get started in minutes with Docker, no complex configuration needed like Elasticsearch.
- **Cost-effective** - Self-host for free, unlike expensive alternatives like Algolia.
- **Open source** - Full control over your search infrastructure, or use [Typesense Cloud](https://cloud.typesense.org) for hassle-free hosting.

## Why Build a Backend Search API?

While Typesense can be accessed directly from frontend applications, some teams prefer to proxy requests through their backend APIs to:

- Retain full control over the exact API response structure.
- Add additional business logic on top of search results.
- Pre-process search queries before sending them to Typesense.
- Add custom conditional authentication logic that gets evaluated on every request, in addition to what <RouterLink :to="`/${$site.themeConfig.typesenseLatestVersion}/api/api-keys.html#generate-scoped-search-key`">scoped search API keys</RouterLink> provide.
- Add custom rate limiting.

The tradeoff is that this introduces an additional network hop through the backend, compared to sending the requests going from users' devices directly to Typesense which adds more network latency.
Also, features like the [Search Delivery Network](/guide/typesense-cloud/search-delivery-network.md) in Typesense Cloud work based on the geo origin of search request, which if you intend to use, will see all requests as originating from your backend instead of end users' actual location.

## Architecture Overview

**PostgreSQL** is the source of truth. All writes go there first. **Typesense** is the search index. When you call `GET /search`, the API queries Typesense directly.

Let's say you add *The TypeScript Handbook* using `POST /books`. Express saves the book using Prisma, then tries to index it in Typesense. If Typesense is down, the API still returns the saved book. The worker retries the write on its next run.

![The API saves a book in PostgreSQL and upserts it in Typesense. The scheduled worker reads changes and removes soft-deleted books from the index.](~@images/search-api/book-sync.svg)

Suppose PostgreSQL assigns the book ID `1`. The corresponding Typesense document has the string ID `"1"`. If you update the rating count while Typesense is down, the next scheduled sync can send the updated book with that same ID. If you delete the book instead, the worker uses `deleted_at` to find the row and remove the document from Typesense.

## Prerequisites

Ensure you have the following installed:

- [Node.js](https://nodejs.org/en/) (v22.12+ or v24+)
- [Docker](https://docs.docker.com/get-docker/) (for running Typesense and PostgreSQL)
- Basic knowledge of REST APIs, Express, and Prisma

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
  -e POSTGRES_USER=postgres \
  -e POSTGRES_PASSWORD=password \
  -e POSTGRES_DB=typesense_books \
  postgres:16
```

  </template>
</Tabs>

:::tip
You can also set up a managed Typesense cluster on [Typesense Cloud](https://cloud.typesense.org) for a fully managed experience with a management UI, high availability, globally distributed search nodes and more.
:::

## Step 2: Initialize your Node.js project

Create the project and install dependencies:

```bash
mkdir typesense-node-prisma-search-app
cd typesense-node-prisma-search-app
npm init -y

# Install production dependencies
npm install --save-exact express@4.22.3 @prisma/client@7.10.1 @prisma/adapter-pg@7.10.1 pg@8.23.1 typesense@1.8.2 dotenv@16.6.1 cors@2.8.6 node-cron@3.0.3

# Install development dependencies
npm install -D --save-exact typescript@5.9.3 @types/node@20.19.43 @types/express@4.17.25 @types/cors@2.8.19 @types/node-cron@3.0.11 prisma@7.10.1 ts-node-dev@2.0.0
```

Create `prisma.config.ts` in the project root:

::: details View prisma.config.ts

```typescript
import "dotenv/config";
import { defineConfig } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
  },
  datasource: {
    url: process.env["DATABASE_URL"],
  },
});
```

:::

Create `tsconfig.json` in the project root:

::: details View tsconfig.json

```json
{
  "compilerOptions": {
    "target": "es2022",
    "module": "commonjs",
    "rootDir": "./src",
    "outDir": "./dist",
    "esModuleInterop": true,
    "forceConsistentCasingInFileNames": true,
    "strict": true,
    "skipLibCheck": true,
    "resolveJsonModule": true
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
- **@prisma/client** & **prisma** - Next-generation TypeScript ORM
- **@prisma/adapter-pg** & **pg** - PostgreSQL client adapter for Prisma
- **typesense** - Official Typesense client
- **node-cron** - Task scheduler for background sync jobs

## Step 3: Create the project structure

Your project should follow a modular layout:

```plaintext
typesense-node-prisma-search-app/
├── prisma/
│   └── schema.prisma        # Prisma schema definitions
├── src/
│   ├── config/
│   │   ├── database.ts      # Prisma Client configuration
│   │   └── env.ts           # Environment variable validation
│   ├── routes/
│   │   ├── books.ts         # CRUD API handlers
│   │   └── search.ts        # Search API handlers
│   ├── search/
│   │   ├── client.ts        # Typesense client initialization
│   │   ├── collections.ts   # Typesense collection schema
│   │   ├── sync.ts          # DB → Typesense sync logic
│   │   └── worker.ts        # Background sync cron job
│   └── server.ts            # Application entry point
├── .env
├── package.json
├── prisma.config.ts
└── tsconfig.json
```

## Step 4: Set up environment configuration

Create `.env` in the project root:

```bash
# Server Configuration
PORT=3000

# Database Configuration
# Used by Prisma Client and the Prisma CLI (prisma.config.ts)
DATABASE_URL=postgresql://postgres:password@localhost:5432/typesense_books

# Typesense Configuration
TYPESENSE_HOST=localhost
TYPESENSE_PORT=8108
TYPESENSE_PROTOCOL=http
TYPESENSE_API_KEY=xyz
```

Create `src/config/env.ts` to safely parse and export these environment variables:

::: details View src/config/env.ts

```typescript
import dotenv from 'dotenv';

dotenv.config();

export const env = {
  PORT: parseInt(process.env.PORT || '3000', 10),


  TYPESENSE_HOST: process.env.TYPESENSE_HOST || 'localhost',
  TYPESENSE_PORT: parseInt(process.env.TYPESENSE_PORT || '8108', 10),
  TYPESENSE_PROTOCOL: process.env.TYPESENSE_PROTOCOL || 'http',
  TYPESENSE_API_KEY: process.env.TYPESENSE_API_KEY || 'xyz',
};
```

:::

Create `src/config/database.ts` to initialize the Prisma Client:

::: details View src/config/database.ts

```typescript
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { Pool } from 'pg';

const connectionString = process.env.DATABASE_URL;

const pool = new Pool({ connectionString });
const adapter = new PrismaPg(pool);

export const prisma = new PrismaClient({
  adapter,
  log: ['query', 'info', 'warn', 'error'],
});
```

:::

## Step 5: Define the Book Model (Prisma)

Create `prisma/schema.prisma` with the `Book` model and PostgreSQL provider:

::: details View prisma/schema.prisma

```plaintext
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "postgresql"
}

model Book {
  id               Int       @id @default(autoincrement())
  title            String    @db.VarChar(255)
  authors          Json      @default("[]")
  publication_year Int?
  average_rating   Decimal?  @db.Decimal(3, 2)
  image_url        String?   @db.VarChar(255)
  ratings_count    Int?
  created_at       DateTime  @default(now())
  updated_at       DateTime  @updatedAt
  deleted_at       DateTime?

  @@map("books")
}
```

:::

After updating the schema, generate the Prisma client and push the schema to the database:

```bash
npx prisma generate
npx prisma db push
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
});
```

:::

## Step 7: Set up Automatic Collection Creation

### Why use a string array for authors?

If a book has two authors, we store each name as a separate element in `authors`. You can search for either name. With `facet: true`, the book also counts once under each author when you request facet counts.

```typescript
{ name: 'authors', type: 'string[]', facet: true },
```

Add this to `src/search/collections.ts`:

::: details View src/search/collections.ts

```typescript
import type { CollectionCreateSchema } from 'typesense/lib/Typesense/Collections';
import { typesenseClient } from './client';

export const BOOKS_COLLECTION_NAME = 'books';

export const booksCollectionSchema: CollectionCreateSchema = {
  name: BOOKS_COLLECTION_NAME,
  fields: [
    { name: 'id', type: 'string' },
    { name: 'title', type: 'string' },
    { name: 'authors', type: 'string[]', facet: true },
    { name: 'publication_year', type: 'int32', facet: true, optional: true },
    { name: 'average_rating', type: 'float', facet: true, optional: true },
    { name: 'image_url', type: 'string', optional: true },
    { name: 'ratings_count', type: 'int32', optional: true },
  ],
};

export async function initializeTypesense(): Promise<void> {
  try {
    const collections = await typesenseClient.collections().retrieve();
    const collectionExists = collections.some((c) => c.name === BOOKS_COLLECTION_NAME);

    if (!collectionExists) {
      console.log(`Creating collection ${BOOKS_COLLECTION_NAME}...`);
      await typesenseClient.collections().create(booksCollectionSchema);
      console.log(`Collection ${BOOKS_COLLECTION_NAME} created successfully.`);
    } else {
      console.log(`Collection ${BOOKS_COLLECTION_NAME} already exists.`);
    }
  } catch (error) {
    console.error('Error initializing Typesense collection:', error);
    throw error;
  }
}
```

:::

This creates the Typesense collection on startup if it doesn’t already exist.

## Step 8: Paginated and Incremental Sync Logic

We read a page of books from PostgreSQL and import them into Typesense before fetching the next page. This keeps us from loading the entire table into memory. For **incremental syncs**, we check `updated_at` for inserts and edits and `deleted_at` for soft deletes.

### Why use an upsert?

The request handler and the background worker can both send *The TypeScript Handbook* to Typesense. A second `create` with ID `"1"` would fail. An `upsert` creates the document if it's missing or replaces it if it exists. That's why we send the complete book even when only the rating count changes.

```typescript
const results = await collection.documents().import(documents, { action: 'upsert' });
```

Typesense returns a result for each document in the batch. If Typesense rejects a book, we log the affected IDs and continue with the remaining pages and soft deletes. We keep the previous `lastSyncTime` and retry on the next run. If a field has the wrong type, you'll need to correct the data before the import can succeed.

### Which rows does Prisma read?

Prisma's `@updatedAt` stamps writes made through Prisma Client. If you update the table directly with SQL, you'll need to set `updated_at` yourself. The worker checks `deleted_at` separately and uses the last ID on each page to fetch the next one.

```typescript
const books = await prisma.book.findMany({
  where: {
    id: { gt: lastId },
    OR: since ? [
      { updated_at: { gt: since } },
      { deleted_at: { gt: since } },
    ] : undefined,
  },
  take: BATCH_SIZE,
  orderBy: { id: 'asc' },
});
```

Add this to `src/search/sync.ts`:

::: details View src/search/sync.ts

```typescript
import { prisma } from '../config/database';
import { typesenseClient } from './client';
import { BOOKS_COLLECTION_NAME } from './collections';
import type { Book } from '@prisma/client';

export let lastSyncTime: Date = new Date(0);

const BATCH_SIZE = 1000;

export const mapBookToTypesense = (b: Book) => ({
  id: b.id.toString(),
  title: b.title,
  authors: (Array.isArray(b.authors) ? b.authors : [b.authors]) as string[],
  publication_year: b.publication_year || 0,
  average_rating: b.average_rating ? Number(b.average_rating) : 0,
  image_url: b.image_url || '',
  ratings_count: b.ratings_count || 0,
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

  while (true) {
    const books = await prisma.book.findMany({
      where: {
        id: { gt: lastId },
        OR: since ? [
          { updated_at: { gt: since } },
          { deleted_at: { gt: since } },
        ] : undefined,
      },
      take: BATCH_SIZE,
      orderBy: { id: 'asc' },
    });
    if (books.length === 0) break;

    const documents = books.filter(b => !b.deleted_at).map(mapBookToTypesense);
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

    const deletedIds = books.filter(b => b.deleted_at).map(b => b.id);
    if (deletedIds.length > 0) {
      await collection.documents().delete({
        filter_by: `id:=[${deletedIds.join(',')}]`,
      });
    }

    lastId = books[books.length - 1].id;
    totalProcessed += books.length;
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
  console.log('Starting background periodic sync worker (every 60s)...');

  // Runs every minute
  cron.schedule('* * * * *', async () => {
    if (isSyncRunning) {
      console.log('Sync already running, skipping this iteration.');
      return;
    }

    isSyncRunning = true;
    try {
      await runIncrementalSync();
    } catch (error) {
      console.error('Error in background sync worker:', error);
    } finally {
      isSyncRunning = false;
    }
  });
}

export function getSyncStatus() {
  return {
    syncWorkerRunning: isSyncRunning,
  };
}
```

:::

## Step 10: Build the CRUD API with real-time sync

Add this to `src/routes/books.ts`. We check that each author is a string before saving the book. The handler then attempts the Typesense write before responding. If PostgreSQL has already soft-deleted the book, `DELETE` returns `204` even if the worker has to remove it from Typesense later.

::: details View src/routes/books.ts

```typescript
import { Router, type Request, type Response } from 'express';
import { prisma } from '../config/database';
import type { Book } from '@prisma/client';
import { typesenseClient } from '../search/client';
import { BOOKS_COLLECTION_NAME } from '../search/collections';
import { mapBookToTypesense } from '../search/sync';

const router = Router();

// Accept a single author as shorthand, but never store non-string authors.
router.use((req, res, next) => {
  if (req.method === 'POST' || req.method === 'PUT') {
    const authors = req.body?.authors;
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

// Sync a book before returning the response.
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

// GET /books - Get all books with pagination
router.get('/', async (req: Request, res: Response) => {
  const page = parseInt(req.query.page as string || '1', 10);
  const limit = parseInt(req.query.limit as string || '10', 10);
  const offset = (page - 1) * limit;

  try {
    const [count, rows] = await Promise.all([
      prisma.book.count({ where: { deleted_at: null } }),
      prisma.book.findMany({
        where: { deleted_at: null },
        skip: offset,
        take: limit,
        orderBy: { id: 'asc' }
      })
    ]);

    res.json({
      total: count,
      page,
      limit,
      data: rows
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Failed to fetch books' });
  }
});

// GET /books/:id - Get a book
router.get('/:id', async (req: Request, res: Response) => {
  try {
    const book = await prisma.book.findUnique({
      where: {
        id: parseInt(req.params.id),
        deleted_at: null
      }
    });

    if (!book) {
      return res.status(404).json({ error: 'Book not found' });
    }
    res.json(book);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch book' });
  }
});

// POST /books - Create a book
router.post('/', async (req: Request, res: Response) => {
  try {
    const book = await prisma.book.create({
      data: req.body
    });

    await syncBookToTypesense(book);

    res.status(201).json(book);
  } catch (error) {
    res.status(400).json({ error: (error as Error).message });
  }
});

// PUT /books/:id - Update a book
router.put('/:id', async (req: Request, res: Response) => {
  try {
    const bookId = parseInt(req.params.id);
    const existingBook = await prisma.book.findUnique({ where: { id: bookId, deleted_at: null } });

    if (!existingBook) {
      return res.status(404).json({ error: 'Book not found' });
    }

    const updatedBook = await prisma.book.update({
      where: { id: bookId },
      data: req.body
    });

    await syncBookToTypesense(updatedBook);

    res.json(updatedBook);
  } catch (error) {
    res.status(400).json({ error: (error as Error).message });
  }
});

// DELETE /books/:id - Delete a book
router.delete('/:id', async (req: Request, res: Response) => {
  try {
    const bookId = parseInt(req.params.id);
    const existingBook = await prisma.book.findUnique({ where: { id: bookId, deleted_at: null } });

    if (!existingBook) {
      return res.status(404).json({ error: 'Book not found' });
    }

    // Soft delete
    await prisma.book.update({
      where: { id: bookId },
      data: { deleted_at: new Date() }
    });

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

We pass `title,authors` to `query_by`, which lets the same search box match either a book title or an author's name. To return author counts in `facet_counts`, add `facet_by: 'authors'` to the object passed to `.search()`.

```typescript
const searchResults = await typesenseClient.collections(BOOKS_COLLECTION_NAME).documents().search({
  q: query,
  query_by: 'title,authors',
});
```

Add this to `src/routes/search.ts`:

::: details View src/routes/search.ts

```typescript
import { Router, type Request, type Response } from 'express';
import { typesenseClient } from '../search/client';
import { BOOKS_COLLECTION_NAME } from '../search/collections';
import { runFullSync, lastSyncTime } from '../search/sync';
import { getSyncStatus } from '../search/worker';

const router = Router();

// GET /search?q=<query>
router.get('/search', async (req: Request, res: Response) => {
  const query = req.query.q as string || '';

  try {
    const searchResults = await typesenseClient.collections(BOOKS_COLLECTION_NAME).documents().search({
      q: query,
      query_by: 'title,authors',
    });

    res.json({
      query,
      found: searchResults.found,
      results: searchResults.hits,
      facet_counts: searchResults.facet_counts || [],
    });
  } catch (_error) {
    res.status(500).json({ error: 'Failed to fetch books' });
  }
});

// POST /sync - Trigger manual sync
router.post('/sync', async (_req: Request, res: Response) => {
  try {
    await runFullSync();

    res.json({
      message: 'Sync completed',
      syncedAt: lastSyncTime.toISOString()
    });
  } catch (_error) {
    res.status(500).json({ error: 'Failed to sync books' });
  }
});

// GET /sync/status - Check sync status
router.get('/sync/status', (_req: Request, res: Response) => {
  res.json({
    lastSyncTime: lastSyncTime.toISOString(),
    syncWorkerRunning: getSyncStatus().syncWorkerRunning
  });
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
import { prisma } from './config/database';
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
    // 1. Connect to PostgreSQL
    console.log('Connecting to PostgreSQL database...');
    await prisma.$connect();
    console.log('Database connected.');

    // 2. Initialize Typesense
    console.log('Initializing Typesense...');
    await initializeTypesense();

    // 3. Run Startup Sync
    console.log('Running startup sync...');
    try {
      await runFullSync();
    } catch (error) {
      console.error('Startup sync failed. The worker will retry.', error);
    }

    // 4. Start Background Worker
    startBackgroundSyncWorker();

    // 5. Start Express API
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
Connecting to PostgreSQL database...
Database connected.
Initializing Typesense...
Creating collection books...
Collection books created successfully.
Running startup sync...
Running full sync...
Full sync completed.
Starting background periodic sync worker (every 60s)...
Server is running on http://localhost:3000
```

Since `src/config/database.ts` turns on Prisma's `query` log level, you'll also see a `prisma:query` line with the SQL for every database query, like the `SELECT` that the full sync runs.

## Testing the API

**Create a book** - syncs to Typesense immediately:

```bash
curl -X POST http://localhost:3000/books \
  -H "Content-Type: application/json" \
  -d '{
    "title": "The TypeScript Handbook",
    "authors": ["Microsoft"],
    "publication_year": 2020,
    "average_rating": 4.8,
    "image_url": "https://example.com/tsbook.jpg",
    "ratings_count": 5000
  }'
```

**Search** - Typesense handles typos automatically:

```bash
curl "http://localhost:3000/search?q=typescript"
curl "http://localhost:3000/search?q=handbuk"   # typo - still finds Handbook
```

Both searches should find *The TypeScript Handbook*. The second query uses `handbuk`, which matches *Handbook* despite the typo.

**Update the rating count** using the ID returned by `POST /books`. If the ID was `1`, run the following commands.

```bash
curl -X PUT http://localhost:3000/books/1 \
  -H "Content-Type: application/json" \
  -d '{"ratings_count": 5001}'

curl "http://localhost:3000/search?q=typescript"
```

Once indexing finishes, look for `"id": "1"` and `"ratings_count": 5001` in `results[0].document`. You should still see just one match for the book.

**Trigger a manual sync** (useful after bulk database changes):

```bash
curl -X POST http://localhost:3000/sync
```

Response:

```json
{
  "message": "Sync completed",
  "syncedAt": "2026-02-25T11:30:39.000Z"
}
```

**Check sync worker status:**

```bash
curl http://localhost:3000/sync/status
```

Response:

```json
{
  "lastSyncTime": "2026-02-25T11:30:39.000Z",
  "syncWorkerRunning": false
}
```

`syncWorkerRunning` is only `true` while a background sync is in progress.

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

Prisma reads the table in pages on every restart. Pagination limits how many rows the app holds in memory, but it still reads the whole table. To resume a sync, store the start time of the last successful run in PostgreSQL. Start from scratch if you recreate the collection.

### Running multiple instances

Each instance starts a worker. Use one worker or a shared lock to keep scheduled and manual syncs from overlapping. An upsert prevents duplicate documents, but an older write can still replace a newer one. If you need ordered writes, process updates for each book ID in order.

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

[https://github.com/typesense/code-samples/tree/master/typesense-node-prisma-full-text-search](https://github.com/typesense/code-samples/tree/master/typesense-node-prisma-full-text-search)

## Need Help?

Read our [Help](/help.md) section for information on how to get additional help, or join our [Slack community](https://join.slack.com/t/typesense-community/shared_invite/zt-2fetvh0pw-ft5y2YQlq4l_bPhhqpjXig) to chat with other developers.
