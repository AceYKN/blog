<script setup lang="ts">
useSeoMeta({ title: '關於', description: '關於 AceYKN 和本站。' })
</script>
<template>
  <section class="about">
    <header class="page-title">
      <h1><em>AceYKN</em></h1>
      <a href="https://github.com/AceYKN" target="_blank" rel="noreferrer">GitHub ↗</a>
    </header>
    <div class="spread">
      <CoverPhoto />
      <div>
        <h2>關於這裡</h2>
        <p>我把上課和複習用的資料放在<NuxtLink to="/library">課程筆記</NuxtLink>裡。查某一章，可以直接搜課名、章節或內文。</p>
        <p>
          寫過的程式放在<NuxtLink to="/projects">專案</NuxtLink>，另外也記下<NuxtLink to="/articles">自己試過的方法</NuxtLink
          >，從設定開發環境到啟用一張英國 SIM 卡。
        </p>
        <h3>攝影</h3>
        <p>首頁照片選自 Unsplash。<NuxtLink to="/photos" :prefetch="false">瀏覽攝影集與原作出處</NuxtLink></p>
        <a href="https://unsplash.com/license" target="_blank" rel="noreferrer">Unsplash 授權 ↗</a>
      </div>
    </div>
  </section>
</template>
