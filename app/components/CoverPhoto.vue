<script setup lang="ts">
import { photos } from '~/config/photos'
import { withBasePath } from '~/utils/url'
const props = defineProps<{ mode?: 'random' | 'gallery' }>()
const gallery = props.mode !== 'random'
const index = ref(0)
const ready = ref(false)
const photo = computed(() => photos[index.value]!)
const base = useRuntimeConfig().app.baseURL
const src = (width: number) => withBasePath(base, 'photos/' + photo.value.file + '-' + width + '.webp')
const fallback = `url("${src(800)}")`
const position = computed(() => (!gallery && 'coverPosition' in photo.value ? photo.value.coverPosition : photo.value.position))
const sizes = gallery
  ? '(max-width: 740px) 94vw, (max-width: 1250px) 56vw, 680px'
  : '(max-width: 740px) 100vw, (max-width: 960px) 57vw, (max-width: 1250px) 62vw, 760px'
// A static build has one HTML file; draw once per visit, only after hydration.
onMounted(() => {
  if (!gallery) index.value = Math.floor(Math.random() * photos.length)
  ready.value = true
})
function step(n: number) {
  index.value = (index.value + n + photos.length) % photos.length
}
function navigate(event: KeyboardEvent) {
  if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
  event.preventDefault()
  step(event.key === 'ArrowLeft' ? -1 : 1)
}
let startX = 0
function startSwipe(event: TouchEvent) {
  startX = event.touches[0]?.clientX ?? 0
}
function swipe(event: TouchEvent) {
  const dx = (event.changedTouches[0]?.clientX ?? startX) - startX
  if (Math.abs(dx) > 60) step(dx > 0 ? -1 : 1)
}
const gestures = gallery ? { onTouchstartPassive: startSwipe, onTouchendPassive: swipe } : {}
</script>
<template>
  <figure class="cover" :onKeydown="gallery ? navigate : undefined">
    <div class="frame" :style="{ '--fallback': fallback }" v-bind="gestures">
      <Transition name="photo">
        <img
          v-if="ready"
          :key="photo.file"
          :src="src(800)"
          :srcset="src(800) + ' 800w, ' + src(1600) + ' 1600w'"
          :sizes="sizes"
          fetchpriority="high"
          :style="{ objectPosition: position }"
          :alt="photo.alt"
        />
      </Transition>
    </div>
    <figcaption v-if="!gallery" class="cover-credit" :class="{ pending: !ready }">
      <strong>{{ photo.title }}</strong>
      <a :href="photo.source" rel="noreferrer" target="_blank">{{ photo.author }}</a>
    </figcaption>
    <figcaption v-else>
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
