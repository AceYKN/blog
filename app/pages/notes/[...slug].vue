<script setup lang="ts">
import { canonicalPageUrl } from '~~/lib/content-identity.mjs'
import { entryTitle, entryUrl, sourcePath, sectionFor, type LibraryEntry } from '~/utils/library'
import { noteMetadata } from '~/data/note-metadata'
import { repositoryEditUrl } from '~/config/site'
import { readerBody } from '~/utils/content'

definePageMeta({ layout: 'reading', key: (route) => route.path })
useReadingPosition()

const route = useRoute()
const { siteUrl } = useRuntimeConfig().public
const breadcrumb = () => ({
  '@type': 'BreadcrumbList',
  itemListElement: [
    { '@type': 'ListItem', position: 1, name: '首頁', item: `${siteUrl.replace(/\/$/, '')}/` },
    { '@type': 'ListItem', position: 2, name: '課程筆記', item: `${siteUrl.replace(/\/$/, '')}/library/` },
    {
      '@type': 'ListItem',
      position: 3,
      name: note.value ? entryTitle(note.value) : '課程筆記',
      item: canonicalPageUrl(siteUrl, route.path)
    }
  ]
})
const slug = computed(() => contentSlug(route.params.slug))
const {
  data: entry,
  status,
  error
} = await useAsyncData(
  () => `note:${slug.value}`,
  async () => {
    // Query the document directly. Loading the whole notes collection here
    // serializes every Markdown body into every prerendered note page and can
    // exhaust the build worker's memory as the library grows.
    const originalEntry = await queryCollection('notes').where('stem', '=', `source/${slug.value}`).first()
    return originalEntry || queryCollection('notes').path(`/source/${slug.value}`).first()
  }
)
const note = computed(() => entry.value as LibraryEntry | null)
if (error.value) throw error.value
if (!note.value && status.value === 'success') throw createError({ statusCode: 404, statusMessage: '找不到這篇筆記' })
if (note.value && decodeURIComponent(route.path).replace(/\/$/, '') !== entryUrl(note.value)) {
  await navigateTo({ path: entryUrl(note.value), query: route.query, hash: route.hash }, { redirectCode: 301, replace: true })
}
const metadata = computed(() => (note.value ? noteMetadata[sourcePath(note.value)] : undefined))

useSeoMeta({
  title: () => (note.value ? entryTitle(note.value) : '課程筆記'),
  description: () =>
    note.value ? note.value.description || `${sectionFor(note.value)}課程筆記：${entryTitle(note.value)}。` : '載入課程筆記中。',
  ogTitle: () => (note.value ? entryTitle(note.value) : '課程筆記'),
  ogDescription: () =>
    note.value ? note.value.description || `${sectionFor(note.value)}課程筆記：${entryTitle(note.value)}。` : '載入課程筆記中。',
  ogType: 'article',
  ogUrl: () => canonicalPageUrl(siteUrl, route.path),
  twitterCard: 'summary_large_image'
})

const lastUpdated = computed(() =>
  metadata.value?.updatedAt
    ? new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(metadata.value.updatedAt))
    : ''
)
const { toc, activeId } = useArticleToc()
const renderedNote = computed(() => (note.value ? readerBody(note.value) : null))

useHead(() => {
  if (!note.value) return {}

  return {
    script: [
      {
        key: 'note-structured-data',
        type: 'application/ld+json',
        innerHTML: JSON.stringify({
          '@context': 'https://schema.org',
          '@graph': [
            {
              '@type': 'LearningResource',
              headline: entryTitle(note.value),
              description: note.value.description || `${sectionFor(note.value)}課程筆記：${entryTitle(note.value)}。`,
              dateModified: metadata.value?.updatedAt,
              mainEntityOfPage: canonicalPageUrl(siteUrl, route.path),
              author: { '@id': `${siteUrl.replace(/\/$/, '')}/#aceykn` },
              publisher: { '@id': `${siteUrl.replace(/\/$/, '')}/#aceykn` },
              isAccessibleForFree: true
            },
            breadcrumb()
          ]
        })
      }
    ]
  }
})
</script>

<template>
  <article v-if="note" class="reader-layout" :data-content-path="entryUrl(note)">
    <div class="reader-main">
      <header class="reader-header">
        <div class="chapter-tools"><CourseNavigation :entry="note" show-jump /></div>
        <h1 :style="{ viewTransitionName: storyName(route.path) }">{{ entryTitle(note) }}</h1>
        <div v-if="metadata" class="article-meta">
          <time>更新於 {{ lastUpdated }}</time
          ><a :href="repositoryEditUrl(metadata.githubPath)" target="_blank" rel="noreferrer">在 GitHub 編輯 ↗</a>
        </div>
        <details v-if="toc.length" class="mobile-toc">
          <summary>文章目錄</summary>
          <ArticleToc :toc="toc" :active-id="activeId" />
        </details>
      </header>
      <ContentRenderer v-if="renderedNote" :value="renderedNote" class="prose">
        <template #empty>
          <div class="prose" data-content-empty="true"><p>這篇筆記尚未補上正文。</p></div>
        </template>
      </ContentRenderer>
      <ContentEnhancements />
      <CourseNavigation :entry="note" :show-breadcrumbs="false" />
    </div>
    <ArticleToc v-if="toc.length" :toc="toc" :active-id="activeId" />
  </article>
  <section v-else class="content-shelf">
    <h1>{{ status === 'pending' ? '載入筆記中…' : '找不到這篇筆記' }}</h1>
    <NuxtLink v-if="status !== 'pending'" to="/library">回課程筆記</NuxtLink>
  </section>
</template>
