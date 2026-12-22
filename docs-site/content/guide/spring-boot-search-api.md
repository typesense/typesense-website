---
description: "Build a Spring Boot search API with PostgreSQL and Typesense, synchronizing source data into a fast search index for frontend clients."
---

# Building a Search API with Spring Boot and Typesense

This guide walks you through building a RESTful search API using Spring Boot, PostgreSQL, and Typesense. You'll build a backend server that stores data in PostgreSQL as the source of truth, keeps Typesense in sync for fast search, and exposes a clean search API to your frontend clients.

By the end of this guide, you'll have:

- A full CRUD API for a sample books dataset, backed by PostgreSQL
- Automatic database-to-Typesense sync (both real-time and periodic)
- Paginated sync that indexes a page of books at a time
- A scheduled background sync using Spring's `@Scheduled` annotation
- A search endpoint that proxies queries through your backend, to Typesense

If you already use Spring Boot, you can jump to [how we index and search books](#step-9-set-up-automatic-collection-creation-and-typesense-sync) or [try the API](#testing-the-api). If you're building along, expand each file to copy its complete contents.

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

**PostgreSQL** is the source of truth. All writes go there first. **Typesense** is the search index. When you call `GET /search`, Spring Boot queries Typesense directly.

Let's say you add *The Go Programming Language* using `POST /books`. PostgreSQL assigns it ID `1`. Spring Boot queues a write to Typesense with the document ID `book_1` and returns the saved book without waiting for indexing to finish.

![Spring Boot saves a book in PostgreSQL, upserts book_1 in Typesense and retries a missed write during the next scheduled sync.](~@images/spring-boot-search-api/book-sync.svg)

Now suppose you update the book's rating count while Typesense is down. The new count is in PostgreSQL, but search results can still show the old count when Typesense comes back up. Every 60 seconds, Spring Boot checks for changes and sends the updated book with the same ID. If you deleted the book instead, it uses `deleted_at` to find the row and removes `book_1` from Typesense.

## Prerequisites

Please ensure you have the following installed:

- [Java 17+](https://adoptium.net/)
- [Maven 3.9+](https://maven.apache.org/install.html)
- [Docker](https://docs.docker.com/get-docker/) (for running Typesense and PostgreSQL)
- Basic knowledge of Java, Spring Boot, and REST APIs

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

## Step 2: Initialize your Spring Boot project

Create a folder named `typesense-springboot-full-text-search` and add `pom.xml` to the project root. We'll use Java 17 and Spring Boot 4.0.5.

::: details View pom.xml

```xml
<?xml version="1.0" encoding="UTF-8"?>
<project xmlns="http://maven.apache.org/POM/4.0.0" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"
	xsi:schemaLocation="http://maven.apache.org/POM/4.0.0 https://maven.apache.org/xsd/maven-4.0.0.xsd">
	<modelVersion>4.0.0</modelVersion>
	<parent>
		<groupId>org.springframework.boot</groupId>
		<artifactId>spring-boot-starter-parent</artifactId>
		<version>4.0.5</version>
		<relativePath/> <!-- lookup parent from repository -->
	</parent>
	<groupId>org.typesense</groupId>
	<artifactId>full-text-search</artifactId>
	<version>0.0.1-SNAPSHOT</version>
	<name/>
	<description/>
	<url/>
	<licenses>
		<license/>
	</licenses>
	<developers>
		<developer/>
	</developers>
	<scm>
		<connection/>
		<developerConnection/>
		<tag/>
		<url/>
	</scm>
	<properties>
		<java.version>17</java.version>
	</properties>
	<dependencies>
		<dependency>
			<groupId>org.springframework.boot</groupId>
			<artifactId>spring-boot-starter-data-jpa</artifactId>
		</dependency>
		<dependency>
			<groupId>org.springframework.boot</groupId>
			<artifactId>spring-boot-starter-webmvc</artifactId>
		</dependency>

		<dependency>
			<groupId>org.typesense</groupId>
			<artifactId>typesense-java</artifactId>
			<version>1.3.0</version>
		</dependency>
		<dependency>
			<groupId>org.postgresql</groupId>
			<artifactId>postgresql</artifactId>
			<scope>runtime</scope>
		</dependency>
		<dependency>
			<groupId>org.projectlombok</groupId>
			<artifactId>lombok</artifactId>
			<optional>true</optional>
		</dependency>
		<dependency>
			<groupId>com.h2database</groupId>
			<artifactId>h2</artifactId>
			<scope>test</scope>
		</dependency>
		<dependency>
			<groupId>org.springframework.boot</groupId>
			<artifactId>spring-boot-starter-test</artifactId>
			<scope>test</scope>
		</dependency>
		<dependency>
			<groupId>io.github.cdimascio</groupId>
			<artifactId>dotenv-java</artifactId>
			<version>3.0.0</version>
		</dependency>
	</dependencies>

	<build>
		<plugins>
			<plugin>
				<groupId>org.springframework.boot</groupId>
				<artifactId>spring-boot-maven-plugin</artifactId>
				<configuration>
					<excludes>
						<exclude>
							<groupId>org.projectlombok</groupId>
							<artifactId>lombok</artifactId>
						</exclude>
					</excludes>
				</configuration>
			</plugin>
			<plugin>
				<groupId>org.apache.maven.plugins</groupId>
				<artifactId>maven-compiler-plugin</artifactId>
				<executions>
					<execution>
						<id>default-compile</id>
						<phase>compile</phase>
						<goals>
							<goal>compile</goal>
						</goals>
						<configuration>
							<annotationProcessorPaths>
								<path>
									<groupId>org.projectlombok</groupId>
									<artifactId>lombok</artifactId>
								</path>
							</annotationProcessorPaths>
						</configuration>
					</execution>
					<execution>
						<id>default-testCompile</id>
						<phase>test-compile</phase>
						<goals>
							<goal>testCompile</goal>
						</goals>
						<configuration>
							<annotationProcessorPaths>
								<path>
									<groupId>org.projectlombok</groupId>
									<artifactId>lombok</artifactId>
								</path>
							</annotationProcessorPaths>
						</configuration>
					</execution>
				</executions>
			</plugin>
		</plugins>
	</build>

</project>
```

:::

What each dependency does:

- [**spring-boot-starter-data-jpa**](https://spring.io/projects/spring-data-jpa) - JPA/Hibernate ORM with automatic repository generation
- [**spring-boot-starter-webmvc**](https://spring.io/projects/spring-framework) - Spring MVC for building REST APIs
- [**typesense-java**](https://github.com/typesense/typesense-java) - Official Java client for Typesense
- [**dotenv-java**](https://github.com/cdimascio/dotenv-java) - Loads environment variables from a `.env` file during local development
- [**postgresql**](https://jdbc.postgresql.org/) - PostgreSQL JDBC driver
- [**lombok**](https://projectlombok.org/) - Reduces boilerplate with annotations like `@Getter`, `@Setter`

## Step 3: Create the project structure

```plaintext
typesense-springboot-full-text-search/
├── src/main/java/org/typesense/full_text_search/
│   ├── config/
│   │   ├── AsyncConfig.java          # Thread pool for async Typesense operations
│   │   ├── DatabaseInitializer.java   # Auto-creates PostgreSQL database
│   │   ├── TypesenseConfig.java       # Typesense client bean
│   │   └── WebConfig.java            # CORS configuration
│   ├── controller/
│   │   ├── BookController.java        # CRUD API handlers
│   │   ├── HealthController.java      # /ping endpoint
│   │   ├── SearchController.java      # Search API handler
│   │   └── SyncController.java        # Manual sync + status handlers
│   ├── model/
│   │   └── Book.java                  # JPA entity with soft delete
│   ├── repository/
│   │   └── BookRepository.java        # Spring Data JPA queries
│   ├── scheduler/
│   │   └── TypesenseSyncScheduler.java  # @Scheduled periodic sync
│   ├── service/
│   │   ├── BookService.java           # Business logic for Book entities
│   │   └── TypesenseService.java      # Search, sync, collection management
│   └── FullTextSearchApplication.java # Application entry point
├── src/main/resources/
│   └── application.properties         # All configuration
├── .env
└── pom.xml
```

## Step 4: Set up application configuration

Add this to `src/main/resources/application.properties`:

```properties
spring.application.name=full-text-search
server.port=${PORT:4000}

# Database Configuration
spring.datasource.url=jdbc:postgresql://${DB_HOST}:${DB_PORT}/${DB_NAME}
spring.datasource.username=${DB_USER}
spring.datasource.password=${DB_PASSWORD}
spring.datasource.driver-class-name=org.postgresql.Driver

# JPA / Hibernate
spring.jpa.hibernate.ddl-auto=${HIBERNATE_DDL_AUTO:update}
spring.jpa.open-in-view=false
spring.jpa.properties.hibernate.jdbc.time_zone=UTC

# Typesense Configuration
typesense.host=${TYPESENSE_HOST}
typesense.port=${TYPESENSE_PORT}
typesense.protocol=${TYPESENSE_PROTOCOL}
typesense.api-key=${TYPESENSE_API_KEY}
typesense.collection-name=${TYPESENSE_COLLECTION_NAME}
typesense.connection-timeout-seconds=${TYPESENSE_CONNECTION_TIMEOUT}

# Sync Configuration
typesense.sync.interval-ms=${TYPESENSE_SYNC_INTERVAL:60000}
typesense.sync.batch-size=${TYPESENSE_SYNC_BATCH_SIZE:1000}
typesense.sync.page-size=${TYPESENSE_SYNC_PAGE_SIZE:1000}
typesense.sync.enable-soft-delete=${TYPESENSE_SYNC_ENABLE_SOFT_DELETE:true}
```

Spring Boot's `${VAR}` syntax reads from environment variables and falls back to the default value. This keeps sensitive credentials out of your code. By using `dotenv-java`, these can be loaded seamlessly from a `.env` file during local development.

`spring.jpa.hibernate.ddl-auto=update` automatically creates and updates the database table schema on startup, no manual migration scripts needed during development.

Add this to `.env` in the project root:

```bash
# Server Configuration
PORT=4000

# Database Configuration
DB_HOST=localhost
DB_PORT=5432
DB_NAME=typesense_books
DB_USER=postgres
DB_PASSWORD=password

# JPA / Hibernate
HIBERNATE_DDL_AUTO=update

# Typesense Configuration
TYPESENSE_HOST=localhost
TYPESENSE_PORT=8108
TYPESENSE_PROTOCOL=http
TYPESENSE_API_KEY=xyz
TYPESENSE_COLLECTION_NAME=books
TYPESENSE_CONNECTION_TIMEOUT=2

# Sync Configuration
TYPESENSE_SYNC_INTERVAL=60000
TYPESENSE_SYNC_BATCH_SIZE=1000
TYPESENSE_SYNC_PAGE_SIZE=1000
TYPESENSE_SYNC_ENABLE_SOFT_DELETE=true
```

## Step 5: Initialize the Typesense client

Add this to `config/TypesenseConfig.java`:

::: details View TypesenseConfig.java

```java
package org.typesense.full_text_search.config;

import java.time.Duration;
import java.util.List;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.typesense.api.Client;
import org.typesense.resources.Node;

@Configuration
public class TypesenseConfig {

    @Value("${typesense.protocol}")
    private String protocol;

    @Value("${typesense.host}")
    private String host;

    @Value("${typesense.port}")
    private String port;

    @Value("${typesense.api-key}")
    private String apiKey;

    @Value("${typesense.connection-timeout-seconds}")
    private int connectionTimeoutSeconds;

    @Bean
    public Client typesenseClient() {
        Node node = new Node(protocol, host, port);
        org.typesense.api.Configuration configuration = new org.typesense.api.Configuration(
                List.of(node),
                Duration.ofSeconds(connectionTimeoutSeconds),
                apiKey
        );
        return new Client(configuration);
    }
}
```

:::

The `@Bean` annotation registers the Typesense `Client` in Spring's dependency injection container. Any class that needs the client simply declares it as a constructor parameter, and Spring injects the singleton automatically.

Note the fully qualified `org.typesense.api.Configuration` - this avoids a name clash with Spring's own `@Configuration` annotation.

## Step 6: Define the Book model

Add this to `model/Book.java`:

::: details View Book.java

```java
package org.typesense.full_text_search.model;

import java.time.Instant;
import java.util.List;

import org.hibernate.annotations.SQLDelete;
import org.hibernate.annotations.SQLRestriction;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "books")
@SQLDelete(sql = "UPDATE books SET deleted_at = NOW(), updated_at = NOW() WHERE id = ?")
@SQLRestriction("deleted_at IS NULL")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class Book {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    private String title;

    @Column(columnDefinition = "jsonb")
    @org.hibernate.annotations.JdbcTypeCode(org.hibernate.type.SqlTypes.JSON)
    private List<String> authors;

    @Column(name = "publication_year")
    private Integer publicationYear;

    @Column(name = "average_rating")
    private Double averageRating;

    @Column(name = "image_url")
    private String imageUrl;

    @Column(name = "ratings_count")
    private Integer ratingsCount;

    @Column(name = "created_at", updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at")
    private Instant updatedAt;

    @Column(name = "deleted_at")
    private Instant deletedAt;

    @jakarta.persistence.PrePersist
    protected void onCreate() {
        Instant now = Instant.now();
        this.createdAt = now;
        this.updatedAt = now;
    }

    @PreUpdate
    protected void onUpdate() {
        this.updatedAt = Instant.now();
    }

    public String getTypesenseId() {
        return "book_" + id;
    }
}
```

:::

Key design choices:

- **`authors` as `List<String>`** with `@JdbcTypeCode(SqlTypes.JSON)` stores the list as a JSONB array in PostgreSQL and maps cleanly to Typesense's `string[]` field type.
- **`@SQLDelete`** overrides Hibernate's default `DELETE` to instead set `deleted_at` and `updated_at` - this is a soft delete. The row stays in the table so we can detect deletions and propagate them to Typesense.
- **`@SQLRestriction("deleted_at IS NULL")`** automatically filters out soft-deleted rows from all normal queries.
- **`getTypesenseId()`** prefixes the database integer ID with `book_` since Typesense requires string document IDs.
- **`@PrePersist` / `@PreUpdate`** lifecycle callbacks ensure `updated_at` is always stamped on writes. The incremental sync relies on this field to detect what changed since the last run.

## Step 7: Set up the repository layer with pagination

Add this to `repository/BookRepository.java`. Spring Data JPA generates the implementation automatically from the method names:

::: details View BookRepository.java

```java
package org.typesense.full_text_search.repository;

import java.time.Instant;
import java.util.List;

import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.typesense.full_text_search.model.Book;

public interface BookRepository extends JpaRepository<Book, Long> {

    List<Book> findByIdGreaterThanOrderByIdAsc(Long lastId, Pageable pageable);

    List<Book> findByUpdatedAtAfterAndIdGreaterThanOrderByIdAsc(
            Instant since, Long lastId, Pageable pageable);

    @Query(value = "SELECT * FROM books WHERE deleted_at > :since",
            nativeQuery = true)
    List<Book> findDeletedBooksSince(@Param("since") Instant since);
}
```

:::

`findByUpdatedAtAfterAndIdGreaterThanOrderByIdAsc` is a Spring Data JPA derived query. Spring parses the method name and generates the SQL automatically. If the first page ends at ID 1,000, we ask for IDs greater than 1,000. Editing a book on the first page won't shift another book past the start of the next page.

`findDeletedBooksSince` uses a native query because it needs to bypass the `@SQLRestriction("deleted_at IS NULL")` filter to see soft-deleted rows.

## Step 8: Build the service layer

Add this to `service/BookService.java`:

::: details View BookService.java

```java
package org.typesense.full_text_search.service;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.typesense.full_text_search.model.Book;
import org.typesense.full_text_search.repository.BookRepository;

@Service
public class BookService {

    private final BookRepository bookRepository;

    public BookService(BookRepository bookRepository) {
        this.bookRepository = bookRepository;
    }

    @Transactional
    public Book save(Book book) {
        return bookRepository.save(book);
    }

    @Transactional(readOnly = true)
    public Optional<Book> findById(Long id) {
        return bookRepository.findById(id);
    }

    @Transactional(readOnly = true)
    public Page<Book> findAll(int page, int pageSize) {
        return bookRepository.findAll(
                PageRequest.of(page - 1, pageSize, Sort.by("id").ascending()));
    }

    @Transactional(readOnly = true)
    public long count() {
        return bookRepository.count();
    }

    @Transactional
    public void deleteById(Long id) {
        bookRepository.deleteById(id);
    }

    @Transactional(readOnly = true)
    public List<Book> findUpdatedSince(Instant since, long lastId, int pageSize) {
        PageRequest page = PageRequest.of(0, pageSize);
        if (Instant.EPOCH.equals(since)) {
            return bookRepository.findByIdGreaterThanOrderByIdAsc(lastId, page);
        }
        return bookRepository.findByUpdatedAtAfterAndIdGreaterThanOrderByIdAsc(since, lastId, page);
    }

    @Transactional(readOnly = true)
    public List<Book> findDeletedSince(Instant since) {
        return bookRepository.findDeletedBooksSince(since);
    }
}
```

:::

The `Sort.by("id").ascending()` in `findAll` is essential for consistent pagination. Without a stable sort order, the database can return rows in a different order between queries, causing records to be silently skipped or duplicated across pages.

`@Transactional(readOnly = true)` on read methods lets Hibernate skip dirty-checking and flushing, improving performance on read-heavy workloads.

## Step 9: Set up automatic collection creation and Typesense sync

Create `service/TypesenseService.java`. We'll walk through a few excerpts first. You can copy the complete file at the end of this step.

This file implements three key responsibilities: Typesense collection management, search, and the sync logic that keeps Typesense in sync with PostgreSQL.

**Paginated incremental sync** - After the startup sync, `syncBooksToTypesense` only fetches records whose `updated_at` timestamp is newer than `lastSyncTime`. For a table with 1 million books where only 50 changed in the last 60 seconds, only those 50 are fetched and sent to Typesense. Records are processed in pages to keep memory usage flat.

**Thread-safe state** - `AtomicReference<Instant>` and `AtomicBoolean` let the scheduled task and HTTP request threads read and update the timestamp and worker status safely. The `synchronized` method `runSync` also keeps two syncs from running at the same time within one instance.

### Which fields do we index?

A book can have multiple authors, so we use a string array for `authors`. We also want to show how many matching books each author wrote. Marking the field as a facet lets us ask for those counts when we search.

```java
new Field().name("authors").type(FieldTypes.STRING_ARRAY).facet(true)
```

We use `ratings_count` as the collection's `default_sorting_field`. When two books match the query equally well, the one with more ratings comes first. For example, a book with 8,500 ratings can rank above one with 10 ratings even if the second book has a higher average rating.

### Why use an upsert?

The same book can reach Typesense twice. The first write comes from the API, and the scheduled sync can pick up the same row a few seconds later. A second `CREATE` with the same ID would fail. An `UPSERT` creates the document if it's missing or replaces it if it already exists. That's why we send the complete book even when only the rating count changed.

```java
String jsonl = booksToJsonl(books);
ImportDocumentsParameters importParams = new ImportDocumentsParameters();
importParams.action(IndexAction.UPSERT);

String response = client.collections(collectionName).documents().import_(jsonl, importParams);
```

The import endpoint returns one result per document. If 999 books succeed and one fails, we still process later pages and soft deletes. We keep the previous `lastSyncTime`. The next run can safely resend the 999 books with the same IDs. If the failure is a field type mismatch, you'll need to correct the data before the batch can succeed.

### How does the search query work?

```java
SearchParameters params = new SearchParameters()
        .q(query)
        .queryBy("title,authors")
        .queryByWeights("2,1")
        .facetBy("authors,publication_year,average_rating");
return client.collections(collectionName).documents().search(params);
```

We search the title and authors. The weights `2,1` give a title match more weight than an equally good author match. `facetBy` asks for counts by author, publication year and average rating across the matching books. See the <RouterLink :to="`/${$site.themeConfig.typesenseLatestVersion}/api/search.html#search-parameters`">full list of search parameters</RouterLink> for more options.

::: details View TypesenseService.java

```java
package org.typesense.full_text_search.service;

import java.time.Instant;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.atomic.AtomicReference;
import java.util.stream.Collectors;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;
import org.typesense.api.Client;
import org.typesense.api.exceptions.ObjectNotFound;
import org.typesense.api.FieldTypes;
import org.typesense.model.CollectionSchema;
import org.typesense.model.DeleteDocumentsParameters;
import org.typesense.model.Field;
import org.typesense.model.ImportDocumentsParameters;
import org.typesense.model.IndexAction;
import org.typesense.model.SearchParameters;
import org.typesense.model.SearchResult;
import org.typesense.full_text_search.model.Book;
import tools.jackson.databind.json.JsonMapper;


@Service
public class TypesenseService {

    private static final Logger log = LoggerFactory.getLogger(TypesenseService.class);

    private final Client client;
    private final BookService bookService;
    private static final JsonMapper JSON = JsonMapper.builder().build();

    @Value("${typesense.collection-name}")
    private String collectionName;

    @Value("${typesense.sync.batch-size}")
    private int batchSize;

    @Value("${typesense.sync.page-size}")
    private int pageSize;

    @Value("${typesense.sync.enable-soft-delete}")
    private boolean enableSoftDelete;

    private final AtomicReference<Instant> lastSyncTime = new AtomicReference<>(Instant.EPOCH);
    private final AtomicBoolean syncWorkerRunning = new AtomicBoolean(false);

    public TypesenseService(Client client, BookService bookService) {
        this.client = client;
        this.bookService = bookService;
    }

    @jakarta.annotation.PostConstruct
    public void validateSyncSettings() {
        if (batchSize < 1 || pageSize < 1) {
            throw new IllegalArgumentException("Sync batch size and page size must be positive");
        }
    }

    // --- Sync state accessors (thread-safe) ---

    public Instant getLastSyncTime() {
        return lastSyncTime.get();
    }

    public void setLastSyncTime(Instant time) {
        lastSyncTime.set(time);
    }

    public boolean isSyncWorkerRunning() {
        return syncWorkerRunning.get();
    }

    public void setSyncWorkerRunning(boolean running) {
        syncWorkerRunning.set(running);
    }

    // --- Collection management ---

    private void initializeCollection() throws Exception {
        log.info("Initializing Typesense collection '{}'...", collectionName);
        try {
            client.collections(collectionName).retrieve();
            log.info("Collection '{}' already exists, skipping creation", collectionName);
        } catch (ObjectNotFound e) {
            log.info("Collection '{}' not found, creating...", collectionName);
            CollectionSchema schema = new CollectionSchema();
            schema.name(collectionName)
                    .fields(List.of(
                            new Field().name("title").type(FieldTypes.STRING).facet(false),
                            new Field().name("authors").type(FieldTypes.STRING_ARRAY).facet(true),
                            new Field().name("publication_year").type(FieldTypes.INT32).facet(true),
                            new Field().name("average_rating").type(FieldTypes.FLOAT).facet(true),
                            new Field().name("image_url").type(FieldTypes.STRING).facet(false),
                            new Field().name("ratings_count").type(FieldTypes.INT32).facet(true).sort(true)
                    ))
                    .defaultSortingField("ratings_count");
            client.collections().create(schema);
            log.info("Collection '{}' created successfully", collectionName);
        }
    }

    // --- Search ---

    public SearchResult search(String query) throws Exception {
        SearchParameters params = new SearchParameters()
                .q(query)
                .queryBy("title,authors")
                .queryByWeights("2,1")
                .facetBy("authors,publication_year,average_rating");
        return client.collections(collectionName).documents().search(params);
    }

    // --- Incremental sync ---

    public record SyncResult(Instant startedAt, int deletedBooks) {}

    public synchronized SyncResult runSync() throws Exception {
        Instant since = getLastSyncTime();
        if (Instant.EPOCH.equals(since)) {
            initializeCollection();
        }
        Instant startedAt = Instant.now();
        int failed = syncBooksToTypesense(since);
        int deleted = syncSoftDeletesToTypesense(since);
        if (failed > 0) {
            throw new IllegalStateException(failed + " documents failed to import");
        }
        setLastSyncTime(startedAt);
        return new SyncResult(startedAt, deleted);
    }

    private int syncBooksToTypesense(Instant since) {
        log.info("Starting incremental sync since {}", since);
        long lastId = 0;
        int failed = 0;
        int processed = 0;
        while (true) {
            List<Book> books = bookService.findUpdatedSince(since, lastId, pageSize);
            if (books.isEmpty()) break;
            lastId = books.get(books.size() - 1).getId();
            processed += books.size();
            log.info("Processing {} books through ID {}", books.size(), lastId);
            try {
                String jsonl = booksToJsonl(books);
                ImportDocumentsParameters importParams = new ImportDocumentsParameters();
                importParams.action(IndexAction.UPSERT);

                String response = client.collections(collectionName).documents().import_(jsonl, importParams);
                failed += countFailures(response, books);
            } catch (Exception e) {
                log.error("Import failed for page ending at book {}", lastId, e);
                failed += books.size();
            }
        }
        log.info("Incremental sync completed: {} upserted, {} failed out of {} total",
                processed - failed, failed, processed);
        return failed;
    }

    // --- Soft delete sync ---

    public int syncSoftDeletesToTypesense(Instant since) throws Exception {
        if (!enableSoftDelete) return 0;
        List<Book> deletedBooks = bookService.findDeletedSince(since);
        if (deletedBooks.isEmpty()) return 0;

        for (int start = 0; start < deletedBooks.size(); start += batchSize) {
            int end = Math.min(start + batchSize, deletedBooks.size());
            String ids = deletedBooks.subList(start, end).stream()
                    .map(Book::getTypesenseId)
                    .collect(Collectors.joining(","));
            DeleteDocumentsParameters params = new DeleteDocumentsParameters();
            params.filterBy("id:=[" + ids + "]");
            client.collections(collectionName).documents().delete(params);
        }

        log.info("Successfully deleted {} documents from Typesense", deletedBooks.size());
        return deletedBooks.size();
    }

    // --- Single document sync (for real-time CRUD operations) ---

    @Async("typesenseAsyncExecutor")
    public void syncBookAsync(Book book) {
        try {
            client.collections(collectionName).documents().upsert(bookToDocument(book));
            log.info("Synced book to Typesense: id={}, title={}", book.getId(), book.getTitle());
        } catch (Exception e) {
            log.error("Async Typesense sync failed for book {}: {}", book.getId(), e.getMessage());
        }
    }

    @Async("typesenseAsyncExecutor")
    public void deleteBookAsync(Long bookId) {
        try {
            String documentId = "book_" + bookId;
            client.collections(collectionName).documents(documentId).delete();
            log.info("Deleted book from Typesense: id={}", bookId);
        } catch (Exception e) {
            log.error("Async Typesense deletion failed for book {}: {}", bookId, e.getMessage());
        }
    }

    // --- Helpers ---

    private Map<String, Object> bookToDocument(Book book) {
        Map<String, Object> doc = new HashMap<>();
        doc.put("id", book.getTypesenseId());
        doc.put("title", book.getTitle() == null ? "" : book.getTitle());
        doc.put("authors", book.getAuthors() != null ? book.getAuthors() : List.of());
        doc.put("publication_year", book.getPublicationYear() != null ? book.getPublicationYear() : 0);
        doc.put("average_rating", book.getAverageRating() != null ? book.getAverageRating() : 0.0);
        doc.put("image_url", book.getImageUrl() != null ? book.getImageUrl() : "");
        doc.put("ratings_count", book.getRatingsCount() != null ? book.getRatingsCount() : 0);
        return doc;
    }

    private String booksToJsonl(List<Book> books) {
        return books.stream()
                .map(this::bookToDocument)
                .map(JSON::writeValueAsString)
                .collect(Collectors.joining("\n"));
    }

    private int countFailures(String response, List<Book> books) {
        if (response == null || response.isBlank()) {
            throw new IllegalStateException("Empty Typesense import response");
        }
        String[] lines = response.split("\n");
        if (lines.length != books.size()) {
            throw new IllegalStateException("Incomplete Typesense import response");
        }
        int failed = 0;
        for (int i = 0; i < lines.length; i++) {
            var result = JSON.readTree(lines[i]);
            if (!result.path("success").asBoolean(false)) {
                failed++;
                log.warn("Import rejected book {}: {}", books.get(i).getId(), result.path("error"));
            }
        }
        return failed;
    }
}
```

:::

## Step 10: Configure the async thread pool

Add this to `config/AsyncConfig.java`:

::: details View AsyncConfig.java

```java
package org.typesense.full_text_search.config;

import java.util.concurrent.Executor;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.concurrent.ThreadPoolTaskExecutor;

@Configuration
public class AsyncConfig {

    @Bean(name = "typesenseAsyncExecutor")
    public Executor typesenseAsyncExecutor() {
        ThreadPoolTaskExecutor executor = new ThreadPoolTaskExecutor();
        executor.setCorePoolSize(2);
        executor.setMaxPoolSize(4);
        executor.setQueueCapacity(100);
        executor.setThreadNamePrefix("typesense-async-");
        executor.initialize();
        return executor;
    }
}
```

:::

This creates a dedicated thread pool for Typesense async operations. `corePoolSize=2` means two threads are always ready, `maxPoolSize=4` allows burst capacity, and `queueCapacity=100` buffers requests when all threads are busy.

## Step 11: Add the scheduled sync worker

Think of `TypesenseSyncScheduler` as a background job that wakes up every 60 seconds, syncs any changed books to Typesense, then goes back to sleep. Spring's `@Scheduled` annotation handles the timing, no manual thread management needed.

The scheduler stores `lastSyncTime` in memory. On startup, it syncs from `Instant.EPOCH` to pick up changes made while the app was offline. This reindexes active books and removes soft-deleted books from Typesense.

The scheduler and `POST /sync` both call `runSync` in `TypesenseService.java`. Notice where we save the timestamp. We only advance it after both imports and deletes succeed.

```java
public synchronized SyncResult runSync() throws Exception {
    Instant since = getLastSyncTime();
    if (Instant.EPOCH.equals(since)) {
        initializeCollection();
    }
    Instant startedAt = Instant.now();
    int failed = syncBooksToTypesense(since);
    int deleted = syncSoftDeletesToTypesense(since);
    if (failed > 0) {
        throw new IllegalStateException(failed + " documents failed to import");
    }
    setLastSyncTime(startedAt);
    return new SyncResult(startedAt, deleted);
}
```

::: details View TypesenseSyncScheduler.java

```java
package org.typesense.full_text_search.scheduler;

import java.util.concurrent.atomic.AtomicBoolean;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.typesense.full_text_search.service.TypesenseService;

@Component
public class TypesenseSyncScheduler {

    private static final Logger log = LoggerFactory.getLogger(TypesenseSyncScheduler.class);

    private final TypesenseService typesenseService;
    private final AtomicBoolean startupAttempted = new AtomicBoolean(false);

    public TypesenseSyncScheduler(TypesenseService typesenseService) {
        this.typesenseService = typesenseService;
    }

    @EventListener(ApplicationReadyEvent.class)
    public void onApplicationReady() {
        typesenseService.setSyncWorkerRunning(true);

        try {
            var result = typesenseService.runSync();
            log.info("Initial sync completed at {}", result.startedAt());
        } catch (Exception e) {
            log.error("Initial sync failed: {}", e.getMessage());
        }

        startupAttempted.set(true);
    }

    @Scheduled(fixedDelayString = "${typesense.sync.interval-ms}")
    public void periodicSync() {
        if (!startupAttempted.get()) return;

        log.info("Running periodic sync...");
        try {
            typesenseService.runSync();
        } catch (Exception e) {
            log.error("Periodic sync failed: {}", e.getMessage());
        }
    }
}
```

:::

The error handling on the periodic sync is intentional: **only update `lastSyncTime` on success**. If a sync run fails partway through (e.g. Typesense is temporarily down), keeping the old timestamp means the next run retries all records from the same checkpoint. Updating it on failure would silently skip those records.

`@EventListener(ApplicationReadyEvent.class)` runs the initial sync after the entire Spring context is initialized. This guarantees the database connection, JPA repositories, and Typesense client are all ready.

The `startupAttempted` guard keeps the scheduled worker from running while the initial sync is in progress. If Typesense is down when Spring Boot starts, `lastSyncTime` stays at `Instant.EPOCH`. On its next run, the worker checks for the collection again and creates it if needed.

## Step 12: Build the CRUD API with real-time sync

In `controller/BookController.java`, we save the book in PostgreSQL before we queue the write to Typesense.

```java
Book saved = bookService.save(book);
typesenseService.syncBookAsync(saved);
```

The `@Async("typesenseAsyncExecutor")` annotation on `syncBookAsync` runs the Typesense call on the thread pool we configured in Step 10.

`POST /books` returns `400` if the title is missing or blank. If you already have a row with a null title, we send an empty string to Typesense when we index it.

::: details View BookController.java

```java
package org.typesense.full_text_search.controller;

import java.util.Map;

import org.springframework.data.domain.Page;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.typesense.full_text_search.model.Book;
import org.typesense.full_text_search.service.BookService;
import org.typesense.full_text_search.service.TypesenseService;

@RestController
@RequestMapping("/books")
public class BookController {

    private final BookService bookService;
    private final TypesenseService typesenseService;

    public BookController(BookService bookService, TypesenseService typesenseService) {
        this.bookService = bookService;
        this.typesenseService = typesenseService;
    }

    @PostMapping
    public ResponseEntity<Map<String, Object>> createBook(@RequestBody Book book) {
        if (book.getTitle() == null || book.getTitle().isBlank()) {
            return ResponseEntity.badRequest().body(Map.of("error", "A title is required"));
        }
        Book saved = bookService.save(book);
        typesenseService.syncBookAsync(saved);
        return ResponseEntity.status(HttpStatus.CREATED).body(Map.of(
                "message", "Book created successfully",
                "book", saved
        ));
    }

    @GetMapping("/{id}")
    public ResponseEntity<Map<String, Object>> getBook(@PathVariable Long id) {
        return bookService.findById(id)
                .map(book -> ResponseEntity.ok(Map.<String, Object>of("book", book)))
                .orElse(ResponseEntity.status(HttpStatus.NOT_FOUND)
                        .body(Map.of("error", "Book not found")));
    }

    @GetMapping
    public ResponseEntity<Map<String, Object>> getAllBooks(
            @RequestParam(defaultValue = "1") int page,
            @RequestParam(name = "page_size", defaultValue = "100") int pageSize) {

        int safePage = Math.max(page, 1);
        int safePageSize = Math.max(pageSize, 1);

        Page<Book> books = bookService.findAll(safePage, safePageSize);
        return ResponseEntity.ok(Map.of(
                "count", books.getNumberOfElements(),
                "total", books.getTotalElements(),
                "page", safePage,
                "page_size", safePageSize,
                "books", books.getContent()
        ));
    }

    @PutMapping("/{id}")
    public ResponseEntity<Map<String, Object>> updateBook(@PathVariable Long id, @RequestBody Book updates) {
        return bookService.findById(id)
                .map(existing -> {
                    if (updates.getTitle() != null) existing.setTitle(updates.getTitle());
                    if (updates.getAuthors() != null) existing.setAuthors(updates.getAuthors());
                    if (updates.getPublicationYear() != null) existing.setPublicationYear(updates.getPublicationYear());
                    if (updates.getAverageRating() != null) existing.setAverageRating(updates.getAverageRating());
                    if (updates.getImageUrl() != null) existing.setImageUrl(updates.getImageUrl());
                    if (updates.getRatingsCount() != null) existing.setRatingsCount(updates.getRatingsCount());

                    Book saved = bookService.save(existing);
                    typesenseService.syncBookAsync(saved);
                    return ResponseEntity.ok(Map.<String, Object>of(
                            "message", "Book updated successfully",
                            "book", saved
                    ));
                })
                .orElse(ResponseEntity.status(HttpStatus.NOT_FOUND)
                        .body(Map.of("error", "Book not found")));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Map<String, Object>> deleteBook(@PathVariable Long id) {
        return bookService.findById(id)
                .map(book -> {
                    bookService.deleteById(id);
                    typesenseService.deleteBookAsync(id);
                    return ResponseEntity.ok(Map.<String, Object>of("message", "Book deleted successfully"));
                })
                .orElse(ResponseEntity.status(HttpStatus.NOT_FOUND)
                        .body(Map.of("error", "Book not found")));
    }
}
```

:::

The update handler uses partial updates, i.e., only non-null fields from the request body are applied to the existing entity. This lets clients send `{"title": "New Title"}` without overwriting all other fields with null.

## Step 13: Build the search and sync routes

Add this to `controller/SearchController.java`:

::: details View SearchController.java

```java
package org.typesense.full_text_search.controller;

import java.util.Map;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.typesense.full_text_search.service.TypesenseService;
import org.typesense.model.SearchResult;

@RestController
public class SearchController {

    private final TypesenseService typesenseService;

    public SearchController(TypesenseService typesenseService) {
        this.typesenseService = typesenseService;
    }

    @GetMapping("/search")
    public ResponseEntity<Map<String, Object>> search(@RequestParam("q") String query) {
        if (query == null || query.isBlank()) {
            return ResponseEntity.badRequest().body(Map.of("error", "Search query parameter 'q' is required"));
        }

        try {
            SearchResult result = typesenseService.search(query);
            return ResponseEntity.ok(Map.of(
                    "query", query,
                    "results", result.getHits() != null ? result.getHits() : java.util.List.of(),
                    "found", result.getFound() != null ? result.getFound() : 0,
                    "took", result.getSearchTimeMs() != null ? result.getSearchTimeMs() : 0,
                    "facet_counts", result.getFacetCounts() != null ? result.getFacetCounts() : java.util.List.of()
            ));
        } catch (Exception e) {
            return ResponseEntity.internalServerError().body(Map.of(
                    "error", "Search failed: " + e.getMessage()
            ));
        }
    }
}
```

:::

And `controller/SyncController.java`:

::: details View SyncController.java

```java
package org.typesense.full_text_search.controller;

import java.time.Instant;
import java.util.Map;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.typesense.full_text_search.service.TypesenseService;

@RestController
@RequestMapping("/sync")
public class SyncController {

    private final TypesenseService typesenseService;

    public SyncController(TypesenseService typesenseService) {
        this.typesenseService = typesenseService;
    }

    @PostMapping
    public ResponseEntity<Map<String, Object>> triggerSync() {
        try {
            var result = typesenseService.runSync();

            return ResponseEntity.ok(Map.of(
                    "message", "Sync completed",
                    "newSyncTime", result.startedAt().toString(),
                    "syncedAt", Instant.now().toString(),
                    "deletedBooks", result.deletedBooks()
            ));
        } catch (Exception e) {
            return ResponseEntity.internalServerError().body(Map.of(
                    "error", "Sync failed",
                    "message", e.getMessage()
            ));
        }
    }

    @GetMapping("/status")
    public ResponseEntity<Map<String, Object>> getSyncStatus() {
        return ResponseEntity.ok(Map.of(
                "lastSyncTime", typesenseService.getLastSyncTime().toString(),
                "syncWorkerRunning", typesenseService.isSyncWorkerRunning()
        ));
    }
}
```

:::

The Typesense API key never appears in the response, it stays safely on the server.

For the `/ping` health check, add this to `controller/HealthController.java`:

::: details View HealthController.java

```java
package org.typesense.full_text_search.controller;

import java.util.Map;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class HealthController {

    @GetMapping("/ping")
    public ResponseEntity<Map<String, String>> ping() {
        return ResponseEntity.ok(Map.of("message", "pong"));
    }
}
```

:::

## Step 14: Wire everything together

Add this to `config/DatabaseInitializer.java` to create the database if needed:

::: details View DatabaseInitializer.java

```java
package org.typesense.full_text_search.config;

import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.ResultSet;
import java.sql.Statement;

public class DatabaseInitializer {

    private DatabaseInitializer() {
    }

    public static void ensureDatabaseExists() {
        String host = getSetting("DB_HOST");
        String port = getSetting("DB_PORT");
        String dbName = getSetting("DB_NAME");
        String username = getSetting("DB_USER");
        String password = getSetting("DB_PASSWORD");

        if (host == null || port == null || dbName == null) return;

        String baseUrl = "jdbc:postgresql://" + host + ":" + port + "/postgres";

        try (Connection conn = DriverManager.getConnection(baseUrl, username, password);
             Statement stmt = conn.createStatement()) {

            ResultSet rs = stmt.executeQuery(
                    "SELECT 1 FROM pg_database WHERE datname = '" + dbName + "'");

            if (!rs.next()) {
                stmt.execute("CREATE DATABASE " + dbName);
                System.out.println("Database '" + dbName + "' created successfully");
            }
        } catch (Exception e) {
            System.err.println("Failed to create database '" + dbName + "': " + e.getMessage());
        }
    }

    // .env values are loaded as system properties; fall back to real environment variables
    private static String getSetting(String key) {
        String value = System.getProperty(key);
        return value != null ? value : System.getenv(key);
    }
}
```

:::

Add this to `config/WebConfig.java` to allow cross-origin requests from your frontend:

::: details View WebConfig.java

```java
package org.typesense.full_text_search.config;

import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.config.annotation.CorsRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

@Configuration
public class WebConfig implements WebMvcConfigurer {

    @Override
    public void addCorsMappings(CorsRegistry registry) {
        registry.addMapping("/**")
                .allowedOrigins("*")
                .allowedMethods("GET", "POST", "PUT", "DELETE", "OPTIONS")
                .allowedHeaders("Origin", "Content-Type", "Accept", "Authorization")
                .exposedHeaders("Content-Length");
    }
}
```

:::

Then add this to `FullTextSearchApplication.java`:

::: details View FullTextSearchApplication.java

```java
package org.typesense.full_text_search;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableAsync;
import org.springframework.scheduling.annotation.EnableScheduling;
import org.typesense.full_text_search.config.DatabaseInitializer;

import io.github.cdimascio.dotenv.Dotenv;

@SpringBootApplication
@EnableScheduling
@EnableAsync
public class FullTextSearchApplication {

	public static void main(String[] args) {
		// Load .env variables into system properties for Spring Boot to use
		Dotenv dotenv = Dotenv.configure().ignoreIfMissing().load();
		dotenv.entries().forEach(entry -> System.setProperty(entry.getKey(), entry.getValue()));

		DatabaseInitializer.ensureDatabaseExists();
		SpringApplication.run(FullTextSearchApplication.class, args);
	}

}
```

:::

- `@EnableScheduling` activates Spring's task scheduling infrastructure so that `@Scheduled` methods are executed.
- `@EnableAsync` enables Spring's async method execution so that `@Async` methods run on the configured thread pool.
- `DatabaseInitializer.ensureDatabaseExists()` runs **before** Spring starts. It connects to the default `postgres` database and creates `typesense_books` if it doesn't exist. This is necessary because HikariCP will fail immediately if the target database is missing.

## Step 15: Run your server

```bash
mvn spring-boot:run
```

Expected startup output:

```plaintext
  .   ____          _            __ _ _
 /\\ / ___'_ __ _ _(_)_ __  __ _ \ \ \ \
( ( )\___ | '_ | '_| | '_ \/ _` | \ \ \ \
 \\/  ___)| |_)| | | | | || (_| |  ) ) ) )
  '  |____| .__|_| |_|_| |_\__, | / / / /
 =========|_|==============|___/=/_/_/_/

 :: Spring Boot ::                (v4.0.5)

Started FullTextSearchApplication in 2.5 seconds (process running for 2.8)
Initializing Typesense collection 'books'...
Collection 'books' not found, creating...
Collection 'books' created successfully
Starting incremental sync since 1970-01-01T00:00:00Z
Incremental sync completed: 0 upserted, 0 failed out of 0 total
Initial sync completed at 2026-04-22T04:00:00.401141868Z
```

## Testing the API

**Create a book** - syncs to Typesense in the background:

```bash
curl -X POST http://localhost:4000/books \
  -H "Content-Type: application/json" \
  -d '{
    "title": "The Go Programming Language",
    "authors": ["Alan Donovan", "Brian Kernighan"],
    "publicationYear": 2015,
    "averageRating": 4.7,
    "imageUrl": "https://example.com/gobook.jpg",
    "ratingsCount": 8500
  }'
```

**Search** - Typesense handles typos automatically:

```bash
curl "http://localhost:4000/search?q=go+programming"
curl "http://localhost:4000/search?q=kernighen"   # typo - still finds Kernighan
```

Both searches should return *The Go Programming Language*. Notice that `kernighen` matches Brian Kernighan even with the typo. In `facet_counts`, look for `authors`. Alan Donovan and Brian Kernighan each have a count of `1` because they co-authored the same book.

If you search immediately after creating the book, you might get zero results while the async write is still in progress. Try the search again once you see `Synced book to Typesense` in the server logs.

**Update the book** using the ID returned by `POST /books`. If the ID was `1`, run the following commands.

```bash
curl -X PUT http://localhost:4000/books/1 \
  -H "Content-Type: application/json" \
  -d '{"ratingsCount": 8501}'

curl "http://localhost:4000/search?q=go+programming"
```

Once the async write finishes, you should still see one match. Look for `"id": "book_1"` and `"ratings_count": 8501` in `results[0].document`.

**Trigger a manual sync** (useful after bulk database changes):

```bash
curl -X POST http://localhost:4000/sync
```

Response:

```json
{
  "message": "Sync completed",
  "newSyncTime": "2026-04-22T06:00:00.757282803Z",
  "syncedAt": "2026-04-22T06:00:00.773473809Z",
  "deletedBooks": 0
}
```

**Check sync worker status:**

```bash
curl http://localhost:4000/sync/status
```

Response:

```json
{
  "lastSyncTime": "2026-04-22T06:00:00.757282803Z",
  "syncWorkerRunning": true
}
```

**Example paginated sync log** (10,000 records, 10 pages of 1,000):

```plaintext
Processing 1000 books through ID 1000
Processing 1000 books through ID 2000
...
Processing 1000 books through ID 10000
Incremental sync completed: 10000 upserted, 0 failed out of 10000 total
```

## How the sync strategies work together

The three sync strategies complement each other:

| Strategy | When | Latency | Use case |
| --- | --- | --- | --- |
| Real-time (`@Async`) | On each CRUD write | Depends on queue and indexing time | Individual creates, updates, deletes |
| Periodic (`@Scheduled`) | 60 seconds after the previous run finishes | Depends on sync duration and retries | Catch-up for any missed real-time syncs |
| Manual (`POST /sync`) | On demand | Depends on volume | After bulk DB imports, after outages |

The periodic sync is the safety net. Even if the real-time async call fails (e.g. Network Issues), the periodic sync picks up changes by comparing `updated_at` for inserts and updates, and `deleted_at` for soft deletes, against `lastSyncTime`.

## Production Considerations

### Restarting the app

The app keeps `lastSyncTime` in memory. With a large catalog, rereading every book on each restart can take a while. To resume where you left off, store the last successful sync time in PostgreSQL. If you recreate the Typesense collection, run a full sync to populate it.

### Running multiple instances

Each Spring Boot instance runs its own `@Scheduled` task. If you run three instances, all three can read and index the same rows. Run the scheduled sync on one worker or use a shared lock. If you expose `POST /sync`, have it acquire the same lock before it starts a sync.

### Handling concurrent writes

Two async updates to the same book can finish out of order. An older version can overwrite a newer one, even with `UPSERT`. If write order matters, you can use a queue that processes updates in order within each partition. Use the book ID as the partition key.

### Restrict CORS origins

```java
registry.addMapping("/**")
        .allowedOrigins("https://yourdomain.com");
```

### Add Spring Security

```xml
<dependency>
    <groupId>org.springframework.boot</groupId>
    <artifactId>spring-boot-starter-security</artifactId>
</dependency>
```

### Use production Typesense

```properties
typesense.host=xxx.typesense.net
typesense.port=443
typesense.protocol=https
typesense.api-key=your-production-key
```

### Run with a production profile

```bash
mvn package
java -jar target/full-text-search-0.0.1-SNAPSHOT.jar --spring.profiles.active=prod
```

## Source Code

The complete source code for this project is available on GitHub:

[https://github.com/typesense/code-samples/tree/master/typesense-springboot-full-text-search](https://github.com/typesense/code-samples/tree/master/typesense-springboot-full-text-search)

## Need Help?

Read our [Help](/help.md) section for information on how to get additional help, or join our [Slack community](https://join.slack.com/t/typesense-community/shared_invite/zt-2fetvh0pw-ft5y2YQlq4l_bPhhqpjXig) to chat with other developers.
