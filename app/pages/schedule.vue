<script setup lang="ts">
import { readStorage, writeStorage } from '~/utils/storage'
import { courses, examTimes, sectionTimes, semester, type Course, type CourseKind } from '~/config/schedule'
import { courseColorStyleVars, schedulePaletteForCourses } from '~/utils/course-colors'
import {
  examCourses,
  formatScheduleDuration,
  formatWeekRules,
  getAdjacentMonth,
  getCourseTemporalStates,
  getCourseTimeRange,
  getCoursesForDate,
  getCurrentTimeMarker,
  getDateLabel,
  getDayStatus,
  getGridRow,
  getMonthGrid,
  getMonthKey,
  getMonthName,
  getTeachingWeek,
  getTaipeiClock,
  getTimeslotSemesterSchedule,
  getTodayScheduleState,
  getWeekDates,
  getWeekdayLabel,
  getWeekRangeLabel,
  weekdayNames,
  type CourseTemporalState,
  type TodayScheduleState
} from '~/utils/schedule'

type View = 'week' | 'month'

const SCHEDULE_VIEW_KEY = 'schedule:view'
const route = useRoute()
const router = useRouter()

const now = ref<Date | null>(null)
const storedView = ref<View | null>(null)
const isMounted = ref(false)
let clockTimer: number | undefined

const courseKindLabels: Record<CourseKind, string> = { theory: '理論', lab: '實驗', computer: '上機', exam: '期末考試' }
const originalCourseText: Record<string, string> = {
  數據結構實驗: '数据结构实验',
  'Web 數據挖掘（雙語）': 'Web 数据挖掘（双语）',
  '軟件測試（雙語）': '软件测试（双语）',
  計算機網絡: '计算机网络',
  計算機網絡實驗: '计算机网络实验',
  計算機組成原理實驗: '计算机组成原理实验',
  'IT 項目管理（雙語）（含上機）': 'IT项目管理（双语）（含上机）',
  '人工智能（雙語）': '人工智能（双语）',
  習近平新時代中國特色社會主義思想概論: '习近平新时代中国特色社会主义思想概论',
  機器學習: '机器学习',
  '設計模式與 UML': '设计模式与UML',
  '大學語文★': '大学语文★',
  '大學語文-0013': '大学语文-0013',
  考試: '考试',
  長安校區: '长安校区',
  '計算機技術實驗室 321': '计算机技术实验室-321',
  '微機原理實驗室 523': '微机原理实验室-523',
  劉曉寧: '刘晓宁',
  楊建鋒: '杨建锋',
  蘇峙之: '苏峙之',
  謝倩茹: '谢倩茹',
  '徐丹、劉晨': '徐丹、刘晨',
  張雨禾: '张雨禾',
  龔曉慶: '龚晓庆',
  孫霞: '孙霞'
}

const coursePalette = schedulePaletteForCourses(courses)
for (const exam of examCourses) {
  const lesson = courses.find((course) => displayCourseText(course.title).replace('★', '') === exam.title)
  if (lesson) coursePalette.set(exam.id, coursePalette.get(lesson.id)!)
}

function getQueryValue(key: string) {
  const value = route.query[key]
  if (Array.isArray(value)) return value[0] || undefined
  return value || undefined
}

function parseView(value: string | undefined): View | null {
  // Keep old shared links and saved preferences on the weekly timetable.
  if (value === 'today') return 'week'
  return value === 'week' || value === 'month' ? value : null
}

function parseWeek(value: string | undefined) {
  if (!value || !/^\d+$/.test(value)) return null
  const week = Number(value)
  return Number.isSafeInteger(week) && week >= 1 && week <= semester.totalWeeks ? week : null
}

function isValidMonth(value: string | undefined): value is string {
  if (!value || !/^\d{4}-(0[1-9]|1[0-2])$/.test(value)) return false
  return value >= semester.start.slice(0, 7) && value <= semester.end.slice(0, 7)
}

function getValidMonthQuery() {
  const value = getQueryValue('month')
  return isValidMonth(value) ? value : null
}

