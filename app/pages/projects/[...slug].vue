<script setup lang="ts">
definePageMeta({ layout: 'reading', key: (route) => route.path })
useReadingPosition()
const { entry, status } = await useContentPage('projects')
</script>
<template>
  <ContentArticle v-if="entry" :entry="entry" />
  <section v-else class="content-shelf">
    <h1>{{ status === 'pending' ? '載入專案中…' : '找不到這個專案' }}</h1>
    <NuxtLink v-if="status !== 'pending'" to="/projects">回專案列表</NuxtLink>
  </section>
</template>
