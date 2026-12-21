---
description: "Build a Go (Gin) REST API backed by PostgreSQL as source of truth, kept in sync with Typesense for fast typo-tolerant search served via a proxy endpoint."
---

# Building a Search API with Go Gin and Typesense

This guide walks you through building a RESTful search API using Go's Gin framework, PostgreSQL, and Typesense. You'll build a backend server that stores data in PostgreSQL as the source of truth, keeps Typesense in sync for fast search, and exposes a clean search API to your frontend clients.

By the end of this guide, you'll have:

- A full CRUD API for a sample books dataset, backed by PostgreSQL
- Automatic database-to-Typesense sync (both real-time and periodic)
- Paginated sync that safely handles millions of records without memory issues
- Resilient Typesense client with automatic retries
- A search endpoint that proxies queries through your backend, to Typesense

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

While Typesense can be accessed directly from frontend applications, some teams might prefer to proxy requests to Typesense through their backend APIs for a couple of reasons:

- Full control over the exact API response structure
- Add additional business logic on top of search results
- Pre-process search queries before sending them to Typesense
- Add custom conditional authentication logic that gets evaluated on every request, in addition to what <RouterLink :to="`/${$site.themeConfig.typesenseLatestVersion}/api/api-keys.html#generate-scoped-search-key`">scoped search API keys</RouterLink> provide
- Add custom rate limiting

The tradeoff is that this introduces an additional network hop through the backend, compared to sending the requests going from users' devices directly to Typesense which adds more network latency.
Also, features like the [Search Delivery Network](/guide/typesense-cloud/search-delivery-network.md) in Typesense Cloud work based on the geo origin of search request, which if you intend to use, will see all requests as originating from your backend instead of end users' actual location.

## Architecture Overview

Before writing code, let's understand how the pieces fit together:

```text
┌─────────────┐     CRUD      ┌─────────────┐
│   Frontend  │ ────────────▶ │  Gin API    │
│             │ ◀──────────── │  (Go)       │
└─────────────┘    Search     └──────┬──────┘
                                     │
                          ┌──────────┴──────────┐
                          │                     │
                    ┌─────▼─────┐        ┌──────▼──────┐
                    │ PostgreSQL│        │  Typesense  │
                    │ (source   │        │  (search    │
                    │  of truth)│        │   index)    │
                    └─────┬─────┘        └──────▲──────┘
                          │                     │
                          └─────────────────────┘
                              Background Sync
                              (every 60 seconds)
```

**PostgreSQL** is the source of truth. All writes go there first. **Typesense** is the search index, kept in sync automatically via a background goroutine that runs every 60 seconds. This pattern gives you durable relational storage alongside sub-millisecond full-text search.

## Prerequisites

Please ensure you have the following installed:

