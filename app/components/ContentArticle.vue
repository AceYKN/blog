<script setup lang="ts">
import { canonicalPageUrl } from '~~/lib/content-identity.mjs'
import { repositoryEditUrl } from '~/config/site'
import { absoluteSiteUrl } from '~/utils/url'
import { readerBody } from '~/utils/content'
import { sourceFileForEntry, publicContentUrl } from '../../lib/content-identity.mjs'

const props = defineProps<{
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- mirrors ContentRenderer's own permissive `value` prop type
  entry: Record<string, any> & {
    title?: string
    description?: string
    path?: string
    date?: string
    updated?: string
    cover?: string
    tags?: string[]
    body?: unknown
  }
}>()
const githubPath = computed(() => (props.entry.path ? `content/${sourceFileForEntry(props.entry)}` : ''))
const { toc, activeId } = useArticleToc()
const { siteUrl } = useRuntimeConfig().public
const route = useRoute()
const absoluteUrl = (value: string) => (value.startsWith('http') ? value : absoluteSiteUrl(siteUrl, value))
const breadcrumb = () => ({
  '@type': 'BreadcrumbList',
  itemListElement: [
    { '@type': 'ListItem', position: 1, name: '首頁', item: `${siteUrl.replace(/\/$/, '')}/` },
    {
      '@type': 'ListItem',
      position: 2,
      name: route.path.split('/')[1] || '內容',
      item: `${siteUrl.replace(/\/$/, '')}/${route.path.split('/')[1]}/`
    },
    { '@type': 'ListItem', position: 3, name: props.entry.title, item: canonicalPageUrl(siteUrl, route.path) }
  ]
})
const renderedEntry = computed(() => readerBody(props.entry))

useHead(() => ({
  script: [
    {
      key: 'article-structured-data',
      type: 'application/ld+json',
      innerHTML: JSON.stringify({
        '@context': 'https://schema.org',
        '@graph': [
          {
            '@type': 'BlogPosting',
            headline: props.entry.title,
            description: props.entry.description,
            datePublished: props.entry.date,
            dateModified: props.entry.updated || props.entry.date,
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
}))

useSeoMeta({
  title: () => props.entry.title,
  description: () => props.entry.description,
  ogTitle: () => props.entry.title,
  ogDescription: () => props.entry.description,
  ogType: 'article',
  ogUrl: () => canonicalPageUrl(siteUrl, route.path),
  ogImage: () => absoluteUrl(props.entry.cover || '/og-image.png'),
  twitterCard: 'summary_large_image'
})
</script>

<template>
  <article class="reader-layout standalone-article" :data-content-path="publicContentUrl(entry)">
    <div class="reader-main">
      <header class="reader-header">
        <NuxtLink class="breadcrumbs" :to="'/' + route.path.split('/')[1]">{{
          route.path.startsWith('/tech/') ? '技術' : route.path.startsWith('/essays/') ? '隨筆' : '專案'
        }}</NuxtLink>
        <h1 :style="{ viewTransitionName: storyName(route.path) }">{{ entry.title }}</h1>
        <p v-if="entry.description" class="reader-path">{{ entry.description }}</p>
        <div class="article-meta">
          <time>更新於 {{ entry.updated || entry.date || '—' }}</time
          ><a v-if="githubPath" :href="repositoryEditUrl(githubPath)" target="_blank" rel="noreferrer">在 GitHub 編輯 ↗</a>
        </div>
        <div v-if="entry.tags?.length" class="tag-list">
          <NuxtLink v-for="tag in entry.tags" :key="tag" :to="`/tags/${encodeURIComponent(tag)}`">#{{ tag }}</NuxtLink>
        </div>
        <details v-if="toc.length" class="mobile-toc">
          <summary>文章目錄</summary>
          <ArticleToc :toc="toc" :active-id="activeId" />
        </details>
      </header>
      <ContentRenderer :value="renderedEntry" class="prose" />
      <ContentEnhancements />
    </div>
    <ArticleToc v-if="toc.length" :toc="toc" :active-id="activeId" />
  </article>
</template>
