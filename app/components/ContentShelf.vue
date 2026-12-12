<script setup lang="ts">
import { allTags, type PersonalEntry } from '~/utils/content'
const props = defineProps<{ title: string; entries: PersonalEntry[] | null | undefined }>()
const tags = computed(() => allTags(props.entries || []))
</script>
<template>
  <section class="content-shelf">
    <header class="page-title">
      <h1>{{ title }}</h1>
      <nav aria-label="文章分類">
        <NuxtLink to="/articles">全部</NuxtLink><NuxtLink to="/essays">隨筆</NuxtLink><NuxtLink to="/tech">技術</NuxtLink>
      </nav>
    </header>
    <ArticleList v-if="entries?.length" :entries="entries" />
    <p v-else>目前沒有文章。</p>
    <div v-if="tags.length" class="tag-list">
      <NuxtLink v-for="tag in tags" :key="tag" :to="'/tags/' + encodeURIComponent(tag)">#{{ tag }}</NuxtLink>
    </div>
  </section>
</template>
