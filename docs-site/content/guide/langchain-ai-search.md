---
description: "Build a conversational movie search application with Python, Chainlit, LangChain, Typesense vector search, and movie recommendations."
---

# Building an AI-Powered Movie Search Engine with LangChain and Typesense

This guide walks you through building an intelligent conversational search application using **Python**, **Chainlit**, **LangChain**, and **Typesense**. You will build a chatbot that understands natural language queries, performs vector search against a movie dataset, and recommends movies.

By the end of this guide, you'll have:

- A chatbot interface built with Chainlit
- Data seeding to generate and store embeddings
- Vector Embeddings generated via OpenAI and stored in Typesense
- A sophisticated Query Parser powered by an LLM to extract search parameters
- Movie recommendations with streaming availability

You can jump to [how the app chooses between title and vector search](#step-8-build-the-chainlit-ui) or [try both searches](#try-both-searches). If you're building along, expand each file to copy its complete contents.

## What is Typesense?

Typesense is a lightning-fast, typo-tolerant search engine that makes it easy to add powerful search to your applications. It's designed to be simple to set up and blazing fast to use.

Why developers choose Typesense:

- **Blazing fast** - Search results appear in milliseconds, even across millions of documents.
- **Typo-tolerant** - Automatically corrects spelling mistakes so users find what they need.
- **Feature-Rich** - Full-text search, Synonyms, Semantic Search, Hybrid Search, Conversational Search (RAG), Geo Search, and much more wrapped in a single binary.
- **Simple setup** - Get started in minutes with Docker, no complex configuration needed.

## Architecture Overview

Before writing code, let's understand how the pieces fit together:

![Architecture Overview](~@images/langchain-ai-search/ai-search-architecture.svg)

**Chainlit** serves as our interactive frontend. **OpenAI** provides the intelligence to parse natural queries and generate embeddings. **Typesense** acts as our vector database and search engine, and the **Movie of the Night API** provides the real-time streaming availability and poster images.

## Prerequisites

Please ensure you have the following installed:

- [Python 3.11 to 3.13](https://www.python.org/downloads/) (Chainlit 2.12.0 doesn't support Python 3.14 or later)
- [Docker](https://docs.docker.com/get-docker/) (for running Typesense)
- An [OpenAI API Key](https://platform.openai.com/)
- A [Movie of the Night API Key](https://developers.movieofthenight.com/)
- TMDB 5000 movies dataset from [Kaggle](https://www.kaggle.com/datasets/tmdb/tmdb-movie-metadata)

## Step 1: Start Typesense

Run Typesense locally using Docker:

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
```

  </template>
</Tabs>

:::tip
You can also set up a managed Typesense cluster on [Typesense Cloud](https://cloud.typesense.org) for a fully managed experience with high availability and globally distributed search nodes.
:::

## Step 2: Initialize your Python project

Create the project and a virtual environment:

```bash
mkdir typesense-langchain-ai-search
cd typesense-langchain-ai-search
python3 -m venv .venv
source .venv/bin/activate
```

Add the following to `requirements.txt` in the project root:

::: details View requirements.txt

```text
chainlit==2.12.0
langchain==1.7.0
langchain-openai==1.8.11
typesense==2.2.0
python-dotenv==1.2.4
requests==2.34.2
pandas==3.1.2
numpy==2.4.6
fastapi==0.168.3
uvicorn==0.58.0
```

:::

Then install the dependencies:

```bash
pip install -r requirements.txt
```

What each dependency does:

- [**chainlit**](https://chainlit.io/) - Fast framework for building Chat UIs
- [**langchain**](https://www.langchain.com/) - Framework for building LLM applications
- **langchain-openai** - Integration for OpenAI models and embeddings
- [**typesense**](https://pypi.org/project/typesense/) - Official Python client for Typesense
- [**python-dotenv**](https://pypi.org/project/python-dotenv/) - Loads environment variables from a `.env` file
- [**requests**](https://pypi.org/project/requests/) - HTTP library for making API calls to external services
- [**pandas**](https://pypi.org/project/pandas/) - Loads and cleans the movie dataset in `seed.py`
- [**NumPy**](https://numpy.org/) - Converts the embeddings into arrays in `app/core/models.py`
- **FastAPI** and **Uvicorn** - Serve the Chainlit app

## Step 3: Create the project structure

```bash
mkdir -p app/core app/logic app/services
touch .env seed.py
touch app/main.py
touch app/core/env.py app/core/models.py app/core/typesense.py
touch app/logic/query_parser.py
touch app/services/motn.py
echo "# Marks app directory as package" > app/__init__.py
echo "# Marks app/core directory as package" > app/core/__init__.py
echo "# Marks app/logic directory as package" > app/logic/__init__.py
echo "# Marks app/services directory as package" > app/services/__init__.py
```

Your project should look like this:

```plaintext
typesense-langchain-ai-search/
├── .env                       # Environment credentials
├── seed.py                    # Script to fetch seed data and index to Typesense
├── app/
│   ├── main.py                # Chainlit UI entrypoint
│   ├── core/                  # Configuration and connections
│   │   ├── env.py
│   │   ├── models.py
│   │   └── typesense.py
│   ├── logic/                 # Domain-specific logic
│   │   └── query_parser.py
│   └── services/
│       └── motn.py            # External API integration for streaming info
```

## Step 4: Set up environment configuration

Add your API keys to `.env`:

```bash
# OpenAI Configuration
OPENAI_API_KEY=your_openai_api_key_here
LLM_MODEL=gpt-4o-mini
LLM_BASE_URL=https://api.openai.com/v1

# Movie of the Night Configuration
MOTN_API_KEY=your_motn_api_key_here

# Typesense Configuration
TYPESENSE_HOST=localhost
TYPESENSE_PORT=8108
TYPESENSE_API_KEY=xyz
```

Create a helper function in `app/core/env.py` to securely read these. It loads `.env` from the directory you run the app in, falls back to the project root, and lets values in `.env` override variables already set in your shell:

::: details View app/core/env.py

```python
import os
from dotenv import load_dotenv

# Locate and load the .env file once globally
dotenv_path = os.path.join(os.getcwd(), ".env")
if not os.path.exists(dotenv_path):
    # Go up 3 levels from app/core/env.py to reach root
    dotenv_path = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))), ".env")
load_dotenv(dotenv_path=dotenv_path, override=True)

def get_env(key: str, default: any = None) -> any:
    """Retrieves the value of an environment variable, returning a default if not found."""
    return os.getenv(key, default)
```

:::

## Step 5: Core Connections

Next, we establish connections to Typesense and OpenAI.

### Typesense Client (`app/core/typesense.py`)

::: details View app/core/typesense.py

```python
import typesense
from app.core.env import get_env

# Typesense Connection Details
TYPESENSE_HOST = get_env("TYPESENSE_HOST", "localhost")
TYPESENSE_PORT = get_env("TYPESENSE_PORT", "8108")
TYPESENSE_API_KEY = get_env("TYPESENSE_API_KEY", get_env("PUBLIC_TYPESENSE_API_KEY", "xyz"))

# Initialize Typesense Client
client = typesense.Client({
    'nodes': [{
        'host': TYPESENSE_HOST,
        'port': TYPESENSE_PORT,
        'protocol': 'http'
    }],
    'api_key': TYPESENSE_API_KEY,
    'connection_timeout_seconds': 120
})
```

:::

The Typesense Python client automatically handles complex resilience patterns under the hood. Even with this simple configuration, it manages **connection pooling**, **round-robin load balancing** across multiple nodes, and **automatic retries** with backoff if a node goes down, ensuring high availability without requiring any custom wrapper code.

### LLM & Embeddings (`app/core/models.py`)

::: details View app/core/models.py

```python
import numpy as np
from app.core.env import get_env

# Configure OpenAI Settings
LLM_BASE_URL = get_env("LLM_BASE_URL", "https://api.openai.com/v1")
LLM_MODEL = get_env("LLM_MODEL", "gpt-4o-mini")
LLM_API_KEY = get_env("OPENAI_API_KEY")
EMBEDDING_DIM = 1536

class OpenAIEmbeddingAdapter:
    def __init__(self, api_key: str, base_url: str):
        from langchain_openai import OpenAIEmbeddings
        self._embeddings = OpenAIEmbeddings(
            model="text-embedding-3-small",
            openai_api_key=api_key,
            openai_api_base=base_url
        )

    def encode(self, text: str | list[str], *args, **kwargs):
        if isinstance(text, str):
            res = self._embeddings.embed_query(text)
            return np.array(res)
        elif isinstance(text, list):
            res = self._embeddings.embed_documents(text)
            return np.array(res)
        else:
            raise TypeError("Expected string or list of strings")

model = OpenAIEmbeddingAdapter(api_key=LLM_API_KEY, base_url=LLM_BASE_URL)
```

:::
gpt-4o-mini was used for this example because it provides the best balance of speed, cost and quality for a real-time chat UI.

## Step 6: Data Ingestion (Seeding)

To make our search engine useful, we need data. We'll write a `seed.py` script that loads movie data, generates vector embeddings for their titles, overviews, genres, cast and directors, and upserts them into Typesense. Create a folder named `data/` at the root of the project and place both `tmdb_5000_movies.csv` and `tmdb_5000_credits.csv` inside it.

### What goes into a movie document?

Let's say you're looking for action movies about a lone hero. We want to find movies with a similar plot even if the words *lone hero* never appear in the overview. We also want to rule out movies outside the Action genre.

We store both the genre names and a vector representation of the movie in the same Typesense document. Here are those two fields from the collection schema.

```python
{'name': 'genres', 'type': 'string[]', 'facet': True, 'optional': True},
{'name': 'embedding', 'type': 'float[]', 'num_dim': EMBEDDING_DIM}
```

The `genres` array lets us filter on a specific genre. The `embedding` field holds the 1,536 numbers that `text-embedding-3-small` returns for each movie. We use the same model to embed the search query so we can compare it with the movies.

### How do we index the movies?

We use the TMDB movie ID as the Typesense document ID. If you retry a batch with `upsert`, Typesense replaces documents with the same ID and creates any that are missing.

```python
client.collections['movies'].documents.import_(batch_docs, {'action': 'upsert'})
```

:::warning Before you run the seed script
`seed.py` deletes and recreates the `movies` collection. Use a development cluster where you can safely replace that collection. Running the script again also makes another set of billable OpenAI embedding requests.
:::

Add the complete script to `seed.py`.

::: details View seed.py

```python
import os
import json
import pandas as pd
from app.core.typesense import client
from app.core.models import model, EMBEDDING_DIM

def parse_genres(x):
    try:
        if pd.isna(x) or not x:
            return []
        data = json.loads(x)
        return [item['name'] for item in data]
    except Exception:
        return []

def parse_cast(x):
    try:
        if pd.isna(x) or not x:
            return []
        data = json.loads(x)
        # Limit to top 3 cast members to save memory
        return [item['name'] for item in data[:3]]
    except Exception:
        return []

def parse_director(x):
    try:
        if pd.isna(x) or not x:
            return ""
        data = json.loads(x)
        for item in data:
            if item.get('job') == 'Director':
                return item.get('name', '')
        return ""
    except Exception:
        return ""

def parse_year(x):
    try:
        if pd.isna(x) or not x:
            return None
        parts = str(x).split('-')
        if len(parts) > 0 and parts[0].isdigit():
            return int(parts[0])
        return None
    except Exception:
        return None

def main():
    # 1. Load the Datasets
    print("Loading TMDB CSV files...")
    movies_path = "data/tmdb_5000_movies.csv"
    credits_path = "data/tmdb_5000_credits.csv"

    if not os.path.exists(movies_path) or not os.path.exists(credits_path):
        print("Error: CSV files not found in data/ folder!")
        return

    movies_df = pd.read_csv(movies_path)
    credits_df = pd.read_csv(credits_path)

    # Keep only the essential columns before merging to minimize RAM usage
    movies_df = movies_df[['id', 'title', 'overview', 'genres', 'release_date']]
    credits_df = credits_df[['movie_id', 'cast', 'crew']]

    # Merge on movie ID
    print("Merging datasets...")
    df = pd.merge(movies_df, credits_df, left_on='id', right_on='movie_id')

    # Process and clean fields
    print("Processing and cleaning movie metadata...")
    df['genres'] = df['genres'].apply(parse_genres)
    df['cast'] = df['cast'].apply(parse_cast)
    df['director'] = df['crew'].apply(parse_director)
    df['release_year'] = df['release_date'].apply(parse_year)

    # Fill missing values
    df['overview'] = df['overview'].fillna("")
    df['title'] = df['title'].fillna("")

    # Drop columns no longer needed
    df = df.drop(columns=['release_date', 'movie_id', 'crew'])

    # 2. Create or Recreate Typesense Collection
    print("Setting up Typesense collection schema...")
    schema = {
        'name': 'movies',
        'fields': [
            {'name': 'id', 'type': 'string'},
            {'name': 'title', 'type': 'string'},
            {'name': 'overview', 'type': 'string', 'optional': True},
            {'name': 'genres', 'type': 'string[]', 'facet': True, 'optional': True},
            {'name': 'release_year', 'type': 'int32', 'facet': True, 'sort': True, 'optional': True},
            {'name': 'cast', 'type': 'string[]', 'facet': True, 'optional': True},
            {'name': 'director', 'type': 'string', 'facet': True, 'optional': True},
            {'name': 'embedding', 'type': 'float[]', 'num_dim': EMBEDDING_DIM}
        ]
    }

    try:
        client.collections['movies'].delete()
        print("Deleted existing 'movies' collection.")
    except Exception:
        pass

    client.collections.create(schema)
    print("Created 'movies' collection.")

    # 4. Generate Embeddings and Seed Data
    print("Generating embeddings and seeding collection...")
    documents = []
    total_movies = len(df)

    for i, row in df.iterrows():
        # Build text string to represent the movie semantically
        genres_str = ", ".join(row['genres']) if row['genres'] else ""
        cast_str = ", ".join(row['cast']) if row['cast'] else ""

        texts = []
        texts.append(f"Title: {row['title']}")
        if row['overview']:
            texts.append(f"Overview: {row['overview']}")
        if genres_str:
            texts.append(f"Genres: {genres_str}")
        if cast_str:
            texts.append(f"Cast: {cast_str}")
        if row['director']:
            texts.append(f"Director: {row['director']}")

        doc_text = ". ".join(texts) + "."

        # Prepare Typesense document
        doc = {
            'id': str(row['id']),
            'title': str(row['title']),
            'overview': str(row['overview']),
            'genres': list(row['genres']),
            'cast': list(row['cast']),
            'director': str(row['director'])
        }

        if row['release_year'] is not None and not pd.isna(row['release_year']):
            doc['release_year'] = int(row['release_year'])

        # We store the text to encode along with doc to batch encode them
        documents.append((doc, doc_text))

    # Batch encode and insert
    batch_size = 100
    for idx in range(0, len(documents), batch_size):
        batch = documents[idx:idx + batch_size]
        batch_docs = [item[0] for item in batch]
        batch_texts = [item[1] for item in batch]

        # Encode the texts
        embeddings = model.encode(batch_texts, normalize_embeddings=True)

        # Add embeddings to documents
        for doc, emb in zip(batch_docs, embeddings):
            doc['embedding'] = emb.tolist()

        # Import to Typesense
        try:
            client.collections['movies'].documents.import_(batch_docs, {'action': 'upsert'})
            print(f"Seeded {min(idx + batch_size, total_movies)} / {total_movies} movies...")
        except Exception as e:
            print(f"Error seeding batch starting at index {idx}: {e}")

    print("Data ingestion complete!")

if __name__ == "__main__":
    main()
```

:::

Run the seed script:
```bash
python seed.py
```
We chose the [TMDB 5000 Movie Dataset](https://www.kaggle.com/datasets/tmdb/tmdb-movie-metadata) from Kaggle for this project, but production systems can easily have tens of millions of records and Typesense will still query them with sub-50ms latency.

:::warning A Note on Embeddings at Scale
When seeding large datasets (e.g., millions of records), be extremely mindful of your OpenAI API usage. Generating embeddings for massive datasets can quickly consume your API rate limits and lead to unexpectedly high billing costs. For production scale, consider batching your requests carefully, or use open-source embedding models (like `SentenceTransformers`) which Typesense can run locally via its built-in ML embedding generation.
:::

### Real-Time Streaming Availability (`app/services/motn.py`)

While our initial seed data contains static details like overviews and cast members, we want to fetch the latest, live streaming availability and posters when a user searches for a movie.

::: details View app/services/motn.py

```python
import time
import requests
from app.core.env import get_env
from urllib3.util import Retry
from requests.adapters import HTTPAdapter

from langchain_core.tools import tool

def _make_motn_session() -> requests.Session:
    """Creates a fresh Movie of the Night session with retry strategy"""
    session = requests.Session()
    session.headers.update({
        "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
        "accept": "application/json"
    })
    retry_strategy = Retry(
        total=3,
        backoff_factor=1.0,
        status_forcelist=[429, 500, 502, 503, 504],
        allowed_methods=["GET"],
        raise_on_status=False
    )
    adapter = HTTPAdapter(max_retries=retry_strategy)
    session.mount("https://", adapter)
    session.mount("http://", adapter)
    return session

def _motn_get(url: str, headers: dict, max_retries: int = 3) -> requests.Response | None:
    """
    GET with manual retry for ConnectionResetError.
    Creates a fresh session per retry instead of reusing a potentially
    stale pooled connection.
    """
    for attempt in range(max_retries):
        session = _make_motn_session()
        try:
            resp = session.get(url, headers=headers, timeout=8)
            return resp
        except (ConnectionError, requests.exceptions.ConnectionError) as e:
            if attempt < max_retries - 1:
                wait = 1.0 * (attempt + 1)
                print(f"[MOTN] Connection reset on attempt {attempt + 1}, retrying in {wait}s...")
                time.sleep(wait)
            else:
                print(f"[MOTN] All {max_retries} attempts failed for {url}: {e}")
                return None
        finally:
            session.close()
    return None

@tool
def fetch_motn_info(movie_id: str) -> dict:
    """Fetches watch providers (streaming/rent/buy) and poster paths from the Movie of the Night API using the movie's TMDB ID."""
    motn_key = get_env("MOTN_API_KEY")
    info = {
        "poster_url": None,
        "watch_providers": {
            "streaming": [],
            "rent": [],
            "buy": []
        }
    }

    print(f"[MOTN] Fetching info for movie_id={movie_id}")

    if not motn_key or motn_key == "1234":
        return info

    headers = {
        "X-API-Key": motn_key
    }

    try:
        url = f"https://api.movieofthenight.com/v4/shows/movie/{movie_id}"
        resp = _motn_get(url, headers)
        if resp and resp.status_code == 200:
            data = resp.json()

            # Fetch poster
            image_set = data.get("imageSet", {})
            vertical_poster = image_set.get("verticalPoster", {})
            info["poster_url"] = vertical_poster.get("w480") or vertical_poster.get("w360") or vertical_poster.get("original")

            # Fetch watch providers for US
            streaming_options = data.get("streamingOptions", {})
            us_providers = streaming_options.get("us", [])

            for provider in us_providers:
                service_name = provider.get("service", {}).get("name", "")
                stream_type = provider.get("type", "")

                if stream_type == "subscription":
                    info["watch_providers"]["streaming"].append(service_name)
                elif stream_type == "rent":
                    info["watch_providers"]["rent"].append(service_name)
                elif stream_type == "buy":
                    info["watch_providers"]["buy"].append(service_name)

            # Deduplicate provider lists
            for k in info["watch_providers"]:
                info["watch_providers"][k] = list(set(info["watch_providers"][k]))

    except Exception as e:
        print(f"[WARNING] Failed to fetch MOTN info for movie {movie_id}: {e}")

    return info
```

:::

We define this API client as a LangChain `@tool`. The `@tool` decorator transforms a standard Python function into a structured tool that LangChain agents or chains can automatically inspect, understand (via its schema and docstring), and execute as part of an agentic workflow. Here, it queries the Movie of the Night API using the TMDB movie ID to parse subscription, rent, and buy options for the US market.

## Step 7: Domain Logic (Query Parsing & Recommendation)

### The LLM Query Parser (`app/logic/query_parser.py`)

When a user asks: *"Show me action movies like Die Hard with a lone hero fighting terrorists"*, we need to extract:
- `semantic_query`: something like "lone hero fighting terrorists" (for vector/semantic matching)
- `filters`: the genre `Action`, plus `Die Hard` in `exclude_titles`, so the movie the user compared against doesn't come back as a recommendation. `build_filter_string` turns these into `genres:=["Action"] && title:!="Die Hard"`.

The parser only extracts cast, directors, genres, a single release year and titles to exclude, which map to the `cast`, `director`, `genres`, `release_year` and `title` fields in our schema.

Here's how we turn the parsed fields into a Typesense filter in `app/main.py`.

```python
filters = parsed.get("filters", {})
filter_by = build_filter_string(filters, user_query)
```

The filter determines which movies can appear. The vector search ranks those movies by how closely they match *lone hero fighting terrorists*. We don't need to ask the model to write Typesense query syntax.

Add the parser to `app/logic/query_parser.py`.

::: details View app/logic/query_parser.py

```python
import json
from langchain_openai import ChatOpenAI
from langchain_core.prompts import ChatPromptTemplate
from langchain_core.output_parsers import StrOutputParser

from app.core.models import LLM_MODEL, LLM_BASE_URL, LLM_API_KEY

from pydantic import BaseModel, Field
from typing import List, Optional, Literal

from langchain_core.output_parsers import PydanticOutputParser

class QueryFilters(BaseModel):
    cast: Optional[List[str]] = Field(
        default=None,
        description="List of specific actor or actress names mentioned in the query."
    )
    cast_operator: Literal["AND", "OR"] = Field(
        default="AND",
        description="Logical relationship between cast members: 'AND' if all/both must match, 'OR' if any/either can match."
    )
    director: Optional[List[str]] = Field(
        default=None,
        description="List of specific director names mentioned."
    )
    director_operator: Literal["AND", "OR"] = Field(
        default="AND",
        description="Logical relation for directors."
    )
    genre: Optional[List[str]] = Field(
        default=None,
        description="List of specific genres mentioned. MUST be mapped strictly to allowed database categories: 'Drama', 'Comedy', 'Thriller', 'Action', 'Romance', 'Adventure', 'Crime', 'Science Fiction', 'Horror', 'Family', 'Fantasy', 'Mystery', 'Animation', 'History', 'Music', 'War', 'Documentary', 'Western', 'Foreign', 'TV Movie'. (e.g., map 'Animated' to 'Animation', and 'Sci-Fi' to 'Science Fiction')."
    )
    genre_operator: Literal["AND", "OR"] = Field(
        default="AND",
        description="Logical relation for genres."
    )
    year: Optional[str] = Field(
        default=None,
        description="Specific release year mentioned."
    )
    exclude_titles: Optional[List[str]] = Field(
        default=None,
        description="List of specific movie titles to exclude, or reference movies (e.g. 'movies like Interstellar' -> ['Interstellar'])."
    )

class MovieSearchQuery(BaseModel):
    filters: QueryFilters = Field(
        description="Extracted hard filter constraints."
    )
    semantic_query: Optional[str] = Field(
        default=None,
        description="Thematic description, plot elements, mood, tone. Do NOT include cast names, director names, or genres here."
    )


# Mapping of common variations of genres to the exact database values
GENRE_MAP = {
    "animated": "Animation",
    "animation": "Animation",
    "anime": "Animation",
    "sci-fi": "Science Fiction",
    "scifi": "Science Fiction",
    "science fiction": "Science Fiction",
    "science-fiction": "Science Fiction",
    "sci fi": "Science Fiction",
    "tv movie": "TV Movie",
    "tv-movie": "TV Movie",
    "tvmovie": "TV Movie",
    "romantic": "Romance",
    "romance": "Romance",
    "drama": "Drama",
    "comedy": "Comedy",
    "thriller": "Thriller",
    "action": "Action",
    "adventure": "Adventure",
    "crime": "Crime",
    "horror": "Horror",
    "family": "Family",
    "fantasy": "Fantasy",
    "mystery": "Mystery",
    "history": "History",
    "music": "Music",
    "war": "War",
    "documentary": "Documentary",
    "western": "Western",
    "foreign": "Foreign"
}


def parse_query(user_query: str) -> dict:
    """
    Uses LangChain and PydanticOutputParser to parse the user's query into concrete filters
    and semantic search themes.
    """
    try:
        llm = ChatOpenAI(
            model=LLM_MODEL,
            temperature=0.0,
            openai_api_key=LLM_API_KEY,
            base_url=LLM_BASE_URL
        )

        pydantic_parser = PydanticOutputParser(pydantic_object=MovieSearchQuery)

        prompt = ChatPromptTemplate.from_messages([
            ("system", "You are a movie search query parser. Extract hard filters and semantic search themes.\n"
                       "Your output must conform to the JSON schema instructions below:\n"
                       "{format_instructions}\n"
                       "Do not include actor names, director names, or genres in the semantic query.\n"
                       "If the user asks for movies 'like' or 'similar to' a specific movie, add that movie to exclude_titles.\n"
                       "Do not infer or guess values; only extract what is explicitly mentioned.\n"
                       "IMPORTANT: Allowed genres are: 'Drama', 'Comedy', 'Thriller', 'Action', 'Romance', "
                       "'Adventure', 'Crime', 'Science Fiction', 'Horror', 'Family', 'Fantasy', 'Mystery', "
                       "'Animation', 'History', 'Music', 'War', 'Documentary', 'Western', 'Foreign', 'TV Movie'. "
                       "You must normalize extracted genres to match these database names exactly. "
                       "For example, map 'Animated' to 'Animation', 'Sci-fi' to 'Science Fiction', and 'Romance' to 'Romance'.\n"
                       "Return ONLY the raw JSON output matching the schema with no extra text."),
            ("user", "Query: {query}")
        ])

        chain = prompt | llm | StrOutputParser()
        result = chain.invoke({
            "query": user_query,
            "format_instructions": pydantic_parser.get_format_instructions()
        })

        # Strip markdown fences if LLM adds them despite instructions
        cleaned = result.strip().removeprefix("```json").removeprefix("```").removesuffix("```").strip()
        parsed_obj = pydantic_parser.parse(cleaned)
        parsed = parsed_obj.model_dump()
        print(f"[Query Parser] Structured: '{user_query}' → {parsed}")
        return parsed

    except Exception as e:
        print(f"[WARNING] Structured query parsing failed: {e}. Falling back to raw query.")
        return {
            "filters": {},
            "semantic_query": user_query
        }


def build_filter_string(filters: dict, user_query: str = "") -> str | None:
    """
    Converts extracted filter dict into a Typesense filter_by string.

    Example output:
        'cast:=["Will Smith"] && cast:=["Tommy Lee Jones"] && genres:=["Action"]'

    Returns None if no filters are present.
    """
    conditions = []
    q_lower = user_query.lower()

    # Handle cast
    cast = filters.get("cast")
    cast_operator = filters.get("cast_operator", "AND")
    if cast:
        if isinstance(cast, str):
            cast_list = [c.strip() for c in cast.split(",") if c.strip() and c.strip().lower() != "null"]
        elif isinstance(cast, list):
            cast_list = [c for c in cast if c and str(c).lower() != "null"]
        else:
            cast_list = []

        if cast_list:
            if cast_operator == "OR" or " or " in q_lower:
                quoted_actors = ", ".join(f'"{actor}"' for actor in cast_list)
                conditions.append(f'cast:=[{quoted_actors}]')
            else:
                for actor in cast_list:
                    conditions.append(f'cast:=["{actor}"]')

    # Handle director
    director = filters.get("director")
    director_operator = filters.get("director_operator", "AND")
    if director:
        if isinstance(director, str):
            director_list = [d.strip() for d in director.split(",") if d.strip() and d.strip().lower() != "null"]
        elif isinstance(director, list):
            director_list = [d for d in director if d and str(d).lower() != "null"]
        else:
            director_list = []

        if director_list:
            if director_operator == "OR" or " or " in q_lower:
                quoted_dirs = ", ".join(f'"{dir_name}"' for dir_name in director_list)
                conditions.append(f'director:=[{quoted_dirs}]')
            else:
                for dir_name in director_list:
                    conditions.append(f'director:="{dir_name}"')

    # Handle genre
    genre = filters.get("genre")
    genre_operator = filters.get("genre_operator", "AND")
    if genre:
        if isinstance(genre, str):
            genre_list = [g.strip() for g in genre.split(",") if g.strip() and g.strip().lower() != "null"]
        elif isinstance(genre, list):
            genre_list = [g for g in genre if g and str(g).lower() != "null"]
        else:
            genre_list = []

        if genre_list:
            normalized_genres = []
            for g in genre_list:
                norm = GENRE_MAP.get(g.strip().lower(), g.strip())
                # Capitalize nicely if not found in mapping dictionary
                if norm not in GENRE_MAP.values():
                    norm = norm.title()
                normalized_genres.append(norm)

            if genre_operator == "OR" or " or " in q_lower:
                quoted_genres = ", ".join(f'"{g_name}"' for g_name in normalized_genres)
                conditions.append(f'genres:=[{quoted_genres}]')
            else:
                for g_name in normalized_genres:
                    conditions.append(f'genres:=["{g_name}"]')

    # Handle year
    year = filters.get("year")
    if year and str(year).lower() != "null":
        try:
            conditions.append(f'release_year:={int(year)}')
        except ValueError:
            pass  # Ignore malformed year

    # Handle exclude_titles
    exclude_titles = filters.get("exclude_titles")
    if exclude_titles:
        if isinstance(exclude_titles, str):
            exclude_list = [t.strip() for t in exclude_titles.split(",") if t.strip() and t.strip().lower() != "null"]
        elif isinstance(exclude_titles, list):
            exclude_list = [t for t in exclude_titles if t and str(t).lower() != "null"]
        else:
            exclude_list = []

        for t_name in exclude_list:
            conditions.append(f'title:!="{t_name}"')

    result = " && ".join(conditions) if conditions else None
    print(f"[Filter Builder] filter_by → {result}")
    return result
```

:::

Pydantic validates the structure of the model's response. If parsing fails, the app falls back to embedding the original query without filters. You can inspect the extracted filters in Chainlit's **Parsing query** step.

### The Recommendation Engine (`app/logic/recommendation.py`)

The app displays the matching movies directly. If you want the LLM to explain why they match, the sample includes an optional [recommendation helper](https://github.com/typesense/code-samples/blob/master/typesense-langchain-ai-search/app/logic/recommendation.py).

## Step 8: Build the Chainlit UI

When you enter a movie title like *The Rock*, we first check for an exact title match in Typesense. If we find one, we skip the LLM and embedding calls. Otherwise, we parse the query and run a vector search with any filters the parser extracted.

![An exact title match skips OpenAI. Other queries use filters and vector search in Typesense. Both paths fetch streaming availability.](~@images/langchain-ai-search/query-paths.svg)

### Why check the title first?

*The Rock* could be a movie title or an actor's nickname. We search the `title` field first, with typo tolerance, prefix matching and token dropping turned off. Then we compare each returned title with the entire query, ignoring case.

```python
def find_title(user_query: str) -> list:
    # A standalone title can also look like an actor's name or a comparison.
    results = client.collections['movies'].documents.search({
        'q': user_query,
        'query_by': 'title',
        'num_typos': 0,
        'prefix': False,
        'drop_tokens_threshold': 0,
        'per_page': 5,
        'exclude_fields': 'embedding'
    })
    return [
        hit for hit in results['hits']
        if hit['document']['title'].casefold() == user_query.casefold()
    ]
```

That last check matters. For example, *School of Rock* contains the word *Rock*, but it shouldn't count as an exact match for the query *Rock*.

### How do we combine filters and vector search?

For the *Die Hard* example, we embed *lone hero fighting terrorists* and pass the genre and title constraints separately in `filter_by`.

```python
query_vector = model.encode(semantic_query).tolist()

# Build Typesense search request
# Retrieve 20 neighbors and return the top 5 without the embedding arrays.
search_params = {
    'collection': 'movies',
    'q': '*',
    'per_page': 5,
    'exclude_fields': 'embedding',
    'vector_query': f'embedding:([{",".join(map(str, query_vector))}], k:20, flat_search_cutoff: 20)'
}

# Attach hard filters if present — this narrows candidates BEFORE vector ranking
if filter_by:
    search_params['filter_by'] = filter_by

response = client.multi_search.perform({'searches': [search_params]}, {})
```

- `q: '*'` lets the vector query rank movies without requiring the words in the description to match the title or overview.
- `k:20` asks for up to 20 nearest neighbors. `per_page: 5` returns the first five to the app.
- `exclude_fields` keeps the embedding arrays out of the response. We only need the movie details and the distance for each hit.

Finally, tie everything together in `app/main.py`. The excerpts above are already included in the file.

If you see “Movie search failed” in the chat, check the terminal where you started Chainlit. We log the exception there to help you tell a missing collection from an API error.

::: details View app/main.py

```python
import logging
import os
import sys

# Prevent Engine.IO socket payload limit errors during fast hot-reloads
from engineio.payload import Payload
Payload.max_decode_packets = 256

# Add project root to sys.path so 'app' imports work when executed via chainlit CLI
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

import chainlit as cl
from app.core.typesense import client
from app.core.models import model
from app.logic.query_parser import parse_query, build_filter_string
from app.services.motn import fetch_motn_info
from concurrent.futures import ThreadPoolExecutor


# ---------------------------------------------------------------------------
# Chainlit Handlers
# ---------------------------------------------------------------------------
@cl.on_chat_start
async def start():
    content = f"""
<div style="text-align: center; margin-top: 2rem; margin-bottom: 2rem;">
  <h1 style="font-size: 2.5rem; font-weight: 700; margin: 0 0 0.5rem 0; border: none; padding: 0;">AI Powered Movie Search</h1>
  <div style="font-size: 1rem; color: #64748b; display: flex; align-items: center; justify-content: center; gap: 8px;">
    <span>powered by</span>
    <a href="https://typesense.org/" target="_blank" style="color: #d52b7f; text-decoration: none; font-family: monospace; font-size: 1.1rem;">
      type<b>sense</b>|
    </a>
    <span>&amp;</span>
    <a href="https://www.langchain.com/" target="_blank" style="display: inline-flex; align-items: center; text-decoration: none;">
      🦜⛓️‍💥 LangChain
    </a>
  </div>
</div>

---
### Try searching for:
* *Will Smith movies with aliens and guns*
* *a cool sci-fi movie similar to Interstellar*
* *mind-bending thrillers directed by Christopher Nolan*
* *heartwarming animations about family*
"""
    await cl.Message(content=content).send()

def find_title(user_query: str) -> list:
    # A standalone title can also look like an actor's name or a comparison.
    results = client.collections['movies'].documents.search({
        'q': user_query,
        'query_by': 'title',
        'num_typos': 0,
        'prefix': False,
        'drop_tokens_threshold': 0,
        'per_page': 5,
        'exclude_fields': 'embedding'
    })
    return [
        hit for hit in results['hits']
        if hit['document']['title'].casefold() == user_query.casefold()
    ]


async def search_recommendations(user_query: str):
    # ------------------------------------------------------------------
    # Step 1 — Parse query into hard filters + semantic theme
    # ------------------------------------------------------------------
    async with cl.Step(name="Parsing query") as step:
        step.input = user_query
        parsed = parse_query(user_query)

        semantic_query = parsed.get("semantic_query")
        if not semantic_query or str(semantic_query).lower().strip() in ("null", "none"):
            semantic_query = user_query
        filters = parsed.get("filters", {})
        filter_by = build_filter_string(filters, user_query)

        active_filters = {k: v for k, v in filters.items() if v}
        filter_summary = f"Filters: {active_filters}" if active_filters else "No hard filters detected."
        step.output = f"Semantic query: '{semantic_query}'\n{filter_summary}"

    # ------------------------------------------------------------------
    # Step 2 — Embed semantic query + run Typesense vector search
    # ------------------------------------------------------------------
    async with cl.Step(name="Searching movie database") as step:
        # Embed only the semantic/thematic part of the query
        query_vector = model.encode(semantic_query).tolist()

        # Build Typesense search request
        # Retrieve 20 neighbors and return the top 5 without the embedding arrays.
        search_params = {
            'collection': 'movies',
            'q': '*',
            'per_page': 5,
            'exclude_fields': 'embedding',
            'vector_query': f'embedding:([{",".join(map(str, query_vector))}], k:20, flat_search_cutoff: 20)'
        }

        # Attach hard filters if present — this narrows candidates BEFORE vector ranking
        if filter_by:
            search_params['filter_by'] = filter_by

        response = client.multi_search.perform({'searches': [search_params]}, {})
        search_results = response['results'][0]
        if 'error' in search_results:
            raise RuntimeError(search_results['error'])
        hits = search_results['hits']
        step.input = f"Semantic: '{semantic_query}' | filter_by: {filter_by or 'None'}"
        step.output = f"Found {len(hits)} matching documents in Typesense."
        return hits, filter_by


@cl.on_message
async def main(message: cl.Message):
    user_query = message.content.strip()
    if not user_query:
        return

    try:
        hits = find_title(user_query)
        exact_title = bool(hits)
        filter_by = None
        if not exact_title:
            hits, filter_by = await search_recommendations(user_query)
    except Exception:
        logging.exception("Movie search failed")
        await cl.Message(content="❌ Movie search failed. Please try again.").send()
        return

    if not hits:
        # Provide a helpful message if filters were too restrictive
        no_result_msg = f"Sorry, I couldn't find any movies matching: *\"{user_query}\"*"
        if filter_by:
            no_result_msg += f"\n\n> ℹ️ Search was filtered by: `{filter_by}`. Try rephrasing if this seems too strict."
        await cl.Message(content=no_result_msg).send()
        return

    # ------------------------------------------------------------------
    # Step 3 — Enrich results with MOTN watch providers + posters
    # ------------------------------------------------------------------
    async with cl.Step(name="Retrieving streaming availability") as step:

        movies = []

        # Run MOTN info fetches in parallel
        with ThreadPoolExecutor(max_workers=len(hits)) as executor:
            # Map future to corresponding hit document
            future_to_hit = {}
            for hit in hits:
                doc = hit.get("document", {})
                movie_id = doc.get("id")
                future = executor.submit(fetch_motn_info.invoke, {"movie_id": movie_id})
                future_to_hit[future] = hit

            # Retrieve results in order of submissions
            for future in future_to_hit:
                hit = future_to_hit[future]
                doc = hit.get("document", {})
                try:
                    motn_info = future.result()
                except Exception as e:
                    print(f"[WARNING] Failed to fetch parallel MOTN info: {e}")
                    motn_info = {
                        "poster_url": None,
                        "watch_providers": {"streaming": [], "rent": [], "buy": []}
                    }

                movie_item = {
                    "title": doc.get("title"),
                    "overview": doc.get("overview"),
                    "genres": doc.get("genres", []),
                    "release_year": doc.get("release_year"),
                    "cast": doc.get("cast", []),
                    "director": doc.get("director"),
                    "poster_url": motn_info["poster_url"],
                    "watch_providers": motn_info["watch_providers"],
                    "score": hit.get("vector_distance")
                }
                movies.append(movie_item)

        step.output = f"Fetched watch providers and poster details for {len(movies)} movies in parallel."

    # ------------------------------------------------------------------
    # Step 4 — Format and send final response
    # ------------------------------------------------------------------
    response_content = "" if exact_title else "### Here are movies that I recommend:\n\n"

    for movie in movies:
        providers = movie.get("watch_providers", {})
        streaming = providers.get("streaming", [])
        rent = providers.get("rent", [])

        stream_str = ", ".join(streaming) if streaming else "Not available on subscription streaming"
        rent_str = ", ".join(rent[:4]) if rent else "Not listed"

        response_content += f"#### 🎥 {movie['title']} ({movie.get('release_year', 'N/A')})\n"

        if movie.get("poster_url"):
            response_content += f"![Poster]({movie['poster_url']})\n\n"

        response_content += f"**Director:** {movie.get('director', 'Unknown')} | **Genres:** {', '.join(movie.get('genres', []))}\n"
        response_content += f"**Cast:** {', '.join(movie.get('cast', []))}\n"
        if movie['score'] is not None:
            response_content += f"**Relevance Score:** {(1 - movie['score']):.3f}\n"
        response_content += f"**Synopsis:** {movie['overview']}\n\n"
        response_content += f"📺 **Stream (US):** {stream_str}\n"
        response_content += f"💳 **Rent/Buy:** {rent_str}\n\n"
        response_content += "---\n\n"

    await cl.Message(content=response_content).send()
```

:::

In this UI configuration, we utilize **Chainlit's lifecycle handlers** to coordinate the application state. When a user opens the chat, `@cl.on_chat_start` runs first to render a clean HTML landing interface displaying example queries.

For example, if you search for *action movies like Die Hard with a lone hero fighting terrorists*, we exclude *Die Hard* from the recommendations. We then fetch streaming availability from Movie of the Night in parallel using a `ThreadPoolExecutor` and send the formatted results back. We wrap each major phase inside a `cl.Step` context manager, which automatically displays loading indicators in the chat history so the user can track what the AI is doing in real-time.

## Step 9: Run the App

The welcome message in `@cl.on_chat_start` is HTML, and Chainlit shows HTML in messages as plain text by default. Create Chainlit's config file:

```bash
chainlit init
```

Then open `.chainlit/config.toml` and, in the `[features]` section, change `unsafe_allow_html` to `true`:

```toml
[features]
unsafe_allow_html = true
```

Start the Chainlit server with hot-reloading enabled:

```bash
chainlit run app/main.py --watch
```

Open `http://localhost:8000` in your browser. You can now chat with your movie database using natural language!

### Try both searches

1. Enter `The Rock`. If the movie is in your collection, the app goes straight to **Retrieving streaming availability**. You should see the movie details without a recommendation heading.
2. Enter `Show me action movies like Die Hard with a lone hero fighting terrorists`. Expand **Searching movie database** to see the semantic query and `filter_by`. Check that the genre is `Action` and that `Die Hard` is excluded. The specific movies and their order can vary.

## Final Output

Here's how the final output should look like:

![Langchain Movie Search Final Output](~@images/langchain-ai-search/final-output.png)

## Production Considerations

### Updating the movie catalog

For ongoing updates, upsert changed movies using their TMDB IDs and remove movies that leave the catalog. Regenerate the embedding whenever the text you pass to the model changes. If you switch embedding models, build a new collection with the new vectors and switch the query model at the same time.

### Debugging unexpected recommendations

If you get an unexpected match, check which parts of the query became filters. A cast filter for *Will Smith* requires his name to appear in the indexed cast. A description like *fights aliens* only affects similarity. A Will Smith movie can still appear even if there are no aliens in it.

### Handling streaming availability outages

The app looks up streaming providers after search. If a lookup fails, the sample falls back to empty provider lists. In production, distinguish a failed lookup from a successful lookup that found no providers, and cache results by movie and region to limit repeat requests.

## Source Code

Here's the complete source code for this project on GitHub:

[https://github.com/typesense/code-samples/tree/master/typesense-langchain-ai-search](https://github.com/typesense/code-samples/tree/master/typesense-langchain-ai-search)

## Need Help?

Read our [Help](/help.md) section for information on how to get additional help.
