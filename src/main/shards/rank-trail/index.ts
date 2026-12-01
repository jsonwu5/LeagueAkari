import { IAkariShardInitDispose, Shard, SharedGlobalShard } from '@shared/akari-shard'
import {
  RANKED_SOLO_QUEUE_ID,
  RANKED_SOLO_QUEUE_TYPE,
  RANK_TRAIL_MAIN_NAMESPACE,
  RANK_TRAIL_UPDATED_EVENT,
  type RankTrailEfficiencyDto,
  type RankTrailEfficiencyQueryDto,
  type RankTrailMatchDto,
  type RankTrailMatchRankDto,
  type RankTrailMatchesQueryDto,
  type RankTrailMatchesResultDto,
  type RankTrailOverviewDto,
  type RankTrailPeriodStatsDto,
  type RankTrailRefreshResultDto,
  type RankTrailSnapshotDto,
  type RankTrailSnapshotsQueryDto
} from '@shared/shards/rank-trail'
import { computeRankTrailEfficiency } from '@shared/shards/rank-trail/efficiency'
import { deriveOutcome, rankScoreOf } from '@shared/shards/rank-trail/rank'
import { LcuEvent } from '@shared/types/league-client/event'
import { GameflowPhase } from '@shared/types/league-client/gameflow'
import { Game } from '@shared/types/league-client/match-history'
import { RankedEntry } from '@shared/types/league-client/ranked'
import dayjs from 'dayjs'
import { reaction } from 'mobx'
import { FindOptionsWhere, In, IsNull, MoreThanOrEqual } from 'typeorm'

import { AkariIpcMain } from '../ipc'
import { LeagueClientMain } from '../league-client'
import { AkariLogger, LoggerFactoryMain } from '../logger-factory'
import { StorageMain } from '../storage'
import { RankTrailMatch } from '../storage/entities/RankTrailMatch'
import { RankTrailSnapshot } from '../storage/entities/RankTrailSnapshot'
import { type RankTrailMainContext } from './context'
import { RankTrailIpcHandlers } from './ipc-handlers'
import { RankTrailFileService } from './rank-trail-file-service'
import { RankTrailState } from './state'

const TRACKING_PHASES: GameflowPhase[] = [
  'PreEndOfGame',
  'EndOfGame',
  'WaitingForStats',
  'Lobby',
  'None'
]

@Shard(RankTrailMain.id)
export class RankTrailMain implements IAkariShardInitDispose {
  static id = RANK_TRAIL_MAIN_NAMESPACE
  static dependencies = [AkariIpcMain.id, StorageMain.id, LeagueClientMain.id]

  public readonly state = new RankTrailState()

  private readonly _logger: AkariLogger
  private readonly _context: RankTrailMainContext
  private readonly _fileService: RankTrailFileService
  private readonly _ipcHandlers: RankTrailIpcHandlers

  private readonly _unsubs: Function[] = []
  private readonly _disposers: Function[] = []

  private _refreshTimer: NodeJS.Timeout | null = null
  private _intervalTimer: NodeJS.Timeout | null = null
  private _refreshing: Promise<RankTrailRefreshResultDto> | null = null

  constructor(
    ipc: AkariIpcMain,
    private readonly _storage: StorageMain,
    private readonly _leagueClient: LeagueClientMain,
    loggerFactory: LoggerFactoryMain,
    shared: SharedGlobalShard
  ) {
    this._logger = loggerFactory.create(RankTrailMain.id)
    this._context = {
      namespace: RankTrailMain.id,
      ipc,
      storage: _storage,
      leagueClient: _leagueClient,
      logger: this._logger,
      shared
    }
    this._fileService = new RankTrailFileService(this._context)
    this._ipcHandlers = new RankTrailIpcHandlers(this._context, this, this._fileService)
  }

  async onInit() {
    this._ipcHandlers.register()

    this._unsubs.push(
      this._leagueClient.events.on<LcuEvent<GameflowPhase>>(
        '/lol-gameflow/v1/gameflow-phase',
        (event) => {
          if (event && TRACKING_PHASES.includes(event.data)) {
            this._scheduleRefresh(2500)
          }
        }
      )
    )

    this._disposers.push(
      reaction(
        () => this._leagueClient.state.isConnected,
        (connected) => {
          if (connected) {
            this._scheduleRefresh(2500)
          }
        }
      )
    )

    this._intervalTimer = setInterval(() => {
      if (this._leagueClient.state.isConnected) {
        void this._safeRefresh()
      }
    }, 60_000)

    this._scheduleRefresh(4000)
  }