- [Go 1.25+](https://go.dev/doc/install)
- [Docker](https://docs.docker.com/get-docker/) (for running Typesense and PostgreSQL)
- Basic knowledge of Go and REST APIs

## Step 1: Start Typesense and PostgreSQL

Run both services with Docker:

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
  postgres:15
```

  </template>
</Tabs>

:::tip
You can also set up a managed Typesense cluster on [Typesense Cloud](https://cloud.typesense.org) for a fully managed experience with a management UI, high availability, globally distributed search nodes and more.
:::

## Step 2: Initialize your Go project

Create the project folder:

```bash
mkdir typesense-gin-full-text-search
cd typesense-gin-full-text-search
```

Add this to `go.mod`. It sets the module path and pins every dependency, including the indirect ones, to an exact version:

```text
module github.com/typesense/code-samples/typesense-gin-full-text-search

go 1.25.0

require (
	github.com/gin-contrib/cors v1.7.6
	github.com/gin-gonic/gin v1.11.0
	github.com/joho/godotenv v1.5.1
	github.com/typesense/typesense-go/v4 v4.0.0-alpha2
	gorm.io/driver/postgres v1.6.0
	gorm.io/gorm v1.31.1
)

require (
	github.com/apapsch/go-jsonmerge/v2 v2.0.0 // indirect
	github.com/bytedance/gopkg v0.1.3 // indirect
	github.com/bytedance/sonic v1.15.0 // indirect
	github.com/bytedance/sonic/loader v0.5.0 // indirect
	github.com/cloudwego/base64x v0.1.6 // indirect
	github.com/gabriel-vasile/mimetype v1.4.13 // indirect
	github.com/gin-contrib/sse v1.1.0 // indirect
	github.com/go-playground/locales v0.14.1 // indirect
	github.com/go-playground/universal-translator v0.18.1 // indirect
	github.com/go-playground/validator/v10 v10.30.1 // indirect
	github.com/goccy/go-json v0.10.5 // indirect
	github.com/goccy/go-yaml v1.19.2 // indirect
	github.com/google/uuid v1.6.0 // indirect
	github.com/jackc/pgpassfile v1.0.0 // indirect
	github.com/jackc/pgservicefile v0.0.0-20240606120523-5a60cdf6a761 // indirect
	github.com/jackc/pgx/v5 v5.8.0 // indirect
	github.com/jackc/puddle/v2 v2.2.2 // indirect
	github.com/jinzhu/inflection v1.0.0 // indirect
	github.com/jinzhu/now v1.1.5 // indirect
	github.com/json-iterator/go v1.1.12 // indirect
	github.com/klauspost/cpuid/v2 v2.3.0 // indirect
	github.com/leodido/go-urn v1.4.0 // indirect
	github.com/mattn/go-isatty v0.0.20 // indirect
	github.com/modern-go/concurrent v0.0.0-20180306012644-bacd9c7ef1dd // indirect
	github.com/modern-go/reflect2 v1.0.2 // indirect
	github.com/oapi-codegen/runtime v1.1.1 // indirect
	github.com/pelletier/go-toml/v2 v2.2.4 // indirect
	github.com/quic-go/qpack v0.6.0 // indirect
	github.com/quic-go/quic-go v0.59.0 // indirect
	github.com/sony/gobreaker v1.0.0 // indirect
	github.com/twitchyliquid64/golang-asm v0.15.1 // indirect
	github.com/ugorji/go/codec v1.3.1 // indirect
	go.uber.org/mock v0.6.0 // indirect
	golang.org/x/arch v0.24.0 // indirect
	golang.org/x/crypto v0.48.0 // indirect
	golang.org/x/net v0.50.0 // indirect
	golang.org/x/sync v0.19.0 // indirect
	golang.org/x/sys v0.41.0 // indirect
	golang.org/x/text v0.34.0 // indirect
	google.golang.org/protobuf v1.36.11 // indirect
)
```

What each dependency does:

- [**gin-gonic/gin**](https://github.com/gin-gonic/gin) - Fast HTTP web framework for building APIs
- [**gin-contrib/cors**](https://github.com/gin-contrib/cors) - CORS middleware to allow requests from your frontend
- [**typesense-go/v4**](https://github.com/typesense/typesense-go) - Official Go client for Typesense
- [**godotenv**](https://github.com/joho/godotenv) - Loads environment variables from a `.env` file
- [**gorm**](https://gorm.io/) - ORM for Go with automatic migrations and soft deletes
- [**gorm postgres driver**](https://github.com/go-gorm/postgres) - PostgreSQL driver for GORM

## Step 3: Create the project structure

```bash
mkdir -p config search store routes models
touch config/config.go
touch search/client.go search/collections.go search/sync.go search/worker.go
touch store/store.go
touch models/book.go
touch routes/search.go routes/books.go
touch server.go .env
```

Your project should look like this:

```plaintext
typesense-gin-full-text-search/
├── config/
│   └── config.go         # Environment variable helpers (GetEnv, GetServerURL, BookCollection)
├── models/
│   └── book.go           # GORM model with soft delete support
├── routes/
│   ├── books.go          # CRUD API handlers
│   └── search.go         # Search + sync API handlers
├── search/
│   ├── client.go         # Typesense client initialization
│   ├── collections.go    # Typesense collection management
│   ├── sync.go           # DB → Typesense sync logic and sync state
│   └── worker.go         # Background sync goroutine and real-time sync helpers
├── store/
│   └── store.go          # PostgreSQL queries via GORM (paginated)
├── .env
├── go.mod
├── go.sum
└── server.go
```

## Step 4: Set up environment configuration

Add this to `.env`:

```bash
# Server Configuration
PORT=3000

# Typesense Configuration
TYPESENSE_HOST=localhost
TYPESENSE_PORT=8108
TYPESENSE_PROTOCOL=http
TYPESENSE_API_KEY=xyz
TYPESENSE_COLLECTION=books

# Database Credentials
DB_HOST=localhost
DB_PORT=5432
DB_USER=postgres
DB_PASSWORD=password
DB_NAME=typesense_books
```

This keeps sensitive credentials out of your code.

## Step 5: Build the environment utilities

Add this to `config/config.go`:

```go
package config

import (
	"log"
	"os"
	"strconv"

	"github.com/joho/godotenv"
)

var (
	envLoaded      = false
	BookCollection string
)

// InitializeEnv loads the .env file and initializes package-level variables
// This must be called explicitly from main() before any environment variables are accessed
func InitializeEnv() {
	if envLoaded {
		return
	}
	if err := godotenv.Load(); err != nil {
		log.Println("No .env file found, using environment variables")
	}
	envLoaded = true

	// Initialize package-level variables that depend on environment
	BookCollection = GetEnv("TYPESENSE_COLLECTION", "books")
}

// Helper functions to read environment variables with defaults
func GetEnv(key, defaultValue string) string {
	if value := os.Getenv(key); value != "" {
		return value
	}
	return defaultValue
}

func GetEnvAsInt(key string, defaultValue int) int {
	if value := os.Getenv(key); value != "" {
		if intValue, err := strconv.Atoi(value); err == nil {
			return intValue
		}
	}
	return defaultValue
}

func GetServerURL() string {
	protocol := GetEnv("TYPESENSE_PROTOCOL", "http")
	host := GetEnv("TYPESENSE_HOST", "localhost")
	port := GetEnvAsInt("TYPESENSE_PORT", 8108)
	return protocol + "://" + host + ":" + strconv.Itoa(port)
}
```

Unlike `init()`, `InitializeEnv()` is an explicit call - this gives you full control over the initialization order. Calling it first in `main()` guarantees env vars are loaded before the Typesense client or database connection is initialized.

## Step 6: Initialize the Typesense client with retry support

Add this to `search/client.go`:

```go
package search

import (
	"log"
	"time"

	"github.com/typesense/code-samples/typesense-gin-full-text-search/config"
	"github.com/typesense/typesense-go/v4/typesense"
)

var Client *typesense.Client

// InitializeClient creates the Typesense client
// This must be called after config.InitializeEnv() to ensure environment variables are loaded
func InitializeClient() {
	apiKey := config.GetEnv("TYPESENSE_API_KEY", "xyz")
	serverURL := config.GetServerURL()

	Client = typesense.NewClient(
		typesense.WithServer(serverURL),
		typesense.WithAPIKey(apiKey),
		typesense.WithNumRetries(3),
		typesense.WithRetryInterval(1*time.Second),
	)

	log.Printf("Typesense Client created successfully")
}
```

`WithNumRetries(3)` automatically retries failed requests up to 3 times, handling transient network issues transparently. `WithRetryInterval(1*time.Second)` waits 1 second between attempts so a briefly overloaded server has time to recover.

## Step 7: Define the Book model

Add this to `models/book.go`:

```go
package models

import (
	"fmt"
	"time"

	"gorm.io/gorm"
)

type Book struct {
	ID              uint           `gorm:"primaryKey" json:"id"`
	Title           string         `json:"title"`
	Authors         []string       `gorm:"serializer:json" json:"authors"`
	PublicationYear int            `json:"publication_year"`
	AverageRating   float64        `json:"average_rating"`
	ImageUrl        string         `json:"image_url"`
	RatingsCount    int            `json:"ratings_count"`
	CreatedAt       time.Time      `json:"created_at"`
	UpdatedAt       time.Time      `json:"updated_at"`
	DeletedAt       gorm.DeletedAt `gorm:"index" json:"deleted_at,omitempty"`
}

func (b *Book) GetTypesenseID() string {
	return fmt.Sprintf("book_%d", b.ID)
}

func (b *Book) BeforeCreate(tx *gorm.DB) error {
	return nil
}

func (b *Book) BeforeUpdate(tx *gorm.DB) error {
	b.UpdatedAt = time.Now()
	return nil
}

func (b *Book) BeforeDelete(tx *gorm.DB) error {
	b.UpdatedAt = time.Now()
	return nil
}
```

Key design choices:

- **`Authors []string`** with `gorm:"serializer:json"` stores the slice as a JSON array in PostgreSQL and maps cleanly to Typesense's `string[]` field type.
- **`DeletedAt gorm.DeletedAt`** enables GORM's soft delete. Calling `db.Delete(&book)` sets this timestamp instead of removing the row, so we can detect deletions and propagate them to Typesense.
- **`GetTypesenseID()`** prefixes the database integer ID with `book_` since Typesense requires string document IDs.
- **`BeforeUpdate` / `BeforeDelete`** hooks ensure `updated_at` is always stamped on writes. The incremental sync relies on this field to detect what changed since the last run.
- **`BeforeCreate`** is an empty hook. GORM already stamps `created_at` and `updated_at` when it inserts a row.

## Step 8: Set up the database layer with pagination

Add this to `store/store.go`. The critical design here is **paginated queries** - the sync never loads the entire table into memory:

```go
package store

import (
	"context"
	"fmt"
	"os"
	"strings"
	"time"

	"github.com/typesense/code-samples/typesense-gin-full-text-search/models"
	"gorm.io/driver/postgres"
	"gorm.io/gorm"
)

var DB *gorm.DB

func ConnectToDB(ctx context.Context) *gorm.DB {
	host := os.Getenv("DB_HOST")
	user := os.Getenv("DB_USER")
	password := os.Getenv("DB_PASSWORD")
	dbname := os.Getenv("DB_NAME")
	port := os.Getenv("DB_PORT")

	dsn := fmt.Sprintf(
		"host=%s user=%s password=%s dbname=%s port=%s sslmode=disable TimeZone=UTC",
		host, user, password, dbname, port,
	)

	db, err := gorm.Open(postgres.Open(dsn), &gorm.Config{})
	if err != nil {
		panic(fmt.Sprintf("Failed to connect to the database: %v", err))
	}

	// Auto-migrate the schema
	if err := db.AutoMigrate(&models.Book{}); err != nil {
		panic(fmt.Sprintf("Failed to auto-migrate: %v", err))
	}

	DB = db
	return db
}

// GetBookByID retrieves a single book by ID
func GetBookByID(ctx context.Context, id uint) (*models.Book, error) {
	var book models.Book
	if err := DB.WithContext(ctx).First(&book, id).Error; err != nil {
		return nil, err
	}
	return &book, nil
}

// GetBooksByUpdatedAt fetches books updated after a given time
// WARNING: This loads all matching books into memory. For large result sets, use GetBooksByUpdatedAtPaginated.
func GetBooksByUpdatedAt(ctx context.Context, since time.Time) ([]models.Book, error) {
	var books []models.Book
	err := DB.WithContext(ctx).
		Where("updated_at > ?", since).
		Order("updated_at ASC").
		Find(&books).Error
	return books, err
}

// GetBooksByUpdatedAtPaginated fetches books updated after a given time in pages
func GetBooksByUpdatedAtPaginated(ctx context.Context, since time.Time, page int, pageSize int) ([]models.Book, error) {
	var books []models.Book
	offset := (page - 1) * pageSize
	err := DB.WithContext(ctx).
		Where("updated_at > ?", since).
		Offset(offset).
		Limit(pageSize).
		Order("updated_at ASC").
		Find(&books).Error
	return books, err
}

// GetUpdatedBooksCount returns the count of books updated after a given time
func GetUpdatedBooksCount(ctx context.Context, since time.Time) (int64, error) {
	var count int64
	err := DB.WithContext(ctx).
		Model(&models.Book{}).
		Where("updated_at > ?", since).
		Count(&count).Error
	return count, err
}

// GetAllBooks fetches all books
// WARNING: This loads all books into memory at once. For large datasets, use GetAllBooksPaginated instead.
func GetAllBooks(ctx context.Context) ([]models.Book, error) {
	var books []models.Book
	err := DB.WithContext(ctx).Find(&books).Error
	return books, err
}

// GetAllBooksPaginated fetches books in pages for memory-efficient processing
func GetAllBooksPaginated(ctx context.Context, page int, pageSize int) ([]models.Book, error) {
	var books []models.Book
	offset := (page - 1) * pageSize
	err := DB.WithContext(ctx).
		Offset(offset).
		Limit(pageSize).
		Order("id ASC").
		Find(&books).Error
	return books, err
}

// GetTotalBooksCount returns the total number of books in the database
func GetTotalBooksCount(ctx context.Context) (int64, error) {
	var count int64
	err := DB.WithContext(ctx).Model(&models.Book{}).Count(&count).Error
	return count, err
}

// GetLatestUpdatedAt returns the most recent updated_at timestamp across all books.
// Used on startup to seed lastSyncTime so already-synced data is not re-synced.
func GetLatestUpdatedAt(ctx context.Context) (time.Time, error) {
	var result struct{ T time.Time }
	err := DB.WithContext(ctx).
		Model(&models.Book{}).
		Select("MAX(updated_at) as t").
		Scan(&result).Error
	return result.T, err
}

// GetDeletedBooks fetches soft-deleted books since a given time
func GetDeletedBooks(ctx context.Context, since time.Time) ([]models.Book, error) {
	var books []models.Book
	err := DB.WithContext(ctx).
		Unscoped().
		Where("deleted_at IS NOT NULL").
		Where("updated_at > ?", since).
		Find(&books).Error
	return books, err
}

// SaveBook creates or updates a book
func SaveBook(ctx context.Context, book *models.Book) error {
	return DB.WithContext(ctx).Save(book).Error
}

// DeleteBook performs soft delete
func DeleteBook(ctx context.Context, id uint) error {
	return DB.WithContext(ctx).Delete(&models.Book{}, id).Error
}

// BulkSaveBooks inserts or updates multiple books using gORM's Create with bulk insert
func BulkSaveBooks(ctx context.Context, books []models.Book) error {
	tx := DB.WithContext(ctx).Begin()
	defer tx.Rollback()

	if err := tx.Create(books).Error; err != nil {
		return err
	}

	return tx.Commit().Error
}

// BulkUpsertBooks performs PostgreSQL-specific upsert (ON CONFLICT)
func BulkUpsertBooks(ctx context.Context, books []models.Book) error {
	if len(books) == 0 {
		return nil
	}

	tableName := "books"

	values := make([]string, 0, len(books))
	args := make([]any, 0, len(books)*7)

	for _, book := range books {
		values = append(values, "(?, ?, ?, ?, ?, ?, ?)")
		args = append(args, book.ID, book.Title, book.Authors, book.PublicationYear, book.AverageRating, book.ImageUrl, book.RatingsCount)
	}

	query := fmt.Sprintf(`
		INSERT INTO %s (id, title, authors, publication_year, average_rating, image_url, ratings_count)
		VALUES %s
		ON CONFLICT (id) DO UPDATE SET
			title = EXCLUDED.title,
			authors = EXCLUDED.authors,
			publication_year = EXCLUDED.publication_year,
			average_rating = EXCLUDED.average_rating,
			image_url = EXCLUDED.image_url,
			ratings_count = EXCLUDED.ratings_count,
			updated_at = NOW()
	`, tableName, strings.Join(values, ","))

	return DB.WithContext(ctx).Exec(query, args...).Error
}
```

The `Order("id ASC")` in `GetAllBooksPaginated` is essential. Without a consistent sort order, the database can return rows in a different order between queries, causing records to be silently skipped or duplicated across pages.

The file also has a few helpers that the rest of this project doesn't call: `GetBooksByUpdatedAt` and `GetAllBooks` load every matching row at once (their comments point to the paginated versions), and `BulkSaveBooks` and `BulkUpsertBooks` write many books in a single transaction or statement.

## Step 9: Set up automatic collection creation

Add this to `search/collections.go`:

```go
package search

import (
	"context"
	"fmt"
	"log"

	"github.com/typesense/code-samples/typesense-gin-full-text-search/config"
	"github.com/typesense/typesense-go/v4/typesense/api"
	"github.com/typesense/typesense-go/v4/typesense/api/pointer"
)

// InitializeCollections ensures all required collections exist
// This is idempotent - safe to call multiple times
func InitializeCollections(ctx context.Context) error {
	log.Println("Initializing Typesense collections...")

	booksSchema := &api.CollectionSchema{
		Name: config.BookCollection,
		Fields: []api.Field{
			{Name: "title", Type: "string", Facet: pointer.False()},
			{Name: "authors", Type: "string[]", Facet: pointer.True()},
			{Name: "publication_year", Type: "int32", Facet: pointer.True()},
			{Name: "average_rating", Type: "float", Facet: pointer.True()},
			{Name: "image_url", Type: "string", Facet: pointer.False()},
			{Name: "ratings_count", Type: "int32", Facet: pointer.True()},
		},
		DefaultSortingField: pointer.String("ratings_count"),
	}

	_, err := Client.Collection(config.BookCollection).Retrieve(ctx)
	if err != nil {
		log.Printf("Collection '%s' not found, creating...", config.BookCollection)
		_, err = Client.Collections().Create(ctx, booksSchema)
		if err != nil {
			return fmt.Errorf("failed to create collection '%s': %w", config.BookCollection, err)
		}
		log.Printf("Collection '%s' created successfully", config.BookCollection)
	} else {
		log.Printf("Collection '%s' already exists, skipping creation", config.BookCollection)
	}

	return nil
}

// CollectionDocumentCount returns the number of documents in the books collection.
// Returns 0 on any error (treated as empty).
func CollectionDocumentCount(ctx context.Context) int64 {
	coll, err := Client.Collection(config.BookCollection).Retrieve(ctx)
	if err != nil || coll.NumDocuments == nil {
		return 0
	}
	return *coll.NumDocuments
}
```

This function:

- **Checks if the collection exists** by trying to retrieve it
- **Creates it if missing** with the defined schema
- **Skips creation if it already exists** (idempotent behavior)
- **Returns errors** for proper error handling

Fields marked `Facet: pointer.True()` can be used for filtering and aggregation in search results (e.g. "all books by a given author published after 2000"). `DefaultSortingField` sets the tiebreaker when two results have the same relevance score.

## Step 10: Implement paginated sync from PostgreSQL to Typesense

Add this to `search/sync.go`.

This file implements two sync patterns that work together:

**Paginated full sync** - When syncing for the first time, or after a long outage, there may be thousands or millions of records to index. Loading them all into memory at once would cause out-of-memory crashes on large datasets. Instead, the first run calls `SyncBooksToTypesense` with a zero `lastSyncTime` (which matches every row), and it fetches 1,000 rows at a time from PostgreSQL, converts them to Typesense documents, sends that batch to Typesense, then moves to the next page. Memory usage stays flat at roughly one page of data regardless of how large the table grows.

**Incremental sync** - On every subsequent run, `SyncBooksToTypesense` only fetches records whose `updated_at` timestamp is newer than `lastSyncTime` - the timestamp of the last successful sync. This avoids re-indexing the entire dataset on every tick. For a table with 1 million books where only 50 changed in the last 60 seconds, only those 50 are fetched and sent to Typesense. The `lastSyncTime` is updated to `time.Now()` at the end of each successful run, so the next run picks up from exactly where this one left off.

```go
package search

import (
	"context"
	"encoding/json"
	"fmt"
	"log"
	"strings"
	"sync"
	"time"

	"github.com/typesense/code-samples/typesense-gin-full-text-search/config"
	"github.com/typesense/code-samples/typesense-gin-full-text-search/models"
	"github.com/typesense/code-samples/typesense-gin-full-text-search/store"
	"github.com/typesense/typesense-go/v4/typesense/api"
	"github.com/typesense/typesense-go/v4/typesense/api/pointer"
)

// SyncConfig holds configuration for the sync process
type SyncConfig struct {
	BatchSize        int // Typesense import batch size (documents per API call)
	PageSize         int // Database pagination size (records fetched per query)
	SyncIntervalSec  int
	EnableSoftDelete bool
}

// DefaultSyncConfig returns default sync configuration
func DefaultSyncConfig() *SyncConfig {
	return &SyncConfig{
		BatchSize:       1000,
		PageSize:        1000,
		SyncIntervalSec: 60,
	}
}

// SyncAllBooksToTypesense performs a full sync of all books from database to Typesense
func SyncAllBooksToTypesense(ctx context.Context) error {
	log.Printf("Starting full sync of all books to Typesense...")

	cfg := DefaultSyncConfig()

	totalCount, err := store.GetTotalBooksCount(ctx)
	if err != nil {
		return fmt.Errorf("failed to get total books count: %w", err)
	}

	if totalCount == 0 {
		log.Println("No books found in database")
		return nil
	}

	log.Printf("Total books to sync: %d (processing in batches of %d)", totalCount, cfg.PageSize)

	totalPages := int((totalCount + int64(cfg.PageSize) - 1) / int64(cfg.PageSize))
	log.Printf("Will process %d pages", totalPages)

	totalSuccess := 0
	totalFailure := 0

	for page := 1; page <= totalPages; page++ {
		log.Printf("Processing page %d/%d...", page, totalPages)

		books, err := store.GetAllBooksPaginated(ctx, page, cfg.PageSize)
		if err != nil {
			return fmt.Errorf("failed to fetch books page %d: %w", page, err)
		}

		if len(books) == 0 {
			log.Printf("Page %d returned no books, stopping", page)
			break
		}

		log.Printf("Fetched %d books from page %d", len(books), page)

		documents := make([]any, 0, len(books))
		for _, book := range books {
			documents = append(documents, BookToDocument(book))
		}

		upsertAction := api.IndexAction("upsert")
		importParams := &api.ImportDocumentsParams{
			BatchSize: pointer.Int(cfg.BatchSize),
			Action:    &upsertAction,
		}

		results, err := Client.Collection(config.BookCollection).Documents().Import(ctx, documents, importParams)
		if err != nil {
			return fmt.Errorf("bulk import to Typesense failed on page %d: %w", page, err)
		}

		pageSuccess, pageFailure := 0, 0
		for _, result := range results {
			if result.Success {
				pageSuccess++
			} else {
				pageFailure++
				if totalFailure+pageFailure <= 5 {
					log.Printf("Sync error for document %s: %s", result.Id, result.Error)
				}
			}
		}

		totalSuccess += pageSuccess
		totalFailure += pageFailure

		log.Printf("Page %d/%d completed: %d succeeded, %d failed (Total so far: %d succeeded, %d failed)",
			page, totalPages, pageSuccess, pageFailure, totalSuccess, totalFailure)
	}

	log.Printf("Full sync completed: %d documents upserted, %d failed out of %d total",
		totalSuccess, totalFailure, totalCount)
	return nil
}

// SyncBooksToTypesense incrementally syncs books modified since lastSyncTime
func SyncBooksToTypesense(ctx context.Context, lastSyncTime time.Time) (time.Time, error) {
	log.Printf("Starting incremental sync from database to Typesense since %s", lastSyncTime.Format(time.RFC3339))

	cfg := DefaultSyncConfig()

	updatedCount, err := store.GetUpdatedBooksCount(ctx, lastSyncTime)
	if err != nil {
		return lastSyncTime, fmt.Errorf("failed to get updated books count: %w", err)
	}

	if updatedCount == 0 {
		log.Println("No changes to sync")
		return time.Now(), nil
	}

	log.Printf("Found %d books to sync (processing in batches of %d)", updatedCount, cfg.PageSize)

	totalPages := int((updatedCount + int64(cfg.PageSize) - 1) / int64(cfg.PageSize))
	log.Printf("Will process %d pages", totalPages)

	totalSuccess := 0
	totalFailure := 0

	for page := 1; page <= totalPages; page++ {
		log.Printf("Processing page %d/%d...", page, totalPages)

		books, err := store.GetBooksByUpdatedAtPaginated(ctx, lastSyncTime, page, cfg.PageSize)
		if err != nil {
			return lastSyncTime, fmt.Errorf("failed to fetch books page %d: %w", page, err)
		}

		if len(books) == 0 {
			log.Printf("Page %d returned no books, stopping", page)
			break
		}

		log.Printf("Fetched %d books from page %d", len(books), page)

		documents := make([]any, 0, len(books))
		for _, book := range books {
			documents = append(documents, BookToDocument(book))
		}

		upsertAction := api.IndexAction("upsert")
		importParams := &api.ImportDocumentsParams{
			BatchSize: pointer.Int(cfg.BatchSize),
			Action:    &upsertAction,
		}

		results, err := Client.Collection(config.BookCollection).Documents().Import(ctx, documents, importParams)
		if err != nil {
			return lastSyncTime, fmt.Errorf("bulk import to Typesense failed on page %d: %w", page, err)
		}

		pageSuccess, pageFailure := 0, 0
		for _, result := range results {
			if result.Success {
				pageSuccess++
			} else {
				pageFailure++
				if totalFailure+pageFailure <= 5 {
					log.Printf("Sync error for document %s: %s", result.Id, result.Error)
				}
			}
		}

		totalSuccess += pageSuccess
		totalFailure += pageFailure

		log.Printf("Page %d/%d completed: %d succeeded, %d failed (Total so far: %d succeeded, %d failed)",
			page, totalPages, pageSuccess, pageFailure, totalSuccess, totalFailure)
	}

	log.Printf("Incremental sync completed: %d documents upserted, %d failed out of %d total",
		totalSuccess, totalFailure, updatedCount)

	newSyncTime := time.Now()
	log.Printf("Last sync time updated to: %s", newSyncTime.Format(time.RFC3339))

	return newSyncTime, nil
}

// SyncSoftDeletesToTypesense removes deleted books from Typesense
func SyncSoftDeletesToTypesense(ctx context.Context, deletedBookIDs []uint) error {
	if len(deletedBookIDs) == 0 {
		return nil
	}

	idStrings := make([]string, 0, len(deletedBookIDs))
	for _, id := range deletedBookIDs {
		idStrings = append(idStrings, fmt.Sprintf("book_%d", id))
	}

	filterBy := fmt.Sprintf("id:=[%s]", strings.Join(idStrings, ","))

	log.Printf("Deleting %d documents from Typesense: %s", len(deletedBookIDs), filterBy)

	_, err := Client.Collection(config.BookCollection).Documents().Delete(ctx, &api.DeleteDocumentsParams{
		FilterBy: pointer.String(filterBy),
	})

	if err != nil {
		return fmt.Errorf("failed to delete documents from Typesense: %w", err)
	}

	log.Printf("Successfully deleted %d documents from Typesense", len(deletedBookIDs))
	return nil
}

// BookToDocument converts a Book model to a Typesense document map
func BookToDocument(book models.Book) map[string]any {
	return map[string]any{
		"id":               book.GetTypesenseID(),
		"title":            book.Title,
		"authors":          book.Authors,
		"publication_year": book.PublicationYear,
		"average_rating":   book.AverageRating,
		"image_url":        book.ImageUrl,
		"ratings_count":    book.RatingsCount,
	}
}

// DocumentToBook converts a Typesense document map to a Book model
func DocumentToBook(doc map[string]any) (*models.Book, error) {
	jsonBytes, err := json.Marshal(doc)
	if err != nil {
		return nil, err
	}

	var book models.Book
	if err := json.Unmarshal(jsonBytes, &book); err != nil {
		return nil, err
	}

	if idFloat, ok := doc["id"].(float64); ok {
		book.ID = uint(idFloat)
	}

	return &book, nil
}

// SyncSingleBookToTypesense upserts a single book in Typesense (for real-time sync)
func SyncSingleBookToTypesense(ctx context.Context, book models.Book) error {
	doc := BookToDocument(book)

	_, err := Client.Collection(config.BookCollection).Documents().Upsert(ctx, doc, &api.DocumentIndexParameters{})
	if err != nil {
		return fmt.Errorf("failed to upsert book to Typesense: %w", err)
	}

	log.Printf("Synced single book to Typesense: ID=%d, Title=%s", book.ID, book.Title)
	return nil
}

// SyncSingleBookDeletionToTypesense deletes a single book from Typesense
func SyncSingleBookDeletionToTypesense(ctx context.Context, bookID uint) error {
	documentID := fmt.Sprintf("book_%d", bookID)

	_, err := Client.Collection(config.BookCollection).Document(documentID).Delete(ctx)
	if err != nil {
		return fmt.Errorf("failed to delete book from Typesense: %w", err)
	}

	log.Printf("Deleted book from Typesense: ID=%d", bookID)
	return nil
}

// SyncState tracks the current sync state
type SyncState struct {
	LastSyncTime      time.Time
	SyncWorkerRunning bool
	mu                sync.RWMutex
}

var globalSyncState = &SyncState{}

// GetLastSyncTime returns the last sync time
func GetLastSyncTime() time.Time {
	globalSyncState.mu.RLock()
	defer globalSyncState.mu.RUnlock()
	return globalSyncState.LastSyncTime
}

// SetLastSyncTime updates the last sync time
func SetLastSyncTime(t time.Time) {
	globalSyncState.mu.Lock()
	defer globalSyncState.mu.Unlock()
	globalSyncState.LastSyncTime = t
}

// SetSyncWorkerRunning updates the sync worker status
func SetSyncWorkerRunning(running bool) {
	globalSyncState.mu.Lock()
	defer globalSyncState.mu.Unlock()
	globalSyncState.SyncWorkerRunning = running
}

// IsSyncWorkerRunning returns whether the sync worker is running
func IsSyncWorkerRunning() bool {
	globalSyncState.mu.RLock()
	defer globalSyncState.mu.RUnlock()
	return globalSyncState.SyncWorkerRunning
}
```

- The `upsert` action makes sync idempotent - running it twice on the same data produces the same result with no duplicates.
- Batching operates at two levels: `PageSize` is how many rows are fetched per PostgreSQL query, `BatchSize` is how many documents are sent per Typesense API call.
- `SyncState` uses a `sync.RWMutex` because `lastSyncTime` is read and written from both the background worker goroutine and the `/sync` HTTP endpoint - the mutex prevents race conditions between them.
- `BookToDocument` builds the Typesense document for a book, and every sync path uses it. `DocumentToBook` converts a document back into a `Book`, though nothing in this project calls it.
- `SyncAllBooksToTypesense` is a full sync that pages through every row with `GetAllBooksPaginated`. Nothing in this project calls it either, because the worker's first `SyncBooksToTypesense` run with a zero `lastSyncTime` already syncs every row. You can call it when you want to rebuild the index from scratch.

## Step 11: Add the background sync worker

Add this to `search/worker.go`.

Think of `StartSyncWorker` as a background job that wakes up every 60 seconds, syncs any changed books to Typesense, then goes back to sleep. It runs in its own goroutine so the HTTP server handles requests at the same time - the two never block each other.

On startup, the worker checks whether Typesense already has data before deciding how to sync:

- **Typesense is empty** (first run or fresh instance): runs a full sync from zero time - all records from PostgreSQL are pushed to Typesense.
- **Typesense already has data** (server restart): seeds `lastSyncTime` from `MAX(updated_at)` of the PostgreSQL table, then runs an incremental sync - only records changed since that timestamp are synced. This avoids re-syncing thousands of already-indexed records on every restart.

Calling `StopSyncWorker()` cancels the context, which causes the `select` to exit cleanly - no leaked goroutines.

```go
package search

import (
	"context"
	"log"
	"sync"
	"time"

	"github.com/typesense/code-samples/typesense-gin-full-text-search/models"
	"github.com/typesense/code-samples/typesense-gin-full-text-search/store"
)

var (
	workerCtx         context.Context
	workerCancel      context.CancelFunc
	workerStartedOnce sync.Once
)

// StartSyncWorker starts a background worker that periodically syncs database changes to Typesense
func StartSyncWorker(ctx context.Context, cfg *SyncConfig) {
	workerCtx, workerCancel = context.WithCancel(ctx)
	SetSyncWorkerRunning(true)

	log.Printf("Starting sync worker with interval: %d seconds", cfg.SyncIntervalSec)

	workerStartedOnce.Do(func() {
		time.Sleep(2 * time.Second)

		if CollectionDocumentCount(workerCtx) > 0 {
			// Typesense already has data — seed from DB's latest updated_at
			// so we only pick up records changed since the last known state.
			if latest, err := store.GetLatestUpdatedAt(workerCtx); err == nil && !latest.IsZero() {
				SetLastSyncTime(latest)
				log.Printf("Typesense already populated, seeding sync time from DB: %s", latest.Format(time.RFC3339))
			}
		} else {
			// Typesense is empty — full sync from zero time
			log.Printf("Typesense collection is empty, running full sync")
		}

		lastSyncTime := GetLastSyncTime()
		if newSyncTime, err := SyncBooksToTypesense(workerCtx, lastSyncTime); err != nil {
			log.Printf("Initial sync failed: %v", err)
		} else {
			SetLastSyncTime(newSyncTime)
			log.Printf("Initial sync completed at %s", newSyncTime.Format(time.RFC3339))
		}
	})

	ticker := time.NewTicker(time.Duration(cfg.SyncIntervalSec) * time.Second)
	defer ticker.Stop()

	for {
		select {
		case <-ticker.C:
			log.Printf("Running periodic sync...")
			lastSyncTime := GetLastSyncTime()
			if newSyncTime, err := SyncBooksToTypesense(workerCtx, lastSyncTime); err != nil {
				log.Printf("Periodic sync failed: %v", err)
			} else {
				SetLastSyncTime(newSyncTime)
			}
			if cfg.EnableSoftDelete {
				if err := handleSoftDeletes(workerCtx, lastSyncTime); err != nil {
					log.Printf("Soft delete sync failed: %v", err)
				}
			}
		case <-workerCtx.Done():
			log.Println("Sync worker stopped")
			SetSyncWorkerRunning(false)
			return
		}
	}
}

// StopSyncWorker stops the background sync worker
func StopSyncWorker() {
	if workerCancel != nil {
		workerCancel()
	}
}

func handleSoftDeletes(ctx context.Context, lastSyncTime time.Time) error {
	deletedBooks, err := store.GetDeletedBooks(ctx, lastSyncTime)
	if err != nil {
		return err
	}

	if len(deletedBooks) == 0 {
		return nil
	}

	deletedIDs := make([]uint, 0, len(deletedBooks))
	for _, book := range deletedBooks {
		deletedIDs = append(deletedIDs, book.ID)
	}

	log.Printf("Found %d soft-deleted books to sync to Typesense", len(deletedIDs))

	if err := SyncSoftDeletesToTypesense(ctx, deletedIDs); err != nil {
		return err
	}

	SetLastSyncTime(time.Now())
	return nil
}

// SyncBookOnUpdate handles real-time sync when a book is created or updated
func SyncBookOnUpdate(ctx context.Context, book *models.Book) error {
	if err := SyncSingleBookToTypesense(ctx, *book); err != nil {
		return err
	}
	SetLastSyncTime(time.Now())
	return nil
}

// SyncBookDeletionOnDelete handles real-time sync when a book is deleted
func SyncBookDeletionOnDelete(ctx context.Context, bookID uint) error {
	if err := SyncSingleBookDeletionToTypesense(ctx, bookID); err != nil {
		return err
	}
	SetLastSyncTime(time.Now())
	return nil
}
```

The error handling on the periodic sync is intentional: **only update `lastSyncTime` on success**. If a sync run fails partway through (e.g. Typesense is temporarily down), keeping the old timestamp means the next run retries all records from the same checkpoint. Updating it on failure would silently skip those records.

## Step 12: Build the CRUD API with real-time sync

Add this to `routes/books.go`. Each write syncs to Typesense **asynchronously** in a goroutine so the HTTP response returns immediately without waiting for the Typesense call:

```go
package routes

import (
	"context"
	"fmt"
	"log"
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/typesense/code-samples/typesense-gin-full-text-search/models"
	"github.com/typesense/code-samples/typesense-gin-full-text-search/search"
	"github.com/typesense/code-samples/typesense-gin-full-text-search/store"
)

// SetupBookRoutes configures all book CRUD routes
func SetupBookRoutes(router *gin.Engine) {
	books := router.Group("/books")
	{
		books.POST("", createBook)
		books.GET("/:id", getBook)
		books.GET("", getAllBooks)
		books.PUT("/:id", updateBook)
		books.DELETE("/:id", deleteBook)
	}
}

// createBook creates a new book in the database and syncs to Typesense
func createBook(c *gin.Context) {
	var book models.Book

	if err := c.ShouldBindJSON(&book); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"error": "Invalid request body: " + err.Error(),
		})
		return
	}

	// Save to database (source of truth)
	if err := store.SaveBook(c.Request.Context(), &book); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"error": "Failed to create book: " + err.Error(),
		})
		return
	}

	// Sync to Typesense asynchronously (non-blocking)
	go func(bookCopy models.Book) {
		ctx := context.Background()
		if err := search.SyncBookOnUpdate(ctx, &bookCopy); err != nil {
			log.Printf("Async Typesense sync failed for book %d: %v", bookCopy.ID, err)
		}
	}(book)

	c.JSON(http.StatusCreated, gin.H{
		"message": "Book created successfully",
		"book":    book,
	})
}

