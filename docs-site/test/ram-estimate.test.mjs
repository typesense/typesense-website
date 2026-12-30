// Run with node --test test/ram-estimate.test.mjs (Node 22.18+).
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import {
  estimate,
  catalogResult,
  parseDocument,
  sample,
  ecommerce,
  sliderCount,
  nearestGeoCount,
} from '../content/.vitepress/theme/util/ramEstimate.ts'

const fieldsFor = doc => parseDocument(JSON.stringify(doc))
const source = readFileSync(new URL('./fixtures/memory/measurements.csv', import.meta.url), 'utf8')
const checkpoints = source
  .trim()
  .split('\n')
  .slice(1)
  .map(row => row.split(','))

const example = JSON.stringify(sample)
const spreadData = readFileSync(new URL('./fixtures/memory/location-spread.csv', import.meta.url), 'utf8')
  .trim()
  .split('\n')
  .slice(1)
  .map(row => row.split(','))

test('catalog after-import and peak totals match all nine original checkpoints', () => {
  const fields = fieldsFor(sample)
  assert.deepEqual(
    fields.filter(f => f.indexed).map(f => f.name),
    ['title', 'make'],
  )
  assert.equal(estimate(fields, 1e6, false).bytes, 33)
  const geo = fields.find(f => f.name === 'location')
  let checked = 0
  for (const [profile, n, rss, peak] of checkpoints) {
    if (profile === 'thin' || Number(n) === 0) continue
    geo.indexed = profile === 'geo'
    const match = catalogResult(example, fields, Number(n), profile === 'embed', 'catalog')
    assert.deepEqual(match, { rss: Number(rss), peak: Number(peak) })
    checked++
  }
  assert.equal(checked, 9)
})

test('location controls and peaks match the archived process readings', () => {
  const rows = []
  for (const spread of ['catalog', 'local', 'wide', 'text']) {
    const [schema, ...records] = readFileSync(
      new URL('./fixtures/memory/location/' + spread + '.jsonl', import.meta.url),
      'utf8',
    )
      .trim()
      .split('\n')
      .map(line => JSON.parse(line))
    const geo = spread !== 'text'
    assert.deepEqual(
      schema.fields.map(f => f.name),
      geo ? ['title', 'make', 'location'] : ['title', 'make'],
    )
    assert.equal(schema.fields[1].facet, true)
    assert.deepEqual(
      records.map(r => r.count),
      [0, 1e4, 1e5, 1e6],
    )
    for (const { count, samples, text_bytes, verified } of records) {
      assert.equal(samples.length, 5)
      assert(samples.every(s => !s.VmSwap))
      if (count) {
        assert.equal(verified.text, true)
        assert.equal(!!verified.geo, geo)
      }
      const rss = samples.map(s => s.VmRSS).sort((a, b) => a - b)[2]
      const peak = Math.max(...samples.map(s => s.VmHWM))
      rows.push([spread, count, text_bytes, rss, peak].map(String))
    }
  }
  assert.deepEqual(rows, spreadData)
})

test('each spread uses the matching keyword control and measured peaks', () => {
  const fields = fieldsFor(sample)
  const loc = fields.find(f => f.name === 'location')
  for (const [spread, n, , rss, peak] of spreadData) {
    if (Number(n) === 0 || (Number(n) === 1e6 && ['text', 'catalog'].includes(spread))) continue
    loc.indexed = spread !== 'text'
    const result = catalogResult(example, fields, Number(n), false, loc.indexed ? spread : 'catalog')
    assert.deepEqual(result, { rss: Number(rss), peak: Number(peak) })
    if (!loc.indexed) continue
    const control = spreadData.find(([key, count]) => key === 'text' && count === n)
    assert.equal(estimate(fields, Number(n), false, spread).location.bytes, Number(rss) - Number(control[3]))
  }
  loc.indexed = true
  assert.equal(estimate(fields, 1e6, false, 'catalog').location.bytes, 974761984 - 188129280)
})