  async onDispose() {
    if (this._refreshTimer) {
      clearTimeout(this._refreshTimer)
      this._refreshTimer = null
    }

    if (this._intervalTimer) {
      clearInterval(this._intervalTimer)
      this._intervalTimer = null
    }

    this._unsubs.forEach((unsub) => unsub())
    this._disposers.forEach((dispose) => dispose())
    this._unsubs.length = 0
    this._disposers.length = 0
  }

  refresh(): Promise<RankTrailRefreshResultDto> {
    if (this._refreshing) {
      return this._refreshing
    }

    this._refreshing = this._doRefresh().finally(() => {
      this._refreshing = null
      this.state.setRefreshing(false)
    })

    return this._refreshing
  }

  async getOverview(puuid?: string): Promise<RankTrailOverviewDto> {
    const resolved = await this._resolvePuuid(puuid)
    const isConnected = this._leagueClient.state.isConnected
    const manager = this._storage.dataSource.manager

    if (!resolved) {
      return this._emptyOverview(null, isConnected)
    }

    const snapshots = await manager.find(RankTrailSnapshot, {
      where: { puuid: resolved },
      order: { capturedAt: 'ASC', id: 'ASC' },
      take: 5000
    })

    if (!snapshots.length) {
      return this._emptyOverview(resolved, isConnected)
    }

    const latest = snapshots[snapshots.length - 1]
    const first = snapshots[0]

    const startOfToday = dayjs().startOf('day').valueOf()
    const startOfYesterday = dayjs().subtract(1, 'day').startOf('day').valueOf()
    const startOfWeek = dayjs().subtract(6, 'day').startOf('day').valueOf()

    const weekMatches = await manager.find(RankTrailMatch, {
      where: { puuid: resolved, gameCreation: MoreThanOrEqual(startOfWeek) },
      order: { gameCreation: 'DESC' }
    })

    const todayMatches = weekMatches.filter((m) => m.gameCreation >= startOfToday)
    const yesterdayMatches = weekMatches.filter(
      (m) => m.gameCreation >= startOfYesterday && m.gameCreation < startOfToday
    )

    const today = this._periodStats(snapshots, todayMatches, startOfToday)
    const yesterday = this._periodStats(snapshots, yesterdayMatches, startOfYesterday, startOfToday)
    const week = this._periodStats(snapshots, weekMatches, startOfWeek)

    const streak = this._calcStreak(weekMatches)

    return {
      puuid: resolved,
      isConnected,
      hasData: true,
      current: {
        tier: latest.tier,
        division: latest.division,
        leaguePoints: latest.leaguePoints,
        wins: latest.wins,
        losses: latest.losses,
        rankScore: latest.rankScore
      },
      lastSnapshotAt: latest.capturedAt.toISOString(),
      trackingSince: first.capturedAt.toISOString(),
      today,
      yesterday,
      week,
      season: {
        wins: latest.wins,
        losses: latest.losses,
        winRate:
          latest.wins + latest.losses > 0 ? latest.wins / (latest.wins + latest.losses) : null
      },
      tracked: {
        lp: snapshots.length >= 2 ? latest.rankScore - first.rankScore : null,
        games: weekMatches.length,
        since: first.capturedAt.toISOString()
      },
      streak
    }
  }

  async getSnapshots(query: RankTrailSnapshotsQueryDto): Promise<RankTrailSnapshotDto[]> {
    const resolved = await this._resolvePuuid(query.puuid)

    if (!resolved) {
      return []
    }

    const limit = Math.min(Math.max(query.limit ?? 1000, 1), 5000)

    const snapshots = await this._storage.dataSource.manager.find(RankTrailSnapshot, {
      where: { puuid: resolved },
      order: { capturedAt: 'DESC', id: 'DESC' },
      take: limit
    })

    return snapshots
      .filter((snapshot) => {
        const time = snapshot.capturedAt.getTime()
        if (query.from !== undefined && time < query.from) {
          return false
        }
        if (query.to !== undefined && time > query.to) {
          return false
        }
        return true
      })
      .reverse()
      .map((snapshot) => ({
        id: snapshot.id,
        puuid: snapshot.puuid,
        capturedAt: snapshot.capturedAt.toISOString(),
        region: snapshot.region,
        rsoPlatformId: snapshot.rsoPlatformId,
        tier: snapshot.tier,
        division: snapshot.division,
        leaguePoints: snapshot.leaguePoints,
        wins: snapshot.wins,
        losses: snapshot.losses,
        rankScore: snapshot.rankScore
      }))
  }