function getTaipeiDateKey(date: Date = new Date()) {
  return getTaipeiClock(date).date
}

const requestedView = computed(() => parseView(getQueryValue('view')))
const currentClock = computed(() => (now.value ? getTaipeiClock(now.value) : null))
const todayKey = computed(() => (now.value ? getTaipeiDateKey(now.value) : ''))
const currentTeachingWeek = computed(() => (todayKey.value ? getTeachingWeek(todayKey.value) : null) || 1)
const isTodayInSemester = computed(() => Boolean(todayKey.value && getTeachingWeek(todayKey.value)))
const defaultMonth = computed(() => (isTodayInSemester.value ? getMonthKey(todayKey.value) : semester.start.slice(0, 7)))
const view = computed<View>(() => requestedView.value || storedView.value || 'week')
const selectedWeek = computed(() => parseWeek(getQueryValue('week')) || currentTeachingWeek.value)
const selectedMonth = computed(() => {
  if (view.value === 'month') return getValidMonthQuery() || defaultMonth.value
  return getMonthKey(getWeekDates(selectedWeek.value)[0]!)
})
const monthGrid = computed(() => getMonthGrid(selectedMonth.value))
const weekDates = computed(() => getWeekDates(selectedWeek.value))
const isExamWeek = computed(() => examCourses.some((exam) => weekDates.value.includes(exam.date)))
const timeSlots = computed(() => (isExamWeek.value ? examTimes : sectionTimes))
const weekRange = computed(() => getWeekRangeLabel(selectedWeek.value))
const monthName = computed(() => getMonthName(selectedMonth.value))

const isRealtimeView = computed(() => {
  if (!currentClock.value || !isTodayInSemester.value) return false
  return view.value === 'week' && selectedWeek.value === currentTeachingWeek.value
})
const todayCourses = computed(() => (todayKey.value ? getCoursesForDate(todayKey.value) : []))
const todayTemporalStates = computed(() => {
  if (!isRealtimeView.value || !currentClock.value) return []
  return getCourseTemporalStates(todayCourses.value, currentClock.value.minutes)
})
const todayTemporalStateMap = computed(() => new Map(todayTemporalStates.value.map((entry) => [entry.course.id, entry.state])))
const todaySummary = computed<TodayScheduleState | null>(() => {
  if (!isRealtimeView.value || !currentClock.value) return null
  return getTodayScheduleState(todayCourses.value, currentClock.value.minutes)
})
const currentTimeMarker = computed(() => {
  if (!isRealtimeView.value || !currentClock.value) return null
  return getCurrentTimeMarker(currentClock.value.minutes, timeSlots.value)
})
const summaryCourse = computed(() => {
  const summary = todaySummary.value
  return summary?.type === 'current' || summary?.type === 'next' ? summary.course : null
})
const summaryEyebrow = computed(() => {
  if (todaySummary.value?.type === 'current') return 'NOW'
  if (todaySummary.value?.type === 'next') return 'NEXT'
  if (todaySummary.value?.type === 'finished') return 'DONE'
  return 'TODAY'
})
const summaryCountdown = computed(() => {
  const summary = todaySummary.value
  if (!summary || (summary.type !== 'current' && summary.type !== 'next')) return ''
  return summary.type === 'current'
    ? `距离${isExamWeek.value ? '交卷' : '下课'} ${formatScheduleDuration(summary.remainingMinutes)}`
    : `距离${isExamWeek.value ? '开考' : '上课'} ${formatScheduleDuration(summary.startsInMinutes)}`
})
const summaryMessage = computed(() => {
  const summary = todaySummary.value
  if (summary?.type === 'finished') return isExamWeek.value ? '今天考试结束' : '今天课程结束'
  if (summary?.type === 'empty') {
    if (isExamWeek.value) return '今天没有考试'
    const label = todayKey.value ? getStatusLabel(todayKey.value) : ''
    return `今天没有课程${label ? ` · ${label}` : ''}`
  }
  return ''
})

