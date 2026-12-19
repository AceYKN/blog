<script setup lang="ts">
import { photos } from '~/config/photos'
import { withBasePath } from '~/utils/url'
const props = defineProps<{ mode?: 'random' | 'gallery' }>()
const gallery = props.mode !== 'random'
const base = useRuntimeConfig().app.baseURL
const src = (file: string, width: number) => withBasePath(base, 'photos/' + file + '-' + width + '.webp')
const fallback = `url("${src(photos[0].file, 800)}")`
const sizes = gallery
  ? '(max-width: 740px) 94vw, (max-width: 1250px) 56vw, 680px'
  : '(max-width: 740px) 100vw, (max-width: 1244px) 90vw, 1120px'

// Stage the actual responsive image, not a second request for a guessed screen size.
let sequence = 0
function frame(index: number, retryWidth?: number) {
  const item = photos[index]!
  return {
    id: ++sequence,
    index,
    retryWidth,
    src: src(item.file, retryWidth ?? 800),
    srcset: retryWidth ? undefined : `${src(item.file, 800)} 800w, ${src(item.file, 1600)} 1600w`,
    position: !gallery && 'coverPosition' in item ? item.coverPosition : item.position
  }
}
type Frame = ReturnType<typeof frame>
const shown = shallowRef<Frame>()
const pending = shallowRef<Frame>()
const frames = computed(() => [shown.value, pending.value].filter((item) => item !== undefined))
const photo = computed(() => photos[shown.value?.index ?? 0]!)
const failed = ref(false)

onMounted(() => {
  pending.value = frame(gallery ? 0 : Math.floor(Math.random() * photos.length))
})
onBeforeUnmount(() => {
  pending.value = undefined
})
function retry(item: Frame, image: HTMLImageElement) {
  if (pending.value !== item) return
  if (item.retryWidth) {
    pending.value = undefined
    failed.value = true
    return
  }
  // Retry just once, without srcset selecting the broken resource again.
  const small = image.currentSrc.endsWith('-800.webp')
  pending.value = small && !gallery && item.index !== 0 ? frame(0, 800) : frame(item.index, small ? 1600 : 800)
}
async function reveal(item: Frame, image: HTMLImageElement) {
  if (pending.value !== item) return
  const source = image.currentSrc
  try {
    await image.decode?.()
  } catch {
    return retry(item, image)
  }
  if (pending.value !== item) return
  // A resize can switch candidates mid-decode without another load event.
  if (source !== image.currentSrc) return retry(item, image)
  shown.value = item
  pending.value = undefined
}
function step(n: number) {
  const from = pending.value?.index ?? shown.value?.index ?? 0
  const next = (from + n + photos.length) % photos.length
  failed.value = false
  pending.value = next === shown.value?.index ? undefined : frame(next)
}
function navigate(event: KeyboardEvent) {
  if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
  if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
  event.preventDefault()
  step(event.key === 'ArrowLeft' ? -1 : 1)
}
let touch: Touch | undefined
function startSwipe(event: TouchEvent) {
  touch = event.touches.length === 1 ? event.touches[0] : undefined
}
function cancelSwipe() {
  touch = undefined
}
function swipe(event: TouchEvent) {
  const start = touch
  cancelSwipe()
  const end = event.changedTouches[0]
  if (!start || !end || event.touches.length || event.changedTouches.length !== 1 || start.identifier !== end.identifier) return
  const dx = end.clientX - start.clientX
  const dy = end.clientY - start.clientY
  if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.25) step(dx > 0 ? -1 : 1)
}
const gestures = gallery ? { onTouchstartPassive: startSwipe, onTouchendPassive: swipe, onTouchcancelPassive: cancelSwipe } : {}
</script>
<template>
  <figure class="cover" :onKeydown="gallery ? navigate : undefined">
    <div class="frame" :style="{ '--fallback': fallback }" v-bind="gestures">
      <TransitionGroup name="photo" @before-leave="(el) => el.setAttribute('aria-hidden', 'true')">
        <!-- A shallow clone for transition measurement must not request the image again. -->
        <picture v-for="item in frames" :key="item.id" :class="{ pending: item !== shown }">
          <img
            :sizes="sizes"
            :srcset="item.srcset"
            :src="item.src"
            fetchpriority="high"
            decoding="async"
            :style="{ objectPosition: item.position }"
            :alt="item === shown ? photo.alt : ''"
            @load="reveal(item, $event.currentTarget as HTMLImageElement)"
            @error="retry(item, $event.currentTarget as HTMLImageElement)"
          />
        </picture>
      </TransitionGroup>
      <span v-if="failed" class="photo-error" role="status">這張相片暫時打不開。</span>
    </div>
    <figcaption v-if="!gallery" class="cover-caption" :class="{ pending: !shown }">
      <span class="cover-credit">
        <strong>{{ photo.title }}</strong>
        <a :href="photo.source" rel="noreferrer" target="_blank">{{ photo.author }}</a>
      </span>
      <NuxtLink to="/photos" :prefetch="false">攝影集 <span aria-hidden="true">→</span></NuxtLink>
    </figcaption>
    <figcaption v-else>
      <span aria-live="polite" :class="{ pending: !shown }"
        >{{ photo.title }}&emsp;<a :href="photo.source" rel="noreferrer" target="_blank">{{ photo.author }}</a></span
      >
      <div>
        <NuxtLink class="photo-count" :prefetch="false" to="/photos" aria-label="瀏覽攝影集"
          >{{ String((shown?.index ?? 0) + 1).padStart(2, '0') }} / {{ photos.length }}</NuxtLink
        ><button type="button" aria-label="上一張照片" @click="step(-1)">←</button
        ><button type="button" aria-label="下一張照片" @click="step(1)">→</button>
      </div>
    </figcaption>
  </figure>
</template>