  async getMatches(query: RankTrailMatchesQueryDto): Promise<RankTrailMatchesResultDto> {
    const resolved = await this._resolvePuuid(query.puuid)

    if (!resolved) {
      return { data: [], page: 1, pageSize: query.pageSize ?? 50, total: 0 }
    }

    const page = Math.max(query.page ?? 1, 1)
    const pageSize = Math.min(Math.max(query.pageSize ?? 50, 1), 200)

    const where: FindOptionsWhere<RankTrailMatch> = { puuid: resolved }

    if (query.result === 'win') {
      where.win = 1
    } else if (query.result === 'loss') {
      where.win = 0
    }

    if (query.championId) {
      where.championId = query.championId
    }

    const manager = this._storage.dataSource.manager

    const [matches, total] = await Promise.all([
      manager.find(RankTrailMatch, {
        where,
        order: { gameCreation: 'DESC' },
        take: pageSize,
        skip: (page - 1) * pageSize
      }),
      manager.count(RankTrailMatch, { where })
    ])

    return {
      data: matches.map((match) => this._toMatchDto(match)),
      page,
      pageSize,
      total
    }
  }

  async getEfficiency(query: RankTrailEfficiencyQueryDto): Promise<RankTrailEfficiencyDto> {
    const resolved = await this._resolvePuuid(query.puuid)

    if (!resolved) {
      return computeRankTrailEfficiency({ matches: [], snapshots: [], window: query.window })
    }

    const manager = this._storage.dataSource.manager
    const now = Date.now()

    let matches: RankTrailMatch[]
    let snapshotFrom: number | null = null

    if (query.window.type === 'games') {
      const count = Math.min(Math.max(query.window.count, 1), 200)

      matches = await manager.find(RankTrailMatch, {
        where: { puuid: resolved },
        order: { gameCreation: 'DESC' },
        take: count * 2 + 20
      })
      matches.reverse()

      if (matches.length) {
        snapshotFrom = matches[0].gameCreation - 60_000
      }
    } else {
      const days = Math.min(Math.max(query.window.days, 1), 365)

      snapshotFrom = dayjs(now)
        .subtract(days * 2 - 1, 'day')
        .startOf('day')
        .valueOf()

      matches = await manager.find(RankTrailMatch, {
        where: { puuid: resolved, gameCreation: MoreThanOrEqual(snapshotFrom) },
        order: { gameCreation: 'ASC' },
        take: 4000
      })
    }

    const [snapshots, latest] = await Promise.all([
      snapshotFrom === null
        ? Promise.resolve([])
        : manager.find(RankTrailSnapshot, {
            where: { puuid: resolved, capturedAt: MoreThanOrEqual(new Date(snapshotFrom)) },
            order: { capturedAt: 'ASC', id: 'ASC' },
            take: 8000
          }),
      manager.findOne(RankTrailSnapshot, {
        where: { puuid: resolved },
        order: { capturedAt: 'DESC', id: 'DESC' }
      })
    ])

    return computeRankTrailEfficiency({
      matches: matches.map((match) => ({
        gameCreation: match.gameCreation,
        gameDuration: match.gameDuration,
        win: match.win === 1,
        championId: match.championId,
        lpDelta: match.lpDelta
      })),
      snapshots: snapshots.map((snapshot) => ({
        capturedAt: snapshot.capturedAt.getTime(),
        rankScore: snapshot.rankScore
      })),
      window: query.window,
      currentRankScore: latest?.rankScore ?? null
    })
  }

