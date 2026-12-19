<script setup lang="ts">
const { data: articles } = await useArticles()
const last = useContinueReading()
useSeoMeta({ title: 'AceYKN 的筆記', description: '生活隨筆、技術文章、課程筆記和日程。', ogTitle: 'AceYKN 的筆記' })
</script>

<template>
  <div class="home">
    <h1 class="sr-only">AceYKN 的筆記</h1>
    <CoverPhoto mode="random" />
    <div class="home-index">
      <section class="home-writing" aria-labelledby="writing-title">
        <header class="section-title">
          <h2 id="writing-title">最近寫的</h2>
          <NuxtLink to="/articles">全部文章 →</NuxtLink>
        </header>
        <ArticleList v-if="articles?.length" :entries="articles.slice(0, 3)" />
        <p v-else>還沒有公開的文章。</p>
        <NuxtLink v-if="last" class="resume continue-reading" :to="last.url"> <span>繼續閱讀</span>{{ last.title }} </NuxtLink>
      </section>
      <NowPanel />
    </div>
    <section class="home-projects" aria-labelledby="projects-title">
      <header class="section-title">
        <h2 id="projects-title">專案</h2>
        <NuxtLink to="/projects">全部專案 →</NuxtLink>
      </header>
      <GithubProjects :limit="3" />
    </section>
  </div>
</template>
