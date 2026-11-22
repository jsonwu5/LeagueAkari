import type {
  RankTrailMatchDto,
  RankTrailOverviewDto,
  RankTrailSnapshotDto
} from '@shared/shards/rank-trail'
import { defineStore } from 'pinia'
import { ref, shallowRef } from 'vue'

export const useRankTrailStore = defineStore('shard:rank-trail-renderer', () => {
  const overview = shallowRef<RankTrailOverviewDto | null>(null)
  const snapshots = shallowRef<RankTrailSnapshotDto[]>([])
  const matches = shallowRef<RankTrailMatchDto[]>([])
  const totalMatches = ref(0)
  const loading = ref(false)
  const refreshing = ref(false)
  const error = shallowRef<string | null>(null)

  return {
    overview,
    snapshots,
    matches,
    totalMatches,
    loading,
    refreshing,
    error
  }
})
