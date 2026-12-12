<script setup lang="ts">
import type { NuxtError } from '#app'
defineProps<{ error: NuxtError }>()
</script>
<template>
  <SiteShell
    ><section>
      <header class="page-title">
        <h1>{{ error.statusCode === 404 ? '找不到這個頁面' : '頁面載入失敗' }}</h1>
      </header>
      <NuxtLink to="/">返回首頁</NuxtLink>&emsp;<NuxtLink to="/library">查看課程筆記</NuxtLink>
    </section></SiteShell
  >
</template>
