<script setup lang="ts">
const { data } = await useAsyncData('projects-list', () =>
  queryCollection('projects')
    .where('draft', '=', false)
    .select('id', 'path', 'stem', 'title', 'description', 'date', 'updated', 'tags')
    .order('date', 'DESC')
    .all()
)
useSeoMeta({ title: '專案', description: 'AceYKN 的開源專案與開發記錄。' })
</script>
<template>
  <section class="content-shelf">
    <header class="page-title">
      <h1>專案</h1>
      <a href="https://github.com/AceYKN" target="_blank" rel="noreferrer">GitHub ↗</a>
    </header>
    <ArticleList v-if="data?.length" :entries="data" />
    <GithubProjects />
  </section>
</template>
