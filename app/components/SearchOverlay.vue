<script setup lang="ts">
const open = defineModel<boolean>('open', { default: false })
const query = useState('search-overlay-query', () => '')
const input = ref<HTMLInputElement>()
const results = ref<{ pending: boolean; failed: boolean }>()
const submitted = ref<string>()

// Wait for this query's links to render, not the previous debounce's results.
watchPostEffect(() => {
  if (submitted.value === undefined) return
  if (open.value && input.value && submitted.value === query.value && document.activeElement === input.value && results.value) {
    if (results.value.pending) return
    if (!results.value.failed) input.value.closest('dialog')?.querySelector<HTMLAnchorElement>('.search-result')?.click()
  }
  submitted.value = undefined
})

function keydown(event: KeyboardEvent) {
  if (event.isComposing) return
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
    if (document.querySelector('dialog[open]') && !open.value) return
    event.preventDefault()
    open.value = true
    return
  }
  if (!open.value) return
  if (event.key === 'Enter' && event.target === input.value) {
    event.preventDefault()
    submitted.value = query.value
  }
  if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
    event.preventDefault()
    const links = Array.from(input.value?.closest('dialog')?.querySelectorAll<HTMLAnchorElement>('.search-result') || [])
    const index = links.findIndex((link) => link === document.activeElement)
    const next = event.key === 'ArrowDown' ? index + 1 : index === -1 ? links.length - 1 : index - 1
    ;(links[next] || input.value)?.focus()
  }
}
onMounted(() => window.addEventListener('keydown', keydown))
onBeforeUnmount(() => window.removeEventListener('keydown', keydown))
</script>
<template>
  <ModalDialog v-if="open" label="搜尋筆記" class="search-dialog" @close="open = false">
    <div class="search-field">
      <input ref="input" v-model="query" autofocus type="search" placeholder="搜尋筆記與文章" aria-label="搜尋筆記與文章" />
      <button @click="open = false">關閉</button>
    </div>
    <SearchResults ref="results" :query="query" @click="($event.target as HTMLElement).closest('a') && (open = false)" />
  </ModalDialog>
</template>
