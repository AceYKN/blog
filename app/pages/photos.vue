<script setup lang="ts">
import { photos } from '~/config/photos'
import { withBasePath } from '~/utils/url'
const base = useRuntimeConfig().app.baseURL
const categories = ['全部', '城市', '自然', '地標']
const category = ref('全部')
const list = computed(() => (category.value === '全部' ? photos : photos.filter((p) => p.category === category.value)))
const selected = ref(0)
const viewing = ref(false)
const photo = computed(() => list.value[selected.value]!)
const dialog = ref<HTMLDialogElement>()
function filterBy(name: string) {
  selected.value = 0
  category.value = name
}
function open(i: number) {
  viewing.value = true
  selected.value = i
  dialog.value?.showModal()
}
function step(n: number) {
  selected.value = (selected.value + list.value.length + n) % list.value.length
}
useSeoMeta({ title: '封面攝影', description: '首頁選用的城市、自然和地標攝影，以及攝影師與原作出處。' })
</script>
<template>
  <section>
    <header class="page-title">
      <h1>封面攝影</h1>
      <nav aria-label="攝影分類">
        <button v-for="name in categories" :key="name" :aria-pressed="category === name" @click="filterBy(name)">
          {{ name }}
        </button>
      </nav>
    </header>
    <div class="gallery">
      <figure v-for="(item, i) in list" :key="item.file">
        <button type="button" :aria-label="'放大' + item.title" @click="open(i)">
          <img
            loading="lazy"
            :src="withBasePath(base, 'photos/' + item.file + '-800.webp')"
            :style="{ objectPosition: item.position }"
            :alt="item.alt"
          />
        </button>
        <figcaption>
          {{ item.title }}<a :href="item.source" target="_blank" rel="noreferrer">{{ item.author }} ↗</a>
        </figcaption>
      </figure>
    </div>
    <a href="https://unsplash.com/license" target="_blank" rel="noreferrer">Unsplash 授權 ↗</a>
    <dialog
      ref="dialog"
      aria-label="攝影大圖"
      class="viewer"
      @close="viewing = false"
      @keydown.left.prevent="step(-1)"
      @keydown.right.prevent="step(1)"
      @click.self="dialog?.close()"
    >
      <figure v-if="viewing && photo">
        <img :src="withBasePath(base, 'photos/' + photo.file + '-1600.webp')" :alt="photo.alt" />
        <figcaption>
          <a :href="photo.source" target="_blank" rel="noreferrer">{{ photo.title }} · {{ photo.author }} ↗</a>
          <div>
            <button aria-label="上一張" @click="step(-1)">←</button><button aria-label="下一張" @click="step(1)">→</button
            ><button aria-label="關閉" @click="dialog?.close()">×</button>
          </div>
        </figcaption>
      </figure>
    </dialog>
  </section>
</template>