// getBook retrieves a single book by ID
func getBook(c *gin.Context) {
	var uri struct {
		ID uint `uri:"id" binding:"required"`
	}

	if err := c.ShouldBindUri(&uri); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"error": "Invalid book ID",
		})
		return
	}

	book, err := store.GetBookByID(c.Request.Context(), uri.ID)
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{
			"error": "Book not found",
		})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"book": book,
	})
}

// getAllBooks retrieves all books from the database with pagination
func getAllBooks(c *gin.Context) {
	// Parse pagination parameters
	page := 1
	pageSize := 100 // Default page size
	if p := c.DefaultQuery("page", "1"); p != "" {
		if _, err := fmt.Sscanf(p, "%d", &page); err != nil {
			page = 1
		}
	}
	if ps := c.DefaultQuery("page_size", "100"); ps != "" {
		if _, err := fmt.Sscanf(ps, "%d", &pageSize); err != nil {
			pageSize = 100
		}
	}

	// Get total count for pagination metadata
	totalCount, err := store.GetTotalBooksCount(c.Request.Context())
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"error": "Failed to fetch books count: " + err.Error(),
		})
		return
	}

	// Fetch paginated books
	books, err := store.GetAllBooksPaginated(c.Request.Context(), page, pageSize)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"error": "Failed to fetch books: " + err.Error(),
		})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"count":     len(books),
		"total":     totalCount,
		"page":      page,
		"page_size": pageSize,
		"books":     books,
	})
}

