<template>
  <div class="flex min-w-full flex-col items-center overflow-x-auto pb-1">
    <div class="inline-flex flex-col gap-1">
      <div class="flex gap-[3px] pl-8">
        <div
          v-for="(week, index) in weeks"
          :key="index"
          class="shrink-0 text-[10px] text-black/40 dark:text-white/40"
          :style="{ width: `${cellSize}px` }"
        >
          <span v-if="week.monthLabel" class="relative -left-0.5 whitespace-nowrap">
            {{ week.monthLabel }}
          </span>
        </div>
      </div>

      <div class="flex gap-[3px]">
        <div class="flex w-8 shrink-0 flex-col gap-[3px] pr-1 text-[10px] text-black/35 dark:text-white/35">
          <div
            v-for="row in 7"
            :key="row"
            class="flex items-center justify-end"
            :style="{ height: `${cellSize}px` }"
          >
            {{ row % 2 === 1 ? t(`rankTrail.weekdays.${weekdayIndex(row - 1)}`) : '' }}
          </div>
        </div>

        <div class="flex gap-[3px]">
          <div v-for="(week, index) in weeks" :key="index" class="flex shrink-0 flex-col gap-[3px]">
            <div
              v-for="cell in week.cells"
              :key="cell.key"
              class="rounded-[3px]"
              :class="cellClass(cell)"
              :style="{ width: `${cellSize}px`, height: `${cellSize}px` }"
              :title="cellTitle(cell)"
            ></div>
          </div>
        </div>
      </div>

      <div class="mt-1 flex flex-wrap items-center justify-end gap-1.5 pl-8 text-[10px] text-black/40 dark:text-white/40">
        <span class="mr-1">{{ t('rankTrail.chart.calendar.legendLow') }}</span>
        <span class="h-[10px] w-[10px] rounded-[2px] bg-red-500"></span>
        <span class="h-[10px] w-[10px] rounded-[2px] bg-red-500/60"></span>
        <span class="h-[10px] w-[10px] rounded-[2px] bg-black/10 dark:bg-white/10"></span>
        <span class="h-[10px] w-[10px] rounded-[2px] bg-emerald-500/60"></span>
        <span class="h-[10px] w-[10px] rounded-[2px] bg-emerald-500"></span>
        <span class="ml-1">{{ t('rankTrail.chart.calendar.legendHigh') }}</span>
        <span class="ml-2 h-[10px] w-[10px] rounded-[2px] bg-amber-400/60"></span>
        <span>{{ t('rankTrail.chart.calendar.unknown') }}</span>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import dayjs from 'dayjs'
import { useTranslation } from 'i18next-vue'
import { computed } from 'vue'

interface CalendarDay {
  day: string
  games: number
  wins: number
  losses: number
  lpDelta: number | null
}

interface CalendarCell {
  key: string
  date: dayjs.Dayjs
  future: boolean
  data: CalendarDay | undefined
}

const props = defineProps<{
  weeks: number
  days: CalendarDay[]
}>()

const { t } = useTranslation()

const weekdayIndex = (mondayBasedRow: number) => (mondayBasedRow + 1) % 7

const cellSize = computed(() => (props.weeks <= 14 ? 30 : props.weeks <= 28 ? 18 : 14))

const dayMap = computed(() => new Map(props.days.map((day) => [day.day, day])))

const weeks = computed(() => {
  const today = dayjs().startOf('day')
  const mondayOffset = (today.day() + 6) % 7
  const currentMonday = today.subtract(mondayOffset, 'day')
  const firstMonday = currentMonday.subtract(props.weeks - 1, 'week')

  const result: { cells: CalendarCell[]; monthLabel: string }[] = []
  let lastMonth = ''

  for (let w = 0; w < props.weeks; w++) {
    const monday = firstMonday.add(w, 'week')
    const cells: CalendarCell[] = []

    for (let r = 0; r < 7; r++) {
      const date = monday.add(r, 'day')
      const key = date.format('YYYY-MM-DD')

      cells.push({
        key,
        date,
        future: date.isAfter(today, 'day'),
        data: dayMap.value.get(key)
      })
    }

    const month = monday.format('YYYY-MM')
    let monthLabel = month !== lastMonth
      ? t('rankTrail.chart.calendar.month', { month: Number(monday.format('M')) })
      : ''

    if (w === 0 && monday.date() !== 1) {
      monthLabel = ''
    }

    lastMonth = month

    result.push({ cells, monthLabel })
  }

  return result
})

const cellClass = (cell: CalendarCell) => {
  if (cell.future) {
    return 'bg-transparent'
  }

  const data = cell.data

  if (!data || !data.games) {
    return 'bg-black/5 dark:bg-white/5'
  }

  const lp = data.lpDelta

  if (lp === null) {
    return 'bg-amber-400/30'
  }

  if (lp >= 30) return 'bg-emerald-500'
  if (lp >= 20) return 'bg-emerald-500/80'
  if (lp >= 10) return 'bg-emerald-500/60'
  if (lp > 0) return 'bg-emerald-500/40'
  if (lp === 0) return 'bg-black/10 dark:bg-white/10'
  if (lp <= -30) return 'bg-red-500'
  if (lp <= -20) return 'bg-red-500/80'
  if (lp <= -10) return 'bg-red-500/60'
  return 'bg-red-500/40'
}

const cellTitle = (cell: CalendarCell) => {
  if (cell.future) {
    return ''
  }

  const date = cell.date.format('YYYY-MM-DD')
  const data = cell.data

  if (!data || !data.games) {
    return `${date} · ${t('rankTrail.chart.calendar.noGames')}`
  }

  const games = t('rankTrail.chart.calendar.tooltip', {
    games: data.games,
    wins: data.wins,
    losses: data.losses
  })

  const lp = data.lpDelta === null
    ? t('rankTrail.chart.calendar.unknown')
    : `${data.lpDelta > 0 ? '+' : ''}${data.lpDelta} LP`

  return `${date} · ${games} · ${lp}`
}
</script>