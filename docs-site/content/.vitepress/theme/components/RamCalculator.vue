<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { ChevronDown, RotateCcw, LockKeyhole, Copy, Check } from 'lucide-vue-next'
import { TabsRoot, TabsList, TabsTrigger, TabsContent } from 'reka-ui'
import {
  estimate,
  catalogResult,
  ecommerce,
  exampleType,
  nearestGeoCount,
  sliderCount,
  spreads,
  type Spread,
  minDocuments,
  maxDocuments,
  parseDocument,
  sample,
  type Field,
} from '../util/ramEstimate'

const formatSample = (doc: typeof sample) =>
  JSON.stringify(doc, null, 2).replace(/\[\s+([.\d-]+),\s+([.\d-]+)\s+\]/, '[$1, $2]')
const json = ref(formatSample(ecommerce))
const error = ref('')
const preset = computed(() => (error.value ? 'custom' : exampleType(JSON.parse(json.value))))
const view = ref('estimate')
const quantity = ref('1,000,000')
const count = computed(() => {
  const input = quantity.value.trim()
  if (!/^(?:\d+|\d{1,3}(?:,\d{3})+)$/.test(input)) return 0
  const n = Number(input.replaceAll(',', ''))
  return n >= minDocuments && n <= maxDocuments ? n : 0
})
const format = (n: number) => n.toLocaleString('en-US')
const steps = ['1K', '10K', '100K', '1M', '10M', '100M']
const position = computed(() => Math.round((Math.log10(count.value || minDocuments) - 3) * 100))
function slide(event: Event) {
  const step = Number((event.target as HTMLInputElement).value)
  quantity.value = format(sliderCount(step))
}

const fields = ref<Field[]>([])
const localModel = ref(false)
const spread = ref<Spread>('catalog')
const selected = computed(() => fields.value.filter(f => f.indexed))
const valueFields = computed(() => selected.value.filter(f => f.kind === 'value'))
const canEmbed = computed(() => fields.value.some(f => f.hasText))
const points = computed(() => selected.value.filter(f => f.kind === 'point'))
const unsupported = computed(() => points.value.some(f => f.multiplePoints))
const geoSuggestion = computed(() =>
  count.value && !error.value && !unsupported.value && points.value.length
    ? nearestGeoCount(count.value, spread.value)
    : undefined,
)
const result = computed(() =>
  count.value &&
  (selected.value.length || localModel.value) &&
  !error.value &&
  !unsupported.value &&
  !geoSuggestion.value
    ? estimate(fields.value, count.value, localModel.value, spread.value)
    : null,
)

const catalog = computed(() =>
  result.value ? catalogResult(json.value, fields.value, count.value, localModel.value, spread.value) : undefined,
)
const total = computed(() => (result.value ? range(result.value.low, result.value.high) : '—'))
const configuration = computed(() =>
  preset.value === 'ecommerce'
    ? 'Ecommerce · 8 indexed fields'
    : [
        'Title and make',
        ...(points.value.length ? [spreads[spread.value].label.toLowerCase() + ' locations'] : []),
        ...(localModel.value ? ['384D embeddings'] : []),
      ].join(' + '),
)
function trendLabel({ from, to }: { from: number; to: number }) {
  if (count.value === to) return 'Measured difference at ' + format(to) + ' documents'
  return 'Interpolated from ' + format(from) + ' and ' + format(to) + ' documents'
}
watch(
  json,
  value => {
    error.value = ''
    try {
      fields.value = parseDocument(value, fields.value)
      if (!canEmbed.value) localModel.value = false
    } catch (e) {
      error.value = !value.trim()
        ? 'Paste one JSON document to get started.'
        : e instanceof SyntaxError
        ? 'Check your JSON. Use double quotes and remove trailing commas.'
        : (e as Error).message
    }
  },
  { immediate: true },
)

