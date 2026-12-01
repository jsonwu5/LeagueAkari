import dayjs from 'dayjs'

import type {
  RankTrailEfficiencyChampionDto,
  RankTrailEfficiencyComparisonDto,
  RankTrailEfficiencyDailyDto,
  RankTrailEfficiencyDto,
  RankTrailEfficiencyStabilityDto,
  RankTrailEfficiencyTargetDto,
  RankTrailEfficiencyTrendDto,
  RankTrailEfficiencyWindow
} from './index'
import { RANK_TRAIL_DIVISION_ORDER, RANK_TRAIL_TIER_ORDER } from './rank'

/**
 * 少于该局数时，效率指标仅供参考
 */
export const MIN_GAMES_FOR_EFFICIENCY = 5

/**
 * 短于该时长视为重开对局，不计入效率统计
 */
export const MIN_MATCH_DURATION_SECONDS = 300

const SNAPSHOT_TOLERANCE_MS = 60_000
const MAX_GAMES_WINDOW = 200
const MAX_DAYS_WINDOW = 365

export interface RankTrailEfficiencyMatch {
  gameCreation: number
  gameDuration: number
  win: boolean
  championId: number
  lpDelta: number | null
}

export interface RankTrailEfficiencySnapshot {
  capturedAt: number
  rankScore: number
}

export interface RankTrailEfficiencyInput {
  matches: RankTrailEfficiencyMatch[]
  snapshots: RankTrailEfficiencySnapshot[]
  window: RankTrailEfficiencyWindow

  /** 当前快照的绝对分数，用于计算下一段位进度 */
  currentRankScore?: number | null

  /** 可注入的当前时间，便于测试 */
  now?: number
}

interface SelectedWindow {
  matches: RankTrailEfficiencyMatch[]
  type: RankTrailEfficiencyWindow['type']
  value: number
  from: number | null
  to: number | null
}

interface WindowSummary {
  games: number
  wins: number
  losses: number
  winRate: number | null
  lp: number | null
  lpPerGame: number | null
  gamesPer100Lp: number | null
  assigned: number
  coverage: number | null
  avgWinLp: number | null
  avgLossLp: number | null
}

export function computeRankTrailEfficiency(
  input: RankTrailEfficiencyInput
): RankTrailEfficiencyDto {
  const now = input.now ?? Date.now()

  const validMatches = input.matches
    .filter((match) => match.gameDuration >= MIN_MATCH_DURATION_SECONDS)
    .toSorted((a, b) => a.gameCreation - b.gameCreation)

  const current = selectWindow(validMatches, input.window, now, 'current')
  const previous = selectWindow(validMatches, input.window, now, 'previous')

  const currentSummary = summarizeWindow(current, input.snapshots)
  const previousSummary = summarizeWindow(previous, input.snapshots)

  const avgGameSeconds = current.matches.length
    ? current.matches.reduce((sum, match) => sum + match.gameDuration, 0) / current.matches.length
    : null

  return {
    window: {
      type: current.type,
      value: current.value,
      from: current.from,
      to: current.to
    },
    ...currentSummary,
    avgGameSeconds,
    trend: buildTrend(current, input.snapshots),
    comparison: buildComparison(currentSummary, previousSummary),
    daily: buildDaily(current, input.snapshots),
    champions: buildChampions(current),
    stability: buildStability(current, input.snapshots),
    target: buildTarget(input.currentRankScore ?? null, currentSummary.lpPerGame, avgGameSeconds),
    hasEnoughSamples: currentSummary.games >= MIN_GAMES_FOR_EFFICIENCY
  }
}

