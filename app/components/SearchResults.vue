<script setup lang="ts">
import { highlightParts, searchIndex, type SearchIndex } from '~/utils/search'
import { withBasePath } from '~/utils/url'
const props = defineProps<{ query: string; notesOnly?: boolean }>()
const base = useRuntimeConfig().app.baseURL
const kinds = ['notes', 'essays', 'tech', 'projects'] as const
const labels = { notes: '筆記', essays: '隨筆', tech: '技術', projects: '專案' }
const catalogue = useState<SearchIndex | undefined>('catalogue')
const cache = useState<Partial<Record<(typeof kinds)[number], SearchIndex>>>('full-text', () => ({}))
const loading = ref(false)
const failed = ref(false)
const term = ref('')
const pending = computed(() => loading.value || term.value !== props.query.trim())
defineExpose({ pending, failed })
const targets = props.notesOnly ? (['notes'] as const) : kinds
const results = computed(() => {
  if (pending.value) return []
  const docs = targets.flatMap(
    (kind) => cache.value[kind]?.documents || catalogue.value?.documents.filter((item) => item.kind === kind) || []
  )
  if (!term.value)
    return docs
      .filter((item) => !item.url.endsWith('/index'))
      .slice(0, 6)
      .map((item) => ({ ...item, snippet: '' }))
  return searchIndex({ version: 1, documents: docs }, term.value)
})
async function load() {
  term.value = props.query.trim()
  if (loading.value) return
  loading.value = true
  failed.value = false
  try {
    if (!catalogue.value) catalogue.value = await $fetch<SearchIndex>(withBasePath(base, 'search-catalog.json'))
    if (term.value)
      await Promise.all(
        targets.map(async (kind) => {
          if (!cache.value[kind]) cache.value[kind] = await $fetch<SearchIndex>(withBasePath(base, 'search-index-' + kind + '.json'))
        })
      )
  } catch {
    failed.value = true
  } finally {
    loading.value = false
  }
}
onMounted(() => {
  term.value = props.query.trim()
  void load()
})
watch(
  () => props.query,
  (value, _, cleanup) => {
    const timer = setTimeout(() => {
      term.value = value.trim()
      // A pending debounce must not dismiss the retry action after a failed fetch.
      if (!failed.value) void load()
    }, 120)
    cleanup(() => clearTimeout(timer))
  }
)
</script>
<template>
  <div class="search-results">
    <div v-if="pending || failed || !results.length" role="status">
      <p v-if="pending">搜尋中…</p>
      <p v-else-if="failed">搜尋暫時用不了。<button @click="load">重新載入</button></p>
      <p v-else-if="!results.length">沒找到「{{ term }}」。{{ notesOnly ? '可以換個課名或章節試試。' : '試試短一點的關鍵字。' }}</p>
    </div>
    <NuxtLink v-for="entry in results" :key="entry.id" class="search-result" :to="entry.url" :prefetch="false">
      <small>{{ labels[entry.kind] }}&emsp;{{ entry.path }}</small>
      <strong
        ><template v-for="(part, i) in highlightParts(entry.title, term)" :key="i"
          ><mark v-if="part.match">{{ part.text }}</mark
          ><template v-else>{{ part.text }}</template></template
        ></strong
      >
      <span v-if="entry.snippet">{{ entry.snippet }}</span>
    </NuxtLink>
  </div>
</template>
