import dayjs from 'dayjs'
import { describe, expect, it } from 'vitest'

import {
  MIN_GAMES_FOR_EFFICIENCY,
  type RankTrailEfficiencyMatch,
  type RankTrailEfficiencySnapshot,
  computeRankTrailEfficiency
} from './efficiency'

const NOW = dayjs('2026-12-01T12:00:00').valueOf()

function createMatch(overrides: Partial<RankTrailEfficiencyMatch> = {}): RankTrailEfficiencyMatch {
  return {
    gameCreation: dayjs('2026-11-30T20:00:00').valueOf(),
    gameDuration: 1800,
    win: true,
    championId: 1,
    lpDelta: 20,
    ...overrides
  }
}

function createSnapshot(
  overrides: Partial<RankTrailEfficiencySnapshot> = {}
): RankTrailEfficiencySnapshot {
  return {
    capturedAt: dayjs('2026-11-30T19:00:00').valueOf(),
    rankScore: 1000,
    ...overrides
  }
}

describe('computeRankTrailEfficiency', () => {
  it('only counts matches inside the recent days window', () => {
    const result = computeRankTrailEfficiency({
      matches: [
        createMatch({ gameCreation: dayjs('2026-11-30T20:00:00').valueOf() }),
        createMatch({ gameCreation: dayjs('2026-11-20T20:00:00').valueOf() })
      ],
      snapshots: [],
      window: { type: 'days', days: 7 },
      now: NOW
    })

    expect(result.games).toBe(1)
    expect(result.window.from).toBe(dayjs('2026-11-25T00:00:00').valueOf())
    expect(result.window.to).toBe(NOW)
  })

  it('excludes remake-length games from every metric', () => {
    const result = computeRankTrailEfficiency({
      matches: [
        createMatch({ gameDuration: 240, win: true, lpDelta: 20 }),
        createMatch({ gameDuration: 1800, win: false, lpDelta: -15 })
      ],
      snapshots: [],
      window: { type: 'days', days: 7 },
      now: NOW
    })

    expect(result.games).toBe(1)
    expect(result.wins).toBe(0)
    expect(result.losses).toBe(1)
    expect(result.assigned).toBe(1)
  })

  it('takes the newest valid games for a games window', () => {
    const base = dayjs('2026-11-30T10:00:00')

    const matches = Array.from({ length: 6 }, (_, index) =>
      createMatch({
        gameCreation: base.add(index * 30, 'minute').valueOf(),
        lpDelta: index
      })
    )

    matches.push(
      createMatch({ gameCreation: base.add(7 * 30, 'minute').valueOf(), gameDuration: 200 })
    )

    const result = computeRankTrailEfficiency({
      matches,
      snapshots: [],
      window: { type: 'games', count: 3 },
      now: NOW
    })

    expect(result.games).toBe(3)
    expect(result.lp).toBe(3 + 4 + 5)
    expect(result.window.from).toBe(base.add(3 * 30, 'minute').valueOf() - 60_000)
  })

  it('prefers the snapshot delta as net LP', () => {
    const result = computeRankTrailEfficiency({
      matches: [
        createMatch({ gameCreation: dayjs('2026-11-30T20:00:00').valueOf(), lpDelta: null }),
        createMatch({ gameCreation: dayjs('2026-11-30T21:00:00').valueOf(), lpDelta: null })
      ],
      snapshots: [
        createSnapshot({ capturedAt: dayjs('2026-11-30T19:00:00').valueOf(), rankScore: 1000 }),
        createSnapshot({ capturedAt: dayjs('2026-11-30T22:00:00').valueOf(), rankScore: 1040 })
      ],
      window: { type: 'days', days: 7 },
      now: NOW
    })

    expect(result.lp).toBe(40)
    expect(result.lpPerGame).toBe(20)
    expect(result.gamesPer100Lp).toBe(5)
  })

  it('falls back to inferred deltas when snapshots are insufficient', () => {
    const result = computeRankTrailEfficiency({
      matches: [createMatch({ win: true, lpDelta: 20 }), createMatch({ win: false, lpDelta: -15 })],
      snapshots: [createSnapshot()],
      window: { type: 'days', days: 7 },
      now: NOW
    })

    expect(result.lp).toBe(5)
    expect(result.lpPerGame).toBe(2.5)
  })

  it('reports coverage and average LP per result', () => {
    const result = computeRankTrailEfficiency({
      matches: [
        createMatch({ win: true, lpDelta: 20 }),
        createMatch({ win: true, lpDelta: null }),
        createMatch({ win: false, lpDelta: -10 })
      ],
      snapshots: [],
      window: { type: 'days', days: 7 },
      now: NOW
    })

    expect(result.assigned).toBe(2)
    expect(result.coverage).toBeCloseTo(2 / 3)
    expect(result.avgWinLp).toBe(20)
    expect(result.avgLossLp).toBe(-10)
  })

  it('leaves games per 100 LP empty when the window did not gain LP', () => {
    const result = computeRankTrailEfficiency({
      matches: [createMatch({ win: false, lpDelta: -18 })],
      snapshots: [],
      window: { type: 'days', days: 7 },
      now: NOW
    })

    expect(result.lpPerGame).toBe(-18)
    expect(result.gamesPer100Lp).toBeNull()
  })

  it('projects the next rank and the games needed', () => {
    const base = dayjs('2026-11-30T20:00:00')

    const matches = Array.from({ length: 4 }, (_, index) =>
      createMatch({ gameCreation: base.add(index * 30, 'minute').valueOf(), lpDelta: 10 })
    )

    const result = computeRankTrailEfficiency({
      matches,
      snapshots: [],
      window: { type: 'days', days: 7 },
      currentRankScore: 2650,
      now: NOW
    })

    expect(result.target).toMatchObject({
      nextRankScore: 2700,
      nextTier: 'DIAMOND',
      nextDivision: 'I',
      remainingLp: 50,
      gamesToTarget: 5,
      hoursToTarget: 2.5
    })
  })

  it('has no next rank at challenger', () => {
    const result = computeRankTrailEfficiency({
      matches: [createMatch()],
      snapshots: [],
      window: { type: 'days', days: 7 },
      currentRankScore: 3600,
      now: NOW
    })

    expect(result.target).toMatchObject({
      nextRankScore: null,
      nextTier: null,
      remainingLp: null
    })
  })

  it('compares the two halves of the window', () => {
    const base = dayjs('2026-11-30T12:00:00')

    const result = computeRankTrailEfficiency({
      matches: [10, 10, 20, 20].map((lpDelta, index) =>
        createMatch({ gameCreation: base.add(index * 30, 'minute').valueOf(), lpDelta })
      ),
      snapshots: [],
      window: { type: 'days', days: 7 },
      now: NOW
    })

    expect(result.trend.previousLpPerGame).toBe(10)
    expect(result.trend.currentLpPerGame).toBe(20)
    expect(result.trend.delta).toBe(10)
  })

  it('compares against the previous window', () => {
    const result = computeRankTrailEfficiency({
      matches: [
        createMatch({ gameCreation: dayjs('2026-11-20T20:00:00').valueOf(), lpDelta: -10 }),
        createMatch({ gameCreation: dayjs('2026-11-21T20:00:00').valueOf(), lpDelta: -10 }),
        createMatch({ gameCreation: dayjs('2026-11-30T20:00:00').valueOf(), lpDelta: 20 }),
        createMatch({ gameCreation: dayjs('2026-11-30T21:00:00').valueOf(), lpDelta: 20 })
      ],
      snapshots: [],
      window: { type: 'days', days: 7 },
      now: NOW
    })

    expect(result.comparison.games).toBe(2)
    expect(result.comparison.lpPerGame).toBe(-10)
    expect(result.comparison.delta).toBe(30)
  })

  it('groups daily net LP and champion efficiency', () => {
    const result = computeRankTrailEfficiency({
      matches: [
        createMatch({
          gameCreation: dayjs('2026-11-29T20:00:00').valueOf(),
          championId: 1,
          win: true,
          lpDelta: 20
        }),
        createMatch({
          gameCreation: dayjs('2026-11-29T21:00:00').valueOf(),
          championId: 1,
          win: false,
          lpDelta: -10
        }),
        createMatch({
          gameCreation: dayjs('2026-11-30T20:00:00').valueOf(),
          championId: 2,
          win: true,
          lpDelta: 15
        })
      ],
      snapshots: [],
      window: { type: 'days', days: 7 },
      now: NOW
    })

    expect(result.daily.map((point) => point.lp)).toEqual([10, 15])
    expect(result.champions[0]).toMatchObject({
      championId: 2,
      games: 1,
      lpPerGame: 15
    })
    expect(result.champions[1]).toMatchObject({
      championId: 1,
      games: 2,
      lpPerGame: 5
    })
  })

  it('measures drawdown and loss streaks', () => {
    const base = dayjs('2026-11-30T12:00:00')

    const result = computeRankTrailEfficiency({
      matches: [10, -20, -20, 15].map((lpDelta, index) =>
        createMatch({
          gameCreation: base.add(index * 30, 'minute').valueOf(),
          win: lpDelta > 0,
          lpDelta
        })
      ),
      snapshots: [],
      window: { type: 'days', days: 7 },
      now: NOW
    })

    expect(result.stability.maxDrawdown).toBe(40)
    expect(result.stability.longestLossStreak).toBe(2)
    expect(result.stability.lpStdDev).toBeCloseTo(
      Math.sqrt((13.75 ** 2 + 16.25 ** 2 + 16.25 ** 2 + 18.75 ** 2) / 4)
    )
  })

  it('returns empty metrics without any match', () => {
    const result = computeRankTrailEfficiency({
      matches: [],
      snapshots: [],
      window: { type: 'games', count: 20 },
      now: NOW
    })

    expect(result).toMatchObject({
      games: 0,
      wins: 0,
      losses: 0,
      winRate: null,
      lp: null,
      lpPerGame: null,
      gamesPer100Lp: null,
      assigned: 0,
      coverage: null,
      avgWinLp: null,
      avgLossLp: null,
      avgGameSeconds: null,
      target: null,
      hasEnoughSamples: false
    })
    expect(result.window.from).toBeNull()
    expect(result.window.to).toBeNull()
    expect(result.daily).toEqual([])
    expect(result.champions).toEqual([])
  })

  it('flags whether the sample is large enough', () => {
    const matches = Array.from({ length: MIN_GAMES_FOR_EFFICIENCY - 1 }, () => createMatch())

    expect(
      computeRankTrailEfficiency({
        matches,
        snapshots: [],
        window: { type: 'days', days: 7 },
        now: NOW
      }).hasEnoughSamples
    ).toBe(false)

    expect(
      computeRankTrailEfficiency({
        matches: [...matches, createMatch()],
        snapshots: [],
        window: { type: 'days', days: 7 },
        now: NOW
      }).hasEnoughSamples
    ).toBe(true)
  })
})
