<script setup lang="ts">
const open = defineModel<boolean>('open', { default: false })
const query = useState('search-overlay-query', () => '')
const input = ref<HTMLInputElement>()
function keydown(event: KeyboardEvent) {
  if (event.isComposing) return
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
    if (document.querySelector('dialog[open]') && !open.value) return
    event.preventDefault()
    open.value = true
    return
  }
  if (!open.value) return
  const links = Array.from(input.value?.closest('dialog')?.querySelectorAll<HTMLAnchorElement>('.search-result') || [])
  if (event.key === 'Enter' && event.target === input.value) {
    event.preventDefault()
    links[0]?.click()
  }
  if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
    event.preventDefault()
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
    <SearchResults :query="query" @click="($event.target as HTMLElement).closest('a') && (open = false)" />
  </ModalDialog>
</template>
