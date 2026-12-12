<script setup lang="ts">
const { data } = await useArticles()
const entries = computed(() => data.value?.filter((item) => item.path.startsWith('/essays/')))
useSeoMeta({ title: '隨筆', description: 'AceYKN 的生活隨筆。' })
</script>
<template><ContentShelf title="隨筆" :entries="entries" /></template>
