// Decimal bytes. Source files in test/fixtures/memory/ are checked in ram-estimate.test.mjs.
const baseline = 79_183_872
export const spreads = {
  local: { label: 'Local', area: '1° of latitude and longitude' },
  catalog: { label: 'Regional', area: '25°–49° N, 67°–124° W' },
  wide: { label: 'Worldwide', area: '60° S to 60° N, all longitudes' },
}
export type Spread = keyof typeof spreads
type Checkpoint = [documents: number, rss: number, peak: number]

// location-spread.csv has a separate keyword control for the smaller imports.
// Prefer the guide's original text and geo runs wherever the checkpoints overlap.
const text: Checkpoint[] = [
  [1e4, 96_206_848, 118_517_760],
  [1e5, 137_039_872, 275_234_816],
  [1e6, 188_129_280, 388_665_344],
  [5e6, 375_009_280, 499_904_512],
  [10e6, 550_940_672, 706_830_336],
  [20e6, 937_959_424, 1_043_689_472],
]
const geo: Record<Spread, Checkpoint[]> = {
  local: [
    [1e4, 97_058_816, 119_185_408],
    [1e5, 147_091_456, 272_936_960],
    [1e6, 229_646_336, 403_267_584],
  ],
  catalog: [
    [1e4, 122_871_808, 146_464_768],
    [1e5, 333_336_576, 489_648_128],
    [1e6, 974_761_984, 1_132_818_432],
    [5e6, 1_463_816_192, 1_588_486_144],
    [10e6, 2_031_316_992, 2_114_035_712],
    [20e6, 3_113_254_912, 3_238_981_632],
  ],
  wide: [
    [1e4, 137_375_744, 161_378_304],
    [1e5, 449_384_448, 591_462_400],
    [1e6, 2_402_586_624, 2_533_560_320],
  ],
}
const embedded: Checkpoint[] = [[1e6, 2_173_968_384, 3_722_555_392]]

const storefront: Checkpoint[] = [
  [1e6, 457_474_048, 668_643_328],
  [5e6, 1_652_154_368, 1_845_665_792],
  [10e6, 3_153_293_312, 3_452_571_648],
  [12e6, 3_680_284_672, 3_931_467_776],
  [20e6, 6_218_903_552, 6_527_217_664],
]

export const maxDocuments = 100_000_000
export const minDocuments = 1000
export const sample = {
  id: '6',
  title: 'Bolt brake pad series 52975',
  make: 'Toyota',
  location: [42.80401, -73.26997],
  sku: 'P-00000006',
  image: 'https://example.org/img/6.webp',
  price_cents: 11592,
  description:
    'Replacement brake pad for selected Toyota vehicles. Check model year, engine and fitment before ordering. Includes installation instructions and a limited manufacturer warranty. Reference 6.',
}
export const ecommerce = {
  id: sample.id,
  title: sample.title,
  sku: 'P00000006',
  description:
    'Replacement brake pad for select Toyota vehicles from 2018 to 2020. Sold individually with a limited warranty.',
  make: sample.make,
  brand: 'Bolt',
  category: 'brake pad',
  price_cents: sample.price_cents,
  in_stock: true,
  image: sample.image,
  location: sample.location,
}
const storefrontKeys = ['title', 'sku', 'description', 'make', 'brand', 'category', 'price_cents', 'in_stock']
const compactKeys = ['title', 'make']

export function exampleType(doc: unknown) {
  if (!doc || typeof doc !== 'object' || Array.isArray(doc)) return 'custom'
  // Key order and the unindexed document ID don't affect the example's indexes.
  const values = Object.entries(doc).filter(([key]) => key !== 'id')
  const matches = (example: Record<string, unknown>) =>
    values.length === Object.keys(example).length - 1 &&
    values.every(
      ([key, value]) => Object.hasOwn(example, key) && JSON.stringify(value) === JSON.stringify(example[key]),
    )
  if (matches(sample)) return 'compact'
  if (matches(ecommerce)) return 'ecommerce'
  return 'custom'
}

