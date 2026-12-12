<script setup lang="ts">
import { publicContentUrl } from '../../lib/content-identity.mjs'
import type { PersonalEntry } from '~/utils/content'
defineProps<{ entries: PersonalEntry[]; compact?: boolean }>()
</script>
<template>
  <div class="article-list content-list" :class="{ compact }">
    <NuxtLink v-for="item in entries" :key="item.id" :to="publicContentUrl(item)" :prefetch="false">
      <div class="entry-meta">
        <time v-if="item.date">{{ item.date.replaceAll('-', '.') }}</time>
        <span>{{ item.path.startsWith('/tech/') ? '技術' : item.path.startsWith('/projects/') ? '專案' : '隨筆' }}</span>
      </div>
      <div>
        <strong class="story-title" :style="{ viewTransitionName: storyName(publicContentUrl(item)) }">{{ item.title }}</strong>
        <p v-if="!compact && item.description">{{ item.description }}</p>
      </div>
    </NuxtLink>
  </div>
</template>
