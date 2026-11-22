import type { AkariIpcMain } from '../ipc'
import type { AkariLogger } from '../logger-factory'
import type { LeagueClientMain } from '../league-client'
import type { StorageMain } from '../storage'

export const RANK_TRAIL_MAIN_NAMESPACE = 'rank-trail-main'

export interface RankTrailMainContext {
  namespace: string
  ipc: AkariIpcMain
  storage: StorageMain
  leagueClient: LeagueClientMain
  logger: AkariLogger
}
