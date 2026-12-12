import {
  articleReadingKey,
  normalizeReadingUrl,
  readingKey,
  readReadingPosition,
  writeStorage,
  type ReadingPosition
} from '~/utils/storage'

/** Restore before enabling saves, so the first layout/scroll event cannot erase a saved position. */
export function useReadingPosition() {
  const route = useRoute()
  const url = normalizeReadingUrl(route.path)
  let ready = false
  let disposed = false
  let frame = 0
  let pending: ReadingPosition | undefined

  function capture(): ReadingPosition {
    const y = window.scrollY
    const maximum = document.documentElement.scrollHeight - window.innerHeight
    return { url, y, progress: maximum > 0 ? Math.min(100, (y / maximum) * 100) : 0, updatedAt: Date.now() }
  }

  function save(position?: ReadingPosition) {
    if (!ready) return
    const value = JSON.stringify(position ?? capture())
    writeStorage(articleReadingKey(url), value)
    writeStorage(readingKey, value)
  }

  function flushScroll() {
    frame = 0
    if (!pending) return
    save(pending)
    pending = undefined
  }

  function onScroll() {
    if (!ready) return
    pending = capture()
    if (!frame) frame = requestAnimationFrame(flushScroll)
  }

  function onPageHide() {
    // The outgoing document can reflow during navigation. Only persist a real pending scroll.
    cancelAnimationFrame(frame)
    flushScroll()
  }

  onMounted(async () => {
    await nextTick()
    // Vue Router applies its own scroll behavior after the page renders.
    await new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())))
    if (disposed || normalizeReadingUrl(route.path) !== url) return
    const saved = readReadingPosition(articleReadingKey(url)) || readReadingPosition()
    if (!route.hash && (saved?.url === url || saved?.url === route.path)) window.scrollTo({ top: saved.y, behavior: 'instant' })
    ready = true
    save()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('pagehide', onPageHide)
  })
  onBeforeRouteLeave(() => {
    save()
    ready = false
    disposed = true
  })
  onBeforeUnmount(() => {
    save()
    ready = false
    disposed = true
    cancelAnimationFrame(frame)
    window.removeEventListener('scroll', onScroll)
    window.removeEventListener('pagehide', onPageHide)
  })
}
