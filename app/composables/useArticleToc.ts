export type TocItem = { id: string; text: string; depth: number }

/** Build and track an article's h2–h4 outline after Markdown has rendered. */
export function useArticleToc() {
  const toc = ref<TocItem[]>([])
  const activeId = ref('')
  let headings: HTMLElement[] = []
  let observer: ResizeObserver | undefined
  let frame = 0
  let disposed = false

  function syncSection() {
    frame = 0
    // Match fragment navigation's offset, including the taller mobile header.
    // Locate the last heading at the reading edge even after a jump over many sections.
    const root = document.documentElement
    const style = getComputedStyle(root)
    const anchor = Number.parseFloat(style.scrollPaddingTop) || 0
    // Manual scrolling need not align a heading exactly to the anchor. Allow one line.
    const edge = anchor + (Number.parseFloat(style.lineHeight) || 24) + 4
    let low = 0
    let high = headings.length
    while (low < high) {
      const mid = Math.floor((low + high) / 2)
      if (headings[mid]!.getBoundingClientRect().top <= edge) low = mid + 1
      else high = mid
    }
    let current = headings[Math.max(0, low - 1)]
    // At the bottom a short last section may never reach the reading edge.
    if (window.scrollY > 0 && window.scrollY + window.innerHeight >= root.scrollHeight - 1) {
      const target = document.querySelector<HTMLElement>('.prose :target')
      current = target && headings.includes(target) && target.getBoundingClientRect().top >= anchor - 1 ? target : headings.at(-1)
    }
    activeId.value = current?.id || ''
  }

  function scheduleSync() {
    if (!frame) frame = requestAnimationFrame(syncSection)
  }

  onMounted(async () => {
    await nextTick()
    if (disposed) return
    const prose = document.querySelector<HTMLElement>('.reader-layout .prose')
    if (!prose) return
    headings = [...prose.querySelectorAll<HTMLElement>('h2[id], h3[id], h4[id]')].filter(
      (heading) => heading.id && heading.textContent?.trim()
    )
    if (!headings.length) return
    toc.value = headings.map((heading) => ({ id: heading.id, text: heading.textContent!.trim(), depth: Number(heading.tagName.slice(1)) }))
    observer = new ResizeObserver(scheduleSync)
    observer.observe(prose.closest('.reader-main') || prose)
    window.addEventListener('scroll', scheduleSync, { passive: true })
    window.addEventListener('resize', scheduleSync)
    window.addEventListener('hashchange', scheduleSync)
    scheduleSync()
  })

  watch(activeId, async (id) => {
    if (!id) return
    await nextTick()
    const activeLink = document.querySelector<HTMLElement>('.reader-layout > .toc a.active')
    const container = activeLink?.parentElement
    if (activeLink && container?.clientHeight) {
      const y = activeLink.offsetTop
      if (y < container.scrollTop || y + activeLink.offsetHeight > container.scrollTop + container.clientHeight)
        container.scrollTop = y - container.clientHeight / 2
    }
  })

  onBeforeUnmount(() => {
    disposed = true
    observer?.disconnect()
    window.removeEventListener('scroll', scheduleSync)
    window.removeEventListener('resize', scheduleSync)
    window.removeEventListener('hashchange', scheduleSync)
    cancelAnimationFrame(frame)
  })
  return { toc, activeId }
}