function selectWindow(
  matches: RankTrailEfficiencyMatch[],
  window: RankTrailEfficiencyWindow,
  now: number,
  offset: 'current' | 'previous'
): SelectedWindow {
  if (window.type === 'games') {
    const count = clamp(Math.floor(window.count), 1, MAX_GAMES_WINDOW)
    const end = offset === 'current' ? matches.length : Math.max(matches.length - count, 0)
    const start = Math.max(end - count, 0)

    const selected = matches.slice(start, end)
    const first = selected[0]
    const last = selected[selected.length - 1]

    return {
      matches: selected,
      type: 'games',
      value: count,
      from: first ? first.gameCreation - SNAPSHOT_TOLERANCE_MS : null,
      to: last ? last.gameCreation + last.gameDuration * 1000 + SNAPSHOT_TOLERANCE_MS : null
    }
  }

  const days = clamp(Math.floor(window.days), 1, MAX_DAYS_WINDOW)
  const currentFrom = dayjs(now)
    .subtract(days - 1, 'day')
    .startOf('day')
    .valueOf()
  const from =
    offset === 'current' ? currentFrom : dayjs(currentFrom).subtract(days, 'day').valueOf()
  const to = offset === 'current' ? now : currentFrom

  return {
    matches: matches.filter((match) => match.gameCreation >= from && match.gameCreation < to),
    type: 'days',
    value: days,
    from,
    to
  }
}

function summarizeWindow(
  window: SelectedWindow,
  snapshots: RankTrailEfficiencySnapshot[]
): WindowSummary {
  const games = window.matches.length
  const wins = window.matches.filter((match) => match.win).length
  const losses = games - wins

  const assignedMatches = window.matches.filter((match) => match.lpDelta !== null)
  const assigned = assignedMatches.length

  const winDeltas = assignedMatches.filter((match) => match.win).map((match) => match.lpDelta!)
  const lossDeltas = assignedMatches.filter((match) => !match.win).map((match) => match.lpDelta!)

  const lp =
    window.from === null || window.to === null
      ? sumDeltas(window.matches)
      : netLpInRange(snapshots, window.matches, window.from, window.to)

  const lpPerGame = lp !== null && games > 0 ? lp / games : null

  return {
    games,
    wins,
    losses,
    winRate: games > 0 ? wins / games : null,
    lp,
    lpPerGame,
    gamesPer100Lp: lpPerGame !== null && lpPerGame > 0 ? 100 / lpPerGame : null,
    assigned,
    coverage: games > 0 ? assigned / games : null,
    avgWinLp: average(winDeltas),
    avgLossLp: average(lossDeltas)
  }
}

function netLpInRange(
  snapshots: RankTrailEfficiencySnapshot[],
  matches: RankTrailEfficiencyMatch[],
  from: number,
  to: number
): number | null {
  const inRange = snapshots
    .filter((snapshot) => snapshot.capturedAt >= from && snapshot.capturedAt <= to)
    .toSorted((a, b) => a.capturedAt - b.capturedAt)

  if (inRange.length >= 2) {
    return inRange[inRange.length - 1].rankScore - inRange[0].rankScore
  }

  return sumDeltas(matches)
}

function sumDeltas(matches: RankTrailEfficiencyMatch[]): number | null {
  const assigned = matches.filter((match) => match.lpDelta !== null)

  if (!assigned.length) {
    return null
  }

  return assigned.reduce((sum, match) => sum + (match.lpDelta ?? 0), 0)
}

function buildTrend(
  window: SelectedWindow,
  snapshots: RankTrailEfficiencySnapshot[]
): RankTrailEfficiencyTrendDto {
  const empty: RankTrailEfficiencyTrendDto = {
    previousLpPerGame: null,
    currentLpPerGame: null,
    delta: null
  }

  if (window.matches.length < 2 || window.from === null || window.to === null) {
    return empty
  }

  const mid = Math.floor(window.matches.length / 2)
  const previousMatches = window.matches.slice(0, mid)
  const currentMatches = window.matches.slice(mid)

  if (!previousMatches.length || !currentMatches.length) {
    return empty
  }

  const boundary = currentMatches[0].gameCreation - SNAPSHOT_TOLERANCE_MS

  const previousLp = netLpInRange(snapshots, previousMatches, window.from, boundary)
  const currentLp = netLpInRange(snapshots, currentMatches, boundary, window.to)

  const previousLpPerGame = previousLp !== null ? previousLp / previousMatches.length : null
  const currentLpPerGame = currentLp !== null ? currentLp / currentMatches.length : null

  return {
    previousLpPerGame,
    currentLpPerGame,
    delta:
      previousLpPerGame !== null && currentLpPerGame !== null
        ? currentLpPerGame - previousLpPerGame
        : null
  }
}