// updateBook updates an existing book and syncs to Typesense
func updateBook(c *gin.Context) {
	var uri struct {
		ID uint `uri:"id" binding:"required"`
	}

	if err := c.ShouldBindUri(&uri); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"error": "Invalid book ID",
		})
		return
	}

	// Fetch existing book
	book, err := store.GetBookByID(c.Request.Context(), uri.ID)
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{
			"error": "Book not found",
		})
		return
	}

	// Bind updated data directly to existing book
	if err := c.ShouldBindJSON(&book); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"error": "Invalid request body: " + err.Error(),
		})
		return
	}

	// Preserve the ID (in case it was in the JSON)
	book.ID = uri.ID

	// Save to database
	if err := store.SaveBook(c.Request.Context(), book); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"error": "Failed to update book: " + err.Error(),
		})
		return
	}

	// Sync to Typesense asynchronously (non-blocking)
	go func(bookCopy models.Book) {
		ctx := context.Background()
		if err := search.SyncBookOnUpdate(ctx, &bookCopy); err != nil {
			log.Printf("Async Typesense sync failed for book %d: %v", bookCopy.ID, err)
		}
	}(*book)

	c.JSON(http.StatusOK, gin.H{
		"message": "Book updated successfully",
		"book":    book,
	})
}

// deleteBook soft-deletes a book and removes it from Typesense
func deleteBook(c *gin.Context) {
	var uri struct {
		ID uint `uri:"id" binding:"required"`
	}

	if err := c.ShouldBindUri(&uri); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"error": "Invalid book ID",
		})
		return
	}

	// Check if book exists
	_, err := store.GetBookByID(c.Request.Context(), uri.ID)
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{
			"error": "Book not found",
		})
		return
	}

	// Soft delete from database
	if err := store.DeleteBook(c.Request.Context(), uri.ID); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"error": "Failed to delete book: " + err.Error(),
		})
		return
	}

	// Remove from Typesense asynchronously (non-blocking)
	go func(bookID uint) {
		ctx := context.Background()
		if err := search.SyncBookDeletionOnDelete(ctx, bookID); err != nil {
			log.Printf("Async Typesense deletion failed for book %d: %v", bookID, err)
		}
	}(uri.ID)

	c.JSON(http.StatusOK, gin.H{
		"message": "Book deleted successfully",
	})
}
```

Passing `book` as a function argument to the goroutine captures its value at call time - this prevents a data race where the goroutine reads the variable after the handler has already returned and potentially modified it.

## Step 13: Build the search and sync routes

Add this to `routes/search.go`:

```go
package routes

