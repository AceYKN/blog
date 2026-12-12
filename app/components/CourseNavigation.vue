<script setup lang="ts">
import { sectionFor, sourcePath, type LibraryEntry } from '~/utils/library'
import type { SearchDocument, SearchIndex } from '~/utils/search'
import catalogue from '~/data/content-catalogue.json'
import { compareContentOrder } from '../../lib/content-identity.mjs'

const props = withDefaults(
  defineProps<{
    entry: LibraryEntry
    showBreadcrumbs?: boolean
    showJump?: boolean
  }>(),
  { showBreadcrumbs: true, showJump: false }
)
const index = catalogue as SearchIndex
const query = ref('')
const path = computed(() => sourcePath(props.entry).replace(/\.md$/, ''))
const current = computed(() => index.documents.find((document) => document.kind === 'notes' && document.path === path.value))
const courseNotes = computed(() => {
  const course = current.value?.course
  if (!course) return []
  return index.documents
    .filter(
      (document): document is SearchDocument => document.kind === 'notes' && document.course === course && !document.path.endsWith('/index')
    )
    .sort(compareContentOrder)
})
const position = computed(() => courseNotes.value.findIndex((document) => document.url === current.value?.url))
const previous = computed(() => (position.value > 0 ? courseNotes.value[position.value - 1] : undefined))
const next = computed(() => (position.value >= 0 ? courseNotes.value[position.value + 1] : undefined))
const filteredCourseNotes = computed(() => {
  const keyword = query.value.trim().toLocaleLowerCase()
  if (!keyword) return courseNotes.value
  return courseNotes.value.filter((document) => `${document.title} ${document.path}`.toLocaleLowerCase().includes(keyword))
})
watch(path, () => {
  query.value = ''
})
</script>
<template>
  <NuxtLink v-if="showBreadcrumbs" class="breadcrumbs" :to="{ path: '/library', query: { course: path.split('/')[0] } }"
    >課程筆記&emsp;/&emsp;{{ sectionFor(entry) }}</NuxtLink
  >
  <details v-if="showJump && courseNotes.length" class="course-jump">
    <summary>
      <span>章節&emsp;{{ courseNotes.length }} 篇</span>
    </summary>
    <div class="course-jump__body">
      <label class="course-jump__search"
        ><input v-model="query" type="search" aria-label="篩選本課程筆記" placeholder="篩選章節或關鍵字"
      /></label>
      <div class="course-jump__list">
        <NuxtLink
          v-for="document in filteredCourseNotes"
          :key="document.url"
          :to="document.url"
          :prefetch="false"
          :class="{ active: document.path === path }"
          :aria-current="document.path === path ? 'page' : undefined"
          ><strong>{{ document.title }}</strong></NuxtLink
        >
        <p v-if="!filteredCourseNotes.length" class="empty-note">找不到符合的筆記。</p>
      </div>
    </div>
  </details>
  <nav v-if="!showJump && (previous || next)" class="course-pagination" aria-label="本課程章節導覽">
    <NuxtLink v-if="previous" :to="previous.url"
      ><small>← 上一頁</small><strong>{{ previous.title }}</strong></NuxtLink
    >
    <span v-else />
    <NuxtLink v-if="next" :to="next.url"
      ><small>下一頁 →</small><strong>{{ next.title }}</strong></NuxtLink
    >
  </nav>
</template>