function courseTime(course: Course) {
  const range = getCourseTimeRange(course)
  return `${range.startLabel}–${range.endLabel}`
}

function displayCourseText(value: string) {
  return originalCourseText[value] || value
}

function getStatusLabel(date: string) {
  const status = getDayStatus(date)
  return status.type === 'normal' ? '' : status.label
}

function temporalStateFor(date: string, course: Course): CourseTemporalState | undefined {
  if (!isRealtimeView.value || date !== todayKey.value) return undefined
  return todayTemporalStateMap.value.get(course.id)
}

function temporalStateLabel(state: CourseTemporalState | undefined) {
  if (state === 'ended') return '已结束'
  if (state === 'current') return isExamWeek.value ? '考试中' : '正在上课'
  if (state === 'next') return isExamWeek.value ? '下一场' : '下一节'
  if (state === 'later') return '稍后'
  return ''
}

function courseClassNames(date: string, course: Course) {
  const state = temporalStateFor(date, course)
  return state ? [`schedule-course--${state}`] : []
}

function courseStyle(course: Course) {
  return {
    gridRow: `${getGridRow(course.startSection)} / ${getGridRow(course.endSection) + 1}`,
    ...courseColorStyleVars(course, coursePalette)
  }
}

function courseAriaLabel(date: string, course: Course) {
  const state = temporalStateFor(date, course)
  const status = temporalStateLabel(state)
  return [
    course.kind === 'exam' ? '期末考試' : '',
    displayCourseText(course.title),
    courseTime(course),
    displayCourseText(course.campus),
    displayCourseText(course.room),
    displayCourseText(course.teacher),
    status
  ]
    .filter(Boolean)
    .join('，')
}

function isTodayColumn(date: string) {
  return isRealtimeView.value && date === todayKey.value
}

function isMonthToday(date: string) {
  return Boolean(todayKey.value && date === todayKey.value && getTeachingWeek(date))
}

function monthCourseCount(date: string) {
  return getCoursesForDate(date).length
}

function readStoredView(): View | null {
  if (!import.meta.client) return null
  return parseView(readStorage(SCHEDULE_VIEW_KEY) || undefined)
}

function baseQueryForView(nextView: View): Record<string, string> {
  if (nextView === 'month') return { view: 'month', month: selectedMonth.value }
  return { view: 'week', week: String(selectedWeek.value) }
}

const selectedOccurrence = computed(() => {
  const courseId = getQueryValue('course')
  if (view.value !== 'week' || !courseId) return null
  const requestedDate = getQueryValue('date')
  let fallback: { course: Course; date: string } | null = null
  for (const date of weekDates.value) {
    const course = getCoursesForDate(date).find((candidate) => candidate.id === courseId)
    if (!course) continue
    if (date === requestedDate) return { course, date }
    if (!fallback || getDayStatus(date).type === 'normal') fallback = { course, date }
  }
  return fallback
})

function courseQuery(course: Course, date: string) {
  return getDayStatus(date).type === 'makeup' ? { course: course.id, date } : { course: course.id }
}

function buildCanonicalQuery(candidateView: View): Record<string, string> {
  const query: Record<string, string> = { view: candidateView }

  if (candidateView === 'week') {
    query.week = String(selectedWeek.value)
    const occurrence = selectedOccurrence.value
    if (occurrence) Object.assign(query, courseQuery(occurrence.course, occurrence.date))
  } else if (candidateView === 'month') {
    query.month = getValidMonthQuery() || defaultMonth.value
  }

  return query
}

function queryMatches(query: Record<string, string>) {
  const keys = Object.keys(route.query)
  const expectedKeys = Object.keys(query)
  if (keys.length !== expectedKeys.length) return false
  return expectedKeys.every((key) => route.query[key] === query[key])
}

function normalizeRoute() {
  if (!import.meta.client) return
  const query = buildCanonicalQuery(view.value)
  if (!queryMatches(query)) void router.replace({ query })
}

