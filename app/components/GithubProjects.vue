<script setup lang="ts">
import repos from '~/data/github-projects.json'
const props = defineProps<{ limit?: number }>()
const visibleRepos = computed(() =>
  props.limit ? repos.filter((repo) => repo.description && repo.name !== 'blog').slice(0, props.limit) : repos
)
</script>
<template>
  <div class="github-projects">
    <a v-for="repo in visibleRepos" :key="repo.id" :href="repo.html_url" target="_blank" rel="noreferrer">
      <div>
        <strong>{{ repo.name }} <small>↗</small></strong>
        <p v-if="!limit && repo.description">{{ repo.description }}</p>
      </div>
      <small>{{ repo.language }}</small>
    </a>
    <p v-if="!visibleRepos.length">目前沒有公開的專案。</p>
  </div>
</template>
