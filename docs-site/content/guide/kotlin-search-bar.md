---
description: "Build a native Android book search interface with Kotlin, Typesense, MVVM, coroutines, and a repository-based application architecture."
---

# Building a Search Bar in Kotlin for Android

This guide walks you through building a native Android search interface using Kotlin and Typesense.

You'll create a book search application that demonstrates how to integrate Typesense into your Android projects using modern architecture patterns like MVVM, Coroutines, and the Repository pattern.

Mobile users expect instant results and won't wait around for slow searches. That's why combining Android's native performance with Typesense's lightning-fast search engine creates the perfect foundation for a mobile app search experience that your users will love.

## What is Typesense?

Typesense is a lightning-fast, typo-tolerant search engine that makes it easy to add powerful search to your applications. Think of it as your personal search assistant that understands what users are looking for, even when they make mistakes.

Here's a real-world scenario: imagine you're building a food delivery app like DoorDash or Uber Eats. A hungry user opens your app at midnight and searches for "piza hut" (with typos). Instead of showing "no restaurants found" and sending them to a competitor's app, Typesense instantly understands they meant "Pizza Hut" and shows nearby locations with delivery times. That split-second difference between a successful search and a frustrated user can make or break your app's retention. That's the magic of intelligent search!

Why developers choose Typesense:

