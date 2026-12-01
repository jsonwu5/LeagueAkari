import { Dep, IAkariShardInitDispose, Shard } from '@shared/akari-shard'
import {
  RANK_TRAIL_MAIN_NAMESPACE,
  RANK_TRAIL_RENDERER_NAMESPACE,
  RANK_TRAIL_UPDATED_EVENT,
  type RankTrailEfficiencyWindow
} from '@shared/shards/rank-trail'

import { AkariIpcRenderer } from '../ipc'
import type { RankTrailRendererContext } from './context'
import { RankTrailRendererApi } from './rank-trail-api'
import { useRankTrailStore } from './store'

@Shard(RankTrailRenderer.id)
export class RankTrailRenderer implements IAkariShardInitDispose {
  static id = RANK_TRAIL_RENDERER_NAMESPACE

  private readonly _api: RankTrailRendererApi
  private readonly _ipc: AkariIpcRenderer

  private _updatedUnsub: (() => void) | null = null
  private _reloadTimer: ReturnType<typeof setTimeout> | null = null
  private _reloadPending = false
  private _loadingData = false

  constructor(@Dep(AkariIpcRenderer) ipc: AkariIpcRenderer) {
    const context: RankTrailRendererContext = { ipc }
    this._api = new RankTrailRendererApi(context)
    this._ipc = ipc
  }

  async onInit() {
    this._updatedUnsub = this._ipc.onEvent(
      RANK_TRAIL_MAIN_NAMESPACE,
      RANK_TRAIL_UPDATED_EVENT,
      () => {
        this._scheduleReload()
      }
    )
  }

  async onDispose() {
    this._updatedUnsub?.()
    this._updatedUnsub = null

    if (this._reloadTimer) {
      clearTimeout(this._reloadTimer)
      this._reloadTimer = null
    }
  }

  async load(puuid?: string, silent = false) {
    const store = useRankTrailStore()

    this._loadingData = true

    if (!silent) {
      store.loading = true
    }

    store.error = null

    try {
      const [overview, snapshots, matches] = await Promise.all([
        this._api.getOverview(puuid),
        this._api.getSnapshots({ puuid, limit: 3000 }),
        this._api.getMatches({ puuid, page: 1, pageSize: 100 })
      ])

      store.overview = overview
      store.snapshots = snapshots
      store.matches = matches.data
      store.totalMatches = matches.total
    } catch (error) {
      store.error = error instanceof Error ? error.message : String(error)
    } finally {
      this._loadingData = false

      if (!silent) {
        store.loading = false
      }

      if (this._reloadPending) {
        this._reloadPending = false
        this._scheduleReload()
      }
    }
  }

  private _scheduleReload() {
    const store = useRankTrailStore()

    if (this._loadingData || store.refreshing) {
      this._reloadPending = true
      return
    }

    if (this._reloadTimer) {
      clearTimeout(this._reloadTimer)
    }

    this._reloadTimer = setTimeout(() => {
      this._reloadTimer = null

      const current = useRankTrailStore()

      if (this._loadingData || current.refreshing) {
        this._reloadPending = true
        return
      }

      void this.load(undefined, true)
    }, 800)
  }

  async refresh(puuid?: string) {
    const store = useRankTrailStore()
    store.refreshing = true
    store.error = null

    try {
      await this._api.refresh()
      await this.load(puuid)
    } catch (error) {
      store.error = error instanceof Error ? error.message : String(error)
    } finally {
      store.refreshing = false
    }
  }

  getMatches(puuid: string | undefined, result: 'win' | 'loss' | undefined, page: number) {
    return this._api.getMatches({ puuid, result, page, pageSize: 100 })
  }

  getEfficiency(window: RankTrailEfficiencyWindow, puuid?: string) {
    return this._api.getEfficiency({ puuid, window })
  }

  exportData() {
    return this._api.exportToJsonFile()
  }

  async importData(puuid?: string) {
    const result = await this._api.importFromJsonFile()

    if (result) {
      await this.load(puuid, true)
    }

    return result
  }
}