function pasteDocument(event: ClipboardEvent) {
  const input = event.target as HTMLTextAreaElement
  if (input.selectionStart !== 0 || input.selectionEnd !== input.value.length) return
  const replacement = event.clipboardData?.getData('text/plain')
  if (!replacement) return
  // A full paste resets the indexes even if the next document has the same keys.
  // Reapply defaults here for identical text, which won't trigger the watcher.
  fields.value = !error.value && replacement.replace(/\r\n?/g, '\n') === input.value ? parseDocument(json.value) : []
  localModel.value = false
  spread.value = 'catalog'
}
function selectAll() {
  const next = selected.value.length !== fields.value.length
  for (const field of fields.value) field.indexed = next
}
function chooseExample(value: string) {
  const next = formatSample(value === 'ecommerce' ? ecommerce : sample)
  fields.value = parseDocument(next)
  json.value = next
  error.value = ''
  localModel.value = false
  spread.value = 'catalog'
}
function reset() {
  chooseExample('ecommerce')
  quantity.value = '1,000,000'
}
function size(n: number) {
  if (n < 1000) return n + ' B'
  const unit = n >= 1e12 ? 4 : n >= 1e9 ? 3 : n >= 1e6 ? 2 : 1
  const amount = n / 1000 ** unit
  return (
    amount.toLocaleString('en-US', { maximumFractionDigits: amount < 10 ? 2 : amount < 100 ? 1 : 0 }) +
    ' ' +
    ['B', 'KB', 'MB', 'GB', 'TB'][unit]
  )
}
function range(low: number, high: number) {
  const left = size(low),
    right = size(high)
  if (left === right) return right
  return (left.split(' ')[1] === right.split(' ')[1] ? left.split(' ')[0] : left) + '–' + right
}
const status = ref('')
watch(result, () => {
  status.value = ''
})
async function copyEstimate() {
  const r = result.value
  if (!r) return
  const c = catalog.value
  const lines = [
    'Typesense RAM estimate per node for ' + format(count.value) + ' documents',
    total.value + ' after import',
    ...r.rows.map(row => row.label + ' — ' + range(row.low, row.high)),
    'Indexed values per document — ' + format(r.bytes) + ' bytes',
    ...(r.locations
      ? ['Location spread — ' + spreads[spread.value].label + ' (' + spreads[spread.value].area + ')']
      : []),
    ...(localModel.value ? ['Generated embeddings — ts/all-MiniLM-L12-v2 (384D)'] : []),
    'Approximate only. Actual usage and import peaks can vary.',
  ]
  if (c) {
    lines.push('', 'Typesense 30.2 auto parts benchmark · ' + configuration.value)
    if (c.peak !== undefined) {
      lines.push('Measured after import — ' + size(c.rss), 'Measured peak — ' + size(c.peak))
    } else {
      lines.push('Interpolated after import — ' + size(c.rss), trendLabel(c.trend))
    }
  }
  try {
    await navigator.clipboard.writeText(lines.join('\n'))
    status.value = 'Copied'
    setTimeout(() => {
      status.value = ''
    }, 2200)
  } catch {
    status.value = 'Copy unavailable'
  }
}
</script>

