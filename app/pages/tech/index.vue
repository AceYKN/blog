<script setup lang="ts">
const { data } = await useArticles()
const entries = computed(() => data.value?.filter((item) => item.path.startsWith('/tech/')))
useSeoMeta({ title: '技術', description: 'AceYKN 的技術文章。' })
</script>
<template><ContentShelf title="技術" :entries="entries" /></template>
