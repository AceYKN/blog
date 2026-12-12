<script setup lang="ts">
import catalogue from '~/data/content-catalogue.json'

const route = useRoute()
const tag = computed(() => String(route.params.tag))
const matches = computed(() =>
  catalogue.documents
    .filter((entry) => (entry.tags as string[]).includes(tag.value))
    .toSorted((left, right) => right.updated.localeCompare(left.updated))
)

if (!matches.value.length) throw createError({ statusCode: 404, statusMessage: '找不到這個標籤' })

useSeoMeta({
  title: () => `#${tag.value}`,
  description: () => `標籤「${tag.value}」下的隨筆與技術文章。`
})
</script>

<template>
  <section class="content-shelf">
    <header class="page-title">
      <h1>#{{ tag }}</h1>
      <NuxtLink to="/articles">全部文章</NuxtLink>
    </header>
    <div class="article-list content-list">
      <NuxtLink v-for="entry in matches" :key="entry.id" :to="entry.url" :prefetch="false">
        <div class="entry-meta">
          <time>{{ entry.updated.slice(0, 10) }}</time>
        </div>
        <div>
          <strong class="story-title" :style="{ viewTransitionName: storyName(entry.url) }">{{ entry.title }}</strong>
          <p v-if="entry.description">{{ entry.description }}</p>
        </div>
      </NuxtLink>
    </div>
  </section>
</template>