import (
	"net/http"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/typesense/code-samples/typesense-gin-full-text-search/config"
	"github.com/typesense/code-samples/typesense-gin-full-text-search/search"
	"github.com/typesense/code-samples/typesense-gin-full-text-search/store"
	"github.com/typesense/typesense-go/v4/typesense/api"
	"github.com/typesense/typesense-go/v4/typesense/api/pointer"
)

// SetupSearchRoutes configures all search-related routes
func SetupSearchRoutes(router *gin.Engine) {
	// Simple search endpoint
	router.GET("/search", searchBooks)

	// Sync endpoints for database-to-Typesense synchronization
	router.POST("/sync", syncDatabaseToTypesense)
	router.GET("/sync/status", getSyncStatus)
}

// searchBooks handles the search request
func searchBooks(c *gin.Context) {
	query := c.Query("q")
	if query == "" {
		c.JSON(http.StatusBadRequest, gin.H{
			"error": "Search query parameter 'q' is required",
		})
		return
	}

	// Create search parameters
	searchParams := &api.SearchCollectionParams{
		Q:              pointer.String(query),
		QueryBy:        pointer.String("title,authors"),
		QueryByWeights: pointer.String("2,1"),                                     // Title matches are weighted 2x more than author matches
		FacetBy:        pointer.String("authors,publication_year,average_rating"), // Get facet counts for filtering
	}

	// Perform search using the Typesense client
	result, err := search.Client.Collection(config.BookCollection).Documents().Search(c.Request.Context(), searchParams)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"error": "Search failed: " + err.Error(),
			"debug": gin.H{
				"collection": config.BookCollection,
				"query":      query,
				"server_url": config.GetServerURL(),
			},
		})
		return
	}

	// Return search results
	c.JSON(http.StatusOK, gin.H{
		"query":        query,
		"results":      *result.Hits,
		"found":        *result.Found,
		"took":         result.SearchTimeMs,
		"facet_counts": result.FacetCounts,
	})
}

