<script setup lang="ts">
import { site } from '~/config/site'
import { getTeachingWeek, nextClass, getTaipeiClock, getWeekdayLabel, getDateLabel, getCoursesForDate } from '~/utils/schedule'
const now = ref<Date>()
const taipei = computed(() => (now.value ? getTaipeiClock(now.value) : undefined))
const date = computed(() => taipei.value?.date ?? '')
const clock = computed(() => taipei.value?.label ?? '')
const weekday = computed(() => (date.value ? getWeekdayLabel(date.value) : ''))
const week = computed(() => getTeachingWeek(date.value))
const lesson = computed(() => (date.value ? nextClass(date.value, clock.value) : undefined))
const label = computed(() => {
  const next = lesson.value
  if (!next) return '本學期沒有後續課程'
  if (next.course.kind === 'exam') return next.date === date.value && next.start <= clock.value ? '考試中' : '下一場考試'
  if (next.date !== date.value) return (getCoursesForDate(date.value).length ? '今天的課已結束' : '今天沒有課') + '，下一堂'
  return next.start <= clock.value ? '上課中' : '下一堂課'
})

const toolsMenu = ref<HTMLDetailsElement>()
function dismissOutside(event: Event) {
  const menu = toolsMenu.value
  if (!menu?.open || event.composedPath().includes(menu)) return
  // A modal temporarily owns focus; leave its return target in the menu available.
  if (!document.querySelector('dialog[open]')) menu.open = false
}
function escapeTools(event: KeyboardEvent) {
  const menu = toolsMenu.value
  if (!menu?.open || event.isComposing) return
  event.preventDefault()
  menu.open = false
  menu.querySelector('summary')?.focus()
}

let timer: number
onMounted(() => {
  document.addEventListener('focusin', dismissOutside)
  document.addEventListener('pointerdown', dismissOutside, { passive: true })
  now.value = new Date()
  timer = window.setInterval(() => {
    now.value = new Date()
  }, 15000)
})
onBeforeUnmount(() => {
  window.clearInterval(timer)
  document.removeEventListener('focusin', dismissOutside)
  document.removeEventListener('pointerdown', dismissOutside)
})

const weather = ref('')
const busy = ref(false)
async function forecast(lat: number, lon: number, place: string) {
  busy.value = true
  try {
    const result = await $fetch<{ current: { temperature_2m: number; weather_code: number } }>('https://api.open-meteo.com/v1/forecast', {
      params: { latitude: lat, longitude: lon, current: 'temperature_2m,weather_code' },
      timeout: 5000,
      retry: 0
    })
    const code = result.current.weather_code
    weather.value =
      place +
      '　' +
      Math.round(result.current.temperature_2m) +
      '°C　' +
      (code === 0 ? '晴' : code <= 3 ? '多雲' : code <= 48 ? '霧' : code >= 95 ? '雷雨' : code >= 71 && code <= 77 ? '雪' : '雨')
  } catch {
    weather.value = '暫時無法取得天氣'
  } finally {
    busy.value = false
  }
}
function localWeather() {
  if (!navigator.geolocation) {
    weather.value = '無法取得位置'
    return
  }
  busy.value = true
  navigator.geolocation.getCurrentPosition(
    (p) => forecast(p.coords.latitude, p.coords.longitude, '所在地'),
    () => {
      busy.value = false
      weather.value = '無法取得位置'
    },
    { timeout: 8000 }
  )
}
function toggle(event: Event) {
  const place = site.weather
  if ((event.target as HTMLDetailsElement).open && !weather.value && !busy.value)
    void forecast(place.latitude, place.longitude, place.label)
}
</script>
<template>
  <section class="now-panel" aria-label="日程">
    <header class="today">
      <h2>
        <NuxtLink to="/schedule" aria-label="今天的課表"
          ><template v-if="date"
            ><em>{{ Number(date.slice(5, 7)) }}</em
            ><i>/</i><em>{{ date.slice(-2) }}</em></template
          ><template v-else>日程</template></NuxtLink
        >
      </h2>
      <div class="today-line">
        <span
          >{{ weekday }}<template v-if="week">&emsp; 第 {{ week }} 週</template></span
        ><time>{{ clock }} 臺北</time>
      </div>
    </header>
    <NuxtLink
      class="next-lesson"
      :to="lesson ? { path: '/schedule', query: { view: 'week', week: getTeachingWeek(lesson.date) } } : '/schedule'"
    >
      <small>{{ date ? label : '本學期課表' }}</small>
      <template v-if="lesson"
        ><strong>{{ lesson.course.title }}</strong>
        <span>{{ getDateLabel(lesson.date) }}&emsp;{{ lesson.start }}–{{ lesson.end }}</span>
        <span>{{ lesson.course.kind === 'exam' ? '考場' : lesson.course.campus }}&emsp;{{ lesson.course.room }}</span></template
      >
    </NuxtLink>
    <div class="tool-row">
      <NuxtLink to="/schedule">查看課表 →</NuxtLink>
      <details ref="toolsMenu" @toggle="toggle" @keydown.esc="escapeTools">
        <summary>常用工具</summary>
        <div class="tools">
          <form action="https://www.google.com/search" target="_blank" rel="noopener noreferrer">
            <input type="search" name="q" placeholder="Google 搜尋" aria-label="Google 搜尋" required /><button>搜尋</button>
          </form>
          <p aria-live="polite">{{ busy ? '讀取天氣中…' : weather }}</p>
          <button :disabled="busy" @click="localWeather">使用所在地天氣</button>
          <div>
            <a v-for="link in site.quickLinks.slice(1)" :key="link.label" :href="link.href" target="_blank" rel="noreferrer"
              >{{ link.label }} ↗</a
            >
          </div>
        </div>
      </details>
    </div>
  </section>
</template>