test('interpolation never invents a peak and changes to indexed content leave the benchmark', () => {
  const fields = fieldsFor(sample)
  assert.equal(catalogResult(example + '\n', fields, 1e6, false, 'catalog').rss, 188129280)
  const mid = catalogResult(example, fields, 3e6, false, 'catalog')
  assert.equal(mid.rss, (188129280 + 375009280) / 2)
  assert.equal(mid.peak, undefined)
  assert.equal(catalogResult(example, fields, 100e6, false, 'catalog'), undefined)
  assert.equal(catalogResult(example, fields, 5e6, true, 'catalog'), undefined)
  assert.equal(
    catalogResult(JSON.stringify({ ...sample, title: 'New title' }), fields, 1e6, false, 'catalog'),
    undefined,
  )
  fields.find(f => f.name === 'location').indexed = true
  assert.equal(catalogResult(example, fields, 1e6, true, 'catalog'), undefined)
  fields.find(f => f.name === 'description').indexed = true
  assert.equal(catalogResult(example, fields, 1e6, false, 'catalog'), undefined)
})

test('384D supplied and generated vectors cost the same, model charged once', () => {
  const supplied = fieldsFor({ title: 'abc', embedding: Array(384).fill(0) })
  const generated = fieldsFor({ title: 'abc' })
  for (const count of [1000, 1e6, 20e6, 100e6]) {
    const a = estimate(supplied, count, false)
    const b = estimate(generated, count, true)
    const both = estimate(supplied, count, true)
    const model = 249577472 - 79183872
    assert.equal(a.low, 79183872 + (3 * 2 + 384 * 7) * count)
    assert.equal(b.low - a.low, model)
    assert.equal(b.high - a.high, model)
    assert.equal(both.high - b.high, 384 * 7 * count)
    assert.equal(both.dimensions, 768)
  }
})

test('multiple points are flagged instead of silently treated as numbers or a vector', () => {
  for (const doc of [
    {
      locations: [
        [42, -73],
        [43, -72],
      ],
    },
    { stores: [{ location: [42, -73] }, { location: [43, -72] }] },
  ]) {
    const fields = fieldsFor(doc)
    assert.equal(fields[0].kind, 'point')
    assert(!fields[0].kinds.includes('vector'))
    assert.throws(() => estimate(fields, 1e6, false), /one geopoint/)
    fields[0].kind = 'value'
    assert.equal(estimate(fields, 1e6, false).bytes, 16)
  }
})

test('bytes include only selected values, with UTF-8, nested fields, numbers and arrays', () => {
  const fields = fieldsFor({
    id: 'not indexed',
    title: '茶',
    children: [{ name: 'a' }, { name: 'b' }],
    tags: ['hi', 'yes'],
    price: 99,
    flag: true,
    large: 2 ** 35,
    empty: null,
  })
  const bytes = 3 + 2 + 5 + 4 + 1 + 8
  const { low, high } = estimate(fields, 1e6, false)
  assert.equal(low, 79183872 + bytes * 2e6)
  assert.equal(high, 79183872 + bytes * 3e6)
  fields.find(f => f.name === 'children.name').indexed = false
  assert.equal(estimate(fields, 1e6, false).bytes, bytes - 2)
})

test('supplied vectors and geopoints have separate costs and scale monotonically', () => {
  const fields = fieldsFor({ embedding: Array(384).fill(0), location: [12, 20] })
  assert.deepEqual(
    fields.map(f => f.kind),
    ['vector', 'point'],
  )
  const counts = [1e4, 1e6, 3e6, 5e6, 10e6, 20e6]
  const sizes = counts.map(count => {
    const result = estimate(fields, count, false)
    assert.equal(result.rows.find(row => row.label === 'Vector index').low, 384 * count * 7)
    return result.low
  })
  assert(sizes.every((value, i) => !i || value > sizes[i - 1]))
})

test('rejects invalid input and values outside the slider bounds', () => {
  for (const json of ['{', 'null', '[]', '{}', '{"id":"1"}', '{"n":1e400}']) assert.throws(() => parseDocument(json))
  for (const n of [0, 999, 1000.5, 100000001, NaN]) assert.throws(() => estimate([], n, false))
})

test('keyword sizing follows the system requirements example before adding the server', () => {
  const fields = fieldsFor({
    album_name: 'a'.repeat(100),
    primary_artist_name: 'b'.repeat(50),
    genres: ['c'.repeat(50)],
    release_date: 1104537600,
    track_id: 'display only',
  })
  fields.find(f => f.name === 'track_id').indexed = false
  const { bytes, rows, low, high } = estimate(fields, 1e6, false)
  assert.equal(bytes, 204)
  assert.deepEqual(
    rows.find(r => r.label === 'Indexed values'),
    { label: 'Indexed values', low: 408e6, high: 612e6 },
  )
  assert.equal(low, 408e6 + 79_183_872)
  assert.equal(high, 612e6 + 79_183_872)
})