<template>
  <div class="ram" role="region" aria-label="Typesense RAM calculator">
    <TabsRoot v-model="view">
      <div class="ram-line ram-nav">
        <TabsList aria-label="RAM estimate views" class="ram-tabs">
          <TabsTrigger value="estimate">Estimate</TabsTrigger>
          <TabsTrigger value="calculation">Calculation</TabsTrigger>
        </TabsList>
        <button type="button" class="ram-action" aria-label="Reset example" @click="reset">
          <RotateCcw :size="14" />Reset<span> example</span>
        </button>
      </div>
      <div class="ram-output" :class="{ 'ram-compact': view === 'calculation' }">
        <div class="ram-answer" aria-live="polite" aria-atomic="true">
          <div class="ram-caption">Estimated RAM per node</div>
          <div class="ram-total">{{ total }}</div>
          <div v-if="result" class="ram-small">After importing {{ format(count) }} documents</div>
          <div v-else-if="geoSuggestion" class="ram-small">For this size, test with your own coordinates.</div>
          <div v-else class="ram-small">
            {{
              unsupported && !error
                ? 'Check your location fields.'
                : error
                ? 'Check your sample JSON.'
                : !count
                ? 'Check the document count.'
                : 'Choose a field to index.'
            }}
          </div>
        </div>
        <button v-if="geoSuggestion" type="button" class="ram-action" @click="quantity = format(geoSuggestion)">
          Try {{ format(geoSuggestion) }} documents
        </button>
        <div v-else-if="result && view === 'estimate'" class="ram-breakdown">
          <div class="ram-bar" aria-hidden="true">
            <span
              v-for="row in result.rows"
              :key="row.label"
              :style="{ width: (row.high / result.high) * 100 + '%' }"
            />
          </div>
          <div class="ram-costs">
            <div v-for="row in result.rows" :key="row.label" class="ram-cost">
              <span>{{ row.label }}</span
              ><b>{{ range(row.low, row.high) }}</b>
            </div>
          </div>
        </div>
        <button v-else-if="result" type="button" class="ram-action ram-copy" @click="copyEstimate">
          <Check v-if="status === 'Copied'" :size="14" /><Copy v-else :size="14" />{{ status || 'Copy estimate' }}
        </button>
      </div>
      <div v-if="catalog" class="ram-reference">
        <div>
          <strong>Auto parts benchmark</strong>
          <div class="ram-small">{{ configuration }}</div>
        </div>
        <div v-if="catalog.peak !== undefined" class="ram-measured">
          <span
            >Measured after import <b>{{ size(catalog.rss) }}</b></span
          >
          <span
            >Peak <b>{{ size(catalog.peak) }}</b></span
          >
        </div>
        <div v-else>
          Interpolated after import <b>{{ size(catalog.rss) }}</b>
          <div class="ram-small">{{ trendLabel(catalog.trend) }}</div>
        </div>
      </div>
      <TabsContent value="estimate">
        <div class="ram-head">
          <div class="ram-line">
            <label for="ram-quantity">Number of documents</label>
            <input
              id="ram-quantity"
              v-model="quantity"
              inputmode="numeric"
              :aria-invalid="!count"
              :aria-describedby="geoSuggestion ? undefined : 'ram-limit'"
              @change="count && (quantity = format(count))"
            />
          </div>
          <div v-if="!count" class="ram-error" role="alert">Enter a whole number from 1,000 to 100,000,000.</div>
          <input
            class="ram-scale"
            type="range"
            min="0"
            max="500"
            step="1"
            :value="position"
            :style="{ '--pct': position / 5 + '%' }"
            aria-label="Document count slider"
            :aria-valuetext="format(count || minDocuments) + ' documents'"
            @input="slide"
          />
          <div class="ram-ticks">
            <button
              v-for="(step, i) in steps"
              :key="step"
              :style="{ left: i * 20 + '%' }"
              type="button"
              :aria-label="format(10 ** (i + 3)) + ' documents'"
              :class="{ active: count === 10 ** (i + 3) }"
              @click="quantity = format(10 ** (i + 3))"
            >
              {{ step }}
            </button>
          </div>
        </div>
        <div class="ram-layout">
          <div class="ram-config">
            <div class="ram-line">
              <label for="ram-json">Sample JSON</label>
              <div class="ram-select">
                <select
                  :value="preset"
                  aria-label="Load example"
                  @change="chooseExample(($event.target as HTMLSelectElement).value)"
                >
                  <option value="ecommerce">Ecommerce</option>
                  <option value="compact">Compact</option>
                  <option v-if="preset === 'custom'" disabled value="custom">Custom</option>
                </select>
                <ChevronDown :size="13" />
              </div>
            </div>
            <textarea
              id="ram-json"
              v-model="json"
              rows="10"
              autocomplete="off"
              spellcheck="false"
              autocorrect="off"
              autocapitalize="off"
              data-private
              placeholder="Paste a JSON object here"
              :aria-invalid="!!error"
              aria-describedby="ram-feedback"
              @paste="pasteDocument"
            />
            <div id="ram-feedback" role="status">
              <div v-if="error" class="ram-error">{{ error }}</div>
              <div v-else class="ram-note"><LockKeyhole :size="13" /> Calculated in your browser</div>
            </div>
          </div>
          <div v-if="!error" class="ram-fields">
            <div class="ram-line">
              <strong>Fields to index</strong>
              <button type="button" class="ram-action" @click="selectAll">
                {{ selected.length === fields.length ? 'Deselect all' : 'Select all' }}
              </button>
            </div>
            <div class="ram-list">
              <div v-for="field in fields" :key="field.name" class="ram-row">
                <label
                  ><input v-model="field.indexed" type="checkbox" /><span>{{ field.name }}</span></label
                >
                <div v-if="field.kinds.length > 1" class="ram-select">
                  <select v-model="field.kind" :aria-label="'Index type for ' + field.name">
                    <option v-for="kind in field.kinds" :key="kind" :value="kind">
                      {{
                        kind === 'value'
                          ? 'Numbers'
                          : kind === 'point'
                          ? field.multiplePoints
                            ? 'Geopoint[]'
                            : 'Geopoint'
                          : field.dimensions + 'D vector'
                      }}
                    </option></select
                  ><ChevronDown :size="13" />
                </div>
                <span v-else class="ram-size">{{ size(field.bytes) }}</span>
              </div>
            </div>
            <div class="ram-small">We skip id, empty fields and null values.</div>
          </div>
        </div>
        <div v-if="!error && unsupported" class="ram-error" role="alert">
          We can estimate one geopoint per field per document. Deselect fields with multiple locations to estimate the
          other indexes.
        </div>
        <div v-else-if="!error && points.length" class="ram-spread">
          <label for="ram-spread">Location spread</label>
          <div class="ram-select">
            <select id="ram-spread" v-model="spread" aria-describedby="ram-area">
              <option v-for="(option, key) in spreads" :key="key" :value="key">{{ option.label }}</option>
            </select>
            <ChevronDown :size="14" />
          </div>
          <span id="ram-area" class="ram-small">{{ spreads[spread].area }}</span>
        </div>
        <div v-if="geoSuggestion" class="ram-small" role="status">
          For this location spread, try
          <button class="ram-action ram-inline" type="button" @click="quantity = format(geoSuggestion)">
            {{ format(geoSuggestion) }} documents
          </button>
          or deselect the location field to size the other indexes.
        </div>
        <label v-if="canEmbed && !error" class="ram-model"
          ><input v-model="localModel" type="checkbox" />
          <span>Generate a 384-dimensional embedding <small>One per document with ts/all-MiniLM-L12-v2</small></span>
        </label>

        <div v-if="result" class="ram-mobile">
          Estimated RAM per node <b>{{ total }}</b>
        </div>
      </TabsContent>
      <TabsContent value="calculation">
        <div v-if="result" class="ram-math">
          <div v-for="row in result.rows" :key="row.label" class="ram-part">
            <strong>{{ row.label }}</strong>
            <div class="ram-explanation">
              <template v-if="row.label === 'Server'">Empty Typesense 30.2 node</template>
              <template v-else-if="row.label === 'Indexed values'">
                <div v-if="valueFields.length <= 5" class="ram-small">
                  {{ valueFields.map(f => f.name + ' (' + format(f.bytes) + ' B)').join(' + ') }}
                </div>
                <div class="ram-formula">{{ format(result.bytes) }} B × {{ format(count) }} × 2–3</div>
              </template>
              <template v-else-if="row.label === 'Geopoints' && result.location">
                <div>{{ result.locations }} × {{ size(result.location.bytes) }} · {{ spreads[spread].label }}</div>
                <div class="ram-small">{{ trendLabel(result.location) }}</div>
              </template>
              <template v-else-if="row.label === 'Vector index'">
                <div>{{ format(result.dimensions) }} dimensions × 7 B × {{ format(count) }}</div>
              </template>
              <template v-else>ts/all-MiniLM-L12-v2 · once per node</template>
            </div>
            <b class="ram-amount">{{ range(row.low, row.high) }}</b>
          </div>
        </div>
        <div v-else-if="!geoSuggestion" class="ram-empty">Complete the Estimate tab to see the calculation.</div>
      </TabsContent>
    </TabsRoot>
    <div v-if="!geoSuggestion" id="ram-limit" class="ram-small ram-limit">
      Estimates use one sample document. Actual RAM varies with your data, imports and search traffic.
    </div>
  </div>
