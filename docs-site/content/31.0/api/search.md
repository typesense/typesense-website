---
title: "Typesense Search API Parameters"
description: "Use the Typesense Search API with query parameters for full-text search, filters, facets, sorting, grouping, typo tolerance, and pagination."
sidebarDepth: 2
sitemap:
  priority: 0.7
---

# Search

In Typesense, a search consists of a query against one or more text fields and a list of filters against numerical or facet fields.
You can also sort and facet your results.

<Tabs :tabs="['JavaScript','PHP','Python','Ruby','Dart','Java','Go','Swift','Shell']">
  <template v-slot:JavaScript>

```js
let searchParameters = {
  'q'         : 'stark',
  'query_by'  : 'company_name',
  'filter_by' : 'num_employees:>100',
  'sort_by'   : 'num_employees:desc'
}

client.collections('companies').documents().search(searchParameters)
```

  </template>

  <template v-slot:PHP>

```php
$searchParameters = [
  'q'         => 'stark',
  'query_by'  => 'company_name',
  'filter_by' => 'num_employees:>100',
  'sort_by'   => 'num_employees:desc'
];

$client->collections['companies']->documents->search($searchParameters);
```

  </template>
  <template v-slot:Python>

```py
search_parameters = {
  'q'         : 'stark',
  'query_by'  : 'company_name',
  'filter_by' : 'num_employees:>100',
  'sort_by'   : 'num_employees:desc'
}

client.collections['companies'].documents.search(search_parameters)
```

  </template>
  <template v-slot:Ruby>

```rb
search_parameters = {
  'q'         => 'stark',
  'query_by'  => 'company_name',
  'filter_by' => 'num_employees:>100',
  'sort_by'   => 'num_employees:desc'
}

client.collections['companies'].documents.search(search_parameters)
```

  </template>
  <template v-slot:Dart>

```dart
final searchParameters = {
  'q': 'stark',
  'query_by': 'company_name',
  'filter_by': 'num_employees:>100',
  'sort_by': 'num_employees:desc'
};

await client.collection('companies').documents.search(searchParameters);
```

  </template>
  <template v-slot:Java>

```java
SearchParameters searchParameters = new SearchParameters()
                                        .q("stark")
                                        .queryBy("company_name")
                                        .filterBy("num_employees:>100")
                                        .sortBy("num_employees:desc");
SearchResult searchResult = client.collections("companies").documents().search(searchParameters);
```

  </template>
  <template v-slot:Go>

```go
searchParameters := &api.SearchCollectionParams{
  Q:        pointer.String("stark"),
  QueryBy:  pointer.String("company_name"),
  FilterBy: pointer.String("num_employees:>100"),
  SortBy:   pointer.String("num_employees:desc"),
}

client.Collection("companies").Documents().Search(context.Background(), searchParameters)
```

  </template>
  <template v-slot:Swift>

```swift
let searchParameters = SearchParameters(
  q: "stark",
  queryBy: "company_name",
  filterBy: "num_employees:>100",
  sortBy: "num_employees:desc"
)
let (searchResult, response) = try await client.collection(name: "companies").documents().search(searchParameters, for: Company.self)
```

  </template>
  <template v-slot:Shell>

```bash
curl -H "X-TYPESENSE-API-KEY: ${TYPESENSE_API_KEY}" \
"http://localhost:8108/collections/companies/documents/search\
?q=stark&query_by=company_name&filter_by=num_employees:>100\
&sort_by=num_employees:desc"
```

  </template>
</Tabs>

**Sample Response**

<Tabs :tabs="['JSON']">
  <template v-slot:JSON>

```json
{
  "facet_counts": [],
  "found": 1,
  "out_of": 1,
  "page": 1,
  "request_params": {
    "collection_name": "companies",
    "per_page": 10,
    "q": "stark"
  },
  "search_time_ms": 1,
  "hits": [
    {
      "highlights": [
        {
          "field": "company_name",
          "snippet": "<mark>Stark</mark> Industries",
          "matched_tokens": ["Stark"]
        }
      ],
      "document": {
        "id": "124",
        "company_name": "Stark Industries",
        "num_employees": 5215,
        "country": "USA"
      },
      "text_match": 130916
    }
  ]
}
```

  </template>
</Tabs>

:::tip
Typesense paginates results by default, with a default page size of `10` hits per page.