// syncDatabaseToTypesense triggers an immediate sync from database to Typesense
func syncDatabaseToTypesense(c *gin.Context) {
	ctx := c.Request.Context()

	// Get last sync time from global state
	lastSyncTime := search.GetLastSyncTime()

	// Perform regular book sync (inserts and updates)
	newSyncTime, err := search.SyncBooksToTypesense(ctx, lastSyncTime)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"error":   "Sync failed",
			"message": err.Error(),
		})
		return
	}

	// Handle soft deletes
	deletedBooks, err := store.GetDeletedBooks(ctx, lastSyncTime)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"error":   "Failed to fetch deleted books",
			"message": err.Error(),
		})
		return
	}

	if len(deletedBooks) > 0 {
		deletedIDs := make([]uint, 0, len(deletedBooks))
		for _, book := range deletedBooks {
			deletedIDs = append(deletedIDs, book.ID)
		}

		if err := search.SyncSoftDeletesToTypesense(ctx, deletedIDs); err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{
				"error":   "Failed to sync deletions",
				"message": err.Error(),
			})
			return
		}
	}

	// Update global sync time
	search.SetLastSyncTime(newSyncTime)

	c.JSON(http.StatusOK, gin.H{
		"message":      "Sync completed",
		"newSyncTime":  newSyncTime.Format(time.RFC3339),
		"syncedAt":     time.Now().Format(time.RFC3339),
		"deletedBooks": len(deletedBooks),
	})
}