function buildComparison(
  current: WindowSummary,
  previous: WindowSummary
): RankTrailEfficiencyComparisonDto {
  return {
    lpPerGame: previous.lpPerGame,
    games: previous.games,
    delta:
      current.lpPerGame !== null && previous.lpPerGame !== null
        ? current.lpPerGame - previous.lpPerGame
        : null
  }
}

function buildDaily(
  window: SelectedWindow,
  snapshots: RankTrailEfficiencySnapshot[]
): RankTrailEfficiencyDailyDto[] {
  const buckets = new Map<string, { ts: number; matches: RankTrailEfficiencyMatch[] }>()

  for (const match of window.matches) {
    const key = dayjs(match.gameCreation).format('YYYY-MM-DD')
    const bucket = buckets.get(key)

    if (bucket) {
      bucket.matches.push(match)
    } else {
      buckets.set(key, {
        ts: dayjs(match.gameCreation).startOf('day').valueOf(),
        matches: [match]
      })
    }
  }

  return [...buckets.entries()]
    .map(([day, bucket]) => {
      const wins = bucket.matches.filter((match) => match.win).length

      return {
        day,
        ts: bucket.ts,
        games: bucket.matches.length,
        wins,
        losses: bucket.matches.length - wins,
        lp: netLpInRange(
          snapshots,
          bucket.matches,
          bucket.ts,
          dayjs(bucket.ts).add(1, 'day').valueOf() - 1
        )
      }
    })
    .toSorted((a, b) => a.ts - b.ts)
}

function buildChampions(window: SelectedWindow): RankTrailEfficiencyChampionDto[] {
  const buckets = new Map<
    number,
    {
      championId: number
      games: number
      wins: number
      losses: number
      assigned: number
      lp: number
    }
  >()

  for (const match of window.matches) {
    const bucket = buckets.get(match.championId) ?? {
      championId: match.championId,
      games: 0,
      wins: 0,
      losses: 0,
      assigned: 0,
      lp: 0
    }

    bucket.games++

    if (match.win) {
      bucket.wins++
    } else {
      bucket.losses++
    }

    if (match.lpDelta !== null) {
      bucket.assigned++
      bucket.lp += match.lpDelta
    }

    buckets.set(match.championId, bucket)
  }

  return [...buckets.values()]
    .map((bucket) => ({
      championId: bucket.championId,
      games: bucket.games,
      wins: bucket.wins,
      losses: bucket.losses,
      winRate: bucket.games > 0 ? bucket.wins / bucket.games : null,
      assigned: bucket.assigned,
      lp: bucket.assigned > 0 ? bucket.lp : null,
      lpPerGame: bucket.assigned > 0 ? bucket.lp / bucket.games : null
    }))
    .toSorted((a, b) => {
      if (a.lpPerGame === null && b.lpPerGame === null) {
        return b.games - a.games
      }

      if (a.lpPerGame === null) {
        return 1
      }

      if (b.lpPerGame === null) {
        return -1
      }

      return b.lpPerGame - a.lpPerGame || b.games - a.games
    })
}

function buildStability(
  window: SelectedWindow,
  snapshots: RankTrailEfficiencySnapshot[]
): RankTrailEfficiencyStabilityDto {
  const deltas = window.matches
    .filter((match) => match.lpDelta !== null)
    .map((match) => match.lpDelta!)

  return {
    maxDrawdown: computeMaxDrawdown(window, snapshots),
    lpStdDev: deltas.length >= 2 ? standardDeviation(deltas) : null,
    longestLossStreak: longestLossStreak(window.matches)
  }
}