  private async _doRefresh(): Promise<RankTrailRefreshResultDto> {
    if (!this._leagueClient.state.isConnected) {
      return {
        success: false,
        message: 'not-connected',
        snapshotInserted: false,
        newMatches: 0,
        assigned: 0
      }
    }

    this.state.setRefreshing(true)

    try {
      const summoner =
        this._leagueClient.data.summoner.me ??
        (await this._leagueClient.api.summoner.getCurrentSummoner()).data

      const puuid = summoner.puuid
      const auth = this._leagueClient.state.auth
      const region = auth?.region ?? ''
      const rsoPlatformId = auth?.rsoPlatformId ?? ''

      this.state.setTrackedPuuid(puuid)

      let snapshotInserted = false
      let currentEntry: RankedEntry | undefined

      try {
        const ranked = (await this._leagueClient.api.ranked.getCurrentRankedStats()).data
        currentEntry = ranked.queueMap?.[RANKED_SOLO_QUEUE_TYPE]

        if (currentEntry) {
          snapshotInserted = await this._recordRankSnapshot(
            puuid,
            region,
            rsoPlatformId,
            currentEntry
          )
        }
      } catch (error) {
        this._logger.warn('Failed to fetch ranked stats', error)
      }

      let newMatches = 0
      let assigned = 0

      try {
        const syncResult = await this._syncMatches(puuid)
        newMatches = syncResult.newMatches
        assigned = syncResult.assigned
      } catch (error) {
        this._logger.warn('Failed to sync ranked matches', error)
      }

      this.state.setLastRefreshAt(new Date())
      this.state.setLastError(null)

      const result: RankTrailRefreshResultDto = {
        success: true,
        snapshotInserted,
        newMatches,
        assigned
      }

      if (snapshotInserted || newMatches > 0 || assigned > 0) {
        this._context.ipc.sendEvent(RankTrailMain.id, RANK_TRAIL_UPDATED_EVENT, result)
      }

      return result
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      this.state.setLastError(message)
      this._logger.warn('Rank trail refresh failed', error)

      return {
        success: false,
        message,
        snapshotInserted: false,
        newMatches: 0,
        assigned: 0
      }
    }
  }

  private async _recordRankSnapshot(
    puuid: string,
    region: string,
    rsoPlatformId: string,
    entry: RankedEntry
  ) {
    const score = rankScoreOf(entry.tier, entry.division, entry.leaguePoints)

    if (score === null) {
      return false
    }

    const manager = this._storage.dataSource.manager
    const latest = await manager.findOne(RankTrailSnapshot, {
      where: { puuid },
      order: { capturedAt: 'DESC', id: 'DESC' }
    })

    if (
      latest &&
      latest.tier === entry.tier &&
      latest.division === entry.division &&
      latest.leaguePoints === entry.leaguePoints &&
      latest.wins === entry.wins &&
      latest.losses === entry.losses &&
      latest.rankScore === score
    ) {
      return false
    }

    const snapshot = new RankTrailSnapshot()
    snapshot.puuid = puuid
    snapshot.region = region
    snapshot.rsoPlatformId = rsoPlatformId
    snapshot.capturedAt = new Date()
    snapshot.tier = entry.tier
    snapshot.division = entry.division
    snapshot.leaguePoints = entry.leaguePoints
    snapshot.wins = entry.wins
    snapshot.losses = entry.losses
    snapshot.rankScore = score

    await manager.save(snapshot)

    return true
  }

  private async _syncMatches(puuid: string) {
    const matchHistory = (await this._leagueClient.api.matchHistory.getMatchHistory(puuid, 0, 19))
      .data

    const games = (matchHistory.games?.games ?? []).filter(
      (game) => game.queueId === RANKED_SOLO_QUEUE_ID
    )

    if (!games.length) {
      return { newMatches: 0, assigned: await this._reconcileLpDeltas(puuid) }
    }

    const manager = this._storage.dataSource.manager
    const known = await manager.find(RankTrailMatch, {
      where: { puuid, gameId: In(games.map((game) => game.gameId)) },
      select: { gameId: true }
    })
    const knownIds = new Set(known.map((match) => match.gameId))

    let newMatches = 0

    for (const game of games.toSorted((a, b) => a.gameCreation - b.gameCreation)) {
      if (knownIds.has(game.gameId)) {
        continue
      }

      const recorded = await this._recordMatch(puuid, game)

      if (recorded) {
        newMatches++
      }
    }

    const assigned = await this._reconcileLpDeltas(puuid)

    return { newMatches, assigned }
  }