// getSyncStatus returns the current sync status
func getSyncStatus(c *gin.Context) {
	lastSyncTime := search.GetLastSyncTime()

	c.JSON(http.StatusOK, gin.H{
		"lastSyncTime":      lastSyncTime.Format(time.RFC3339),
		"syncWorkerRunning": search.IsSyncWorkerRunning(),
	})
}
```

`QueryByWeights: pointer.String("2,1")` tells Typesense to weight `title` matches twice as heavily as `author` matches. `FacetBy` returns aggregated counts per author, year, and rating that your frontend can use to render filter sidebars. See the <RouterLink :to="`/${$site.themeConfig.typesenseLatestVersion}/api/search.html#search-parameters`">full list of search parameters</RouterLink> for more options.

The Typesense API key never appears in the response - it stays safely on the server.

## Step 14: Wire everything together in server.go

Add this to `server.go`:

```go
package main

import (
	"context"
	"log"
	"time"

	"github.com/gin-contrib/cors"
	"github.com/gin-gonic/gin"
	"github.com/typesense/code-samples/typesense-gin-full-text-search/config"
	"github.com/typesense/code-samples/typesense-gin-full-text-search/routes"
	"github.com/typesense/code-samples/typesense-gin-full-text-search/search"
	"github.com/typesense/code-samples/typesense-gin-full-text-search/store"
)

func main() {
	// Initialize environment variables first (loads .env file)
	config.InitializeEnv()

	// Initialize Typesense client (depends on env vars being loaded)
	search.InitializeClient()

	// Connect to database
	store.ConnectToDB(context.Background())

	// Initialize collections before starting the server
	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancel()

	if err := search.InitializeCollections(ctx); err != nil {
		log.Fatalf("Failed to initialize collections: %v", err)
	}

	router := gin.Default()

	// CORS middleware
	router.Use(cors.New(cors.Config{
		AllowOrigins:     []string{"*"},
		AllowMethods:     []string{"GET", "POST", "PUT", "DELETE", "OPTIONS"},
		AllowHeaders:     []string{"Origin", "Content-Type", "Accept", "Authorization"},
		ExposeHeaders:    []string{"Content-Length"},
		AllowCredentials: false,
	}))

	// Health check endpoint
	router.GET("/ping", func(c *gin.Context) {
		c.JSON(200, gin.H{
			"message": "pong",
		})
	})

	// Setup search and sync routes
	routes.SetupSearchRoutes(router)

	// Setup book CRUD routes
	routes.SetupBookRoutes(router)

	// Start background sync worker
	syncConfig := search.DefaultSyncConfig()
	syncConfig.EnableSoftDelete = true
	go search.StartSyncWorker(context.Background(), syncConfig)

	port := config.GetEnv("PORT", "3000")
	log.Printf("Server starting on port %s", port)
	log.Printf("Sync worker started with interval: %d seconds", syncConfig.SyncIntervalSec)
	router.Run(":" + port)
}
```