test('editing the example keeps field choices until reset', () => {
  const original = JSON.stringify(sample)
  const initial = parseDocument(original)
  const edited = parseDocument(JSON.stringify({ ...sample, id: '7' }), initial)
  assert.deepEqual(edited, initial)
  edited.find(f => f.name === 'description').indexed = true
  edited.find(f => f.name === 'location').kind = 'value'
  const formatted = parseDocument(original + '\n', edited)
  assert.deepEqual(formatted, edited)
  assert.deepEqual(parseDocument(original, formatted), edited)
  assert.deepEqual(parseDocument(original), initial)
})

test('geographic estimates are monotonic inside measured bounds and unavailable outside them', () => {
  const fields = fieldsFor(sample)
  fields.find(f => f.name === 'location').indexed = true
  for (const spread of ['local', 'catalog', 'wide']) {
    let previousCatalog = 0
    let previousEstimate = 0
    for (let step = 0; step <= 500; step++) {
      const n = sliderCount(step)
      const upper = spread === 'catalog' ? 20e6 : 1e6
      if (n < 1e4 || n > upper) {
        assert.equal(nearestGeoCount(n, spread), n < 1e4 ? 1e4 : upper)
        assert.equal(catalogResult(example, fields, n, false, spread), undefined)
        assert.throws(() => estimate(fields, n, false, spread), /No measurements/)
        continue
      }
      assert.equal(nearestGeoCount(n, spread), undefined)
      const { rss } = catalogResult(example, fields, n, false, spread)
      const { low, high } = estimate(fields, n, false, spread)
      assert(rss > previousCatalog)
      assert(low > previousEstimate && high >= low)
      previousCatalog = rss
      previousEstimate = low
    }
  }
})

test('the slider reaches each checkpoint and custom keyword estimates work without a geo index', () => {
  const counts = Array.from({ length: 501 }, (_, i) => sliderCount(i))
  assert(counts.every((n, i) => !i || n > counts[i - 1]))
  for (const n of [1e3, 1e4, 1e5, 1e6, 5e6, 10e6, 12e6, 20e6, 100e6]) {
    assert(counts.includes(n))
    const result = estimate(fieldsFor(sample), n, false, 'wide')
    assert.equal(result.location, undefined)
    assert.equal(result.low, 79183872 + n * 66)
  }
})

test('the ecommerce preset uses eight indexes and never borrows a different measurement', () => {
  const fields = fieldsFor(ecommerce)
  const json = JSON.stringify(ecommerce)
  assert.deepEqual(
    fields.filter(f => f.indexed).map(f => f.name),
    ['title', 'sku', 'description', 'make', 'brand', 'category', 'price_cents', 'in_stock'],
  )
  assert.equal(estimate(fields, 1e6, false).bytes, 170)
  assert.equal(catalogResult(json, fields, 1e6, true, 'catalog'), undefined)
  const geo = fields.find(f => f.name === 'location')
  geo.indexed = true
  assert.equal(catalogResult(json, fields, 1e6, false, 'catalog'), undefined)
  geo.indexed = false
  fields.find(f => f.name === 'sku').indexed = false
  assert.equal(catalogResult(json, fields, 1e6, false, 'catalog'), undefined)
})

test('the 12M formula stays comparable when editing the ID or removing an index', () => {
  const fields = fieldsFor(ecommerce)
  const reference = { rss: 3680284672, peak: 3931467776 }
  const initial = estimate(fields, 12e6, false)
  assert.deepEqual([initial.low, initial.high], [4159183872, 6199183872])
  const changedID = JSON.stringify({ ...ecommerce, id: '7' })
  const reordered = JSON.stringify(Object.fromEntries(Object.entries(ecommerce).reverse()))
  for (const json of [JSON.stringify(ecommerce), changedID, reordered]) {
    const fresh = parseDocument(json)
    assert.deepEqual(estimate(fresh, 12e6, false), initial)
    assert.deepEqual(catalogResult(json, fresh, 12e6, false, 'catalog'), reference)
  }
  const sku = fields.find(f => f.name === 'sku')
  sku.indexed = false
  const edited = parseDocument(changedID, fields)
  const reduced = estimate(edited, 12e6, false)
  assert.equal(initial.low - reduced.low, 9 * 2 * 12e6)
  assert.equal(initial.high - reduced.high, 9 * 3 * 12e6)
  assert.equal(catalogResult(changedID, edited, 12e6, false, 'catalog'), undefined)
  assert.deepEqual(estimate(parseDocument(changedID), 12e6, false), initial)
})