- **Blazing fast** - Search results appear in milliseconds, even across millions of documents.
- **Typo-tolerant** - Automatically corrects spelling mistakes so users find what they need.
- **Feature-Rich** - Full-text search, Synonyms, Curation Rules, Semantic Search, Hybrid search, Conversational Search (like ChatGPT for your data), RAG, Natural Language Search, Geo Search, Vector Search and much more wrapped in a single binary for a batteries-included developer experience.
- **Simple setup** - Get started in minutes with Docker, no complex configuration needed like Elasticsearch.
- **Cost-effective** - Self-host for free, unlike expensive alternatives like Algolia.
- **Open source** - Full control over your search infrastructure, or use [Typesense Cloud](https://cloud.typesense.org) for hassle-free hosting.

## Prerequisites

This guide assumes you have a basic understanding of Kotlin and Android development.

Please ensure you have the following installed on your machine before proceeding:

- [Android Studio](https://developer.android.com/studio) Iguana (2023.2.1) or newer, with Android SDK Platform 34
- JDK 17 or newer (Android Studio's bundled JDK works)
- An Android emulator or device running Android 8.0 (API 26) or later
- [Docker](https://docs.docker.com/get-docker/) - You will need it to run a Typesense server locally and load it with some data
- Basic knowledge of Kotlin, MVVM architecture, and Coroutines

This guide will use a Linux environment for server setup commands, but you can adapt them to your operating system.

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
  docker run -d -p 8108:8108 \
    -v "$(pwd)"/typesense-data:/data \
    typesense/typesense:{{ $site.themeConfig.typesenseLatestVersion }} \
    --data-dir /data \
    --api-key=$TYPESENSE_API_KEY \
    --enable-cors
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
  82dd6bdfaf66   typesense/typesense:{{ $site.themeConfig.typesenseLatestVersion }}     "/opt/typesense-serv…"   1 min ago   Up 1 minutes   0.0.0.0:8108->8108/tcp, [::]:8108->8108/tcp   nostalgic_babbage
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

You should see a bunch of success messages if the data load is successful.

Now you're ready to actually build the application.

## Step 3: Set up your Android project

Open Android Studio and create a new "Empty Views Activity" project. Name it `Typesense with Kotlin`, choose **Kotlin** as the language and **Kotlin DSL** as the build configuration language, set the package name to `org.typesense.samplekotlin` (the code in this guide uses that package), and set the minimum SDK to API 26. The project name gives the app its label and its `Theme.TypesenseWithKotlin` theme, which the manifest below refers to.

Android Studio generates a `MainActivity.kt` in the `org.typesense.samplekotlin` package. Delete it, since we'll write our own `MainActivity` in the `presentation` package later in this guide.

### Add Dependencies

The project keeps its dependency versions in Gradle's version catalog. Replace the contents of `gradle/libs.versions.toml` with the following, which adds the Typesense Java client, the Lifecycle libraries, Coroutines and Coil (for image loading):

```toml
[versions]
agp = "8.3.2"
kotlin = "1.9.22"
coreKtx = "1.12.0"
junit = "4.13.2"
junitVersion = "1.1.5"
espressoCore = "3.5.1"
appcompat = "1.6.1"
material = "1.11.0"
typesense = "2.1.0"
lifecycle = "2.6.2"
coroutines = "1.7.3"
coil = "2.6.0"

[libraries]
androidx-core-ktx = { group = "androidx.core", name = "core-ktx", version.ref = "coreKtx" }
junit = { group = "junit", name = "junit", version.ref = "junit" }
androidx-junit = { group = "androidx.test.ext", name = "junit", version.ref = "junitVersion" }
androidx-espresso-core = { group = "androidx.test.espresso", name = "espresso-core", version.ref = "espressoCore" }
androidx-appcompat = { group = "androidx.appcompat", name = "appcompat", version.ref = "appcompat" }
material = { group = "com.google.android.material", name = "material", version.ref = "material" }
typesense = { group = "org.typesense", name = "typesense-java", version.ref = "typesense" }
androidx-lifecycle-viewmodel-ktx = { group = "androidx.lifecycle", name = "lifecycle-viewmodel-ktx", version.ref = "lifecycle" }
androidx-lifecycle-runtime-ktx = { group = "androidx.lifecycle", name = "lifecycle-runtime-ktx", version.ref = "lifecycle" }
kotlinx-coroutines-android = { group = "org.jetbrains.kotlinx", name = "kotlinx-coroutines-android", version.ref = "coroutines" }
coil = { group = "io.coil-kt", name = "coil", version.ref = "coil" }

[plugins]
android-application = { id = "com.android.application", version.ref = "agp" }
kotlin-android = { id = "org.jetbrains.kotlin.android", version.ref = "kotlin" }
```

Then replace the contents of `app/build.gradle.kts` with the following. Besides the new dependencies, it turns on **ViewBinding** in the `android` block:

```kotlin
plugins {
    alias(libs.plugins.android.application)
    alias(libs.plugins.kotlin.android)
}

android {
    namespace = "org.typesense.samplekotlin"
    compileSdk = 34

    defaultConfig {
        applicationId = "org.typesense.samplekotlin"
        minSdk = 26
        targetSdk = 34
        versionCode = 1
        versionName = "1.0"

        testInstrumentationRunner = "androidx.test.runner.AndroidJUnitRunner"
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro"
            )
        }
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_11
        targetCompatibility = JavaVersion.VERSION_11
    }
    kotlinOptions {
        jvmTarget = "11"
    }
    buildFeatures {
        viewBinding = true
    }
}

dependencies {
    implementation(libs.androidx.core.ktx)
    implementation(libs.androidx.appcompat)
    implementation(libs.material)
    implementation(libs.typesense)
    implementation(libs.androidx.lifecycle.viewmodel.ktx)
    implementation(libs.androidx.lifecycle.runtime.ktx)
    implementation(libs.kotlinx.coroutines.android)
    implementation(libs.coil)

    testImplementation(libs.junit)
    androidTestImplementation(libs.androidx.junit)
    androidTestImplementation(libs.androidx.espresso.core)
}
```

Finally, replace the contents of the top-level `build.gradle.kts`, so its plugin aliases match the version catalog:

```kotlin
// Top-level build file where you can add configuration options common to all sub-projects/modules.
plugins {
    alias(libs.plugins.android.application) apply false
    alias(libs.plugins.kotlin.android) apply false
}
```

Android Studio picks the Gradle version for a new project. Replace the contents of `gradle/wrapper/gradle-wrapper.properties` with the following, so the build uses Gradle 9.1.0, the version this guide was tested with:

```properties
distributionBase=GRADLE_USER_HOME
distributionPath=wrapper/dists
distributionSha256Sum=a17ddd85a26b6a7f5ddb71ff8b05fc5104c0202c6e64782429790c933686c806
distributionUrl=https\://services.gradle.org/distributions/gradle-9.1.0-bin.zip
networkTimeout=10000
validateDistributionUrl=true
zipStoreBase=GRADLE_USER_HOME
zipStorePath=wrapper/dists
```

### Configure AndroidManifest.xml

To allow your app to connect to the Typesense server, you need to add the INTERNET permission and enable cleartext traffic (since our local Docker container uses HTTP, not HTTPS).

Replace the contents of `app/src/main/AndroidManifest.xml` with the following. Besides the `INTERNET` permission and `android:usesCleartextTraffic="true"`, it points the launcher activity at `.presentation.MainActivity`:

```xml
<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android">

    <uses-permission android:name="android.permission.INTERNET" />

    <application
        android:allowBackup="true"
        android:icon="@mipmap/ic_launcher"
        android:label="@string/app_name"
        android:roundIcon="@mipmap/ic_launcher_round"
        android:supportsRtl="true"
        android:theme="@style/Theme.TypesenseWithKotlin"
        android:usesCleartextTraffic="true">

        <activity
            android:name=".presentation.MainActivity"
            android:exported="true"
            android:windowSoftInputMode="adjustResize">
            <intent-filter>
                <action android:name="android.intent.action.MAIN" />
                <category android:name="android.intent.category.LAUNCHER" />
            </intent-filter>
        </activity>
    </application>

</manifest>
```

:::tip Note
In a production app, you should always use HTTPS and avoid `usesCleartextTraffic="true"`. However, for local development with a Docker container running on `http://localhost:8108`, this setting is required.
:::

## Project Structure

We'll follow the Clean Architecture / MVVM pattern. Here's how the core files will be organized:

```plaintext
app/src/main/
├── AndroidManifest.xml
├── java/org/typesense/samplekotlin/
│   ├── data/
│   │   └── repository/
│   │       └── TypesenseBookRepository.kt
│   ├── domain/
│   │   ├── model/
│   │   │   └── Book.kt
│   │   ├── repository/
│   │   │   └── BookRepository.kt
│   │   └── usecase/
│   │       └── SearchBooksUseCase.kt
│   └── presentation/
│       ├── MainActivity.kt
│       ├── BookViewModel.kt
│       └── BookAdapter.kt
└── res/
    ├── drawable/
    │   ├── badge_bg.xml
    │   ├── ic_kotlin_logo.xml
    │   └── search_bg.xml
    ├── layout/
    │   ├── activity_main.xml
    │   └── item_book.xml
    ├── values/
    │   ├── colors.xml
    │   └── themes.xml
    └── values-night/
        └── themes.xml
```

## Implementation

### 1. Define the Domain Model

Create `domain/model/Book.kt`. This data class represents a book document as returned by Typesense.

```kotlin
package org.typesense.samplekotlin.domain.model

data class Book(
    val id: String,
    val title: String,
    val authors: List<String>,
    val publicationYear: Int?,
    val imageUrl: String?,
    val averageRating: Double?,
    val ratingsCount: Int?
)
```

### 2. Create the Repository Interface

Create `domain/repository/BookRepository.kt`. This interface defines how our app will interact with the data layer.

```kotlin
package org.typesense.samplekotlin.domain.repository

import org.typesense.samplekotlin.domain.model.Book

interface BookRepository {
    suspend fun searchBooks(query: String): List<Book>
}
```

### 3. Implement the Typesense Repository

Create `data/repository/TypesenseBookRepository.kt`. This is where we use the `typesense-java` client to perform searches.

```kotlin
package org.typesense.samplekotlin.data.repository

import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.typesense.api.Client
import org.typesense.model.SearchParameters
import org.typesense.samplekotlin.domain.model.Book
import org.typesense.samplekotlin.domain.repository.BookRepository

class TypesenseBookRepository(private val client: Client) : BookRepository {

    override suspend fun searchBooks(query: String): List<Book> = withContext(Dispatchers.IO) {
        val searchParameters = SearchParameters()
            .q(query)
            .queryBy("title,authors")

        val searchResult = client.collections("books").documents().search(searchParameters)

        searchResult.hits?.map { hit ->
            val document = hit.document
            Book(
                id = document["id"]?.toString() ?: "",
                title = document["title"]?.toString() ?: "",
                authors = (document["authors"] as? List<*>)?.map { it.toString() } ?: emptyList(),
                publicationYear = (document["publication_year"] as? Number)?.toInt(),
                imageUrl = document["image_url"]?.toString(),
                averageRating = (document["average_rating"] as? Number)?.toDouble(),
                ratingsCount = (document["ratings_count"] as? Number)?.toInt()
            )
        } ?: emptyList()
    }
}
```

Let's break down what's happening here:

*   **`withContext(Dispatchers.IO)`**: Networking operations shouldn't happen on the main thread. This ensures the search runs on a background thread optimized for I/O tasks.
*   **`SearchParameters`**: This is where we configure our search.
    *   `.q(query)`: The actual search term entered by the user.
    *   `.queryBy("title,authors")`: Tells Typesense which fields to look into.
    *   We don't set `sortBy`, so Typesense ranks results by how well they match the query, then by the collection's default sorting field, `ratings_count`.
*   **Result Mapping**: Typesense returns documents as generic Maps. We map these results to our strongly-typed `Book` domain model to make them easier to work with in the UI. Numbers in those Maps come back as `Integer` or `Double` depending on the value (`publication_year` is always an `Integer`), which is why we read them as `Number` before converting.

### 4. Create the Search Use Case

Create `domain/usecase/SearchBooksUseCase.kt`. This encapsulates the business logic for searching.

```kotlin
package org.typesense.samplekotlin.domain.usecase

import org.typesense.samplekotlin.domain.model.Book
import org.typesense.samplekotlin.domain.repository.BookRepository

class SearchBooksUseCase(private val repository: BookRepository) {
    suspend operator fun invoke(query: String): Result<List<Book>> {
        return try {
            if (query.isBlank()) {
                Result.success(emptyList())
            } else {
                Result.success(repository.searchBooks(query))
            }
        } catch (e: Exception) {
            Result.failure(e)
        }
    }
}
```

### 5. Create the ViewModel

Create `presentation/BookViewModel.kt`. The ViewModel manages the UI state and interacts with the Use Case.

```kotlin
package org.typesense.samplekotlin.presentation

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.launch
import org.typesense.samplekotlin.domain.model.Book
import org.typesense.samplekotlin.domain.usecase.SearchBooksUseCase

class BookViewModel(private val searchBooksUseCase: SearchBooksUseCase) : ViewModel() {

    private val _uiState = MutableStateFlow<BookUiState>(BookUiState.Idle)
    val uiState: StateFlow<BookUiState> = _uiState

    fun search(query: String) {
        if (query.isBlank()) {
            _uiState.value = BookUiState.Idle
            return
        }

        _uiState.value = BookUiState.Loading
        viewModelScope.launch {
            searchBooksUseCase(query)
                .onSuccess { books ->
                    _uiState.value = BookUiState.Success(books)
                }
                .onFailure { error ->
                    _uiState.value = BookUiState.Error(error.message ?: "Unknown error")
                }
        }
    }
}

sealed class BookUiState {
    object Idle : BookUiState()
    object Loading : BookUiState()
    data class Success(val books: List<Book>) : BookUiState()
    data class Error(val message: String) : BookUiState()
}
```

Key concepts in this ViewModel:

*   **`BookUiState`**: We use a `sealed class` to represent the different states our UI can be in (Idle, Loading, Success, or Error). This makes our UI logic very predictable and prevents "impossible states."
*   **`StateFlow`**: This is a reactive data stream that holds the current UI state. The Activity will "collect" this flow and update the UI whenever the state changes.
*   **`viewModelScope.launch`**: This launches a coroutine that is automatically cancelled when the ViewModel is cleared (e.g., when the user leaves the screen). This prevents memory leaks and unnecessary network calls.

### 6. Create the Layouts

The layouts use a small color palette and a few drawables. Replace the contents of `app/src/main/res/values/colors.xml` with:

```xml
<?xml version="1.0" encoding="utf-8"?>
<resources>
    <color name="background">#F9FAFB</color>
    <color name="card_background">#FFFFFF</color>
    <color name="search_background">#FFFFFF</color>
    <color name="border">#E5E7EB</color>
    <color name="cover_placeholder">#F3F4F6</color>
    <color name="text_primary">#111827</color>
    <color name="text_secondary">#4B5563</color>
    <color name="text_tertiary">#6B7280</color>
    <color name="typesense_pink">#E5426D</color>
    <color name="star_amber">#F59E0B</color>
    <color name="black">#FF000000</color>
    <color name="white">#FFFFFFFF</color>
</resources>
```

The app theme uses the same colors. Replace the contents of both `app/src/main/res/values/themes.xml` and `app/src/main/res/values-night/themes.xml` with:

```xml
<resources xmlns:tools="http://schemas.android.com/tools">
    <!-- Base application theme. -->
    <style name="Theme.TypesenseWithKotlin" parent="Theme.MaterialComponents.Light.NoActionBar">
        <!-- Primary brand color. -->
        <item name="colorPrimary">@color/text_primary</item>
        <item name="colorPrimaryVariant">@color/black</item>
        <item name="colorOnPrimary">@color/white</item>
        <!-- Secondary brand color. -->
        <item name="colorSecondary">@color/typesense_pink</item>
        <item name="colorSecondaryVariant">@color/typesense_pink</item>
        <item name="colorOnSecondary">@color/white</item>
        <!-- Status bar color. -->
        <item name="android:statusBarColor">@color/background</item>
        <item name="android:windowLightStatusBar">true</item>
        <item name="android:windowBackground">@color/background</item>
    </style>
</resources>
```

Create `app/src/main/res/drawable/search_bg.xml` for the rounded search field:

```xml
<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android">
    <solid android:color="@color/search_background" />
    <corners android:radius="12dp" />
    <stroke android:width="1dp" android:color="@color/border" />
</shape>
```

Create `app/src/main/res/drawable/badge_bg.xml` for the "powered by" badge under the title:

```xml
<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android">
    <solid android:color="@color/card_background" />
    <corners android:radius="100dp" />
    <stroke android:width="1dp" android:color="@color/border" />
</shape>
```

And create `app/src/main/res/drawable/ic_kotlin_logo.xml`, the Kotlin logo inside that badge:

```xml
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    xmlns:aapt="http://schemas.android.com/aapt"
    android:width="24dp"
    android:height="24dp"
    android:viewportWidth="24"
    android:viewportHeight="24">
    <path android:pathData="M24,24L0,24L0,0L24,0L12,12L24,24Z">
        <aapt:attr name="android:fillColor">
            <gradient
                android:endX="24"
                android:endY="0"
                android:startX="0"
                android:startY="24"
                android:type="linear">
                <item
                    android:color="#FF0095D5"
                    android:offset="0.0" />
                <item
                    android:color="#FF3C83DC"
                    android:offset="0.17" />
                <item
                    android:color="#FF6D74E1"
                    android:offset="0.33" />
                <item
                    android:color="#FF806EE3"
                    android:offset="0.5" />
                <item
                    android:color="#FFA4508B"
                    android:offset="0.67" />
                <item
                    android:color="#FFB84381"
                    android:offset="0.83" />
                <item
                    android:color="#FFD1356C"
                    android:offset="1.0" />
            </gradient>
        </aapt:attr>
    </path>
</vector>
```

Now replace the contents of `app/src/main/res/layout/activity_main.xml` with a title, the "powered by" badge, a search field, a `RecyclerView` for the results, and a loading spinner:

```xml
<?xml version="1.0" encoding="utf-8"?>
<LinearLayout xmlns:android="http://schemas.android.com/apk/res/android"
    xmlns:app="http://schemas.android.com/apk/res-auto"
    android:layout_width="match_parent"
    android:layout_height="match_parent"
    android:background="@color/background"
    android:orientation="vertical"
    android:paddingTop="32dp">

    <TextView
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:gravity="center"
        android:maxLines="1"
        android:text="Kotlin Search Bar"
        android:textColor="@color/text_primary"
        android:textSize="28sp"
        android:textStyle="bold" />

    <LinearLayout
        android:layout_width="wrap_content"
        android:layout_height="wrap_content"
        android:layout_gravity="center"
        android:layout_marginTop="16dp"
        android:background="@drawable/badge_bg"
        android:orientation="horizontal"
        android:paddingHorizontal="16dp"
        android:paddingVertical="6dp">

        <TextView
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:text="powered by "
            android:textColor="@color/text_secondary"
            android:textSize="14sp" />

        <TextView
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:text="typesense"
            android:textColor="@color/typesense_pink"
            android:textSize="14sp"
            android:textStyle="bold" />

        <TextView
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:text=" &amp; "
            android:textColor="@color/text_secondary"
            android:textSize="14sp" />

        <ImageView
            android:layout_width="16dp"
            android:layout_height="16dp"
            android:layout_gravity="center_vertical"
            android:layout_marginStart="4dp"
            android:src="@drawable/ic_kotlin_logo" />
    </LinearLayout>

    <EditText
        android:id="@+id/searchEditText"
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:layout_marginHorizontal="20dp"
        android:layout_marginTop="24dp"
        android:background="@drawable/search_bg"
        android:hint="Search books..."
        android:textColorHint="@color/text_secondary"
        android:imeOptions="actionSearch"
        android:inputType="text|textNoSuggestions"
        android:paddingHorizontal="16dp"
        android:paddingVertical="14dp"
        android:textColor="@color/text_primary"
        android:textSize="16sp" />

    <FrameLayout
        android:layout_width="match_parent"
        android:layout_height="0dp"
        android:layout_weight="1"
        android:layout_marginTop="16dp">

        <androidx.recyclerview.widget.RecyclerView
            android:id="@+id/recyclerView"
            android:layout_width="match_parent"
            android:layout_height="match_parent"
            android:clipToPadding="false"
            android:paddingHorizontal="12dp"
            android:paddingBottom="16dp" />

        <ProgressBar
            android:id="@+id/progressBar"
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:layout_gravity="center"
            android:visibility="gone" />
    </FrameLayout>

</LinearLayout>
```

Then create `app/src/main/res/layout/item_book.xml` for a single book card in the grid:

```xml
<?xml version="1.0" encoding="utf-8"?>
<androidx.cardview.widget.CardView xmlns:android="http://schemas.android.com/apk/res/android"
    xmlns:app="http://schemas.android.com/apk/res-auto"
    android:layout_width="match_parent"
    android:layout_height="wrap_content"
    android:layout_margin="6dp"
    app:cardBackgroundColor="@color/card_background"
    app:cardCornerRadius="16dp"
    app:cardElevation="2dp">

    <LinearLayout
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:orientation="vertical">

        <ImageView
            android:id="@+id/bookCoverImageView"
            android:layout_width="match_parent"
            android:layout_height="220dp"
            android:scaleType="centerCrop"
            android:background="@color/cover_placeholder" />

        <LinearLayout
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:orientation="vertical"
            android:padding="12dp">

            <TextView
                android:id="@+id/titleTextView"
                android:layout_width="match_parent"
                android:layout_height="wrap_content"
                android:ellipsize="end"
                android:maxLines="3"
                android:minLines="3"
                android:textColor="@color/text_primary"
                android:textSize="14sp"
                android:textStyle="bold" />

            <TextView
                android:id="@+id/authorsTextView"
                android:layout_width="match_parent"
                android:layout_height="wrap_content"
                android:layout_marginTop="6dp"
                android:ellipsize="end"
                android:maxLines="1"
                android:textColor="@color/text_secondary"
                android:textSize="12sp" />

            <TextView
                android:id="@+id/yearTextView"
                android:layout_width="match_parent"
                android:layout_height="wrap_content"
                android:layout_marginTop="4dp"
                android:textColor="@color/text_tertiary"
                android:textSize="11sp" />

            <TextView
                android:id="@+id/starsTextView"
                android:layout_width="wrap_content"
                android:layout_height="wrap_content"
                android:layout_marginTop="8dp"
                android:textColor="@color/star_amber"
                android:textSize="14sp" />

            <TextView
                android:id="@+id/ratingTextView"
                android:layout_width="match_parent"
                android:layout_height="wrap_content"
                android:layout_marginTop="2dp"
                android:textColor="@color/text_secondary"
                android:textSize="12sp" />

        </LinearLayout>
    </LinearLayout>
</androidx.cardview.widget.CardView>
```

With `viewBinding` turned on, Android Studio generates `ActivityMainBinding` and `ItemBookBinding` classes from these two layouts, which is how the Kotlin code below reaches each view by its ID.

### 7. Create the RecyclerView Adapter

Create `presentation/BookAdapter.kt`. The adapter binds each `Book` to a card, sizes the cover to the 2:3 shape of a book cover, and uses Coil to load the cover image:

```kotlin
package org.typesense.samplekotlin.presentation

import android.view.LayoutInflater
import android.view.ViewGroup
import androidx.recyclerview.widget.DiffUtil
import androidx.recyclerview.widget.ListAdapter
import androidx.recyclerview.widget.RecyclerView
import coil.load
import java.util.Locale
import org.typesense.samplekotlin.databinding.ItemBookBinding
import org.typesense.samplekotlin.domain.model.Book

class BookAdapter : ListAdapter<Book, BookAdapter.BookViewHolder>(BookDiffCallback()) {

    override fun onCreateViewHolder(parent: ViewGroup, viewType: Int): BookViewHolder {
        val binding = ItemBookBinding.inflate(LayoutInflater.from(parent.context), parent, false)
        // Two columns, minus the card's 6dp margin on each side
        val coverWidth = (parent.width - parent.paddingStart - parent.paddingEnd) / 2 -
            (12 * parent.resources.displayMetrics.density).toInt()
        // Give the cover the 2:3 shape of a book cover, so centerCrop doesn't cut it off
        binding.bookCoverImageView.layoutParams.height = coverWidth * 3 / 2
        return BookViewHolder(binding)
    }

    override fun onBindViewHolder(holder: BookViewHolder, position: Int) {
        holder.bind(getItem(position))
    }

    class BookViewHolder(private val binding: ItemBookBinding) : RecyclerView.ViewHolder(binding.root) {
        fun bind(book: Book) {
            binding.titleTextView.text = book.title
            binding.authorsTextView.text = book.authors.joinToString(", ") { it.trim() }
            binding.yearTextView.text = book.publicationYear?.toString() ?: ""

            val rating = book.averageRating?.takeIf { it.isFinite() }?.coerceIn(0.0, 5.0) ?: 0.0
            binding.starsTextView.text = "★".repeat(Math.round(rating).toInt())
            binding.ratingTextView.text = String.format(
                Locale.US, "%.1f (%,d ratings)", rating, book.ratingsCount ?: 0
            )

            binding.bookCoverImageView.load(book.imageUrl) {
                crossfade(true)
                placeholder(android.R.color.darker_gray)
                error(android.R.color.darker_gray)
            }
        }
    }

    class BookDiffCallback : DiffUtil.ItemCallback<Book>() {
        override fun areItemsTheSame(oldItem: Book, newItem: Book): Boolean = oldItem.id == newItem.id
        override fun areContentsTheSame(oldItem: Book, newItem: Book): Boolean = oldItem == newItem
    }
}
```

### 8. Set up the UI (MainActivity)

Finally, bring everything together in `presentation/MainActivity.kt`.

```kotlin
package org.typesense.samplekotlin.presentation

import android.os.Bundle
import android.view.View
import android.widget.Toast
import androidx.appcompat.app.AppCompatActivity
import androidx.core.widget.addTextChangedListener
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.ViewModel
import androidx.lifecycle.ViewModelProvider
import androidx.lifecycle.lifecycleScope
import androidx.lifecycle.repeatOnLifecycle
import androidx.recyclerview.widget.GridLayoutManager
import androidx.recyclerview.widget.LinearLayoutManager
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import org.typesense.api.Client
import org.typesense.api.Configuration
import org.typesense.resources.Node
import org.typesense.samplekotlin.data.repository.TypesenseBookRepository
import org.typesense.samplekotlin.databinding.ActivityMainBinding
import org.typesense.samplekotlin.domain.usecase.SearchBooksUseCase
import java.time.Duration

class MainActivity : AppCompatActivity() {

    private lateinit var binding: ActivityMainBinding
    private lateinit var viewModel: BookViewModel
    private var searchJob: Job? = null

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        binding = ActivityMainBinding.inflate(layoutInflater)
        setContentView(binding.root)

        setupViewModel()
        setupRecyclerView()
        setupSearch()
        observeUiState()

        // Initial search to show all books
        viewModel.search("*")
    }

    private fun setupViewModel() {
        // Local Typesense configuration
        // 10.0.2.2 is the special IP address to access the host machine from the Android emulator.
        // If you are using a physical device, use your machine's local IP (e.g., 192.168.1.x).
        val nodes = listOf(Node("http", "10.0.2.2", "8108"))
        val configuration = Configuration(nodes, Duration.ofSeconds(2), "xyz")
        val client = Client(configuration)

        val repository = TypesenseBookRepository(client)
        val useCase = SearchBooksUseCase(repository)

        viewModel = ViewModelProvider(this, object : ViewModelProvider.Factory {
            override fun <T : ViewModel> create(modelClass: Class<T>): T {
                @Suppress("UNCHECKED_CAST")
                return BookViewModel(useCase) as T
            }
        })[BookViewModel::class.java]
    }

    private fun setupRecyclerView() {
        val adapter = BookAdapter()
        binding.recyclerView.layoutManager = GridLayoutManager(this, 2)
        binding.recyclerView.adapter = adapter
    }

    private fun setupSearch() {
        binding.searchEditText.addTextChangedListener { text ->
            searchJob?.cancel()
            searchJob = lifecycleScope.launch {
                delay(300) // Debounce search
                viewModel.search(text?.toString() ?: " ")
            }
        }
    }

    private fun observeUiState() {
        lifecycleScope.launch {
            repeatOnLifecycle(Lifecycle.State.STARTED) {
                viewModel.uiState.collect { state ->
                    when (state) {
                        is BookUiState.Idle -> {
                            binding.progressBar.visibility = View.GONE
                        }
                        is BookUiState.Loading -> {
                            binding.progressBar.visibility = View.VISIBLE
                        }
                        is BookUiState.Success -> {
                            binding.progressBar.visibility = View.GONE
                            (binding.recyclerView.adapter as BookAdapter).submitList(state.books)
                        }
                        is BookUiState.Error -> {
                            binding.progressBar.visibility = View.GONE
                            Toast.makeText(this@MainActivity, state.message, Toast.LENGTH_SHORT).show()
                        }
                    }
                }
            }
        }
    }
}
```

Key parts in the Activity:

*   **Emulator Networking (`10.0.2.2`)**: When running in an Android emulator, `localhost` refers to the emulator itself. To access the Typesense server running on your host machine, you must use the special IP address `10.0.2.2`.
*   **Search Debouncing**: We use `searchJob?.cancel()` and `delay(300)` inside `addTextChangedListener`. This ensures that we don't send a request for every single character the user types. Instead, we wait for a 300ms pause in typing, which significantly reduces server load and provides a smoother user experience.
*   **Lifecycle-Aware State Collection**: We use `repeatOnLifecycle(Lifecycle.State.STARTED)` to collect UI states. This is a best practice in Android as it automatically stops collecting data when the app is in the background and restarts when it comes back to the foreground, saving resources and preventing crashes.
*   **ViewModel Factory**: Since our `BookViewModel` has a constructor parameter (`searchBooksUseCase`), we use a custom `ViewModelProvider.Factory` to instantiate it. This is a standard way to perform manual dependency injection in Android.

## Final Output

Once you run the application in the Android Emulator, you'll have a fast, typo-tolerant search bar that updates the grid of books as you type.

<div style="text-align: center; margin: 20px 0;">
  <img src="~@images/kotlin-search-bar/final-output.png" alt="Kotlin Search Bar Final Output" style="max-width: 300px; height: auto; border-radius: 12px; box-shadow: 0 4px 12px rgba(0,0,0,0.3);" />
</div>

## Deployment

When transitioning your Android application from local development to a production environment, it is critical to secure your Typesense cluster and protect your credentials. Here are the essential best practices for deploying your search interface:

### 1. Connect to Typesense Cloud (or Production Cluster)

For local development, your app connected to `10.0.2.2` over HTTP. In production, you should point your `Client` configuration to your live Typesense cluster, such as [Typesense Cloud](https://cloud.typesense.org) or your self-hosted production servers.

Update your `Configuration` object to use `https`, your production hostname, and port `443`:

```kotlin
val nodes = listOf(
    Node("https", "xxx.a1.typesense.net", "443")
)
val configuration = Configuration(nodes, Duration.ofSeconds(2), BuildConfig.TYPESENSE_SEARCH_KEY)
val client = Client(configuration)
```

:::tip Security Reminder
Remember to remove `android:usesCleartextTraffic="true"` from your `AndroidManifest.xml` before releasing your app to ensure all network traffic is encrypted over HTTPS.
:::

### 2. Use Search-Only (Read-Only) API Keys

Never bundle your Typesense Admin API Key inside a mobile application. Android APKs and AABs can be decompiled or inspected by malicious users.

Instead, generate a **Search-Only API Key** that is restricted specifically to `documents:search` operations on your searchable collections (e.g., `books`). If this key is extracted, it can only be used to perform public search queries, preventing unauthorized data modifications or deletions.

### 3. Hide Secrets in Android

To avoid hardcoding your Search-Only API key in your Git repository or Kotlin source files, use Android's `BuildConfig` mechanism or the [Secrets Gradle Plugin](https://github.com/google/secrets-gradle-plugin).

1. Add your API key to `local.properties` (which is excluded from version control):
   ```properties
   TYPESENSE_SEARCH_KEY=xyz_search_only_key
   ```

2. Expose it via `build.gradle.kts`:
   ```kotlin
   android {
       ...
       defaultConfig {
           buildConfigField("String", "TYPESENSE_SEARCH_KEY", "\"${project.findProperty("TYPESENSE_SEARCH_KEY")}\"")
       }
   }
   ```

3. Access it safely in your code using `BuildConfig.TYPESENSE_SEARCH_KEY`.

### 4. Proxy Requests Through a Backend Server

If your application handles sensitive user data, requires user authentication, or needs strict rate limiting, **do not connect directly from Android to Typesense**.

Instead, implement an architectural pattern where your Android app communicates with your own backend server:

```plaintext
[ Android App ] ---> (HTTPS / JWT Auth) ---> [ Backend API / Auth Layer ] ---> (Admin API Key) ---> [ Typesense Server ]
```

* **Authentication & Authorization**: Your Android client authenticates with your backend (e.g., via OAuth, JWT, or session cookies).
* **Request Validation**: The backend receives the search query, validates the user's session, and applies necessary security filters (e.g., appending `filter_by: tenant_id:=123` to ensure users only see their own data).
* **Concealed Infrastructure**: The backend forwards the request to Typesense using your private Admin API key and returns the results to the mobile client. This ensures your Typesense server URL and API keys remain completely hidden from the public internet.

## Source Code

Here's the complete source code for this project on GitHub:

[https://github.com/typesense/code-samples/tree/master/typesense-kotlin-search](https://github.com/typesense/code-samples/tree/master/typesense-kotlin-search)

## Need Help?

Read our [Help](/help.md) section for information on how to get additional help.
