<script setup lang="ts">
definePageMeta({ layout: 'reading', key: (route) => route.path })
useReadingPosition()

const { entry, status } = await useContentPage('essays')
</script>
<template>
  <ContentArticle v-if="entry" :entry="entry" />
  <section v-else class="content-shelf">
    <h1>{{ status === 'pending' ? '載入文章中…' : '找不到這篇隨筆' }}</h1>
    <NuxtLink v-if="status !== 'pending'" to="/essays">返回隨筆</NuxtLink>
  </section>
</template>
