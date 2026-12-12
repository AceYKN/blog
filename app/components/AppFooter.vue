<template>
  <footer class="site-footer">
    <span>© {{ new Date().getFullYear() }} AceYKN</span>
    <NuxtLink to="/photos" :prefetch="false">攝影集</NuxtLink>
    <a href="https://github.com/AceYKN" target="_blank" rel="noreferrer">GitHub ↗</a>
    <a href="#main">回頁首 ↑</a>
  </footer>
</template>