</template>

<style scoped>
.ram {
  --edge: var(--gray-6);
  --sub: var(--gray-11);
  --ink: var(--gray-12);
  --green: var(--brand-11-raw);
  --line: var(--gray-4);
  --paper: var(--gray-1);
  --soft: var(--gray-2);
  --track: var(--brand-8-raw);
  --button: var(--brand);
  font-size: 15px;
  line-height: 1.4;
  font-variant-numeric: tabular-nums;
  color: var(--ink);
  margin-block: 24px;
  container-type: inline-size;
}
.ram * {
  box-sizing: border-box;
}
.ram input,
.ram button,
.ram select,
.ram textarea {
  font: inherit;
  color: inherit;
  line-height: inherit;
  margin: 0;
}
.ram button,
.ram select,
.ram input[type='checkbox'],
.ram input[type='range'] {
  cursor: pointer;
}
.ram button {
  background: transparent;
  border: 0;
  padding: 0;
}
.ram button:hover {
  color: var(--green);
}
.ram :focus-visible {
  outline: 2px solid var(--track);
  outline-offset: 2px;
}
.ram strong,
.ram-line label {
  font-weight: 650;
}
.ram svg {
  flex-shrink: 0;
}
.ram-line,
.ram-cost,
.ram-row,
.ram-ticks {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
}
.ram-head {
  padding: 20px 10px 14px;
}
.ram-head label {
  font-size: 16px;
}
.ram #ram-quantity {
  width: 120px;
  background: var(--paper);
  border-radius: 6px;
  text-align: right;
  padding: 5px 9px;
  border: 1px solid var(--edge);
  font-weight: 600;
  font-size: 16px;
}
.ram .ram-scale {
  display: block;
  width: 100%;
  height: 6px;
  background: linear-gradient(90deg, var(--track) var(--pct), var(--line) var(--pct));
  appearance: none;
  border-radius: 12px;
  margin: 17px 0 8px;
}
.ram-scale::-webkit-slider-thumb {
  appearance: none;
  width: 18px;
  height: 18px;
  background: var(--button);
  border: 2px solid var(--green);
  box-shadow: 0 1px 3px #1112;
  border-radius: 50%;
}
.ram-scale::-moz-range-thumb {
  width: 15px;
  height: 15px;
  background: var(--button);
  border: 2px solid var(--green);
  border-radius: 50%;
}
.ram-ticks {
  position: relative;
  height: 26px;
  margin: 0 9px;
}
.ram-ticks button {
  position: absolute;
  transform: translateX(-50%);
  color: var(--sub);
  font-size: 13px;
  padding: 5px;
}
.ram-ticks button:first-child {
  transform: translateX(-35%);
}
.ram-ticks button:last-child {
  transform: translateX(-72%);
}
.ram-ticks .active {
  color: var(--green);
  font-weight: 700;
}
.ram-layout {
  display: grid;
  grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr);
  gap: 28px;
}
.ram-layout:has(.ram-row:nth-child(8)) {
  --ram-input-height: 348px;
}
.ram-config,
.ram-fields {
  min-width: 0;
}
.ram-config:only-child {
  grid-column: 1/-1;
}
.ram-layout .ram-line {
  min-height: 30px;
}
.ram-action,
.ram-note,
.ram-model,
.ram-row label,
.ram-cost span {
  display: flex;
  gap: 7px;
  align-items: center;
}
.ram .ram-action {
  color: var(--green);
  font-size: 13px;
  font-weight: 600;
  min-height: 28px;
}
.ram .ram-inline {
  display: inline;
}
.ram .ram-action:hover {
  text-decoration: underline;
}
.ram textarea {
  display: block;
  width: 100%;
  font: 12.5px/1.55 var(--vp-font-family-mono, monospace);
  resize: vertical;
  min-height: 90px;
  background: var(--soft);
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  border: 1px solid var(--edge);
  border-radius: 7px;
  padding: 10px;
  margin: 5px 0 8px;
  height: var(--ram-input-height, 246px);
}
.ram [aria-invalid='true'] {
  border-color: var(--amber-11) !important;
}
.ram-small,
.ram-note,
.ram-model small,
.ram-size {
  color: var(--sub);
  font-size: 13px;
}
.ram-error {
  color: var(--amber-11);
  font-size: 14px;
  display: block;
  margin-top: 5px;
}