  private async _recordMatch(puuid: string, summary: Game) {
    let game = summary

    const findParticipant = (candidate: Game) => {
      const identity = candidate.participantIdentities?.find((item) => item.player?.puuid === puuid)

      if (!identity) {
        return null
      }

      return candidate.participants?.find(
        (participant) => participant.participantId === identity.participantId
      )
    }

    let participant = findParticipant(game)

    if (!participant) {
      try {
        game = (await this._leagueClient.api.matchHistory.getGame(summary.gameId)).data
        participant = findParticipant(game)
      } catch (error) {
        this._logger.warn(`Failed to fetch game ${summary.gameId}`, error)
        return false
      }
    }

    if (!participant) {
      return false
    }

    const stats = participant.stats
    const match = new RankTrailMatch()
    match.puuid = puuid
    match.gameId = game.gameId
    match.gameCreation = game.gameCreation
    match.queueId = game.queueId
    match.gameDuration = game.gameDuration
    match.championId = participant.championId
    match.spell1Id = participant.spell1Id
    match.spell2Id = participant.spell2Id
    match.win = stats.win ? 1 : 0
    match.kills = stats.kills
    match.deaths = stats.deaths
    match.assists = stats.assists
    match.goldEarned = stats.goldEarned
    match.totalMinionsKilled = stats.totalMinionsKilled + stats.neutralMinionsKilled
    match.visionScore = stats.visionScore
    match.totalDamageDealtToChampions = stats.totalDamageDealtToChampions
    match.item0 = stats.item0
    match.item1 = stats.item1
    match.item2 = stats.item2
    match.item3 = stats.item3
    match.item4 = stats.item4
    match.item5 = stats.item5
    match.item6 = stats.item6
    match.lpDelta = null
    match.tierBefore = null
    match.divisionBefore = null
    match.leaguePointsBefore = null
    match.rankScoreBefore = null
    match.tierAfter = null
    match.divisionAfter = null
    match.leaguePointsAfter = null
    match.rankScoreAfter = null
    match.outcome = null

    await this._storage.dataSource.manager.save(match)

    return true
  }

  private async _reconcileLpDeltas(puuid: string) {
    const manager = this._storage.dataSource.manager

    const matches = await manager.find(RankTrailMatch, {
      where: { puuid, lpDelta: IsNull() },
      order: { gameCreation: 'ASC' }
    })

    if (!matches.length) {
      return 0
    }

    const snapshots = await manager.find(RankTrailSnapshot, {
      where: { puuid },
      order: { capturedAt: 'ASC', id: 'ASC' },
      take: 5000
    })

    if (snapshots.length < 2) {
      return 0
    }

    const used = new Set<number>()
    let assigned = 0

    for (let i = 0; i < snapshots.length - 1; i++) {
      const before = snapshots[i]
      const after = snapshots[i + 1]

      const winsDelta = after.wins - before.wins
      const lossesDelta = after.losses - before.losses

      if (winsDelta + lossesDelta !== 1) {
        continue
      }

      const beforeTime = before.capturedAt.getTime()
      const afterTime = after.capturedAt.getTime()

      const candidates = matches.filter((match) => {
        if (used.has(match.id)) {
          return false
        }

        const endTime = match.gameCreation + match.gameDuration * 1000

        return endTime > beforeTime - 60_000 && endTime <= afterTime + 60_000
      })

      if (candidates.length !== 1) {
        continue
      }

      const match = candidates[0]
      const won = match.win === 1

      if (winsDelta === 1 && lossesDelta === 0 && !won) {
        continue
      }

      if (winsDelta === 0 && lossesDelta === 1 && won) {
        continue
      }

      const rankBefore: RankTrailMatchRankDto = {
        tier: before.tier,
        division: before.division,
        leaguePoints: before.leaguePoints,
        rankScore: before.rankScore
      }

      const rankAfter: RankTrailMatchRankDto = {
        tier: after.tier,
        division: after.division,
        leaguePoints: after.leaguePoints,
        rankScore: after.rankScore
      }

      match.lpDelta = after.rankScore - before.rankScore
      match.tierBefore = rankBefore.tier
      match.divisionBefore = rankBefore.division
      match.leaguePointsBefore = rankBefore.leaguePoints
      match.rankScoreBefore = rankBefore.rankScore
      match.tierAfter = rankAfter.tier
      match.divisionAfter = rankAfter.division
      match.leaguePointsAfter = rankAfter.leaguePoints
      match.rankScoreAfter = rankAfter.rankScore
      match.outcome = deriveOutcome(rankBefore, rankAfter)

      await manager.save(match)

      used.add(match.id)
      assigned++
    }

    return assigned
  }

