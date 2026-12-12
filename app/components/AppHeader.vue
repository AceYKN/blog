<script setup lang="ts">
const searchOpen = useSearchOverlay()
const query = useState('search-overlay-query', () => '')
const route = useRoute()
const links = [
  ['/', '首頁'],
  ['/schedule', '日程'],
  ['/library', '筆記'],
  ['/articles', '文章'],
  ['/projects', '專案'],
  ['/about', '關於']
] as const
const current = computed(() => {
  const first = route.path.split('/')[1] || ''
  if (first === 'photos') return '/'
  if (first === 'notes') return '/library'
  if (['tags', 'tech', 'essays'].includes(first)) return '/articles'
  return '/' + first
})
const dark = ref(false)
const nav = ref<HTMLElement>()
const offset = ref(0)
let observer: ResizeObserver | undefined
function align() {
  const link = nav.value?.querySelector<HTMLElement>('.current')
  if (link) offset.value = link.offsetLeft + link.offsetWidth / 2
}
watch(current, align, { flush: 'post' })
onMounted(() => {
  dark.value = document.documentElement.dataset.theme === 'dark'
  observer = new ResizeObserver(align)
  if (nav.value) observer.observe(nav.value)
  align()
})
onBeforeUnmount(() => observer?.disconnect())
function toggle() {
  dark.value = !dark.value
  const theme = dark.value ? 'dark' : 'light'
  document.documentElement.dataset.theme = theme
  try {
    localStorage.setItem('theme', theme)
  } catch {
    /* The current page still changes. */
  }
  window.dispatchEvent(new CustomEvent('blog:themechange'))
}
</script>
<template>
  <header class="site-header">
    <nav ref="nav" aria-label="主要導覽">
      <NuxtLink v-for="[url, name] in links" :key="url" :to="url" :class="{ current: current === url }" :prefetch="false">{{
        name
      }}</NuxtLink>
      <i v-if="offset" aria-hidden="true" :style="{ transform: 'translateX(' + offset + 'px)' }" />
    </nav>
    <div class="header-actions">
      <form class="quick-search" role="search" @submit.prevent="searchOpen = true">
        <input
          v-if="route.path === '/'"
          id="global-search"
          v-model="query"
          type="search"
          placeholder="筆記與文章"
          aria-label="搜尋筆記與文章"
        />
        <button class="search-trigger" type="submit" aria-label="搜尋全站" aria-keyshortcuts="Control+k Meta+k">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="10.5" cy="10.5" r="7.5" />
            <path d="m16 16 5 5" /></svg
          >搜尋
        </button>
      </form>
      <PwaInstallAction />
      <button type="button" class="theme-toggle" :aria-label="dark ? '切換淺色' : '切換深色'" @click="toggle">
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="12" cy="12" r="9" />
          <path fill="currentColor" d="M12 3a9 9 0 0 1 0 18Z" />
        </svg>
      </button>
      <NuxtLink to="/about" class="byline">AceYKN</NuxtLink>
    </div>
  </header>
</template>
