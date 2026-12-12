<script setup lang="ts">
import { photos } from '~/config/photos'
import { withBasePath } from '~/utils/url'
const props = defineProps<{ rotate?: boolean }>()
const index = ref(0)
const ready = ref(false)
const photo = computed(() => photos[index.value]!)
const base = useRuntimeConfig().app.baseURL
const src = (width: number) => withBasePath(base, 'photos/' + photo.value.file + '-' + width + '.webp')
const fallback = `url("${src(800)}")`
const storageKey = 'blog:cover'
function step(n: number) {
  index.value = (index.value + n + photos.length) % photos.length
  if (props.rotate) {
    try {
      localStorage.setItem(storageKey, photo.value.file)
    } catch {
      /* Manual navigation remains available. */
    }
  }
}
onMounted(() => {
  if (props.rotate) {
    try {
      const previous = localStorage.getItem(storageKey)
      index.value = photos.findIndex((item) => item.file === previous)
      step(1)
    } catch {
      index.value = Math.floor(Math.random() * photos.length)
    }
  }
  ready.value = true
})
const startX = ref(0)
function swipe(event: TouchEvent) {
  const dx = (event.changedTouches[0]?.clientX ?? startX.value) - startX.value
  if (Math.abs(dx) > 60) step(dx > 0 ? -1 : 1)
}
</script>
<template>
  <figure class="cover" @keydown.left.prevent="step(-1)" @keydown.right.prevent="step(1)">
    <div
      class="frame"
      :style="{ '--fallback': fallback }"
      @touchstart.passive="startX = $event.touches[0]?.clientX ?? 0"
      @touchend.passive="swipe"
    >
      <Transition name="photo">
        <img
          v-if="ready"
          :key="photo.file"
          :src="src(800)"
          :srcset="src(800) + ' 800w, ' + src(1600) + ' 1600w'"
          sizes="(max-width: 740px) 94vw, (max-width: 1250px) 56vw, 680px"
          fetchpriority="high"
          :style="{ objectPosition: photo.position }"
          :alt="photo.alt"
        />
      </Transition>
    </div>
    <figcaption>
      <span aria-live="polite"
        >{{ photo.title }}&emsp;<a :href="photo.source" rel="noreferrer" target="_blank">{{ photo.author }}</a></span
      >
      <div>
        <NuxtLink class="photo-count" :prefetch="false" to="/photos" aria-label="瀏覽攝影集"
          >{{ String(index + 1).padStart(2, '0') }} / {{ photos.length }}</NuxtLink
        ><button type="button" aria-label="上一張照片" @click="step(-1)">←</button
        ><button type="button" aria-label="下一張照片" @click="step(1)">→</button>
      </div>
    </figcaption>
  </figure>
</template>
