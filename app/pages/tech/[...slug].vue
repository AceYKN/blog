<script setup lang="ts">
definePageMeta({ layout: 'reading', key: (route) => route.path })
useReadingPosition()

const { entry, status } = await useContentPage('tech')
</script>
<template>
  <ContentArticle v-if="entry" :entry="entry" />
  <section v-else class="content-shelf">
    <h1>{{ status === 'pending' ? '載入文章中…' : '找不到這篇技術文章' }}</h1>
    <NuxtLink v-if="status !== 'pending'" to="/tech">返回技術文章</NuxtLink>
  </section>
</template>