// Month URLs stay shareable without leaking an unrelated week into the query.
let lastWeek: number | undefined
function selectView(nextView: View) {
  if (view.value === 'week') lastWeek = selectedWeek.value
  storedView.value = nextView
  if (import.meta.client) writeStorage(SCHEDULE_VIEW_KEY, nextView)
  const query = baseQueryForView(nextView)
  if (nextView === 'week' && view.value === 'month') {
    const month = selectedMonth.value
    const preferred = lastWeek ?? currentTeachingWeek.value
    const inMonth = getWeekDates(preferred).some((date) => getMonthKey(date) === month && getTeachingWeek(date))
    const firstWeek = getTeachingWeek(month + '-01') ?? 1
    query.week = String(inMonth ? preferred : firstWeek)
  }
  if (!queryMatches(query)) void router.push({ query })
}

function selectWeek(week: number) {
  if (week < 1 || week > semester.totalWeeks) return
  void router.push({ query: { view: 'week', week: String(week) } })
}

function selectDate(date: string) {
  const week = getTeachingWeek(date)
  if (!week) return
  void router.push({ query: { view: 'week', week: String(week) } })
}

function monthOffset(offset: number) {
  const next = getAdjacentMonth(selectedMonth.value, offset)
  if (next >= semester.start.slice(0, 7) && next <= semester.end.slice(0, 7)) {
    void router.push({ query: { view: 'month', month: next } })
  }
}

function openCourse(course: Course, date: string) {
  const query = { ...baseQueryForView(view.value), ...courseQuery(course, date) }
  void router.push({ query })
}

function closeCourse() {
  void router.replace({ query: baseQueryForView(view.value) })
}

function refreshNow() {
  now.value = new Date()
}

function handleVisibilityChange() {
  if (document.visibilityState === 'visible') refreshNow()
}

const selectedCourse = computed(() => selectedOccurrence.value?.course)
const selectedCourseTimeslotGroups = computed(() => {
  const occurrence = selectedOccurrence.value
  if (!occurrence || occurrence.course.kind === 'exam') return []
  return getTimeslotSemesterSchedule(occurrence.course, selectedWeek.value, occurrence.date)
})

watch(
  () => [
    route.query.view,
    route.query.week,
    route.query.month,
    route.query.course,
    route.query.date,
    todayKey.value,
    view.value,
    selectedWeek.value
  ],
  () => {
    if (!isMounted.value) return
    normalizeRoute()
  },
  { flush: 'post' }
)

onMounted(() => {
  storedView.value = readStoredView()
  refreshNow()
  isMounted.value = true
  normalizeRoute()
  document.addEventListener('visibilitychange', handleVisibilityChange)
  clockTimer = window.setInterval(refreshNow, 30_000)
})

onBeforeUnmount(() => {
  if (clockTimer !== undefined) window.clearInterval(clockTimer)
  document.removeEventListener('visibilitychange', handleVisibilityChange)
})

useSeoMeta({
  title: '日程',
  description: '2026–2027 學年度第 1 學期課表與校曆。',
  ogTitle: '日程 · blog',
  ogDescription: '2026–2027 學年度第 1 學期課表與校曆。'
})
</script>

