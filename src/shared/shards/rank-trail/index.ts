export const RANK_TRAIL_MAIN_NAMESPACE = 'rank-trail-main'
export const RANK_TRAIL_RENDERER_NAMESPACE = 'rank-trail-renderer'

/**
 * 后台自动刷新产生新数据时，由主进程推送给渲染进程
 */
export const RANK_TRAIL_UPDATED_EVENT = 'updated'

/**
 * 单双排队列。LCU 中队列 ID 为 420，队列类型为 RANKED_SOLO_5x5
 */
export const RANKED_SOLO_QUEUE_ID = 420
export const RANKED_SOLO_QUEUE_TYPE = 'RANKED_SOLO_5x5'

export interface RankTrailRankDto {
  tier: string
  division: string
  leaguePoints: number
  wins: number
  losses: number
  rankScore: number
}

export interface RankTrailSnapshotDto extends RankTrailRankDto {
  id: number
  capturedAt: string
  region: string
  rsoPlatformId: string
}

export interface RankTrailMatchRankDto {
  tier: string
  division: string
  leaguePoints: number
  rankScore: number
}

export interface RankTrailMatchDto {
  gameId: number
  queueId: number
  gameCreation: string
  gameDuration: number
  championId: number
  spell1Id: number
  spell2Id: number
  win: boolean
  kills: number
  deaths: number
  assists: number
  goldEarned: number
  totalMinionsKilled: number
  visionScore: number
  totalDamageDealtToChampions: number
  items: number[]
  lpDelta: number | null
  rankBefore: RankTrailMatchRankDto | null
  rankAfter: RankTrailMatchRankDto | null
  outcome: RankTrailOutcome | null
}

export type RankTrailOutcome = 'promotion' | 'demotion'

export interface RankTrailPeriodStatsDto {
  lp: number | null
  games: number
  wins: number
  losses: number
  winRate: number | null
}

export interface RankTrailSeasonStatsDto {
  wins: number
  losses: number
  winRate: number | null
}

export type RankTrailEfficiencyWindow =
  { type: 'days'; days: number } | { type: 'games'; count: number }

export interface RankTrailEfficiencyQueryDto {
  puuid?: string
  window: RankTrailEfficiencyWindow
}

export interface RankTrailEfficiencyDailyDto {
  day: string
  ts: number
  games: number
  wins: number
  losses: number
  lp: number | null
}

export interface RankTrailEfficiencyChampionDto {
  championId: number
  games: number
  wins: number
  losses: number
  winRate: number | null
  assigned: number
  lp: number | null
  lpPerGame: number | null
}

export interface RankTrailEfficiencyStabilityDto {
  maxDrawdown: number | null
  lpStdDev: number | null
  longestLossStreak: number
}

export interface RankTrailEfficiencyTrendDto {
  previousLpPerGame: number | null
  currentLpPerGame: number | null
  delta: number | null
}

export interface RankTrailEfficiencyComparisonDto {
  lpPerGame: number | null
  games: number
  delta: number | null
}

export interface RankTrailEfficiencyTargetDto {
  currentRankScore: number
  nextRankScore: number | null
  nextTier: string | null
  nextDivision: string | null
  remainingLp: number | null
  gamesToTarget: number | null
  hoursToTarget: number | null
}

export interface RankTrailEfficiencyDto {
  window: {
    type: RankTrailEfficiencyWindow['type']
    value: number
    from: number | null
    to: number | null
  }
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
  avgGameSeconds: number | null
  trend: RankTrailEfficiencyTrendDto
  comparison: RankTrailEfficiencyComparisonDto
  daily: RankTrailEfficiencyDailyDto[]
  champions: RankTrailEfficiencyChampionDto[]
  stability: RankTrailEfficiencyStabilityDto
  target: RankTrailEfficiencyTargetDto | null
  hasEnoughSamples: boolean
}

export interface RankTrailOverviewDto {
  puuid: string | null
  isConnected: boolean
  hasData: boolean
  current: RankTrailRankDto | null
  lastSnapshotAt: string | null
  trackingSince: string | null
  today: RankTrailPeriodStatsDto
  yesterday: RankTrailPeriodStatsDto
  week: RankTrailPeriodStatsDto
  season: RankTrailSeasonStatsDto
  tracked: {
    lp: number | null
    games: number
    since: string | null
  }
  streak: {
    type: 'win' | 'loss' | null
    count: number
  }
}

export interface RankTrailSnapshotsQueryDto {
  puuid?: string
  from?: number
  to?: number
  limit?: number
}

export interface RankTrailMatchesQueryDto {
  puuid?: string
  page?: number
  pageSize?: number
  result?: 'win' | 'loss'
  championId?: number
}

export interface RankTrailMatchesResultDto {
  data: RankTrailMatchDto[]
  page: number
  pageSize: number
  total: number
}

export interface RankTrailRefreshResultDto {
  success: boolean
  message?: string
  snapshotInserted: boolean
  newMatches: number
  assigned: number
}

export interface RankTrailExportResultDto {
  path: string
  snapshots: number
  matches: number
}

export interface RankTrailImportResultDto {
  snapshotsInserted: number
  matchesInserted: number
}