test('ecommerce results agree with the server schema, verification searches and five RSS samples', () => {
  const [schema, baseline, ...runs] = readFileSync(
    new URL('./fixtures/memory/storefront/readings.jsonl', import.meta.url),
    'utf8',
  )
    .trim()
    .split('\n')
    .map(line => JSON.parse(line))
  const doc = readFileSync(new URL('../content/guide/memory-benchmarks.md', import.meta.url), 'utf8')
  const [listing, exampleSchema] = Array.from(doc.matchAll(/```json\n([\s\S]*?)\n```/g), match => JSON.parse(match[1]))
  assert.deepEqual(listing, ecommerce)
  assert.equal(schema.name, exampleSchema.name)
  assert.deepEqual(
    schema.fields.map(f => f.name),
    exampleSchema.fields.map(f => f.name),
  )
  for (const expected of exampleSchema.fields) {
    const actual = schema.fields.find(f => f.name === expected.name)
    assert.equal(actual.index, true)
    for (const [key, value] of Object.entries(expected)) assert.equal(actual[key], value)
  }
  assert.equal(baseline.count, 0)
  assert.deepEqual(
    runs.map(r => r.count),
    [1e6, 5e6, 10e6, 12e6, 20e6],
  )
  const fields = fieldsFor(ecommerce)
  const json = JSON.stringify(ecommerce)
  const format = b => (b < 1e9 ? Math.round(b / 1e6) + ' MB' : (b / 1e9).toFixed(2) + ' GB')
  const totals = [],
    peaks = []
  let importSeconds = 0
  for (const { count, verified, samples, batch_seconds } of runs) {
    importSeconds += batch_seconds
    assert.deepEqual(verified, {
      sku: true,
      description: true,
      facets: true,
      price: true,
      stock: true,
      stored: true,
      title: true,
    })
    assert.equal(samples.length, 5)
    assert.ok(samples.every(s => s.VmRSS > 0 && s.VmHWM >= s.VmRSS && !s.VmSwap))
    const rss = samples.map(s => s.VmRSS).sort((a, b) => a - b)[2]
    const peak = Math.max(...samples.map(s => s.VmHWM))
    assert.deepEqual(catalogResult(json, fields, count, false, 'catalog'), { rss, peak })
    if (count === 12e6) {
      const line = doc.split('\n').find(s => s.includes('12M listings'))
      assert.ok(line.includes((importSeconds / 60).toFixed(1) + ' minutes'))
      assert.ok(line.includes(format(rss)) && line.includes(format(peak)))
    } else {
      totals.push(format(rss))
      peaks.push(format(peak))
    }
  }
  const tableRows = doc
    .split('\n')
    .filter(s => s.startsWith('| Ecommerce |'))
    .map(s =>
      s
        .split('|')
        .slice(2, -1)
        .map(v => v.trim()),
    )
  assert.deepEqual(tableRows, [totals, peaks])
  assert.equal(catalogResult(json, fields, 3e6, false, 'catalog').peak, undefined)
})

test('the sizing guide and benchmark agree on ecommerce memory after import', () => {
  const guide = readFileSync(new URL('../content/guide/memory-benchmarks.md', import.meta.url), 'utf8')
  const requirements = readFileSync(new URL('../content/guide/system-requirements.md', import.meta.url), 'utf8')
  const values = guide
    .split('\n')
    .find(line => line.startsWith('| Ecommerce |'))
    .split('|')
    .slice(2, -1)
    .map(s => s.trim())
  const sizing = requirements.split('### Measured RAM Usage')[1].split('### For Vector Search')[0]
  const found = sizing
    .split('\n')
    .filter(line => /^\| \d+ million /.test(line))
    .map(line => line.split('|').at(-2).trim())
  assert.deepEqual(found, values)
  assert.doesNotMatch(guide, /\.(zip|csv)\b/i)
})
