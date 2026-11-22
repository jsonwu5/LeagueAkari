import { makeAutoObservable } from 'mobx'

export class RankTrailState {
  isRefreshing = false
  lastRefreshAt: Date | null = null
  lastError: string | null = null
  trackedPuuid: string | null = null

  constructor() {
    makeAutoObservable(this)
  }

  setRefreshing(value: boolean) {
    this.isRefreshing = value
  }

  setLastRefreshAt(value: Date | null) {
    this.lastRefreshAt = value
  }

  setLastError(value: string | null) {
    this.lastError = value
  }

  setTrackedPuuid(value: string | null) {
    this.trackedPuuid = value
  }
}
