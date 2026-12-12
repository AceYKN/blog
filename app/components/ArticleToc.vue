<script setup lang="ts">
import type { TocItem } from '~/composables/useArticleToc'
defineProps<{ toc: TocItem[]; activeId: string }>()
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
      >{{ item.text }}</a
    >
  </nav>
</template>
