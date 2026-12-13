<script setup lang="ts">
const { enabled, canonicalOrigin, canInstall, installed, install, ios } = usePwa()
const route = useRoute()
const action = ref<HTMLElement>()
const trigger = ref<HTMLButtonElement>()
const dismiss = ref<HTMLButtonElement>()
const mounted = ref(false)
const showIosHelp = ref(false)
const showAction = computed(
  () => mounted.value && enabled.value && canonicalOrigin.value && !installed.value && (canInstall.value || ios.value)
)
const offersHelp = computed(() => showAction.value && ios.value && !canInstall.value)

onMounted(() => {
  mounted.value = true
})

function activate() {
  if (offersHelp.value) showIosHelp.value = !showIosHelp.value
  else void install()
}

function closeHelp() {
  showIosHelp.value = false
  trigger.value?.focus({ preventScroll: true })
}

function dismissOutside(event: Event) {
  if (action.value && !event.composedPath().includes(action.value)) showIosHelp.value = false
}

function escapeHelp(event: KeyboardEvent) {
  if (event.key !== 'Escape' || event.isComposing) return
  event.preventDefault()
  closeHelp()
}

watch([() => route.fullPath, offersHelp], () => {
  showIosHelp.value = false
})

watch(
  showIosHelp,
  (open, _, onCleanup) => {
    if (!open) return
    dismiss.value?.focus({ preventScroll: true })
    document.addEventListener('focusin', dismissOutside)
    document.addEventListener('pointerdown', dismissOutside, { passive: true })
    document.addEventListener('keydown', escapeHelp)
    onCleanup(() => {
      document.removeEventListener('focusin', dismissOutside)
      document.removeEventListener('pointerdown', dismissOutside)
      document.removeEventListener('keydown', escapeHelp)
    })
  },
  { flush: 'post' }
)
</script>

<template>
  <div v-if="showAction" ref="action" class="pwa-install-action">
    <button
      ref="trigger"
      type="button"
      title="安裝 AceYKN Notes"
      :aria-haspopup="offersHelp ? 'dialog' : undefined"
      :aria-expanded="offersHelp ? showIosHelp : undefined"
      :aria-controls="showIosHelp ? 'pwa-install-help' : undefined"
      @click="activate"
    >
      Install
    </button>
    <div
      v-if="showIosHelp"
      id="pwa-install-help"
      class="pwa-install-help"
      role="dialog"
      aria-labelledby="pwa-install-help-title"
      aria-describedby="pwa-install-help-text"
    >
      <strong id="pwa-install-help-title">加入主畫面</strong>
      <span id="pwa-install-help-text">在 Safari 點擊分享，再選擇「加入主畫面」。</span>
      <button ref="dismiss" type="button" @click="closeHelp">知道了</button>
    </div>
  </div>
</template>