export function sliderCount(step: number) {
  // Snap to measured sizes that fall between logarithmic steps.
  const checkpoints: Record<number, number> = { 370: 5e6, 408: 12e6, 430: 20e6 }
  return checkpoints[step] ?? Number((10 ** (step / 100 + 3)).toPrecision(3))
}

export type Kind = 'value' | 'point' | 'vector'
export type Field = {
  multiplePoints: boolean
  hasText: boolean
  name: string
  bytes: number
  kinds: Kind[]
  kind: Kind
  dimensions: number
  indexed: boolean
}

const encoder = new TextEncoder()
function valueBytes(value: unknown): number {
  if (typeof value === 'string') return encoder.encode(value).length
  if (typeof value === 'boolean') return 1
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) throw Error('Use finite numbers in your document.')
    return Number.isInteger(value) && (value < -2147483648 || value > 2147483647) ? 8 : 4
  }
  return 0
}

// Flatten objects and group repeated values in arrays of objects by field path.
export function parseDocument(json: string, previous: Field[] = []): Field[] {
  if (json.length > 250_000) throw Error('Use a sample under 250,000 characters.')
  const doc = JSON.parse(json)
  if (!doc || typeof doc !== 'object' || Array.isArray(doc))
    throw Error('Paste one JSON object, without surrounding brackets.')
  const groups = new Map<string, unknown[]>()
  // Keep tuple boundaries so an array of points never becomes a single vector.
  const tuples = new Map<string, number>()
  function visit(value: unknown, path: string[], depth = 0) {
    if (depth > 24) throw Error('Use a less deeply nested sample.')
    if (Array.isArray(value)) {
      if (
        value.length === 2 &&
        value.every(v => typeof v === 'number') &&
        Math.abs(value[0]) <= 90 &&
        Math.abs(value[1]) <= 180
      ) {
        const name = path.join('.')
        tuples.set(name, (tuples.get(name) ?? 0) + 1)
      }
      for (const item of value) visit(item, path, depth + 1)
    } else if (value && typeof value === 'object') {
      for (const [key, child] of Object.entries(value)) {
        if (depth === 0 && key === 'id') continue
        visit(child, [...path, key], depth + 1)
      }
    } else if (value != null) {
      const name = path.join('.')
      if (!groups.has(name)) groups.set(name, [])
      groups.get(name)!.push(value)
    }
  }
  visit(doc, [])
  if (groups.size > 250) throw Error('Use a sample with up to 250 fields.')
  const example = exampleType(doc)
  const defaults = example === 'ecommerce' ? storefrontKeys : compactKeys
  const prior = new Map(previous.map(field => [field.name, field]))
  const fields: Field[] = []
  for (const [name, values] of groups) {
    const bytes = values.reduce<number>((sum, v) => sum + valueBytes(v), 0)
    if (!bytes) continue
    const kinds: Kind[] = ['value']
    let kind: Kind = 'value'
    const points = tuples.get(name) ?? 0
    const multiplePoints = points > 1 && points * 2 === values.length
    if (values.length >= 2 && values.every(v => typeof v === 'number')) {
      if ((points === 1 && values.length === 2) || multiplePoints) {
        kinds.push('point')
        if (/location|coordinates|geopoint|latlng|^geo$/i.test(name)) kind = 'point'
      }
      if (!multiplePoints) {
        kinds.push('vector')
        if (/embedding|vector/i.test(name) || values.length >= 128) kind = 'vector'
      }
    }
    const old = prior.get(name)
    if (old && old.kinds.length === kinds.length && kinds.includes(old.kind)) kind = old.kind
    fields.push({
      multiplePoints,
      hasText: values.some(v => typeof v === 'string' && !!v),
      name,
      bytes,
      kind,
      kinds,
      dimensions: values.length,
      indexed: old?.indexed ?? (example === 'custom' || defaults.includes(name)),
    })
  }
  if (!fields.length) throw Error('Add a field with a value besides id.')
  return fields
}

type Point = [count: number, bytes: number]

