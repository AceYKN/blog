<script setup lang="ts">
const { data } = await useArticles()
if (import.meta.server)
  prerenderRoutes((data.value || []).flatMap((entry) => (entry.tags || []).map((tag) => '/tags/' + encodeURIComponent(tag))))
useSeoMeta({ title: '文章', description: 'AceYKN 的隨筆與技術文章。' })
</script>
<template><ContentShelf title="文章" :entries="data" /></template>
