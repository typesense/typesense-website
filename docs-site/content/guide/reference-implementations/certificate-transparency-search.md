---
description: "Search the website names on every new HTTPS certificate, live, with Typesense indexing a rolling hour of Certificate Transparency logs."
---

# Certificate Transparency Search

Every HTTPS certificate is published in public Certificate Transparency (CT) logs, over a thousand a second. We built this demo to index each new website name in Typesense within seconds and keep the last hour searchable (over a million names at any moment), with most searches taking about 40-90 ms. You can search for a word or a whole domain like `typesense.net`, with typo tolerance, inside longer words and across look-alike characters, so `pizza` also finds `p1zza.shop`.

It's built in **TypeScript**, with a **Node.js** worker that reads the logs and imports names, a small read-only API built on [typesense-js](https://github.com/typesense/typesense-js), and a plain HTML page. By default the worker reads only the names feed some logs publish, which covers an estimated 80-85% of new certificates. If you need every one, you can set `CT_LOGS=all`.

[Live Demo](https://showcase-certificate-transparency-logs.vercel.app/) | [Source Code](https://github.com/typesense/showcase-certificate-transparency-logs)

### Key Highlights

- [Here's](https://github.com/typesense/showcase-certificate-transparency-logs/blob/fd883a1e57d18dd27bcd32b6874f8a51fdb742db/worker/src/typesense.ts#L57-L75) the collection schema, with `token_separators` to split names into words and `infix: true` to match inside longer words.
- [Here's](https://github.com/typesense/showcase-certificate-transparency-logs/blob/fd883a1e57d18dd27bcd32b6874f8a51fdb742db/worker/src/normalize.ts#L59-L67) how each name is turned into a _skeleton_ before indexing, so look-alike letters like Cyrillic `а` or `0` for `o` index as the same plain word.
- [Here's](https://github.com/typesense/showcase-certificate-transparency-logs/blob/fd883a1e57d18dd27bcd32b6874f8a51fdb742db/worker/src/indexer.ts#L185-L199) how the worker imports names in batches with the <RouterLink :to="`/${$site.themeConfig.typesenseLatestVersion}/api/documents.html#index-multiple-documents`">import endpoint</RouterLink>.
- [Here's](https://github.com/typesense/showcase-certificate-transparency-logs/blob/fd883a1e57d18dd27bcd32b6874f8a51fdb742db/worker/src/cli/worker.ts#L238-L246) how the worker keeps a rolling one-hour window with a <RouterLink :to="`/${$site.themeConfig.typesenseLatestVersion}/api/documents.html#delete-by-query`">delete by query</RouterLink> every minute.
- [Here's](https://github.com/typesense/showcase-certificate-transparency-logs/blob/fd883a1e57d18dd27bcd32b6874f8a51fdb742db/worker/src/lookalikes.ts#L65-L71) how an exact query on the `words` field turns a domain like `typesense.net` into the phrase `"typesense net"`, so its words have to appear next to each other and in order.
- [Here's](https://github.com/typesense/showcase-certificate-transparency-logs/blob/fd883a1e57d18dd27bcd32b6874f8a51fdb742db/worker/src/lookalikes.ts#L74-L81) how an exclusion filter (`words:! pizza`) finds names that match only through look-alike characters.
- [Here's](https://github.com/typesense/showcase-certificate-transparency-logs/blob/fd883a1e57d18dd27bcd32b6874f8a51fdb742db/worker/src/lookalikes.ts#L82-L93) how to build a typo-tolerant prefix query and an <RouterLink :to="`/${$site.themeConfig.typesenseLatestVersion}/api/search.html#infix`">infix</RouterLink> query on the skeleton. The page runs all four queries at once and lists exact matches first, then look-alikes, then matches inside longer words, then close spellings.
- [Here's](https://github.com/typesense/showcase-certificate-transparency-logs/blob/fd883a1e57d18dd27bcd32b6874f8a51fdb742db/worker/src/web/api.ts#L66-L113) how the "Just issued" feed uses <RouterLink :to="`/${$site.themeConfig.typesenseLatestVersion}/api/search.html#faceting-parameters`">faceting</RouterLink> to filter the newest names by domain ending.