function computeMaxDrawdown(
  window: SelectedWindow,
  snapshots: RankTrailEfficiencySnapshot[]
): number | null {
  if (window.from !== null && window.to !== null) {
    const inRange = snapshots
      .filter(
        (snapshot) => snapshot.capturedAt >= window.from! && snapshot.capturedAt <= window.to!
      )
      .toSorted((a, b) => a.capturedAt - b.capturedAt)

    if (inRange.length >= 2) {
      let peak = inRange[0].rankScore
      let drawdown = 0

      for (const snapshot of inRange) {
        peak = Math.max(peak, snapshot.rankScore)
        drawdown = Math.max(drawdown, peak - snapshot.rankScore)
      }

      return drawdown
    }
  }

  const assigned = window.matches.filter((match) => match.lpDelta !== null)

  if (!assigned.length) {
    return null
  }

  let cumulative = 0
  let peak = 0
  let drawdown = 0

  for (const match of assigned) {
    cumulative += match.lpDelta!

    peak = Math.max(peak, cumulative)
    drawdown = Math.max(drawdown, peak - cumulative)
  }

  return drawdown
}

function longestLossStreak(matches: RankTrailEfficiencyMatch[]) {
  let longest = 0
  let current = 0

  for (const match of matches) {
    if (match.win) {
      current = 0
      continue
    }

    current++
    longest = Math.max(longest, current)
  }

  return longest
}

function buildTarget(
  currentRankScore: number | null,
  lpPerGame: number | null,
  avgGameSeconds: number | null
): RankTrailEfficiencyTargetDto | null {
  if (currentRankScore === null) {
    return null
  }

  const next = nextRankThreshold(currentRankScore)

  if (!next) {
    return {
      currentRankScore,
      nextRankScore: null,
      nextTier: null,
      nextDivision: null,
      remainingLp: null,
      gamesToTarget: null,
      hoursToTarget: null
    }
  }

  const remainingLp = next.score - currentRankScore
  const gamesToTarget =
    lpPerGame !== null && lpPerGame > 0 ? Math.ceil(remainingLp / lpPerGame) : null
  const hoursToTarget =
    gamesToTarget !== null && avgGameSeconds !== null
      ? (gamesToTarget * avgGameSeconds) / 3600
      : null

  return {
    currentRankScore,
    nextRankScore: next.score,
    nextTier: next.tier,
    nextDivision: next.division,
    remainingLp,
    gamesToTarget,
    hoursToTarget
  }
}

function nextRankThreshold(score: number) {
  if (score >= 3600) {
    return null
  }

  if (score >= 3200) {
    return { score: 3600, tier: 'CHALLENGER', division: null }
  }

  if (score >= 2800) {
    return { score: 3200, tier: 'GRANDMASTER', division: null }
  }

  if (score >= 2700) {
    return { score: 2800, tier: 'MASTER', division: null }
  }

  const next = (Math.floor(score / 100) + 1) * 100
  const tierIndex = Math.floor(next / 400)
  const divisionIndex = Math.floor((next % 400) / 100)

  return {
    score: next,
    tier: RANK_TRAIL_TIER_ORDER[tierIndex] ?? 'BRONZE',
    division: RANK_TRAIL_DIVISION_ORDER[divisionIndex] ?? 'IV'
  }
}

function standardDeviation(values: number[]) {
  const mean = values.reduce((sum, value) => sum + value, 0) / values.length

  return Math.sqrt(values.reduce((sum, value) => sum + (value - mean) ** 2, 0) / values.length)
}

function average(values: number[]) {
  if (!values.length) {
    return null
  }

  return values.reduce((sum, value) => sum + value, 0) / values.length
}

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max)
}
