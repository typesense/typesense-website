---
description: "Build a Django REST API backed by PostgreSQL as source of truth, kept in sync with Typesense for fast typo-tolerant search served via a proxy endpoint."
---

# Building a Search API with Django and Typesense

This guide walks you through building a RESTful search API using Django, PostgreSQL, and Typesense. You'll build a backend server that stores data in PostgreSQL as the source of truth, keeps Typesense in sync for fast search, and exposes a clean search API to your frontend clients.

By the end of this guide, you'll have:

- A full CRUD API for a sample books dataset, backed by PostgreSQL
- Automatic database-to-Typesense sync (both real-time and periodic)
- Paginated sync that indexes a page of books at a time
- A background worker thread running alongside your Django application
- A search endpoint that proxies queries through your backend, to Typesense

You can jump to [how we sync books with Typesense](#step-8-implement-paginated-sync-from-postgresql-to-typesense) or [try the API](#testing-the-api). If you're building along, expand each file to copy its complete contents.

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

**PostgreSQL** is the source of truth. All writes go there first. **Typesense** is the search index. When you call `GET /search/`, the API queries Typesense directly.

Let's say you add *The Django Book* using `POST /books/`. Django saves the row, then waits for the Typesense request before returning the book. If indexing fails, the view logs the error and still returns the saved book.

![The API saves a book in PostgreSQL and upserts it in Typesense. The scheduled worker reads changes and removes soft-deleted books from the index.](~@images/search-api/book-sync.svg)

Suppose PostgreSQL assigns the book ID `1`. The corresponding Typesense document has the string ID `"1"`. If you update the rating count while Typesense is down, the next scheduled sync can send the updated book with that same ID. If you delete the book instead, the worker uses `deleted_at` to find the row and remove the document from Typesense.

## Prerequisites

Please ensure you have the following installed:

- Python 3.11+ (3.14 recommended)
- [Docker](https://docs.docker.com/get-docker/) (for running Typesense and PostgreSQL)
- Basic knowledge of Python and Django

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

## Step 2: Initialize your Django project

Create the project and a virtual environment:

```bash
mkdir typesense-django-full-text-search
cd typesense-django-full-text-search
python -m venv .venv
source .venv/bin/activate
```

Create `requirements.txt` in the project root:

::: details View requirements.txt

```text
django==5.2.20
apscheduler==3.11.3
psycopg2-binary==2.9.13
python-dotenv==1.2.4
typesense==2.2.0
```

:::

Then install the dependencies and scaffold the Django project:

```bash
pip install -r requirements.txt

django-admin startproject typesensedjango .
python manage.py startapp books
```

What each dependency does:

- **django** - The web framework for building the REST APIs
- **typesense** - Official Python client for Typesense
- **psycopg2-binary** - PostgreSQL database adapter for Python
- **python-dotenv** - Loads environment variables from a `.env` file
- **apscheduler** - In-process task scheduler to run the background sync thread

## Step 3: Create the project structure

```bash
mkdir -p books/search
touch books/search/__init__.py books/search/client.py books/search/collections.py 
touch books/search/sync.py books/search/worker.py
touch .env
```

Your project should look like this:

```plaintext
typesense-django-full-text-search/
├── books/
│   ├── search/
│   │   ├── __init__.py      # Exports search utilities
│   │   ├── client.py        # Typesense client initialization
│   │   ├── collections.py   # Typesense collection management
│   │   ├── sync.py          # DB → Typesense sync logic and state
│   │   └── worker.py        # Background periodic sync thread
│   ├── apps.py              # Starts the background sync on load
│   ├── models.py            # Django models with soft-delete support
│   ├── urls.py              # App URLs
│   └── views.py             # CRUD & Search API handlers
├── typesensedjango/
│   ├── settings.py          # Django configuration
│   └── urls.py              # Root URLs
├── .env
├── manage.py
└── requirements.txt         # Python dependencies
```

## Step 4: Set up environment configuration

Add this to `.env`:

```bash
PORT=8000

DB_HOST=localhost
DB_USER=postgres
DB_PASSWORD=password
DB_NAME=typesense_books
DB_PORT=5432

TYPESENSE_HOST=localhost
TYPESENSE_PORT=8108
TYPESENSE_PROTOCOL=http
TYPESENSE_API_KEY=xyz

# Django
DJANGO_SECRET_KEY=change-me-in-production
```

Now update the generated `typesensedjango/settings.py` to load `.env`, register the `books` app, configure the database and turn on console logging for the app. At the top of the file, import `os` and `load_dotenv` below the generated `Path` import, and load `.env` right after `BASE_DIR`:

```python
from pathlib import Path
import os
from dotenv import load_dotenv

# Build paths inside the project like this: BASE_DIR / 'subdir'.
BASE_DIR = Path(__file__).resolve().parent.parent

# Load environment variables from .env file
load_dotenv(BASE_DIR / '.env')
```

Replace the generated `SECRET_KEY` line so it reads the key from `.env`:

```python
# SECURITY WARNING: keep the secret key used in production secret!
SECRET_KEY = os.getenv('DJANGO_SECRET_KEY', 'django-insecure-*x$rqyx0w#d1kz*=t@vhn87-%f#bmml=9sc4a8i2pbo6q+!!&f')
```

Add `books` to `INSTALLED_APPS`:

```python
INSTALLED_APPS = [
    'django.contrib.admin',
    'django.contrib.auth',
    'django.contrib.contenttypes',
    'django.contrib.sessions',
    'django.contrib.messages',
    'django.contrib.staticfiles',
    'books',
]
```

Replace the generated `DATABASES` setting with the PostgreSQL configuration:

```python
DATABASES = {
    'default': {
        'ENGINE': 'django.db.backends.postgresql',
        'NAME': os.getenv('DB_NAME', 'typesense_books'),
        'USER': os.getenv('DB_USER', 'postgres'),
        'PASSWORD': os.getenv('DB_PASSWORD', 'password'),
        'HOST': os.getenv('DB_HOST', 'localhost'),
        'PORT': os.getenv('DB_PORT', '5432'),
    }
}
```

And add this at the end of the file:

```python
# Print the books app's log messages to the console
LOGGING = {
    'version': 1,
    'disable_existing_loggers': False,
    'handlers': {
        'console': {'class': 'logging.StreamHandler'},
    },
    'loggers': {
        'books': {'handlers': ['console'], 'level': 'INFO'},
    },
}
```

## Step 5: Initialize the Typesense client

Add this to `books/search/client.py`:

::: details View books/search/client.py

```python
import os
import typesense
from dotenv import load_dotenv

load_dotenv()

typesense_client = typesense.Client({
    'nodes': [{
        'host': os.environ.get('TYPESENSE_HOST', 'localhost'),
        'port': os.environ.get('TYPESENSE_PORT', '8108'),
        'protocol': os.environ.get('TYPESENSE_PROTOCOL', 'http')
    }],
    'api_key': os.environ.get('TYPESENSE_API_KEY', 'xyz'),
    'connection_timeout_seconds': 5
})
```

:::

## Step 6: Define the Book model

Add this to `books/models.py`:

::: details View books/models.py

```python
from django.db import models
from django.utils import timezone

class ActiveBookManager(models.Manager):
    def get_queryset(self):
        return super().get_queryset().filter(deleted_at__isnull=True)

class TolerantJSONField(models.JSONField):
    def from_db_value(self, value, expression, connection):
        if isinstance(value, (list, dict)):
            return value
        return super().from_db_value(value, expression, connection)

class Book(models.Model):
    title = models.CharField(max_length=255)
    authors = TolerantJSONField(default=list)
    publication_year = models.IntegerField(null=True, blank=True)
    average_rating = models.DecimalField(max_digits=3, decimal_places=2, null=True, blank=True)
    image_url = models.CharField(max_length=255, null=True, blank=True)
    ratings_count = models.IntegerField(null=True, blank=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    deleted_at = models.DateTimeField(null=True, blank=True)

    # Use ActiveBookManager by default to hide soft-deleted records
    objects = ActiveBookManager()
    # Provide access to all objects, including soft-deleted ones
    all_objects = models.Manager()

    class Meta:
        db_table = 'books'
        ordering = ['id']

    def delete(self, using=None, keep_parents=False):
        self.deleted_at = timezone.now()
        self.save()

    def __str__(self):
        return self.title
```

:::

Key design choices:

- **`TolerantJSONField`** parses JSON arrays for the `authors` list safely, mapping nicely to Typesense's `string[]` field.
- **`deleted_at` & `ActiveBookManager`** provides a soft delete pattern. Fetching `Book.objects.all()` hides deleted rows, while the incremental sync can still query `Book.all_objects.filter(...)` to remove deleted documents from Typesense.
- **`updated_at`** is automatically stamped by Django. The incremental sync relies on this field to detect changes.

## Step 7: Set up automatic collection creation

### Why use a string array for authors?

Let's say you search for *The Django Book*. Its authors, Adrian Holovaty and Jacob Kaplan-Moss, share a single document. With a string array, you can search for either author and count the book once under each name when you request author facets.

```python
{'name': 'authors', 'type': 'string[]', 'facet': True},
```

Add this to `books/search/collections.py`:

::: details View books/search/collections.py

```python
import logging
from .client import typesense_client

logger = logging.getLogger(__name__)

BOOKS_COLLECTION_NAME = 'books'

books_collection_schema = {
    'name': BOOKS_COLLECTION_NAME,
    'fields': [
        {'name': 'id', 'type': 'string'},
        {'name': 'title', 'type': 'string'},
        {'name': 'authors', 'type': 'string[]', 'facet': True},
        {'name': 'publication_year', 'type': 'int32', 'facet': True, 'optional': True},
        {'name': 'average_rating', 'type': 'float', 'facet': True, 'optional': True},
        {'name': 'image_url', 'type': 'string', 'optional': True},
        {'name': 'ratings_count', 'type': 'int32', 'optional': True},
    ]
}

def initialize_typesense():
    try:
        collections = typesense_client.collections.retrieve()
        collection_exists = any(c['name'] == BOOKS_COLLECTION_NAME for c in collections)

        if not collection_exists:
            logger.info('Creating collection %s...', BOOKS_COLLECTION_NAME)
            typesense_client.collections.create(books_collection_schema)
            logger.info('Collection %s created successfully.', BOOKS_COLLECTION_NAME)
        else:
            logger.info('Collection %s already exists.', BOOKS_COLLECTION_NAME)
    except Exception as e:
        logger.error('Error initializing Typesense collection: %s', e)
```

:::

Fields marked `facet: True` can be used for filtering and aggregation in search results.

## Step 8: Implement paginated sync from PostgreSQL to Typesense

Create `books/search/sync.py` using the complete file below. It implements two sync patterns.

- **Paginated full sync** (`run_full_sync`) reads active books in batches of 1,000 when the Typesense collection is empty or you request a manual sync.
- **Incremental sync** (`run_incremental_sync`) checks `updated_at` for inserts and updates, then checks `deleted_at` for soft deletes.

### Why use an upsert?

The request handler and the background worker can both send *The Django Book* to Typesense. A second `create` with ID `"1"` would fail. An `upsert` creates the document if it's missing or replaces it if it exists. That's why we send the complete book even when only the rating count changes.

```python
typesense_client.collections[BOOKS_COLLECTION_NAME].documents.import_(documents, {'action': 'upsert'})
```

The import endpoint returns a result for each document. The sample logs import exceptions but can still advance the sync time. Before relying on retries in production, check every document result and save the timestamp only after all imports and deletes succeed.

### How do we find deleted books?

`Book.objects` hides soft-deleted books. We use `Book.all_objects` here because we still need their IDs to remove them from Typesense.

```python
deleted_books = Book.all_objects.filter(deleted_at__gt=current_last_sync)
```

::: details View books/search/sync.py

```python
import logging
import datetime
import threading
from django.utils import timezone
from .client import typesense_client
from .collections import BOOKS_COLLECTION_NAME

logger = logging.getLogger(__name__)

# Thread-safe sync state
_sync_lock = threading.Lock()
_last_sync_time = datetime.datetime(1970, 1, 1, tzinfo=datetime.timezone.utc)

BATCH_SIZE = 1000

def get_last_sync_time():
    with _sync_lock:
        return _last_sync_time

def _set_last_sync_time(value):
    global _last_sync_time
    with _sync_lock:
        _last_sync_time = value

def _map_book_to_document(book):
    return {
        'id': str(book.id),
        'title': book.title,
        'authors': book.authors if isinstance(book.authors, list) else [book.authors],
        'publication_year': book.publication_year or 0,
        'average_rating': float(book.average_rating) if book.average_rating else 0.0,
        'image_url': book.image_url or '',
        'ratings_count': book.ratings_count or 0,
    }

def run_full_sync():
    logger.info('Running full sync...')
    from books.models import Book

    last_id = 0
    total_processed = 0

    while True:
        try:
            books = list(Book.objects.filter(id__gt=last_id).order_by('id')[:BATCH_SIZE])
        except Exception as err:
            logger.error('Database error during full sync fetching: %s', err)
            break

        if not books:
            break

        last_id = books[-1].id
        documents = [_map_book_to_document(b) for b in books]

        try:
            typesense_client.collections[BOOKS_COLLECTION_NAME].documents.import_(documents, {'action': 'upsert'})
            total_processed += len(documents)
            logger.info('Full sync: Processed %d books.', total_processed)
        except Exception as err:
            logger.error('Error importing documents during full sync: %s', err)
            break

    _set_last_sync_time(timezone.now())
    logger.info('Full sync completed.')

def run_incremental_sync():
    sync_started_at = timezone.now()
    current_last_sync = get_last_sync_time()

    logger.info('Running incremental sync since %s...', current_last_sync.isoformat())
    from books.models import Book

    # 1. Upsert newly created or updated books — paginated
    last_id = 0
    total_upserted = 0

    while True:
        batch = list(
            Book.objects.filter(updated_at__gt=current_last_sync, id__gt=last_id)
            .order_by('id')[:BATCH_SIZE]
        )
        if not batch:
            break

        last_id = batch[-1].id
        documents = [_map_book_to_document(b) for b in batch]

        try:
            typesense_client.collections[BOOKS_COLLECTION_NAME].documents.import_(documents, {'action': 'upsert'})
            total_upserted += len(documents)
        except Exception as err:
            logger.error('Error upserting documents in incremental sync: %s', err)

    if total_upserted:
        logger.info('Incremental sync: Upserted %d books.', total_upserted)

    # 2. Delete soft-deleted books
    deleted_books = Book.all_objects.filter(deleted_at__gt=current_last_sync)

    if deleted_books.exists():
        for book in deleted_books:
            try:
                typesense_client.collections[BOOKS_COLLECTION_NAME].documents[str(book.id)].delete()
                logger.info('Incremental sync: Deleted book %d from Typesense.', book.id)
            except Exception as err:
                if not (hasattr(err, 'status_code') and err.status_code == 404):
                    logger.error('Error deleting book %d from Typesense: %s', book.id, err)

    _set_last_sync_time(sync_started_at)
    logger.info('Incremental sync completed.')

def determine_and_run_startup_sync():
    from books.models import Book

    try:
        search_stats = typesense_client.collections[BOOKS_COLLECTION_NAME].retrieve()
        doc_count = search_stats.get('num_documents', 0)

        if doc_count == 0:
            run_full_sync()
        else:
            # Set last_sync_time to epoch so incremental sync picks up
            # any records that may have been missed while Typesense was down.
            _set_last_sync_time(datetime.datetime(1970, 1, 1, tzinfo=datetime.timezone.utc))
            run_incremental_sync()
    except Exception as error:
        logger.error('Error during startup sync: %s', error)
```

:::

Sync design highlights:

- **`threading.Lock`** ensures thread-safe reads and updates to `_last_sync_time` when accessed concurrently by background worker threads and API request handlers.
- **Keyset pagination (`BATCH_SIZE = 1000`)** fetches active books in fixed chunks using `id__gt=last_id` for both full and incremental syncs.
- **Startup sync recovery** sets `_last_sync_time` to epoch on boot when Typesense already contains data, which lets the worker retry changes made while the app was offline.

## Step 9: Add the background sync worker

In `books/search/worker.py`, we use APScheduler to run the incremental sync every 60 seconds. If a job is still running, the next one skips that interval.

```python
acquired = _sync_job_lock.acquire(blocking=False)
if not acquired:
    logger.info('Sync already running, skipping this iteration.')
    return
```

You can see the difference in `GET /sync/status/`. Between runs, `syncWorkerRunning` is `true` because the scheduler is running, while `syncJobActive` is `false` because the lock is free.

::: details View books/search/worker.py

```python
import logging
import threading
from apscheduler.schedulers.background import BackgroundScheduler
from .sync import run_incremental_sync

logger = logging.getLogger(__name__)

_sync_job_lock = threading.Lock()
_scheduler = None

def _sync_job():
    acquired = _sync_job_lock.acquire(blocking=False)
    if not acquired:
        logger.info('Sync already running, skipping this iteration.')
        return

    try:
        run_incremental_sync()
    except Exception as error:
        logger.error('Error in background sync worker: %s', error)
    finally:
        _sync_job_lock.release()

def start_background_sync_worker():
    global _scheduler
    if _scheduler is not None:
        return

    logger.info('Starting background periodic sync worker (every 60s)...')
    _scheduler = BackgroundScheduler()
    _scheduler.add_job(_sync_job, 'interval', seconds=60)
    _scheduler.start()

def get_sync_status():
    return {
        'syncWorkerRunning': _scheduler is not None and _scheduler.running,
        'syncJobActive': _sync_job_lock.locked()
    }
```

:::

To wire this up cleanly when Django boots, define the `books/search/__init__.py`:

::: details View books/search/__init__.py

```python
from .client import typesense_client
from .collections import BOOKS_COLLECTION_NAME, initialize_typesense
from .sync import run_full_sync, run_incremental_sync, determine_and_run_startup_sync, get_last_sync_time
from .worker import start_background_sync_worker, get_sync_status
```

:::

Then tie it all together in `books/apps.py`. This runs the initial sync in a thread when Django starts up so you don't block the `manage.py runserver` process:

::: details View books/apps.py

```python
import sys
import logging
from django.apps import AppConfig

logger = logging.getLogger(__name__)

class BooksConfig(AppConfig):
    default_auto_field = 'django.db.models.BigAutoField'
    name = 'books'

    def ready(self):
        # Avoid running during management commands (like migrate, makemigrations)
        if 'manage.py' in sys.argv and 'runserver' not in sys.argv:
            return

        from .search import (
            initialize_typesense,
            determine_and_run_startup_sync,
            start_background_sync_worker
        )
        import threading

        def _startup_sequence():
            try:
                logger.info('Initializing Typesense...')
                initialize_typesense()

                logger.info('Running startup sync...')
                try:
                    determine_and_run_startup_sync()
                except Exception as sync_err:
                    logger.warning('Startup sync skipped (database might not be migrated yet): %s', sync_err)

                start_background_sync_worker()
            except Exception as e:
                logger.error('Failed to start background sync worker: %s', e)

        import os
        if os.environ.get('RUN_MAIN') == 'true' or not sys.argv[0].endswith('manage.py'):
            thread = threading.Thread(target=_startup_sequence, daemon=True)
            thread.start()
```

:::

## Step 10: Build the API Views

### How does the search query work?

We search both the title and the authors. A facet in the collection schema makes counts available. To return counts in `facet_counts`, add `'facet_by': 'authors'` to this search.

```python
search_results = typesense_client.collections[BOOKS_COLLECTION_NAME].documents.search({
    'q': query,
    'query_by': 'title,authors',
})
```

Add the HTTP handlers to `books/views.py`. The views write to PostgreSQL and attempt to update Typesense before returning the HTTP response.

::: details View books/views.py

```python
import json
import logging
from django.http import JsonResponse, HttpResponse
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_http_methods
from .models import Book
from .search import typesense_client, BOOKS_COLLECTION_NAME, run_full_sync, get_sync_status
from .search.sync import _map_book_to_document, get_last_sync_time

logger = logging.getLogger(__name__)

# Allowlist of fields that can be set via API
MUTABLE_FIELDS = {'title', 'authors', 'publication_year', 'average_rating', 'image_url', 'ratings_count'}

def _book_to_response(book):
    return {
        'id': book.id,
        'title': book.title,
        'authors': book.authors,
        'publication_year': book.publication_year,
        'average_rating': book.average_rating,
        'image_url': book.image_url,
        'ratings_count': book.ratings_count,
    }

def sync_book_to_typesense(book):
    try:
        document = _map_book_to_document(book)
        typesense_client.collections[BOOKS_COLLECTION_NAME].documents.upsert(document)
    except Exception as err:
        logger.error('Failed to sync book %d to Typesense: %s', book.id, err)

def delete_book_from_typesense(book_id):
    try:
        typesense_client.collections[BOOKS_COLLECTION_NAME].documents[str(book_id)].delete()
    except Exception as err:
        logger.error('Failed to delete book %d from Typesense: %s', book_id, err)

@csrf_exempt
@require_http_methods(["GET", "POST"])
def books_list_create(request):
    if request.method == 'GET':
        try:
            page = max(int(request.GET.get('page', 1)), 1)
            limit = min(max(int(request.GET.get('limit', 10)), 1), 100)
        except (ValueError, TypeError):
            return JsonResponse({'error': 'page and limit must be integers'}, status=400)

        offset = (page - 1) * limit

        queryset = Book.objects.all().order_by('id')
        total = queryset.count()
        books = list(queryset[offset:offset+limit].values())

        return JsonResponse({
            'total': total,
            'page': page,
            'limit': limit,
            'data': books
        })

    elif request.method == 'POST':
        try:
            data = json.loads(request.body)
            filtered = {k: v for k, v in data.items() if k in MUTABLE_FIELDS}
            book = Book.objects.create(**filtered)
            sync_book_to_typesense(book)
            return JsonResponse(_book_to_response(book), status=201)
        except Exception as e:
            return JsonResponse({'error': str(e)}, status=400)

@csrf_exempt
@require_http_methods(["GET", "PUT", "DELETE"])
def books_detail(request, pk):
    try:
        book = Book.objects.get(pk=pk)
    except Book.DoesNotExist:
        return JsonResponse({'error': 'Book not found'}, status=404)

    if request.method == 'GET':
        return JsonResponse(_book_to_response(book))

    elif request.method == 'PUT':
        try:
            data = json.loads(request.body)
            for key, value in data.items():
                if key in MUTABLE_FIELDS:
                    setattr(book, key, value)
            book.save()
            sync_book_to_typesense(book)
            return JsonResponse(_book_to_response(book))
        except Exception as e:
            return JsonResponse({'error': str(e)}, status=400)

    elif request.method == 'DELETE':
        try:
            book_id = book.id
            book.delete()
            delete_book_from_typesense(book_id)
            return HttpResponse(status=204)
        except Exception as e:
            return JsonResponse({'error': str(e)}, status=500)

@require_http_methods(["GET"])
def search(request):
    query = request.GET.get('q', '')
    try:
        search_results = typesense_client.collections[BOOKS_COLLECTION_NAME].documents.search({
            'q': query,
            'query_by': 'title,authors',
        })
        return JsonResponse({
            'query': query,
            'found': search_results.get('found', 0),
            'results': search_results.get('hits', []),
            'facet_counts': search_results.get('facet_counts', []),
        })
    except Exception as error:
        return JsonResponse({'error': str(error)}, status=500)

@csrf_exempt
@require_http_methods(["POST"])
def manual_sync(request):
    try:
        run_full_sync()
        return JsonResponse({
            'message': 'Sync completed',
            'syncedAt': get_last_sync_time().isoformat()
        })
    except Exception as error:
        return JsonResponse({'error': str(error)}, status=500)

@require_http_methods(["GET"])
def sync_status(request):
    status = get_sync_status()
    return JsonResponse({
        'lastSyncTime': get_last_sync_time().isoformat(),
        'syncWorkerRunning': status['syncWorkerRunning'],
        'syncJobActive': status['syncJobActive']
    })
```

:::

API Implementation Highlights:

- **`@csrf_exempt`** disables Django’s CSRF checks on these views. The sample has no authentication. If you use session cookies, remove the exemption and send the CSRF token with writes.
- **`MUTABLE_FIELDS` allowlist** prevents mass-assignment vulnerabilities by filtering client payloads to allowed attributes only, ignoring internal or system fields like `id`, `created_at`, or `deleted_at`.
- **Real-time sync helpers (`sync_book_to_typesense`, `delete_book_from_typesense`)** attempt to index each change before the view responds. If the Typesense call fails, the view logs the error.
- **`HttpResponse(status=204)`** returns an empty response body on `DELETE` requests in accordance with HTTP spec (RFC 9110).

Map these views in `books/urls.py`:

::: details View books/urls.py

```python
from django.urls import path
from . import views

urlpatterns = [
    path('books/', views.books_list_create, name='books_list_create'),
    path('books/<int:pk>/', views.books_detail, name='books_detail'),
    path('search/', views.search, name='search'),
    path('sync/', views.manual_sync, name='manual_sync'),
    path('sync/status/', views.sync_status, name='sync_status'),
]
```

:::

And in the generated `typesensedjango/urls.py`, replace everything below the docstring with:

```python
from django.contrib import admin
from django.urls import path, include

urlpatterns = [
    path('admin/', admin.site.urls),
    path('', include('books.urls')),
]
```

## Step 11: Run your server

```bash
python manage.py makemigrations
python manage.py migrate
python manage.py runserver 8000
```

Expected startup output:

```plaintext
Starting development server at http://127.0.0.1:8000/
Quit the server with CONTROL-C.
Initializing Typesense...
Creating collection books...
Collection books created successfully.
Running startup sync...
Running full sync...
Full sync completed.
Starting background periodic sync worker (every 60s)...
```

## Testing the API

**Create a book**

```bash
curl -X POST http://localhost:8000/books/ \
  -H "Content-Type: application/json" \
  -d '{
    "title": "The Django Book",
    "authors": ["Adrian Holovaty", "Jacob Kaplan-Moss"],
    "publication_year": 2007,
    "average_rating": 4.5,
    "image_url": "https://example.com/djangobook.jpg",
    "ratings_count": 5500
  }'
```

**Search** - Typesense handles typos automatically:

```bash
curl "http://localhost:8000/search/?q=django+book"
curl "http://localhost:8000/search/?q=holovety"   # typo - still finds Holovaty
```

Both searches should find *The Django Book*. The second query uses `holovety`, which matches *Adrian Holovaty* despite the typo.

**Update the rating count** using the ID returned by `POST /books/`. If the ID was `1`, run the following commands.

```bash
curl -X PUT http://localhost:8000/books/1/ \
  -H "Content-Type: application/json" \
  -d '{"ratings_count": 5501}'

curl "http://localhost:8000/search/?q=django+book"
```

Once indexing finishes, look for `"id": "1"` and `"ratings_count": 5501` in `results[0].document`. You should still see just one match for the book.

**Trigger a manual sync** (useful after bulk database changes):

```bash
curl -X POST http://localhost:8000/sync/
```

Response:

```json
{
  "message": "Sync completed",
  "syncedAt": "2026-07-20T11:30:39.624854+00:00"
}
```

**Check sync worker status:**

```bash
curl http://localhost:8000/sync/status/
```

Response:

```json
{
  "lastSyncTime": "2026-07-20T11:30:39.624854+00:00",
  "syncWorkerRunning": true,
  "syncJobActive": false
}
```

## How the sync strategies work together

The three sync strategies complement each other:

| Strategy | When | Latency | Use case |
| --- | --- | --- | --- |
| Real-time (view handler) | On each CRUD write | Depends on indexing time | Individual creates, updates, deletes |
| Periodic (worker) | Every 60 seconds | Depends on sync duration and retries | Catch-up for any missed real-time syncs |
| Manual (`POST /sync/`) | On demand | Depends on volume | After bulk DB imports, after outages |

If the initial write to Typesense fails, the periodic sync can pick up the change on its next run. Check the worker logs for import errors, especially after an outage.

## Production Considerations

### Recovering from an interrupted sync

`POST /sync/` rereads active books. It skips soft-deleted rows, and a failed batch can still advance the timestamp. For a full rebuild, load active rows into a fresh collection and check the import results before switching searches to it.

### Handling concurrent writes

`threading.Lock` protects the timestamp within a process. It doesn't serialize a manual sync and a scheduled run. Run them through the same worker and record the start time of the last successful run in PostgreSQL.

### Restrict CORS origins

Use `django-cors-headers` to restrict allowed origins instead of allowing `*`:

```python
CORS_ALLOWED_ORIGINS = [
    "https://yourdomain.com",
]
```

### Add authentication

Protect your CRUD endpoints using Django REST Framework permissions or basic Django auth:

```python
from django.contrib.auth.decorators import login_required
```

### Use production Typesense

Update your `.env` for production:

```bash
TYPESENSE_HOST=xxx.typesense.net
TYPESENSE_PORT=443
TYPESENSE_PROTOCOL=https
TYPESENSE_API_KEY=your-production-key
```

### Run Django in production mode

```python
DEBUG = False
ALLOWED_HOSTS = ['yourdomain.com']
```

### Background Task Queue (Celery / Huey)

The in-process `apscheduler` shown in this guide is great for a single-server deployment. However, if you deploy Django in a multi-process WSGI environment (like `gunicorn -w 4`), every worker process will spawn its own background thread! To prevent race conditions and redundant syncs in large-scale production environments, replace `apscheduler` with a dedicated task queue like [**Celery**](https://docs.celeryq.dev/en/stable/), [**Django-Q**](https://django-q.readthedocs.io/en/latest/), or [**Huey**](https://huey.readthedocs.io/en/latest/) to ensure the periodic sync job runs exactly once on a dedicated worker machine.

## Source Code

The complete source code for this project is available on GitHub:

[https://github.com/typesense/code-samples/tree/master/typesense-django-full-text-search](https://github.com/typesense/code-samples/tree/master/typesense-django-full-text-search)

## Need Help?

Read our [Help](/help.md) section for information on how to get additional help, or join our [Slack community](https://join.slack.com/t/typesense-community/shared_invite/zt-2fetvh0pw-ft5y2YQlq4l_bPhhqpjXig) to chat with other developers.