  private _periodStats(
    snapshots: RankTrailSnapshot[],
    matches: RankTrailMatch[],
    start: number,
    end?: number
  ): RankTrailPeriodStatsDto {
    const wins = matches.filter((match) => match.win === 1).length
    const losses = matches.length - wins

    const periodSnapshots = snapshots.filter((snapshot) => {
      const time = snapshot.capturedAt.getTime()

      return time >= start && (end === undefined || time < end)
    })

    let lp: number | null = null

    if (periodSnapshots.length >= 2) {
      lp = periodSnapshots[periodSnapshots.length - 1].rankScore - periodSnapshots[0].rankScore
    } else {
      const assigned = matches.filter((match) => match.lpDelta !== null)
      if (assigned.length) {
        lp = assigned.reduce((sum, match) => sum + (match.lpDelta ?? 0), 0)
      }
    }

    return {
      lp,
      games: matches.length,
      wins,
      losses,
      winRate: matches.length ? wins / matches.length : null
    }
  }

  private _calcStreak(matches: RankTrailMatch[]) {
    if (!matches.length) {
      return { type: null, count: 0 } as const
    }

    const firstWin = matches[0].win === 1
    let count = 0

    for (const match of matches) {
      if ((match.win === 1) !== firstWin) {
        break
      }
      count++
    }

    return {
      type: firstWin ? ('win' as const) : ('loss' as const),
      count
    }
  }

  private async _resolvePuuid(puuid?: string) {
    if (puuid) {
      return puuid
    }

    const me = this._leagueClient.data.summoner.me
    if (me) {
      return me.puuid
    }

    if (this.state.trackedPuuid) {
      return this.state.trackedPuuid
    }

    const latest = await this._storage.dataSource.manager.findOne(RankTrailSnapshot, {
      order: { capturedAt: 'DESC', id: 'DESC' }
    })

    return latest?.puuid ?? null
  }

  private _emptyOverview(puuid: string | null, isConnected: boolean): RankTrailOverviewDto {
    return {
      puuid,
      isConnected,
      hasData: false,
      current: null,
      lastSnapshotAt: null,
      trackingSince: null,
      today: { lp: null, games: 0, wins: 0, losses: 0, winRate: null },
      yesterday: { lp: null, games: 0, wins: 0, losses: 0, winRate: null },
      week: { lp: null, games: 0, wins: 0, losses: 0, winRate: null },
      season: { wins: 0, losses: 0, winRate: null },
      tracked: { lp: null, games: 0, since: null },
      streak: { type: null, count: 0 }
    }
  }

  private _toMatchDto(match: RankTrailMatch): RankTrailMatchDto {
    const rankBefore: RankTrailMatchRankDto | null =
      match.rankScoreBefore !== null && match.tierBefore !== null
        ? {
            tier: match.tierBefore,
            division: match.divisionBefore ?? '',
            leaguePoints: match.leaguePointsBefore ?? 0,
            rankScore: match.rankScoreBefore
          }
        : null

    const rankAfter: RankTrailMatchRankDto | null =
      match.rankScoreAfter !== null && match.tierAfter !== null
        ? {
            tier: match.tierAfter,
            division: match.divisionAfter ?? '',
            leaguePoints: match.leaguePointsAfter ?? 0,
            rankScore: match.rankScoreAfter
          }
        : null

    return {
      gameId: match.gameId,
      queueId: match.queueId,
      gameCreation: new Date(match.gameCreation).toISOString(),
      gameDuration: match.gameDuration,
      championId: match.championId,
      spell1Id: match.spell1Id,
      spell2Id: match.spell2Id,
      win: match.win === 1,
      kills: match.kills,
      deaths: match.deaths,
      assists: match.assists,
      goldEarned: match.goldEarned,
      totalMinionsKilled: match.totalMinionsKilled,
      visionScore: match.visionScore,
      totalDamageDealtToChampions: match.totalDamageDealtToChampions,
      items: [
        match.item0,
        match.item1,
        match.item2,
        match.item3,
        match.item4,
        match.item5,
        match.item6
      ],
      lpDelta: match.lpDelta,
      rankBefore,
      rankAfter,
      outcome: match.outcome === 'promotion' || match.outcome === 'demotion' ? match.outcome : null
    }
  }

  private _scheduleRefresh(delay: number) {
    if (this._refreshTimer) {
      clearTimeout(this._refreshTimer)
    }

    this._refreshTimer = setTimeout(() => {
      this._refreshTimer = null
      void this._safeRefresh()
    }, delay)
  }

  private async _safeRefresh() {
    try {
      await this.refresh()
    } catch (error) {
      this._logger.warn('Rank trail background refresh failed', error)
    }
  }
}