You can control pagination using the `page` and `per_page` parameters, or use offset-based pagination using the `offset` and `limit` parameters. Read more about pagination in the section about [pagination parameter documentation](#pagination-parameters).
:::

When a `string[]` field is queried, the `highlights` structure will include the corresponding matching array indices of the snippets. For e.g:

<Tabs :tabs="['JSON']">
  <template v-slot:JSON>

```json
{
      ...
      "highlights": [
        {
          "field": "addresses",
          "indices": [0,2],
          "snippets": [
            "10880 <mark>Malibu</mark> Point, <mark>Malibu,</mark> CA 90265",
            "10000 <mark>Malibu</mark> Point, <mark>Malibu,</mark> CA 90265"
          ],
          "matched_tokens": [
            ["Malibu", "Malibu"],
            ["Malibu", "Malibu"]
          ]
        }
      ],
      ...
}
```

  </template>
</Tabs>

## Search Parameters

### Query parameters

| Parameter            | Required | Description                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
|:---------------------|:---------|:---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| <span id="q">q</span>                    | yes      | The query text to search for in the collection.<br><br>Use `q: "*"` (wildcard operator) as the search string to return all documents. This is typically useful when used in conjunction with `filter_by`.<br><br>For example, to return all documents that match a filter, use:`q=*&filter_by=num_employees:10`.<br><br> Surround words with double quotes to do an exact phrase search. Eg: Setting `q` to `"tennis ball"` (including the surrounding double quotes) will only return documents that have those two words in that exact order, without any typo tolerance. <br><br>To exclude words in your query explicitly, prefix the word with the `-` operator, e.g. `q: 'electric car -tesla'`.<br><br>A `q` made up of only punctuation or symbols (like `@` or `'`) returns no results, unless you've added those symbols to [`symbols_to_index`](./collections.md#schema-parameters).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| <span id="query_by">query_by</span>             | yes      | One or more field names that should be queried against. <br><br>Separate multiple fields with a comma: `company_name, country`.<br><br>The order of the fields is important: a record that matches on a field earlier in the list is considered more relevant than a record matched on a field later in the list. So, in the example above, documents that match on the `company_name` field are ranked above documents matched on the `country` field.<br><br>Only string and string array fields can be used for full-text search in the query_by parameter. When you specify an object or object array field, Typesense uses the object(s)' children's string and string array fields automatically. You can read more about nested object fields [here](./collections.md#indexing-nested-fields).<br><br>Typesense parses `q` with the `locale`, `token_separators`, `symbols_to_index` and stemming settings of the highest-weighted `query_by` field. See the note below this table.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| <span id="prefix">prefix</span>               | no       | Indicates that the last word in the query should be treated as a prefix, and not as a whole word. This is necessary for building autocomplete and instant search interfaces. Set this to `false` to disable prefix searching for all queried fields. <br><br>You can also control the behavior of prefix search on a per field basis. For example, if you are querying 3 fields and want to enable prefix searching only on the first field, use `?prefix=true,false,false`. The order should match the order of fields in `query_by`. If a single value is specified for `prefix` the same value is used for all fields specified in `query_by`.<br><br>Default: `true` (prefix searching is enabled for all fields).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| <span id="infix">infix</span>                | no       | Infix search can be used to find documents that contains a piece of text that appears in the middle of a word. For example, we can use infix search to locate the string `XYZ` within the word `AK1243XYZ6789`. <br><br> **NOTE:** Infix search is meant for searching on small fields like email addresses, phone numbers, identifiers etc where infix search is specifically useful. Therefore, infix search only uses the _first word_ in the query for searching. <br><br> Since infix searching requires an additional data structure, you have to enable it on a per-field basis like this:<br><br> ```{"name": "part_number", "type": "string", "infix": true }```<br><br>If infix index is enabled for this field, infix searching can be done on a per-field basis by sending a comma separated string parameter called infix to the search query. This parameter can have 3 values: <br> <ul><li>`off`: infix search is disabled, which is default</li><li>`always`: infix search is performed along with regular search</li><li>`fallback`: infix search is performed if regular search does not produce results</li></ul>For example, if you are querying two fields via `?query_by=title,part_number`, you can enable infix searching only for the `part_number` field, by sending `?infix=off,always` (in the same order of the fields in `query_by`).<br><br>There are also 2 parameters that allow you to control the extent of infix searching:<br><br>`max_extra_prefix` and `max_extra_suffix` which specify the maximum number of symbols before or after the query that can be present in the token. For example: query "K2100" has 2 extra symbols in "6PK2100". By default, any number of prefixes/suffixes can be present for a match. |
| <span id="pre_segmented_query">pre_segmented_query</span>  | no       | Set this parameter to `true` if you wish to split the search query into space separated words yourself. When set to `true`, we will only split the search query by space, instead of using the locale-aware, built-in tokenizer.<br><br>Default: `false`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| <span id="preset">preset</span>               | no       | The name of the [Preset](#presets) to use for this search. <br><br>Presets allow you to save a set of search parameters and use them at search time, with a single `preset` parameter. Read more about Presets [here](#presets).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| <span id="vector_query">vector_query</span>         | no       | Perform a nearest-neighbor vector query. Read more about [Vector Search](./vector-search.md).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| <span id="voice_query">voice_query</span>          | no       | Transcribe the base64-encoded speech recording, and do a search with the transcribed query. Read more about [Voice Query](./voice-search-query.md).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| <span id="stopwords">stopwords</span>            | no       | The name of the stopword set whose stopwords will be dropped from the search query. You can only use one stopword set per search. For more information on stopword sets, you can refer to the <RouterLink :to="`/${$site.themeConfig.typesenseLatestVersion}/api/stopwords.html`">Stopwords documentation</RouterLink>.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| <span id="validate_field_names-query">validate_field_names</span> | no       | Controls whether Typesense should validate if the fields exist in the schema. When set to false, Typesense will not throw an error if a field is missing. This is useful for programmatic grouping where not all fields may exist. <br><br>Default: `true`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |

:::warning Query tokenization follows the highest-weighted query_by field
Typesense tokenizes the search query once, using the `locale`, `token_separators`, `symbols_to_index` and stemming settings of the highest-weighted `query_by` field, and searches every queried field with those tokens.
Synonym expansion uses that field too.

The highest-weighted field is the first one in `query_by`, unless [`query_by_weights`](#query_by_weights) gives a later field a higher weight.

Each field still uses its own settings at index time.
So if the queried fields differ in these settings, a query token may not match how another field was tokenized.
:::

### Typo-Tolerance parameters

| Parameter                               | Required | Description                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
|:----------------------------------------|:---------|:------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| <span id="num_typos">num_typos</span>                               | no       | Maximum number of typographical errors (0, 1 or 2) that would be tolerated.<br><br>[Damerau–Levenshtein distance](https://en.wikipedia.org/wiki/Damerau%E2%80%93Levenshtein_distance) is used to calculate the number of errors.<br><br>You can also control `num_typos` on a per field basis. For example, if you are querying 3 fields and want to disable typo tolerance on the first field, use `?num_typos=0,1,1`. The order should match the order of fields in `query_by`. If a single value is specified for `num_typos` the same value is used for all fields specified in `query_by`. <br><br>Default: `2` (`num_typos` is `2` for *all* fields specified in `query_by`). |
| <span id="min_len_1typo">min_len_1typo</span>                           | no       | Minimum word length for 1-typo correction to be applied. The value of `num_typos` is still treated as the maximum allowed typos. <br><br>Default: `4`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| <span id="min_len_2typo">min_len_2typo</span>                           | no       | Minimum word length for 2-typo correction to be applied. The value of `num_typos` is still treated as the maximum allowed typos. <br><br>Default: `7`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| <span id="split_join_tokens">split_join_tokens</span>                       | no       | Treat space as typo: search for `q=basket ball` if `q=basketball` is not found or vice-versa. Splitting/joining of tokens will only be attempted if the original query produces no results. To always trigger this behavior, set value to `always`. To disable, set value to `off`. <br><br> To split on other special characters, you can use the `token_separators` setting (documented under [this table](./collections.md#schema-parameters))  when creating the collection.  <br><br>Default: `fallback`.                                                                                                                                                                      |
| <span id="typo_tokens_threshold">typo_tokens_threshold</span>                   | no       | If `typo_tokens_threshold` is set to a number `N`, if at least `N` results are not found for a search term, then Typesense will start looking for typo-corrected variations, until at least `N` results are found, up to a maximum of `num_typo` number of corrections. Set `typo_tokens_threshold` to `0` to disable typo tolerance.<br><br>Default: `1`                                                                                                                                                                                                                                                                                                                           |
| <span id="drop_tokens_threshold">drop_tokens_threshold</span>                   | no       | If `drop_tokens_threshold` is set to a number `N` and a search query contains multiple words (eg: `wordA wordB`), if at least `N` results with both `wordA` and `wordB` in the same document are not found, then Typesense will drop `wordB` and search for documents with just `wordA`. Typesense will keep dropping keywords like this left to right and/or right to left, until at least `N` documents are found. Words that have the least individual results are dropped first. Set `drop_tokens_threshold` to `0` to disable dropping of words (tokens).<br><br>Default: `1`                                                                                                  |
| <span id="drop_tokens_mode">drop_tokens_mode</span>                        | no       | Dictates the direction in which the words in the query must be dropped when the original words in the query do not appear in any document. <br><br>Values: `right_to_left` (default), `left_to_right`, `both_sides:3`<br><br> A note on `both_sides:3` - for queries upto 3 tokens (words) in length, this mode will drop tokens from both sides and exhaustively rank all matching results. If query length is greater than 3 words, Typesense will just fallback to default behavior of `right_to_left`                                                                                                                                                                           |
| <span id="enable_typos_for_numerical_tokens">enable_typos_for_numerical_tokens</span>       | no       | Set this parameter to `false` to disable typos on numerical query tokens. Default: `true`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| <span id="enable_typos_for_alpha_numerical_tokens">enable_typos_for_alpha_numerical_tokens</span> | no       | Set this parameter to `false` to disable typos on alphanumerical query tokens. Default: `true`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| <span id="synonym_num_typos">synonym_num_typos</span>                       | no       | Allow synonym resolution on typo-corrected words in the query. <br><br>Default: `0`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |


### Filter parameters

| Parameter                | Required | Description                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
|:-------------------------|:---------|:---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| <span id="filter_by">filter_by</span>                | no       | Filter conditions for refining your search results.<br><br>A field can be matched against one or more values.<br><br>Examples:<br>- `country: USA`<br>- `country: [USA, UK]` returns documents that have `country` of `USA` OR `UK`.<br><br>**Exact vs Non-Exact Filtering:**<br>To match a string field's full value verbatim, you can use the `:=` (exact match) operator. For eg: `category := Shoe` will match documents with `category` set as `Shoe` and not documents with a `category` field set as `Shoe Rack`. <br><br>Using the `:` (non-exact) operator will do a word-level partial match on the field, without taking token position into account (so is usually faster). Eg: `category:Shoe` will match records with `category` of `Shoe` or `Shoe Rack` or `Outdoor Shoe`. <br><br>Tip: If you have a field that doesn't have any spaces in the values across any documents and want to filter on it, you want to use the `:` operator to improve performance, since it will avoid doing token position checks. <br><br>**Escaping Special Characters:**<br>You can also filter using multiple values and use the backtick character to denote a string literal: <code>category:= [\`Running Shoes, Men\`, \`Sneaker (Men)\`, Boots]</code>.<br><br>**Negation:**<br>Not equals / negation is supported via the `:!=` operator, e.g. `author:!=JK Rowling` or `id:!=[id1, id2]`. You can also negate multiple values: `author:!=[JK Rowling, Gilbert Patten]`<br><br> To exclude results that _contains_ a specific string during filtering you can do `artist:! Jackson` will exclude all documents whose `artist` field value contains the word `jackson`.  <br><br>**Numeric Filtering:**<br>Filter documents with numeric values between a min and max value, using the range operator `[min..max]` or using simple comparison operators `>`, `>=` `<`, `<=`, `=`. <br><br>You can enable `"range_index": true` on the numerical field schema for fast range queries (will incur additional memory usage for the index though). <br><br>Examples:<br>-`num_employees:<40`<br>-`num_employees:[10..100]`<br>-`num_employees:[<10, >100]`<br>-`num_employees:[10..100, 140]` (Filter docs where value is between 10 to 100 or exactly 140).<br>-`num_employees:!= [10, 100, 140]` (Filter docs where value is **NOT** 10, 100 or 140).<br><br>**Multiple Conditions:**<br>You can separate multiple conditions with the `&&` operator.<br><br>Examples:<br>- `num_employees:>100 && country: [USA, UK]`<br>- `categories:=Shoes && categories:=Outdoor`<br><br>To do ORs across _different_ fields (eg: color is blue OR category is Shoe), you can use the ` \|\|` operator. <br><br>Examples:<br>- `color: blue \|\| category: shoe`<br>- `(color: blue \|\| category: shoe) && in_stock: true` <br><br>**Filtering Arrays:**<br>filter_by can be used with array fields as well. <br><br>For eg: If `genres` is a `string[]` field: <br><br>- `genres:=[Rock, Pop]` will return documents where the `genres` array field contains `Rock OR Pop`. <br>- `genres:=Rock && genres:=Acoustic` will return documents where the `genres` array field contains both `Rock AND Acoustic`. <br><br>**Filtering Nested Arrays of Objects:**<br>When filtering on fields inside nested array objects, you need to use a special syntax to ensure the filters are applied to the same object within the array. The syntax is: `<nested_field_parent>.{<filter_conditions>}`.<br><br>For eg, if you have a document like this: <br>`{"name": "Pasta", "ingredients": [ {"name": "cheese", "concentration": 40}, {"name": "spinach", "concentration": 10} ] }`<br><br>To filter on all dishes that have cheese with a concentration of less than 30, you would do:<br>`filter_by: ingredients.{name:=cheese && concentration:<30}` <br><br>**Prefix filtering:**<br> You can filter on records that begin with a given prefix string like this: <br><br> `company_name: Acm*` <br><br> This will will return documents where any of the words in the `company_name` field begin with `acm`, for e.g. a name like `Corporation of Acme`.  <br><br> You can combine the field-level match operator `:=` with prefix filtering like this: <br><br> `name := S*` <br><br>This will return documents that have `name: Steve Jobs` but not documents that have `name: Adam Stator`. <br><br>**Infix filtering:**<br> You can filter on records where a word contains a given string anywhere inside it, by surrounding the string with `*` like this: <br><br> `part_number: *K2100*` <br><br> This will return documents where any of the words in the `part_number` field contain `k2100`, for e.g. a part number like `6PK2100`. The field needs to have `"infix": true` set in the collection schema ([read more](#infix)). <br><br> Each infix filter value has to be a single word. To filter on two strings, use two conditions: `part_number: *PK* && part_number: *2100*`. <br><br>**Filtering on Missing Values:**<br> To filter on documents where an optional field is missing or `null`, use the special `_missing` value: <br><br> `color: _missing` <br><br> Use `color: !_missing` to return only documents that have a value for `color`. The field needs to have `"track_missing_values": true` set in the collection schema ([read more](./collections.md#field-parameters)). <br><br>**Geo Filtering:**<br> Read more about [GeoSearch and filtering](geosearch.md) in this dedicated section. <br><br>**Embedding Filters in API Keys:**<br> You can embed the `filter_by` parameter (or parts of it) in a Scoped Search API Key to set up conditional access control for documents and/or enforce filters for any search requests that use that API key. Read more about [Scoped Search API Key](api-keys.md#generate-scoped-search-key) in this dedicated section.   |
| <span id="enable_lazy_filter">enable_lazy_filter</span>       | no       | Applies the filtering operation incrementally / lazily. Set this to `true` when you are potentially filtering on large values but the tokens in the query are expected to match very few documents. Default: `false`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| <span id="max_filter_by_candidates">max_filter_by_candidates</span> | no       | Controls the number of similar words that Typesense considers during fuzzy search on `filter_by` values. Useful for controlling prefix matches like `company_name:Acm*`.<br><br>A negated prefix filter like `company_name:!= Acm*` returns an error when the prefix matches more words than this value, so you want to increase it to exclude a broader prefix.<br><br>Default: `4`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| <span id="validate_field_names-filter">validate_field_names</span>     | no       | Controls whether Typesense should validate if the filtered fields exist in the schema. When set to false, Typesense will not throw an error if a filtered field is missing. This is useful for programmatic filtering where not all fields may exist. <br><br>Default: `true`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |

### Ranking and Sorting parameters

| Parameter                      | Required | Description                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
|:-------------------------------|:---------|:----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| <span id="query_by_weights">query_by_weights</span>               | no       | The relative weight to give each `query_by` field when ranking results. Values can be between `0` and `127`. This can be used to boost fields in priority, when looking for matches.<br><br>Separate each weight with a comma, in the same order as the `query_by` fields. For eg: `query_by_weights: 1,1,2` with `query_by: field_a,field_b,field_c` will give equal weightage to `field_a` and `field_b`, and will give twice the weightage to `field_c` comparatively.<br><br>Default: If no explicit weights are provided, fields earlier in the `query_by` list will be considered to have greater weight.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| <span id="text_match_type">text_match_type</span>                | no       | In a multi-field matching context, this parameter determines how the representative text match score of a record is calculated. <br><br>Possible values: `max_score` (default), `max_weight` or `sum_score`. <br><br>In the default `max_score` mode, the best text match score across all fields are used as the representative score of this record. Field weights are used as tie breakers when 2 records share the same text match score.<br><br> In the `max_weight` mode, the text match score of the highest weighted field is used as the representative text relevancy score of the record.<br><br> The `sum_score` mode sums the field-level text match scores to arrive at a holistic document-level score.<br><br> Read more on [text match scoring](../../guide/ranking-and-relevance.md#text-match-score-type).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| <span id="sort_by">sort_by</span>                        | no       | A list of fields and their corresponding sort orders that will be used for ordering your results. Separate multiple fields with a comma. <br><br>Up to 3 sort fields can be specified in a single search query, and they'll be used as a tie-breaker - if the first value in the first `sort_by` field ties for a set of documents, the value in the second `sort_by` field is used to break the tie, and if that also ties, the value in the 3rd field is used to break the tie between documents. If all 3 fields tie, the document insertion order is used to break the final tie.<br><br>E.g. `num_employees:desc,year_started:asc`<br><br>This results in documents being sorted by `num_employees` in descending order, and if two records have the same `num_employees`, the `year_started` field is used to break the tie.<br><br>The text similarity score is exposed as a special `_text_match` field that you can use in the list of sorting fields.<br><br>If one or two sorting fields are specified, `_text_match` is used for tie breaking, as the last sorting field.<br><br>Default:<br><br>If no `sort_by` parameter is specified, results are sorted by: `_text_match:desc,default_sorting_field:desc`.<br><br>**Sorting on String Values**: Read more [here](#sorting-on-strings). <br><br>**Sorting on Missing Values**: Read more [here](#sorting-null-empty-or-missing-values). <br><br>**Sorting Based on Conditions** (aka Optional Filtering): Read more [here](#sorting-based-on-conditions).<br><br>**GeoSort**: When using [GeoSearch](geosearch.md), documents can be sorted around a given lat/long using `location_field_name(48.853, 2.344):asc`. You can also sort by additional fields within a radius. Read more [here](geosearch.md#sorting-by-additional-attributes-within-a-radius). |
| <span id="prioritize_exact_match">prioritize_exact_match</span>         | no       | By default, Typesense prioritizes documents whose field value matches exactly with the query. Set this parameter to `false` to disable this behavior. <br><br>Default: `true`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| <span id="prioritize_token_position">prioritize_token_position</span>      | no       | Make Typesense prioritize documents where the query words appear earlier in the text.<br><br>Default: `false`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| <span id="prioritize_num_matching_fields">prioritize_num_matching_fields</span> | no       | Make Typesense prioritize documents where the query words appear in more number of fields.<br><br>Default: `true`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| <span id="pinned_hits">pinned_hits</span>                    | no       | A list of records to unconditionally include in the search results at specific positions.<br><br>An example use case would be to feature or promote certain items on the top of search results.<br><br>A comma separated list of `record_id:hit_position`. Eg: to include a record with ID 123 at Position 1 and another record with ID 456 at Position 5, you'd specify `123:1,456:5`.<br><br>You could also use the Curation feature to override search results based on rules. Curations are applied first, followed by pinned_hits and finally hidden_hits.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| <span id="hidden_hits">hidden_hits</span>                    | no       | A list of records to unconditionally hide from search results.<br><br>A comma separated list of `record_ids` to hide. Eg: to hide records with IDs 123 and 456, you'd specify `123,456`.<br><br>You could also use the Curation feature to override search results based on rules. Curations are applied first, followed by pinned_hits and finally hidden_hits.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| <span id="filter_curated_hits">filter_curated_hits</span>            | no       | Whether the `filter_by` condition of the search query should be applicable to curated results (curation definitions, pinned hits, hidden hits, etc.). <br><br>Default: `false`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| <span id="enable_curations">enable_curations</span>               | no       | If you have some curation sets defined but want to disable all of them for a particular search query, set `enable_curations` to `false`. <br><br>Default: `true`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| <span id="curation_tags">curation_tags</span>                  | no       | You can trigger particular curation rules that you've tagged using their tag name(s) in this search parameter. Read more [here](./curation.md#add-tags-to-rules).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| <span id="enable_synonyms">enable_synonyms</span>                | no       | If you have some synonyms defined but want to disable all of them for a particular search query, set `enable_synonyms` to `false`. <br><br>Default: `true`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| <span id="synonym_prefix">synonym_prefix</span>                 | no       | Allow synonym resolution on word prefixes in the query. <br><br>Default: `false`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| <span id="demote_synonym_match">demote_synonym_match</span>                 | no       | When set to `true`, search results that matched via synonyms will be demoted in ranking, appearing below results that have a direct match. This can help prioritize more exact matches when synonyms are present for a query. <br><br>Default: `false`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| <span id="max_candidates">max_candidates</span>                 | no       | Control the number of similar words that Typesense considers for prefix and typo searching .<br><br>Default: `4` (or `10000` if `exhaustive_search` is enabled). <br><br>For e.g. Searching for "ap", will match records with "apple", "apply", "apart", "apron", or any of hundreds of similar words that start with "ap" in your dataset. Also, searching for "jofn", will match records with "john", "joan" and all similar variations that are 1-typo away in your dataset. <br><br>But for performance reasons, Typesense will only consider the top `4` prefixes and typo variations by default. The `4` is what is configurable using the `max_candidates` search parameter. <br><br> In short, if you search for a short term like say "a", and not all the records you expect are returned, you want to increase `max_candidates` to a higher value and/or change the [`default_sorting_field`](./collections.md#schema-parameters) in the collection schema to define "top" using some popularity score in your records.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |

### Pagination parameters

| Parameter | Required | Description                                                                                                                                                                                                                                                                                  |
|:----------|:---------|:---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| <span id="page">page</span>      | no       | Results from this specific page number would be fetched.<br><br>Page numbers start at `1` for the first page.<br><br>Default: `1`                                                                                                                                                            |
| <span id="per_page">per_page</span>  | no       | Number of hits to fetch.<br><br>When `group_by` is used, `per_page` refers to the number of _groups_ to fetch per page, in order to properly preserve pagination. <br><br>Default: `10` <br><br> NOTE: Only upto 250 hits (or groups of hits when using `group_by`) can be fetched per page. |
| <span id="offset">offset</span>    | no       | Identifies the starting point to return hits from a result set. Can be used as an alternative to the `page` parameter.                                                                                                                                                                       |
| <span id="limit">limit</span>     | no       | Number of hits to fetch. Can be used as an alternative to the `per_page` parameter. Default: `10`.                                                                                                                                                                                           |


### Faceting parameters

| Parameter              | Required | Description                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
|:-----------------------|:---------|:----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| <span id="facet_by">facet_by</span>               | no       | A list of fields that will be used for faceting your results on. Separate multiple fields with a comma.<br><br> To facet on every field that has faceting enabled in the schema, use `facet_by=*`. With `*`, Typesense will only return facet values that occur in at least half of the hits, which you can change using [`facet_min_occurrence_ratio`](#facet_min_occurrence_ratio).<br><br> Facet values can be sorted in alphabetical order for display by associating a `sort_by` parameter, e.g. `phone(sort_by: _alpha:asc)`. You can also sort facets on the value of a sibling field like this: `recipe.name(sort_by: recipe.calories:asc)`.<br><br> To facet on numerical ranges, you can specify labels for the ranges, e.g. `"facet_by": "rating(Average:[0, 3], Good:[3, 4], Great:[4, 5])"` ([read more](#facet-ranges))<br><br>To do faceting on referenced collection you can specify joined collection name followed by facet field like `facet_by=$Customers(product_price)` ([read more](#facet-referencing))                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| <span id="facet_strategy">facet_strategy</span>         | no       | Typesense supports two strategies for efficient faceting, and has some built-in heuristics to pick the right strategy for you. The valid values for this parameter are `exhaustive`, `top_values` and `automatic` (default). <br><br>`exhaustive`:  in this strategy, once we have the list of matching documents, we’ll simply iterate through each document’s `facet_by fields`, and sum up the number of documents for each unique facet value. This is effective when the number of documents is small (less than few tens of thousands of docs) and/or when the number of facet values requested (as defined by `max_facet_values`) is large. <br><br> `top_values`: in this strategy, once we have the list of matching documents, we’ll look up each facet field’s value in a reverse index that stores a mapping of `{facet_field_value => [list of all documents that have this value]}`. We’ll then find the intersection of these two lists of documents (the list of matching documents and the list of all documents that have this facet field value), and the length of the intersected list will give us the facet count. This strategy is efficient if we have a large number of hits, since we only have to do intersections on the top facet values (the values that have the largest number of documents in the reverse index). However, if the number of facet values to fetch (as configured by `max_facet_values`) is sufficiently large and the number of hits is small, then this strategy becomes less efficient, compared to the `exhaustive` strategy. Another downside of this approach is that it will not return an exact count for `total_values` in the facet stats because we only consider only consider limited number of facets for facet count intersections.<br><br> `automatic`: Typesense will pick an ideal strategy based on the heuristics described above and is the default value for this parameter. |
| <span id="max_facet_values">max_facet_values</span>       | no       | Maximum number of facet values to be returned. <br><br>Default: `10`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| <span id="facet_min_occurrence_ratio">facet_min_occurrence_ratio</span> | no | When faceting with `facet_by=*`, only facet values that occur in at least this fraction of the hits are returned. For eg: with `0.5` and 1000 hits, a facet value has to occur in at least 500 of them. Fields that are left with no facet values are not returned.<br><br>Set this to `0` to return all facet values.<br><br>Default: `0.5`. |
| <span id="facet_query">facet_query</span>            | no       | Facet values that are returned can now be filtered via this parameter. The matching facet text is also highlighted. For example, when faceting by `category`, you can set `facet_query=category:shoe` to return only facet values that contain the prefix "shoe".<br><br>For facet queries, if a `per_page` parameter is not specified, it will default to `0`, thereby returning only facets and not hits. If you want hits as well, be sure to set `per_page` to a non-zero value.<br><br>Use the `facet_query_num_typos` parameter to control the _fuzziness_ of this facet value filter.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| <span id="facet_query_num_typos">facet_query_num_typos</span>  | no       | Controls the _fuzziness_ of the facet query filter. Default: `2`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| <span id="facet_return_parent">facet_return_parent</span>    | no       | Pass a comma separated string of nested facet fields whose parent object should be returned in facet response. For e.g. when you set this to `"color.name"`, this will return the parent `color` object as parent property in the facet response.Dynamic fields can be passed using wildcards like `"product.color.*"` which will return parent for all facets like `"product.color.red"`, `"product.color.blue"`. Pure wildcard are also supported like `facet_return_parent=*` which will return parent object of all found facet fields.<br><br>This also works for facets on a referenced collection ([read more](#facet-referencing)).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| <span id="facet_sample_percent">facet_sample_percent</span>   | no       | Percentage of hits that will be used to estimate facet counts. <br><br>Facet sampling is helpful to improve facet computation speed for large datasets, where the exact count is not required in the UI.<br><br>Default: `100` (sampling is disabled by default).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| <span id="facet_sample_threshold">facet_sample_threshold</span> | no       | Minimum number of hits above which the facet counts are sampled. <br><br>Facet sampling is helpful to improve facet computation speed for large datasets, where the exact count is not required in the UI.<br><br>Default: `0`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| <span id="facet_sample_slope">facet_sample_slope</span> | no       | Controls how steeply we want the `facet_sample_percent` to fall as the collection grows. Useful to make `facet_sample_percent` dynamic as per collection size. If the collection grows beyond facet_sample_threshold, the percentage slides downward on a straight-line “slope”.<br><br>`facet_sample_threshold` should be non-zero for `facet_sample_slope` to be effective.<br><br>Default: `0`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| <span id="validate_field_names-facet">validate_field_names</span>   | no       | Controls whether Typesense should validate if the faceted fields exist in the schema. When set to false, Typesense will not throw an error if a faceted field is missing. This is useful for programmatic faceting where not all facets may exist. <br><br>Default: `true`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |


### Grouping parameters

| Parameter            | Required | Description                                                                                                                                                                                                                                                                                              |
|:---------------------|:---------|:---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| <span id="group_by">group_by</span>             | no       | You can aggregate search results into groups or buckets by specify one or more `group_by` fields. Separate multiple fields with a comma.<br><br>NOTE: To group on a particular field, it must be a faceted field.<br><br>E.g. `group_by=country,company_name`                                            |
| <span id="group_limit">group_limit</span>          | no       | Maximum number of hits to be returned for every group. If the `group_limit` is set as `K` then only the top K hits in each group are returned in the response.<br><br>Default: `3`                                                                                                                       |
| <span id="group_missing_values">group_missing_values</span> | no       | Setting this parameter to `true` will place all documents that have a `null` value in the `group_by` field, into a single group. Setting this parameter to `false`, will cause each document with a `null` value in the `group_by` field to not be grouped with other documents. <br><br>Default: `true` |
| <span id="validate_field_names-group">validate_field_names</span> | no       | Controls whether Typesense should validate if the grouped fields exist in the schema. When set to false, Typesense will not throw an error if a grouped field is missing. This is useful for programmatic grouping where not all fields may exist. <br><br>Default: `true`                               |
| <span id="group_max_candidates">group_max_candidates</span> | no       | Overrides the behavior of `group_by` queries introduced in [v29.0](https://typesense.org/docs/29.0/api/#deprecations-behavior-changes) where `found` value is an approximation. When `group_max_candidates` is passed, `found` will be accurate up until its value.

### Results parameters

| Parameter                  | Required | Description                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
|:---------------------------|:---------|:-----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| <span id="include_fields">include_fields</span>             | no       | Comma-separated list of fields from the document to include in the search result.                                                                                                                                                                                                                                                                                                                                                                                      |
| <span id="exclude_fields">exclude_fields</span>             | no       | Comma-separated list of fields from the document to exclude in the search result. <br/><br>You can use this parameter in a scoped API key to exclude / hide potentially sensitive fields like `out_of` and `search_time_ms` from the search API response. <br><br> Tip: If your documents contain [vector fields](./vector-search.md), it's usually a good idea to add that field name to `exclude_fields` to save on network bandwidth and prevent wasted CPU cycles. |
| <span id="highlight_fields">highlight_fields</span>           | no       | Comma separated list of fields that should be highlighted **with snippetting**. The snippet is the part of the text that contains the most number of matching tokens and these tokens are also available as `matched_tokens` in the response. <br /><br />You can use this parameter to highlight fields that you don't query for, as well. <br><br>Default: all queried fields will be highlighted. <br><br> Set to `none` to disable snippetting fully.              |
| <span id="highlight_full_fields">highlight_full_fields</span>      | no       | Comma separated list of fields which should be highlighted fully **without snippeting**.<br><br>Default: all fields will be snippeted.  <br><br> Set to `none` to disable highlighting fully.                                                                                                                                                                                                                                                                          |
| <span id="highlight_affix_num_tokens">highlight_affix_num_tokens</span> | no       | The number of tokens that should surround the highlighted text on each side. This controls the length of the snippet. <br><br>Default: `4`                                                                                                                                                                                                                                                                                                                             |
| <span id="highlight_start_tag">highlight_start_tag</span>        | no       | The start tag used for the highlighted snippets.<br><br>Default: `<mark>`                                                                                                                                                                                                                                                                                                                                                                                              |
| <span id="highlight_end_tag">highlight_end_tag</span>          | no       | The end tag used for the highlighted snippets.<br><br>Default: `</mark>`                                                                                                                                                                                                                                                                                                                                                                                               |
| <span id="enable_highlight_v1">enable_highlight_v1</span>        | no       | Flag for disabling the deprecated, old highlight structure in the response.<br><br>Default: `true`                                                                                                                                                                                                                                                                                                                                                                     |
| <span id="snippet_threshold">snippet_threshold</span>          | no       | Field values under this length will be fully highlighted, instead of showing a snippet of relevant portion.<br><br>Default: `30`                                                                                                                                                                                                                                                                                                                                       |
| <span id="limit_hits">limit_hits</span>                 | no       | Maximum number of hits that can be fetched from the collection. Eg: `200`<br><br>`page * per_page` should be less than this number for the search request to return results.<br><br>Default: `1000000`. The server's `--max-limit-hits` flag caps this value ([read more](./server-configuration.md#search-limits)).<br><br>You'd typically want to generate a scoped API key with this parameter embedded and use that API key to perform the search, so it's automatically applied and can't be changed at search time.                                                             |
| <span id="search_cutoff_ms">search_cutoff_ms</span>           | no       | Typesense will attempt to return results early if the cutoff time has elapsed. This is not a strict guarantee.<br><br>Default: `30000` (30 seconds).                                                                                                                                                                                                                                                          |
| <span id="exhaustive_search">exhaustive_search</span>          | no       | Setting this to `true` will make Typesense consider all variations of prefixes and typo corrections of the words in the query exhaustively, without stopping early when enough results are found (`drop_tokens_threshold` and `typo_tokens_threshold` configurations are ignored). <br><br>Default: `false`                                                                                                                                                            |

### Caching parameters

| Parameter | Required | Description                                                                                                                                                                                                                                                                                                                                                  |
|:----------|:---------|:-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| <span id="use_cache">use_cache</span> | no       | Enable server side caching of search query results. By default, caching is disabled.<br><br>When using <RouterLink :to="`/${$site.themeConfig.typesenseLatestVersion}/api/federated-multi-search.html`">multi_search</RouterLink>, this parameter needs to be specified as a URL query parameter, and NOT in the POST request body. <br><br>Default: `false` |
| <span id="cache_ttl">cache_ttl</span> | no       | The duration (in seconds) that determines how long the search query is cached. This value can only be set as part of a [scoped API key](./api-keys.md#generate-scoped-search-key).<br><br>Default: `60`                                                                                                                                                      |

## Filter Results

You can use the `filter_by` search parameter to filter results by a particular value(s) or logical expressions.

For eg: if you have dataset of movies, you can apply a filter to only return movies in a certain genre or published after a certain date, etc.

🔗 You'll find detailed documentation for `filter_by` in the [Filter Parameters](#filter-parameters) table above.

## Facet Results

You can use the `facet_by` search parameter to have Typesense return aggregate counts of values for one or more fields.
For integer fields, Typesense will also return min, max, sum and average values, in addition to counts.

🔗 You'll find detailed documentation for `facet_by` in the [Facet Parameters](#faceting-parameters) table above.

**Example**: if you have a [dataset of songs](https://songs-search.typesense.org/) like in the screenshot below,
the **_count_** next to each of the "Release Dates" and "Artists" on the left is obtained by faceting on the `release_date` and `artist` fields.

![Faceting Usecase Example](~@images/faceting_usecase_example.png)

This is useful to show users a summary of results, so they can refine the results further to get to what they're looking for efficiently.

Note that you need to enable faceting for fields in the [Collection Schema](./collections.md#create-a-collection) before using it in `facet_by` like this:

```json{4}
{
  fields: [
    {
      facet: true,
      name: "<field>",
      type: "<datatype>"
    }
  ]
}
```

### Sorting facet values

Facet values can be sorted in alphabetical order for display by associating a `sort_by` parameter, e.g. `phone(sort_by: _alpha:asc)`.

You can also sort facets on the value of a sibling field like this: `recipe.name(sort_by: recipe.calories:asc)`

### Mapping facet strings

Pass a comma separated string of nested facet fields into the `facet_return_parent` parameter, whose parent object should be returned in facet response.

For e.g. when you set this to `facet_return_parent: color.name`, this will return the parent `color` object as parent property in the facet response.

### Facet ranges

For numerical fields, you can provide a list of ranges and corresponding labels on which the documents should be
faceted upon.

For example, if your documents contain a `rating` field, and you want to facet the ratings as
`average`, `good` and `great`, you can do so like this:

```json
{
  "facet_by": "rating(Average:[0, 3], Good:[3, 4], Great:[4, 5])"
}
```

This will bucket the `rating` values into the ranges requested and count the documents in each of the ranges to
produce the facet counts.

NOTE: range start values are inclusive, but the range end values are exclusive in nature.

You can leave start / end range value blank to cover the minimum / maximum value respectively. In the example below,
the max range value is omitted so that the `others` facet label will cover all values greater than or equal to 100.

```json
{
  "facet_by": "price(economy:[0, 100], others:[100, ])"
}
```

Faceting by range requires the field to have `sort` property enabled. This is enabled by default for all numerical fields,
unless you've explicitly configured otherwise.

### Facet Referencing
For faceting on referenced joined collection, you can pass it via `facet_by` param like below,

```shell
$<collection>(<facet_field1>, <facet_field2>, ...)
```
For example, for searching in `products` collection and referencing facet field in `customers` collection, we can pass the search query like following,

```shell
curl -H "X-TYPESENSE-API-KEY: ${TYPESENSE_API_KEY}"\
"http://localhost:8108/collections/products/documents/search\
?q=*&filter_by=$Customers(customer_id: customer_a)&facet_by=$Customers(product_price)"
```
Note: Facet referencing won't work if all of the following are true:
  * No filter references are available.
  * The document has no references.
  * The joined collection has no references.

To get the referenced document that each facet value came from, pass the name of the referenced field you facet on, `product_price` here, in the `facet_return_parent` parameter:

```shell
curl -H "X-TYPESENSE-API-KEY: ${TYPESENSE_API_KEY}"\
"http://localhost:8108/collections/products/documents/search\
?q=*&filter_by=$Customers(customer_id: customer_a)&facet_by=$Customers(product_price)\
&facet_return_parent=product_price"
```

Each facet value will have the matching `Customers` document as its `parent` property.


🔗 You'll find detailed documentation for `facet_by` in the [Faceting Parameters](#faceting-parameters) table above.

## Sort Results

You can use the `sort_by` search parameter to sort results by upto 3 fields in a tie-breaking mechanism -
if the first field has the same values, then the second field is used. If the 1st and 2nd fields have the same values, then the 3rd field is used to break the tie.

The text similarity score is exposed as a special `_text_match` field that you can use in the list of sorting fields.

🔗 You'll find detailed documentation for `sort_by` in the [Ranking Parameters](#ranking-parameters) table above.

### Sorting on numeric values

Sorting is enabled by default on all numeric and boolean values. You can directly use these fields in the `sort_by` parameter.

### Sorting on strings

Sorting on a string field is only allowed if that field has the `sort` property enabled in the collection schema.

For e.g. here's a collection schema where sorting is allowed on the `email` string field.

```json{8}
{
  "name": "users",
  "fields": [
    {"name": "name", "type": "string" },
    {
      "name": "email",
      "type": "string",
      "sort": true
    }
  ]
}
```

In the `users` collection defined above, the `email` field can be sorted upon, but the `name` field is not sortable.

:::tip
Sorting on a string field requires the construction of a separate index that can consume a lot of memory
for long string fields (like `description`) or in large datasets. So, care must be taken to enable sorting on only
relevant string fields.
:::

### Sorting based on conditions

You can sort documents based on any expressions that evaluate to either `true` or `false`, using the special `_eval(<expression>)` operation as a `sort_by` parameter.

The syntax for the expression inside `_eval()` is the same as the [`filter_by` search parameter](#filter-parameters), so we also call this feature "Optional Filtering".

For eg:

```json
{
  "sort_by": "_eval(in_stock:true):desc,popularity:desc"
}
```

This will result in documents where `in_stock` is set to `true` to be ranked first, followed by documents where `in_stock` is set to `false`.

You can combine expressions, much like in the `filter_by` search parameter, using logical operators:

```json
{
  "sort_by": "_eval(has_relevant_experience:true && location:(48.853,2.344,5.1 km)):desc,application_date:desc"
}
```

This will prioritize candidates that have relevant work experience and are located within a 5 kilometer radius from the headquarters.

### Sorting based on filter score

Instead of sorting on just `true / false` values like above, we can also provide custom scores to the records matching a bunch of filter clauses.

For example, if we have a `shoes` collection and if we wish to rank all `Nike` shoes ahead of `Adidas` shoes, we can do:

```json
{
  "sort_by": "_eval([ (brand:Nike):3, (brand:Adidas):2 ]):desc"
}
```

There can be as many expressions as needed in the `_eval` and each of those expressions can be as complex as
standard `filter_by` expressions.

`_eval` gives a record the score of the first expression it matches, in the order they're listed (`mode: first_match`).
To add up the scores of all the expressions a record matches, use `mode: sum`:

```json
{
  "sort_by": "_eval([ (brand:Nike):3, (on_sale:true):2, (in_stock:true):1 ], mode: sum):desc"
}
```

So a Nike shoe that's on sale and in stock gets a score of `6`, and a Nike shoe that's only in stock gets `4`.

### Sorting null, empty or missing values

For optional numerical fields, missing or `null` values are always sorted to the end _regardless_ of the sort order.

In the case of optional string fields, empty (`""`), missing or `null` string values are considered to
have the "highest" value, so on ascending sort, these values are placed at the end of the results. Likewise,
on descending sort, these values are placed at the top of the results.

For both numerical and string fields, you can use the `missing_values` parameter to alter this behavior.
For example, here's how you can ensure that titles with null/empty/missing values are present at the top of the result
set in an ascending sort:

```shell
sort_by=title(missing_values: first):asc
```

Likewise, to ensure that null/empty/missing values appear at the end of the results in a descending sort:

```shell
sort_by=title(missing_values: last):desc
```

The possible values of `missing_values` are: `first` or `last`.


### Random Sorting

You can randomly sort search results using the special `_rand()` parameter in `sort_by`. You can optionally provide a seed value, which must be a positive integer.

For example, with a specific seed:

```json
{
  "sort_by": "_rand(42)"
}
```

Or without a seed value, which will use the current timestamp as the seed:

```json
{
  "sort_by": "_rand()"
}
```

Using a specific seed value will produce the same random ordering across searches, which is useful when you want consistent randomization (e.g., for A/B testing or result sampling). Using `_rand()` without a seed will produce different random orderings on each request.

You can combine random sorting with other sort fields:

```json
{
  "sort_by": "_rand():desc,popularity:desc"
}
```

:::tip
- When no seed is provided, the current timestamp is used as the seed
- When a seed is provided, it must be a positive integer
- Using the same seed will produce the same random ordering
- Different seed values (or no seed) will produce different random orderings
:::

### Decay Function Sorting

Decay functions allow you to score and sort results based on how far they are from a target value, with the score decreasing according to various mathematical functions. This is particularly useful for:

- Boosting recent items in time-based sorting
- Implementing distance-based relevance
- Creating smooth falloffs in numeric ranges

You can use decay functions in the `sort_by` parameter with the following syntax:

```json
{
  "sort_by": "field_name(origin: value, func: function_name, scale: value, decay: rate):direction"
}
```

#### Parameters

| Parameter | Required | Description                                                                                             |
|-----------|----------|---------------------------------------------------------------------------------------------------------|
| <span id="decay-function-origin">`origin`</span>  | Yes      | The reference point from which the decay function is calculated. Must be an integer.                    |
| <span id="decay-function-func">`func`</span>    | Yes      | The decay function to use. Supported values: `gauss`, `linear`, `exp`, or `diff`                        |
| <span id="decay-function-scale">`scale`</span>   | Yes      | The distance from origin at which the score should decay by the decay rate. Must be a non-zero integer. |
| <span id="decay-function-offset">`offset`</span>  | No       | An offset to apply to the origin point. Must be an integer. Defaults to 0.                              |
| <span id="decay-function-decay">`decay`</span>   | No       | The rate at which scores decay, between 0.0 and 1.0. Defaults to 0.5.                                   |

#### Example

Let's say you have a collection of products with timestamps and want to sort them giving preference to items closer to a specific date:

```bash
curl -H "X-TYPESENSE-API-KEY: ${TYPESENSE_API_KEY}" \
"http://localhost:8108/collections/products/documents/search\
?q=smartphone\
&query_by=product_name\
&sort_by=timestamp(origin: 1728385250, func: gauss, scale: 1000, decay: 0.5):desc"
```

For a dataset with these records:
```json
{"product_name": "Samsung Smartphone", "timestamp": 1728383250}
{"product_name": "Vivo Smartphone", "timestamp": 1728384250}
{"product_name": "Oneplus Smartphone", "timestamp": 1728385250}
{"product_name": "Pixel Smartphone", "timestamp": 1728386250}
{"product_name": "Moto Smartphone", "timestamp": 1728387250}
```

The results would be ordered based on how close each timestamp is to the origin (1728385250), with scores decreasing according to the gaussian function:
1. Oneplus Smartphone (exact match with origin - highest score)
2. Pixel Smartphone (1000 units from origin - decayed score)
3. Vivo Smartphone (1000 units from origin - decayed score)
4. Moto Smartphone (2000 units from origin - further decayed score)
5. Samsung Smartphone (2000 units from origin - further decayed score)

#### Supported Functions

- `gauss`: Gaussian decay - smooth bell curve falloff
- `linear`: Linear decay - constant rate of decrease
- `exp`: Exponential decay - rapidly decreasing scores
- `diff`: Difference-based decay - simple linear difference from origin

:::tip
- The `decay` parameter determines how quickly scores decrease - lower values mean faster decay
- Use `gauss` for smooth falloff, `linear` for constant decrease, and `exp` for rapid decrease
- `scale` determines the distance at which scores decay by the specified rate
:::

### Sorting with a Pivot Value

You can sort results relative to a specific pivot value using the `diff` decay function with the `origin` parameter in `sort_by`. This is useful when you want to order items based on their distance from a reference point.

For example, if you have timestamps and want to sort based on proximity to a specific timestamp:

```json
{
  "sort_by": "timestamp(origin: 1728386250, func: diff):asc"
}
```

This will sort results so that:
- With `asc`: Values closest to the origin value appear first, followed by values further away
- With `desc`: Values furthest from the origin value appear first, followed by values closer to it

Example results when sorting in ascending order relative to origin value 1728386250:
```
timestamp: 1728386250 (exact match to origin)
timestamp: 1728387250 (1000 away from origin)
timestamp: 1728385250 (1000 away from origin)
timestamp: 1728384250 (2000 away from origin)
timestamp: 1728383250 (3000 away from origin)
```

You can combine pivot sorting with other sort fields:

```json
{
  "sort_by": "timestamp(origin: 1728386250, func: diff):asc,popularity:desc"
}
```

This feature is useful for:
- Sorting by proximity to a reference date/time
- Organizing numerical values around a target number
- Creating "closer to" style sorting experiences

Note: The `diff` function computes the absolute distance from the origin value. If you need to exclude values within a certain radius, you can use the `offset` parameter:

```json
{
  "sort_by": "timestamp(origin: 1728386250, func: diff, offset: 1000):asc"
}
```

This excludes values within 1000 units of the origin from the distance calculation.

## Text Match Score Bucketing

When sorting by text match score (`_text_match`), Typesense offers two different approaches to bucket your results: `buckets` and `bucket_size`. Both parameters allow you to group results with similar relevance scores together before applying secondary sorting criteria.

### Using the `buckets` Parameter

The `buckets` parameter divides your results into a specified number of equal-sized groups:

```json
{
  "sort_by": "_text_match(buckets: 10):desc,weighted_score:desc"
}
```

This approach:
1. Takes all matching results
2. Divides them into the specified number of equal-sized buckets (e.g., 10 buckets)
3. Forces all results within each bucket to have the same text match score
4. Applies the secondary sort criteria (e.g., `weighted_score`) within each bucket

For example, if you have 100 results and specify `buckets: 10`, each bucket will contain 10 results that will be treated as having equal relevance, then sorted by the secondary criterion.

### Using the `bucket_size` Parameter

Alternatively, the `bucket_size` parameter groups results into fixed-size buckets:

```json
{
  "sort_by": "_text_match(bucket_size: 3):desc,points:desc"
}
```

For example, if you search for "mark" against these records:
```json
[
  {"title": "Mark Antony", "points": 100},
  {"title": "Marks Spencer", "points": 200},
  {"title": "Mark Twain", "points": 100},
  {"title": "Mark Payne", "points": 300},
  {"title": "Marks Henry", "points": 200},
  {"title": "Mark Aurelius", "points": 200}
]
```

With `bucket_size: 3`, Typesense will:
1. Group the results into buckets of 3 records based on text match scores
2. Within each bucket, sort by points in descending order

This ensures that records with similar text match relevance stay together while being ordered by points within their relevance group.

The `bucket_size` parameter accepts:
- Any positive integer: Groups results into buckets of that size
- `0`: Disables bucketing (default behavior)

### Choosing Between `buckets` and `bucket_size`

- Use `buckets` when you want to ensure a specific number of relevance groups, regardless of the total number of results
- Use `bucket_size` when you want to maintain consistent bucket sizes, regardless of the total number of results
- A smaller number of `buckets` or larger `bucket_size` means more emphasis on the secondary sort field
- When `bucket_size` is larger than the number of results, no bucketing occurs

## Group Results

You can aggregate search results into groups or buckets by specify one or more `group_by` fields.

Grouping hits this way is useful in:

* **Deduplication**: By using one or more `group_by` fields, you can consolidate items and remove duplicates in the search results. For example, if there are multiple shoes of the same size, by doing a `group_by=size&group_limit=1`, you ensure that only a single shoe of each size is returned in the search results.
* **Correcting skew**: When your results are dominated by documents of a particular type, you can use `group_by` and `group_limit` to correct that skew. For example, if your search results for a query contains way too many documents of the same brand, you can do a `group_by=brand&group_limit=3` to ensure that only the top 3 results of each brand is returned in the search results.

:::tip
To group on a particular field, it must be a faceted field.
:::

Grouping returns the hits in a nested structure, that's different from the plain JSON response format we saw earlier. Let's repeat the query we made earlier with a `group_by` parameter:

<Tabs :tabs="['JavaScript','PHP','Python','Ruby','Dart','Java','Go','Swift','Shell']">
  <template v-slot:JavaScript>

```js
let searchParameters = {
  'q'            : 'stark',
  'query_by'     : 'company_name',
  'filter_by'    : 'num_employees:>100',
  'sort_by'      : 'num_employees:desc',
  'group_by'     : 'country',
  'group_limit'  : '1'
}

client.collections('companies').documents().search(searchParameters)
```

  </template>

  <template v-slot:PHP>

```php
$searchParameters = [
  'q'           => 'stark',
  'query_by'    => 'company_name',
  'filter_by'   => 'num_employees:>100',
  'sort_by'     => 'num_employees:desc',
  'group_by'    => 'country',
  'group_limit' => '1'
];

$client->collections['companies']->documents->search($searchParameters);
```

  </template>
  <template v-slot:Python>

```py
search_parameters = {
  'q'           : 'stark',
  'query_by'    : 'company_name',
  'filter_by'   : 'num_employees:>100',
  'sort_by'     : 'num_employees:desc',
  'group_by'    : 'country',
  'group_limit' : '1'
}

client.collections['companies'].documents.search(search_parameters)
```

  </template>
  <template v-slot:Ruby>

```rb
search_parameters = {
  'q'           => 'stark',
  'query_by'    => 'company_name',
  'filter_by'   => 'num_employees:>100',
  'sort_by'     => 'num_employees:desc',
  'group_by'    => 'country',
  'group_limit' => '1'
}

client.collections['companies'].documents.search(search_parameters)
```

  </template>
  <template v-slot:Dart>

```dart
final searchParameters = {
  'q': 'stark',
  'query_by': 'company_name',
  'filter_by': 'num_employees:>100',
  'sort_by': 'num_employees:desc',
  'group_by': 'country',
  'group_limit': '1'
};

await client.collection('companies').documents.search(searchParameters);
```

  </template>
  <template v-slot:Java>

```java
SearchParameters searchParameters = new SearchParameters()
                                        .q("stark")
                                        .queryBy("company_name")
                                        .filterBy("num_employees:>100")
                                        .sortBy("num_employees:desc")
                                        .groupBy("country")
                                        .groupLimit(1);
SearchResult searchResult = client.collections("companies").documents().search(searchParameters);
```
  </template>
  <template v-slot:Go>

```go
searchParameters := &api.SearchCollectionParams{
  Q:          pointer.String("stark"),
  QueryBy:    pointer.String("company_name"),
  FilterBy:   pointer.String("num_employees:>100"),
  SortBy:     pointer.String("num_employees:desc"),
  GroupBy:    pointer.String("country"),
  GroupLimit: pointer.Int(1),
}

client.Collection("companies").Documents().Search(context.Background(), searchParameters)
```
  </template>
  <template v-slot:Swift>

```swift
let searchParameters = SearchParameters(
  q: "stark",
  queryBy: "company_name",
  filterBy: "num_employees:>100",
  sortBy: "num_employees:desc",
  groupBy: "country",
  groupLimit: 1
)
let (searchResult, response) = try await client.collection(name: "companies").documents().search(searchParameters, for: Company.self)
```

  </template>
  <template v-slot:Shell>

```bash
curl -H "X-TYPESENSE-API-KEY: ${TYPESENSE_API_KEY}" \
"http://localhost:8108/collections/companies/documents/search\
?q=stark&query_by=company_name&filter_by=num_employees:>100\
&sort_by=num_employees:desc&group_by=country&group_limit=1"
```

  </template>
</Tabs>

<Tabs :tabs="['JSON']">
  <template v-slot:JSON>

```json
{
  "facet_counts": [],
  "found": 1,
  "out_of": 1,
  "page": 1,
  "request_params": {
    "collection_name": "companies",
    "per_page": 10,
    "q": "stark"
  },
  "search_time_ms": 1,
  "grouped_hits": [
    {
      "found": 3,
      "group_key": ["USA"],
      "hits": [
        {
          "highlights": [
            {
              "field": "company_name",
              "matched_tokens": ["Stark"],
              "snippet": "<mark>Stark</mark> Industries"
            }
          ],
          "document": {
            "id": "124",
            "company_name": "Stark Industries",
            "num_employees": 5215,
            "country": "USA"
          },
          "text_match": 130916
        }
      ]
    }
  ]
}
```

  </template>
</Tabs>

**Definition**

`GET ${TYPESENSE_HOST}/collections/:collection/documents/search`

### Sorting on group size

You can also sort the results by the sizes of the groups by using `_group_found` in the `sort_by` clause.

```json{2}
{
  "sort_by": "_group_found:desc"
}
```

You'll find detailed documentation for these grouping parameters in the [Grouping Parameters](#grouping-parameters) table above.

## Pagination

You can use the `page` and `per_page` search parameters to control pagination of results. You can also use offset-based pagination using the `offset` and `limit` parameters.

By default, Typesense returns the top 10 results (`page: 1`, `per_page: 10`).

You'll find detailed documentation for these pagination parameters in the [Pagination Parameters](#pagination-parameters) table above.

## Ranking

By default, Typesense ranks results by a `text_match` relevance score it calculates.

You can use various Search Parameters to influence the text match score, sort results by additional parameters and conditionally promote or hide results.
Read more in the [Ranking and Relevance Guide](../../guide/ranking-and-relevance.md).

## Presets

Search presets allow you to store a bunch of search parameters together, and reference them by a name. You can then
use this preset name when you make a search request, instead of passing all the search parameters individually
in each search request.

You can then change the preset configuration on the Typesense side, to change your search parameters, without having to re-deploy your application.

For example, you can create a preset configuration called a `listing_view` which does a wildcard search and sorts
the results by a `popularity` score.

Let's create a preset with name `listing_view`.

<Tabs :tabs="['JavaScript','Dart','Go','Shell']">
  <template v-slot:JavaScript>

```js
  await client.presets().upsert("listing_view", {
    value: {
      collection: "products", q: "*", sort_by: "popularity:desc",
    },
  });
```

  </template>
  <template v-slot:Dart>

```dart
  await client.presets.upsert('listing_view', {
    'value': {
      'collection': 'products', 'q': '*','sort_by': 'popularity:desc'
    }
  });
```

  </template>
  <template v-slot:Go>

```go
preset := &api.PresetUpsertSchema{}
preset.Value.FromMultiSearchSearchesParameter(api.MultiSearchSearchesParameter{
  Searches: []api.MultiSearchCollectionParameters{
    {
      Collection: pointer.Any("products"),
      Q:          pointer.Any("*"),
      SortBy:     pointer.Any("popularity:desc"),
    },
  },
})

client.Presets().Upsert(context.Background(), "listing_view", preset)
```

  </template>
  <template v-slot:Shell>

```shell
curl "http://localhost:8108/presets/listing_view" -X PUT \
    -H "Content-Type: application/json" \
    -H "X-TYPESENSE-API-KEY: ${TYPESENSE_API_KEY}" \
    -d '{
          "value": {
            "collection": "products",
            "q": "*",
            "sort_by": "popularity:desc"
          }
        }'
```
  </template>
</Tabs>

You can refer to this preset configuration during a search operation using the `preset` search parameter.

The following shows the [`multi_search`](./federated-multi-search.md) endpoint, but you can also use the `preset` search parameter with the single search endpoint as well.

<Tabs :tabs="['JavaScript','PHP','Python','Ruby','Dart','Java','Go','Shell']">
  <template v-slot:JavaScript>

```js
let searchRequests = {
  'searches': [
    {
      'preset': 'listing_view'
    }
  ]
}

client.multiSearch.perform(searchRequests, {})
```

  </template>

  <template v-slot:PHP>

```php
$searchRequests = [
  'searches' => [
    [
      'preset' => 'listing_view'
    ]
  ]
];

$client->multiSearch->perform($searchRequests, []);
```

  </template>
  <template v-slot:Python>

```py
search_requests = {
  'searches': [
    {
      'preset': 'listing_view'
    }
  ]
}

client.multi_search.perform(search_requests, {})
```

  </template>
  <template v-slot:Ruby>

```rb
search_requests = {
  'searches': [
    {
      'preset': 'listing_view'
    }
  ]
}

client.multi_search.perform(search_requests, {})
```

  </template>
  <template v-slot:Dart>

```dart
final searchRequests = {
  'searches': [
    {
      'preset': 'listing_view'
    }
  ]
};

await client.multiSearch.perform(searchRequests, queryParams: {});
```

  </template>
  <template v-slot:Java>

```java
MultiSearchCollectionParameters search1 = new MultiSearchCollectionParameters();
search1.setPreset("listing_view");

MultiSearchSearchesParameter searchRequests = new MultiSearchSearchesParameter()
        .addSearchesItem(search1);

HashMap<String,String> commonSearchParams = new HashMap<>();

MultiSearchResult result = client.multiSearch.perform(searchRequests, commonSearchParams);
```

  </template>
  <template v-slot:Go>

```go
searchRequests := api.MultiSearchSearchesParameter{
  Searches: []api.MultiSearchCollectionParameters{
    {
      Preset: pointer.String("listing_view"),
    },
  },
}

commonSearchParams := &api.MultiSearchParams{}

client.MultiSearch.Perform(context.Background(), commonSearchParams, searchRequests)
```

  </template>
  <template v-slot:Shell>

```bash
curl "http://localhost:8108/multi_search" \
        -X POST \
        -H "Content-Type: application/json" \
        -H "X-TYPESENSE-API-KEY: ${TYPESENSE_API_KEY}" \
        -d '{
          "searches": [
            {
              "preset": "listing_view"
            }
          ]
        }'
```

  </template>
</Tabs>

:::tip
The `value` key in the preset configuration can also match the search parameters for <RouterLink :to="`/${$site.themeConfig.typesenseLatestVersion}/api/federated-multi-search.html`">Federated / Multi Search</RouterLink>. For example:

```js
  await client.presets().upsert("listing_view", {
    value: {
      searches: [
        {
          collection: "products",
          q: "*",
          sort_by: "popularity:desc",
        },
        {
          collection: "blog_posts",
          q: "*",
          sort_by: "published_at:desc",
        }
      ],
    },
  })
```
:::

It's generally recommended to use single-search presets for flexibility. You can then combine them in a multi-search request using the `preset` parameter.

:::tip
Explicit query parameters passed to the search end-point will override parameters stored in preset value.
:::
