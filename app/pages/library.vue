<script setup lang="ts">
import { catalogue, entryTitle, entryUrl } from '~/utils/library'
const route = useRoute()
const { data: entries } = await useAsyncData('library-notes', () => queryCollection('notes').select('id', 'path', 'title', 'stem').all())
const groups = computed(() => catalogue(entries.value || []))
const selected = computed(
  () => groups.value.find((g) => g.key === route.query.course) || groups.value.find((g) => g.key === 'code') || groups.value[0]
)
const keyword = ref('')
const last = useContinueReading()
useSeoMeta({ title: '課程筆記', description: '計算機科學、程式設計、數學與語言的課程筆記與歷屆試題。' })
</script>
<template>
  <section class="library">
    <header class="page-title library-head">
      <h1>課程筆記</h1>
      <input v-model="keyword" type="search" aria-label="搜尋筆記" placeholder="搜尋章節或內文，例如操作系统" />
    </header>
    <NuxtLink v-if="last" :to="last.url" class="resume continue-reading">繼續閱讀&emsp;{{ last.title }}</NuxtLink>
    <SearchResults v-if="keyword.trim()" class="course-results" :query="keyword" notes-only />
    <div v-else-if="selected" class="course-layout">
      <nav class="course-nav" aria-label="課程分類">
        <NuxtLink
          v-for="group in groups"
          :key="group.key"
          :prefetch="false"
          :to="{ path: '/library', query: { course: group.key } }"
          :class="{ selected: group === selected }"
          :aria-current="group === selected ? 'page' : undefined"
          >{{ group.name }} <small>{{ group.count }}</small></NuxtLink
        >
      </nav>
      <div :key="selected.key">
        <LibraryTree v-for="(child, i) in selected.tree.children" :key="child.key" :node="child" :depth="1" :expanded="i === 0" />
        <NuxtLink v-for="entry in selected.tree.entries" :key="entry.id" :to="entryUrl(entry)" class="library-entry" :prefetch="false"
          ><strong class="story-title" :style="{ viewTransitionName: storyName(entryUrl(entry)) }">{{
            entryTitle(entry)
          }}</strong></NuxtLink
        >
      </div>
    </div>
  </section>
</template>