// A map index's cost changes as new map cells fill up. Only interpolate within a
// measured spread. An endpoint here is a suggested sample size, never a clamped estimate.
export function nearestGeoCount(count: number, spread: Spread) {
  const series = geo[spread]
  const min = series[0][0]
  const max = series[series.length - 1][0]
  if (count < min) return min
  if (count > max) return max
}

function interpolate(points: Point[], count: number) {
  const right = points.findIndex(([n]) => n >= count)
  if (right < 0 || count < points[0][0]) throw RangeError('No measurements around this document count.')
  const [from, a] = points[Math.max(0, right - 1)]
  const [to, b] = points[right]
  return { bytes: count === to ? b : Math.round(a + ((count - from) * (b - a)) / (to - from)), from, to }
}

function locationCost(count: number, spread: Spread) {
  const deltas: Point[] = []
  for (const [n, rss] of geo[spread]) {
    // Local and worldwide used the second 1M control, not the original 1M run.
    const control = n === 1e6 && spread !== 'catalog' ? 205_172_736 : text.find(([size]) => size === n)![1]
    deltas.push([n, rss - control])
  }
  return interpolate(deltas, count)
}

// Only the unchanged auto parts example can show measured process totals.
// Other sizes on the same curve are estimates, with no invented peak.
export function catalogResult(json: string, fields: Field[], count: number, localModel: boolean, spread: Spread) {
  const type = exampleType(JSON.parse(json))
  if (type === 'custom') return
  const indexed = fields.filter(f => f.indexed)
  const keys = type === 'compact' ? compactKeys : storefrontKeys
  const hasGeo = indexed.some(f => f.kind === 'point')
  if (hasGeo && (type !== 'compact' || localModel || !indexed.some(f => f.name === 'location' && f.kind === 'point')))
    return
  if (
    indexed.length !== keys.length + Number(hasGeo) ||
    !keys.every(name => indexed.some(f => f.name === name && f.kind === 'value'))
  )
    return
  if (type === 'ecommerce' && localModel) return
  const series = type === 'ecommerce' ? storefront : localModel ? embedded : hasGeo ? geo[spread] : text
  if (!series.length || count < series[0][0] || count > series[series.length - 1][0]) return
  const match = series.find(([n]) => n === count)
  if (match) return { rss: match[1], peak: match[2] }
  const trend = interpolate(
    series.map(([n, rss]): Point => [n, rss]),
    count,
  )
  return { rss: trend.bytes, trend }
}

export function estimate(fields: Field[], count: number, localModel: boolean, spread: Spread = 'catalog') {
  if (!Number.isInteger(count) || count < minDocuments || count > maxDocuments)
    throw RangeError('Invalid document count')
  const indexed = fields.filter(f => f.indexed)
  const bytes = indexed.filter(f => f.kind === 'value').reduce((s, f) => s + f.bytes, 0)
  const locations = indexed.filter(f => f.kind === 'point').length
  const dimensions = indexed.filter(f => f.kind === 'vector').reduce((s, f) => s + f.dimensions, 0)
  if (indexed.some(f => f.kind === 'point' && f.multiplePoints))
    throw Error('We can only estimate one geopoint per field per document.')
  const location = locations ? locationCost(count, spread) : undefined
  const geo = locations * (location?.bytes ?? 0)
  const model = localModel ? 249_577_472 - baseline : 0
  const vectorDimensions = dimensions + (localModel ? 384 : 0)
  const vectors = count * vectorDimensions * 7
  const rows = [
    { label: 'Server', low: baseline, high: baseline },
    { label: 'Indexed values', low: count * bytes * 2, high: count * bytes * 3 },
    { label: 'Geopoints', low: geo, high: geo },
    { label: 'Vector index', low: vectors, high: vectors },
    { label: 'Local model', low: model, high: model },
  ].filter(r => r.high > 0)
  return {
    rows,
    bytes,
    locations,
    location,
    dimensions: vectorDimensions,
    low: rows.reduce((s, r) => s + r.low, 0),
    high: rows.reduce((s, r) => s + r.high, 0),
  }
}