The `go search.StartSyncWorker(...)` is the key concurrency point. With `go`, the sync worker ticks in the background while Gin handles HTTP requests simultaneously.

## Step 15: Run your server

Download the dependencies, which also writes `go.sum`, and start the server:

```bash
go mod tidy
go run server.go
```

Expected startup output:

```plaintext
Typesense Client created successfully
Initializing Typesense collections...
Collection 'books' not found, creating...
Collection 'books' created successfully
[GIN-debug] GET    /ping
[GIN-debug] GET    /search
[GIN-debug] POST   /sync
[GIN-debug] GET    /sync/status
[GIN-debug] POST   /books
[GIN-debug] GET    /books/:id
[GIN-debug] GET    /books
[GIN-debug] PUT    /books/:id
[GIN-debug] DELETE /books/:id
Server starting on port 3000
Sync worker started with interval: 60 seconds
[GIN-debug] Listening and serving HTTP on :3000
Starting sync worker with interval: 60 seconds
Typesense collection is empty, running full sync
Starting incremental sync from database to Typesense since 0001-01-01T00:00:00Z
No changes to sync
Initial sync completed at 2026-02-25T11:30:41+05:30
```

For hot reload during development:

```bash
go install github.com/githubnemo/CompileDaemon@v1.4.0
CompileDaemon --build="go build -o server ." --command="./server"
```

## Testing the API

**Create a book** - syncs to Typesense in the background:

```bash
curl -X POST http://localhost:3000/books \
  -H "Content-Type: application/json" \
  -d '{
    "title": "The Go Programming Language",
    "authors": ["Alan Donovan", "Brian Kernighan"],
    "publication_year": 2015,
    "average_rating": 4.7,
    "image_url": "https://example.com/gobook.jpg",
    "ratings_count": 8500
  }'
```

**Search** - Typesense handles typos automatically:

```bash
curl "http://localhost:3000/search?q=go+programming"
curl "http://localhost:3000/search?q=kernighen"   # typo - still finds Kernighan
```

**Trigger a manual sync** (useful after bulk database changes):

```bash
curl -X POST http://localhost:3000/sync
```

Response:

```json
{
  "message": "Sync completed",
  "newSyncTime": "2026-02-25T11:30:39+05:30",
  "syncedAt": "2026-02-25T11:30:39+05:30",
  "deletedBooks": 0
}
```

**Check sync worker status:**

```bash
curl http://localhost:3000/sync/status
```

Response:

```json
{
  "lastSyncTime": "2026-02-25T11:30:39+05:30",
  "syncWorkerRunning": true
}
```

**Example paginated sync log** (10,000 records, 10 pages of 1,000):

```plaintext
Found 10000 books to sync (processing in batches of 1000)
Will process 10 pages
Processing page 1/10...
Fetched 1000 books from page 1
Page 1/10 completed: 1000 succeeded, 0 failed (Total so far: 1000 succeeded, 0 failed)
...
Processing page 10/10...
Fetched 1000 books from page 10
Page 10/10 completed: 1000 succeeded, 0 failed (Total so far: 10000 succeeded, 0 failed)
Incremental sync completed: 10000 documents upserted, 0 failed out of 10000 total
```

## How the sync strategies work together

The three sync strategies complement each other:

| Strategy | When | Latency | Use case |
| --- | --- | --- | --- |
| Real-time (goroutine) | On each CRUD write | < 100ms | Individual creates, updates, deletes |
| Periodic (worker) | Every 60 seconds | Up to 60s | Catch-up for any missed real-time syncs |
| Manual (`POST /sync`) | On demand | Depends on volume | After bulk DB imports, after outages |

The periodic sync is the safety net. Even if the real-time async goroutine fails (e.g. Typesense was briefly down), the periodic sync picks up all changed records by comparing `updated_at` against `lastSyncTime`.

## Production Considerations

### Restrict CORS origins

```go
AllowOrigins: []string{"https://yourdomain.com"},
```

### Add authentication middleware

```go
router.Use(authMiddleware())
```

### Use production Typesense

```bash
TYPESENSE_HOST=xxx.typesense.net
TYPESENSE_PORT=443
TYPESENSE_PROTOCOL=https
TYPESENSE_API_KEY=your-production-key
```

### Run Gin in release mode

```bash
export GIN_MODE=release
```

## Source Code

The complete source code for this project is available on GitHub:

[https://github.com/typesense/code-samples/tree/master/typesense-gin-full-text-search](https://github.com/typesense/code-samples/tree/master/typesense-gin-full-text-search)

## Need Help?

Read our [Help](/help.md) section for information on how to get additional help, or join our [Slack community](https://join.slack.com/t/typesense-community/shared_invite/zt-2fetvh0pw-ft5y2YQlq4l_bPhhqpjXig) to chat with other developers.
