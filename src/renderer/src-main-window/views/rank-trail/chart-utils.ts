import type { RankTrailMatchDto, RankTrailSnapshotDto } from '@shared/shards/rank-trail'
import dayjs from 'dayjs'

export interface DailyLpPoint {
  day: string
  ts: number
  open: number | null
  close: number | null
  high: number | null
  low: number | null
  games: number
  wins: number
  losses: number
  lpDelta: number | null
  assigned: number
}

export function buildDailyLpPoints(
  snapshots: RankTrailSnapshotDto[],
  matches: RankTrailMatchDto[],
  startTs = 0
): DailyLpPoint[] {
  const days = new Map<string, DailyLpPoint>()

  const ensure = (iso: string) => {
    const date = dayjs(iso)
    const key = date.format('YYYY-MM-DD')

    let item = days.get(key)

    if (!item) {
      item = {
        day: key,
        ts: date.startOf('day').valueOf(),
        open: null,
        close: null,
        high: null,
        low: null,
        games: 0,
        wins: 0,
        losses: 0,
        lpDelta: null,
        assigned: 0
      }
      days.set(key, item)
    }

    return item
  }

  for (const snapshot of snapshots) {
    const ts = new Date(snapshot.capturedAt).getTime()

    if (ts < startTs) {
      continue
    }

    const item = ensure(snapshot.capturedAt)

    if (item.open === null) {
      item.open = snapshot.rankScore
    }

    item.close = snapshot.rankScore
    item.high = item.high === null ? snapshot.rankScore : Math.max(item.high, snapshot.rankScore)
    item.low = item.low === null ? snapshot.rankScore : Math.min(item.low, snapshot.rankScore)
  }

  for (const match of matches) {
    const ts = new Date(match.gameCreation).getTime()

    if (ts < startTs) {
      continue
    }

    const item = ensure(match.gameCreation)

    item.games++
    item.wins += match.win ? 1 : 0
    item.losses += match.win ? 0 : 1

    if (match.lpDelta !== null) {
      item.lpDelta = (item.lpDelta ?? 0) + match.lpDelta
      item.assigned++
    }
  }

  return [...days.values()].toSorted((a, b) => a.ts - b.ts)
}