.ram-list {
  max-height: var(--ram-input-height, 246px);
  overflow-y: auto;
  margin: 5px 0 8px;
  border-block: 1px solid var(--line);
}
.ram-row {
  min-height: 34px;
}
.ram-row + .ram-row {
  border-top: 1px solid var(--line);
}
.ram-row label,
.ram-model {
  cursor: pointer;
  flex: 1;
  min-width: 0;
}
.ram-row label {
  font: 13px/1.45 var(--vp-font-family-mono, monospace);
  overflow-wrap: anywhere;
  padding: 7px 0;
}
.ram input[type='checkbox'] {
  width: 16px;
  height: 16px;
  flex-shrink: 0;
  accent-color: var(--green);
  appearance: auto;
}
.ram-size {
  flex-shrink: 0;
}
.ram-select {
  position: relative;
  flex-shrink: 0;
}
.ram-select select {
  appearance: none;
  border-radius: 5px;
  background: var(--soft);
  border: 1px solid var(--edge);
  padding: 2px 23px 2px 7px;
  font-size: 13px;
}
.ram-select svg {
  position: absolute;
  right: 6px;
  top: 50%;
  transform: translateY(-50%);
  pointer-events: none;
}
.ram-model {
  font-size: 14px;
  margin-top: 18px;
  align-items: flex-start;
  font-weight: 600;
}
.ram-model input {
  margin-top: 2px !important;
}
.ram-model small {
  display: block;
  font-weight: 400;
  overflow-wrap: anywhere;
}