<template>
  <section class="schedule-heading">
    <div>
      <h1>日程</h1>
      <p>課表與校曆 · 長安校區</p>
    </div>
    <p class="schedule-heading__term">2026.08.31 — 2027.01.15<br />共 20 個教學週</p>
  </section>

  <section class="schedule-toolbar" aria-label="日程檢視與教學週控制">
    <div class="schedule-view-switch" role="group" aria-label="選擇日程檢視">
      <button :class="{ active: view === 'week' }" type="button" @click="selectView('week')">週課表</button>
      <button :class="{ active: view === 'month' }" type="button" @click="selectView('month')">月曆</button>
    </div>

    <template v-if="view === 'week'">
      <button class="schedule-step" type="button" :disabled="selectedWeek === 1" @click="selectWeek(selectedWeek - 1)">← 上一週</button>
      <label class="schedule-week-select">
        <span>教學週</span>
        <select :value="selectedWeek" @change="selectWeek(Number(($event.target as HTMLSelectElement).value))">
          <option v-for="week in semester.totalWeeks" :key="week" :value="week">第 {{ week }} 週</option>
        </select>
      </label>
      <button class="schedule-step" type="button" :disabled="selectedWeek === semester.totalWeeks" @click="selectWeek(selectedWeek + 1)">
        下一週 →
      </button>
    </template>

    <template v-else-if="view === 'month'">
      <button class="schedule-step" type="button" :disabled="selectedMonth === semester.start.slice(0, 7)" @click="monthOffset(-1)">
        ← 上個月
      </button>
      <strong class="schedule-month-title">{{ monthName }}</strong>
      <button class="schedule-step" type="button" :disabled="selectedMonth === semester.end.slice(0, 7)" @click="monthOffset(1)">
        下個月 →
      </button>
    </template>
  </section>

  <section v-if="view === 'week'" class="schedule-week" :aria-label="`第 ${selectedWeek} 教學週課表`">
    <header class="schedule-week__intro">
      <div>
        <h2>第 {{ selectedWeek }} 教學週</h2>
      </div>
      <p>{{ weekRange }}<span v-if="isExamWeek"> · 期末考試</span></p>
    </header>

    <aside v-if="isRealtimeView && todaySummary" class="schedule-now-summary" aria-label="今日课程状态">
      <p class="schedule-now-summary__eyebrow">{{ summaryEyebrow }}</p>
      <div v-if="summaryCourse" class="schedule-now-summary__body">
        <strong>{{ displayCourseText(summaryCourse.title) }}</strong>
        <span>{{ courseTime(summaryCourse) }} · {{ displayCourseText(summaryCourse.room) }}</span>
      </div>
      <div v-else class="schedule-now-summary__body">
        <strong>{{ summaryMessage }}</strong>
      </div>
      <p v-if="summaryCountdown" class="schedule-now-summary__countdown">{{ summaryCountdown }}</p>
    </aside>

    <div class="schedule-week__scroll">
      <div class="schedule-week__grid" :class="{ 'schedule-week__grid--exams': isExamWeek }">
        <div class="schedule-time-axis" aria-hidden="true">
          <div v-for="time in timeSlots" :key="time.section" class="schedule-time-slot" :style="{ gridRow: getGridRow(time.section) }">
            <strong v-if="isExamWeek">第{{ time.section }}場</strong><strong v-else>{{ String(time.section).padStart(2, '0') }}</strong>
            <span>{{ time.start }}<br />{{ time.end }}</span>
          </div>
        </div>

        <article
          v-for="(date, day) in weekDates"
          :key="date"
          :data-schedule-date="date"
          class="schedule-day"
          :class="[`schedule-day--${getDayStatus(date).type}`, { 'schedule-day--today': isTodayColumn(date) }]"
          :aria-current="isTodayColumn(date) ? 'date' : undefined"
        >
          <header class="schedule-day__header">
            <p>{{ weekdayNames[day] }}</p>
            <time :datetime="date">{{ getDateLabel(date) }}</time>
            <small v-if="getStatusLabel(date)">{{ getStatusLabel(date) }}</small>
          </header>
          <div class="schedule-day__slots">
            <button
              v-for="course in getCoursesForDate(date)"
              :key="course.id"
              class="schedule-course"
              :class="courseClassNames(date, course)"
              :aria-label="courseAriaLabel(date, course)"
              :style="courseStyle(course)"
              type="button"
              @click="openCourse(course, date)"
            >
              <strong>{{ displayCourseText(course.title) }}</strong>
              <small class="schedule-course__room">{{ displayCourseText(course.room) }}</small>
              <small
                v-if="temporalStateFor(date, course) === 'current' || temporalStateFor(date, course) === 'next'"
                class="schedule-course__status"
                >{{ temporalStateLabel(temporalStateFor(date, course)) }}</small
              >
            </button>
            <div
              v-if="isRealtimeView && date === todayKey && currentTimeMarker"
              class="schedule-now-marker-row"
              :style="{ gridRow: String(currentTimeMarker.row), '--progress': currentTimeMarker.progress }"
              aria-hidden="true"
            >
              <div class="schedule-now-marker">
                <span>{{ currentTimeMarker.label }}</span>
              </div>
            </div>
          </div>
        </article>
      </div>
    </div>

    <aside class="schedule-legend" aria-label="日程提示">
      <p v-if="isExamWeek">期末考試 · 點選科目查看考試時間與考場。</p>
      <p v-else>窄屏可左右滑動查看週末；每門課使用固定的獨立顏色，假期不顯示常規課程，調課日則按校曆執行指定日期的課表。</p>
    </aside>
  </section>

  <section v-else class="schedule-month" :aria-label="`${monthName} 月曆`">
    <header class="schedule-month__weekdays" aria-hidden="true">
      <span v-for="day in weekdayNames" :key="day">{{ day }}</span>
    </header>
    <div class="schedule-month__grid">
      <button
        v-for="date in monthGrid"
        :key="date"
        class="schedule-month-day"
        :class="{
          muted: getMonthKey(date) !== selectedMonth,
          holiday: getDayStatus(date).type === 'holiday',
          makeup: getDayStatus(date).type === 'makeup',
          today: isMonthToday(date)
        }"
        type="button"
        :disabled="!getTeachingWeek(date)"
        @click="selectDate(date)"
      >
        <time :datetime="date">{{ Number(date.slice(-2)) }}</time>
        <span v-if="getStatusLabel(date)" class="schedule-month-day__label">{{ getStatusLabel(date) }}</span>
        <span v-if="monthCourseCount(date)" class="schedule-month-day__dots" aria-hidden="true">
          <i v-for="dot in Math.min(5, monthCourseCount(date))" :key="dot" />
        </span>
        <span v-if="monthCourseCount(date)" class="schedule-month-day__courses"
          >{{ monthCourseCount(date) }} {{ getCoursesForDate(date)[0]?.kind === 'exam' ? '場考試' : 'COURSES' }}</span
        >
        <span v-else-if="!getStatusLabel(date)" class="schedule-month-day__empty">—</span>
      </button>
    </div>
    <p class="schedule-month__help">點選教學期內的日期，即可查看所在教學週的完整課表。</p>
  </section>

  <ModalDialog
    v-if="selectedCourse && selectedOccurrence"
    class="schedule-course-dialog"
    :label="`${displayCourseText(selectedCourse.title)} 課程詳情`"
    @close="closeCourse"
  >
    <section class="schedule-course-dialog__card" :style="courseColorStyleVars(selectedCourse, coursePalette)">
      <button class="schedule-course-dialog__close" type="button" aria-label="關閉課程詳情" @click="closeCourse">×</button>
      <p class="eyebrow">
        {{ courseKindLabels[selectedCourse.kind] }} / {{ getDateLabel(selectedOccurrence.date) }}
        {{ getWeekdayLabel(selectedOccurrence.date) }}
        <span v-if="getDayStatus(selectedOccurrence.date).type === 'makeup'"> · 補課</span>
      </p>
      <h2 class="schedule-course-dialog__title">
        <i class="schedule-course-dialog__dot" aria-hidden="true" />
        <span>{{ displayCourseText(selectedCourse.title) }}</span>
      </h2>
      <dl>
        <div>
          <dt>時間</dt>
          <dd>
            {{ courseTime(selectedCourse)
            }}<template v-if="selectedCourse.kind !== 'exam'">
              · 第 {{ selectedCourse.startSection }}–{{ selectedCourse.endSection }} 節</template
            >
          </dd>
        </div>
        <div v-if="selectedCourse.campus">
          <dt>校區</dt>
          <dd>{{ displayCourseText(selectedCourse.campus) }}</dd>
        </div>
        <div>
          <dt>{{ selectedCourse.kind === 'exam' ? '考場' : '場地' }}</dt>
          <dd>{{ displayCourseText(selectedCourse.room) }}</dd>
        </div>
        <div v-if="selectedCourse.teacher">
          <dt>教師</dt>
          <dd>{{ displayCourseText(selectedCourse.teacher) }}</dd>
        </div>
        <div v-if="selectedCourse.kind !== 'exam'">
          <dt>原定週次</dt>
          <dd>{{ formatWeekRules(selectedCourse.weekRules) }}</dd>
        </div>
        <div v-if="selectedCourse.courseCode">
          <dt>课程号</dt>
          <dd>{{ displayCourseText(selectedCourse.courseCode) }}</dd>
        </div>
        <div v-if="selectedCourse.studentGroups?.length">
          <dt>教学班</dt>
          <dd>
            <ul class="schedule-course-dialog__groups">
              <li v-for="group in selectedCourse.studentGroups" :key="group">{{ group }}</li>
            </ul>
          </dd>
        </div>
        <div v-if="selectedCourse.assessment">
          <dt>考核</dt>
          <dd>{{ displayCourseText(selectedCourse.assessment) }}</dd>
        </div>
        <div
          v-if="
            selectedCourse.theoryHours !== undefined || selectedCourse.weeklyHours !== undefined || selectedCourse.totalHours !== undefined
          "
        >
          <dt>学时</dt>
          <dd class="schedule-course-dialog__hours">
            <span v-if="selectedCourse.theoryHours !== undefined">理论 {{ selectedCourse.theoryHours }}</span>
            <span v-if="selectedCourse.weeklyHours !== undefined">周学时 {{ selectedCourse.weeklyHours }}</span>
            <span v-if="selectedCourse.totalHours !== undefined">总学时 {{ selectedCourse.totalHours }}</span>
          </dd>
        </div>
        <div v-if="selectedCourse.credits !== undefined">
          <dt>学分</dt>
          <dd>{{ selectedCourse.credits.toFixed(1) }}</dd>
        </div>
      </dl>
      <section v-if="selectedCourseTimeslotGroups.length" class="schedule-course-dialog__timeslot" aria-label="本節次其他週安排">
        <h3>本節次其他週安排</h3>
        <ul class="schedule-course-dialog__timeslot-list">
          <li v-for="group in selectedCourseTimeslotGroups" :key="group.dates[0]" class="schedule-course-dialog__timeslot-group">
            <p v-if="!group.entries.length" class="schedule-course-dialog__timeslot-meta">
              {{ group.weekLabel }} ·
              <template v-if="group.status.type === 'holiday'">{{ getDateLabel(group.dates[0]!) }} {{ group.status.label }}</template>
              <template v-else>本節次無課</template>
            </p>
            <div
              v-for="entry in group.entries"
              :key="entry.id"
              class="schedule-course-dialog__timeslot-item"
              :style="courseColorStyleVars(entry, coursePalette)"
            >
              <i class="schedule-course-dialog__timeslot-dot" aria-hidden="true" />
              <div class="schedule-course-dialog__timeslot-content">
                <p class="schedule-course-dialog__timeslot-weeks" :class="{ active: group.isSelected && entry.id === selectedCourse.id }">
                  {{ group.weekLabel
                  }}<span v-if="group.status.type === 'makeup'">
                    · {{ getDateLabel(group.dates[0]!) }} {{ getWeekdayLabel(group.dates[0]!) }}補課（原
                    {{ getDateLabel(group.status.lessonDate) }}）</span
                  ><span v-if="group.isSelected && entry.id === selectedCourse.id"> · 當前</span>
                </p>
                <strong>
                  {{ displayCourseText(entry.title) }}
                  <small v-if="entry.startSection !== selectedCourse.startSection || entry.endSection !== selectedCourse.endSection">
                    第 {{ entry.startSection }}–{{ entry.endSection }} 節
                  </small>
                </strong>
                <p class="schedule-course-dialog__timeslot-meta">
                  {{ displayCourseText(entry.room) }} · {{ displayCourseText(entry.teacher) }}
                </p>
              </div>
            </div>
          </li>
        </ul>
      </section>
    </section>
  </ModalDialog>
</template>
