<script setup lang="ts">
import type { TocItem } from '~/composables/useArticleToc'
defineProps<{ toc: TocItem[]; activeId: string }>()

// Keep native hash/history navigation, including open-in-new-tab shortcuts.
// Collapse before the browser measures the target, not after it scrolls.
function followSection(event: MouseEvent, id: string) {
  if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
  const heading = document.getElementById(id)
  if (!heading) return
  const menu = (event.currentTarget as HTMLElement).closest<HTMLDetailsElement>('details.mobile-toc')
  if (menu) menu.open = false
  if (!heading.hasAttribute('tabindex')) {
    heading.tabIndex = -1
    heading.addEventListener('blur', () => heading.removeAttribute('tabindex'), { once: true })
  }
  heading.focus({ preventScroll: true })
}
</script>
<template>
  <nav class="toc" aria-label="文章目錄">
    <p>目錄</p>
    <a
      v-for="item in toc"
      :key="item.id"
      :class="[{ active: activeId === item.id }, 'depth-' + item.depth]"
      :href="'#' + item.id"
      :aria-current="activeId === item.id ? 'location' : undefined"
      @click="followSection($event, item.id)"
      >{{ item.text }}</a
    >
  </nav>
</template>