.ram-nav {
  border-bottom: 1px solid var(--edge);
}
.ram-tabs {
  display: flex;
  gap: 22px;
}
.ram-tabs button {
  font-weight: 600;
  padding: 10px 0;
  margin-bottom: -1px;
  color: var(--sub);
  border-bottom: 2px solid transparent;
}
.ram-tabs button[data-state='active'] {
  border-color: var(--track);
  color: var(--ink);
}
.ram-nav .ram-action {
  gap: 0;
  color: var(--sub);
  font-weight: 500;
}
.ram-nav .ram-action span {
  margin-left: 3px;
}
.ram-nav .ram-action svg {
  margin-right: 6px;
}
.ram-output {
  display: grid;
  grid-template-columns: 1.1fr 1fr;
  gap: 26px;
  align-items: center;
  padding: 22px 0 20px;
  border-bottom: 1px solid var(--line);
}
.ram-caption {
  font-weight: 600;
}
.ram-total {
  font-size: clamp(30px, 5.6cqw, 42px);
  font-weight: 650;
  letter-spacing: -0.045em;
  line-height: 1.15;
  margin: 4px 0;
  color: var(--green);
}
.ram-answer:only-child {
  grid-column: 1/-1;
}
.ram-bar {
  height: 8px;
  display: flex;
  gap: 2px;
  overflow: hidden;
  border-radius: 3px;
  margin-bottom: 10px;
}
.ram-bar span,
.ram-cost span::before {
  background: var(--gray-9);
}
.ram-bar span:nth-child(2),
.ram-cost:nth-child(2) span::before {
  background: var(--track);
}
.ram-bar span:nth-child(3),
.ram-cost:nth-child(3) span::before {
  background: #5392dc;
}
.ram-bar span:nth-child(4),
.ram-cost:nth-child(4) span::before {
  background: #9b7add;
}
.ram-bar span:nth-child(5),
.ram-cost:nth-child(5) span::before {
  background: #d89134;
}
.ram-cost {
  font-size: 14px;
  flex-wrap: wrap;
  margin: 5px 0;
  row-gap: 2px;
}
.ram-cost span::before {
  content: '';
  width: 8px;
  height: 8px;
  border-radius: 2px;
}
.ram-cost b {
  margin-left: auto;
  font-weight: 600;
}
.ram-reference {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: 6px 18px;
  font-size: 14px;
  padding: 12px 0;
  border-top: 1px solid var(--line);
}
.ram-measured {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 16px;
}
.ram-reference b {
  white-space: nowrap;
}
.ram-spread {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px 12px;
  font-size: 14px;
  margin-top: 18px;
}
.ram-spread select {
  padding: 5px 28px 5px 9px;
  font-size: 14px;
}
.ram-spread svg {
  right: 8px;
}
.ram-limit {
  padding: 12px 0;
  border-block: 1px solid var(--line);
  margin-top: 18px;
}
.ram-mobile {
  display: none;
}
.ram-math {
  font-size: 14px;
  overflow-wrap: anywhere;
}
.ram-output.ram-compact {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 4px 12px;
}
.ram-part {
  display: grid;
  grid-template-columns: 1fr 2.6fr auto;
  gap: 16px;
  align-items: center;
  padding: 14px 0;
  border-bottom: 1px solid var(--line);
}
.ram-amount {
  font-weight: 600;
  white-space: nowrap;
}
.ram-explanation {
  display: grid;
  gap: 3px;
  min-width: 0;
}
.ram-empty {
  padding-top: 12px;
}
@container (max-width:540px) {
  .ram-nav .ram-action span {
    display: none;
  }
  .ram-tabs {
    gap: 16px;
  }
  .ram-output,
  .ram-layout {
    grid-template-columns: minmax(0, 1fr);
    gap: 14px;
  }
  .ram-total {
    font-size: 34px;
  }
  .ram-head {
    padding-inline: 5px;
  }
  .ram-head label {
    font-size: 14px;
  }
  .ram #ram-quantity {
    width: 109px;
  }
  .ram-list {
    max-height: 400px;
  }
  .ram textarea {
    height: 154px;
    font-size: 16px;
  }
  .ram-config:only-child {
    grid-column: 1;
  }
  .ram input[type='checkbox'] {
    width: 18px;
    height: 18px;
  }
  .ram-row label {
    padding-block: 9px;
  }
  .ram-part {
    grid-template-columns: 1fr auto;
    gap: 4px 10px;
  }
  .ram-explanation {
    grid-area: 2 / 1 / 3 / -1;
  }
  .ram-mobile {
    display: flex;
    position: sticky;
    bottom: 0;
    gap: 6px;
    align-items: center;
    flex-wrap: wrap;
    justify-content: space-between;
    padding: 10px 0;
    background: var(--paper);
    border-top: 1px solid var(--edge);
    font-size: 14px;
    margin-top: 12px;
  }
  .ram-mobile b {
    color: var(--green);
  }
}
</style>
