<script setup lang="ts">
import { entryTitle, entryUrl } from '~/utils/library'
const { data: articles } = await useArticles()
const { data: chapters } = await useAsyncData('home-vue', () =>
  queryCollection('notes')
    .select('id', 'path', 'title', 'stem')
    .where('path', 'LIKE', '/source/code/vue/0%')
    .order('path', 'ASC')
    .limit(4)
    .all()
)
const last = useContinueReading()
useSeoMeta({ title: 'AceYKN 的筆記', description: '課程筆記、課表、技術文章與生活隨筆。', ogTitle: 'AceYKN 的筆記' })
</script>
<template>
  <div class="home">
    <div class="spread cover-spread">
      <CoverPhoto mode="random" />
      <NowPanel />
    </div>
    <div class="spread home-index">
      <section class="chapter-index">
        <header class="section-title">
          <h2>
            <NuxtLink to="/library?course=code"><em>Vue</em> 學習筆記</NuxtLink>
          </h2>
          <NuxtLink to="/library">全部筆記</NuxtLink>
        </header>
        <NuxtLink v-if="last" class="resume continue-reading" :to="last.url">繼續閱讀&emsp;{{ last.title }}</NuxtLink>
        <NuxtLink v-for="chapter in chapters" :key="chapter.id" class="chapter" :to="entryUrl(chapter)" :prefetch="false">
          <i>{{ entryTitle(chapter).match(/^\d+/)?.[0] }}</i
          ><span class="story-title" :style="{ viewTransitionName: storyName(entryUrl(chapter)) }">{{
            entryTitle(chapter).replace(/^\d+\s*/, '')
          }}</span>
        </NuxtLink>
      </section>
      <section>
        <header class="section-title">
          <h2>最近寫的</h2>
          <NuxtLink to="/articles">全部文章</NuxtLink>
        </header>
        <ArticleList v-if="articles?.length" :entries="articles.slice(0, 3)" compact />
        <p v-else>還沒有公開的文章。</p>
      </section>
    </div>
    <section class="home-projects">
      <header class="section-title">
        <h2>專案</h2>
        <NuxtLink to="/projects">全部專案</NuxtLink>
      </header>
      <GithubProjects :limit="3" />
    </section>
  </div>
</template>
