import {
  RANK_TRAIL_MAIN_NAMESPACE,
  type RankTrailEfficiencyDto,
  type RankTrailEfficiencyQueryDto,
  type RankTrailExportResultDto,
  type RankTrailImportResultDto,
  type RankTrailMatchesQueryDto,
  type RankTrailMatchesResultDto,
  type RankTrailOverviewDto,
  type RankTrailRefreshResultDto,
  type RankTrailSnapshotDto,
  type RankTrailSnapshotsQueryDto
} from '@shared/shards/rank-trail'

import type { RankTrailRendererContext } from './context'

export class RankTrailRendererApi {
  constructor(private readonly _context: RankTrailRendererContext) {}

  refresh(): Promise<RankTrailRefreshResultDto> {
    return this._context.ipc.call(RANK_TRAIL_MAIN_NAMESPACE, 'refresh')
  }

  getOverview(puuid?: string): Promise<RankTrailOverviewDto> {
    return this._context.ipc.call(RANK_TRAIL_MAIN_NAMESPACE, 'getOverview', puuid)
  }

  getSnapshots(query: RankTrailSnapshotsQueryDto): Promise<RankTrailSnapshotDto[]> {
    return this._context.ipc.call(RANK_TRAIL_MAIN_NAMESPACE, 'getSnapshots', query)
  }

  getMatches(query: RankTrailMatchesQueryDto): Promise<RankTrailMatchesResultDto> {
    return this._context.ipc.call(RANK_TRAIL_MAIN_NAMESPACE, 'getMatches', query)
  }

  getEfficiency(query: RankTrailEfficiencyQueryDto): Promise<RankTrailEfficiencyDto> {
    return this._context.ipc.call(RANK_TRAIL_MAIN_NAMESPACE, 'getEfficiency', query)
  }

  exportToJsonFile(): Promise<RankTrailExportResultDto | undefined> {
    return this._context.ipc.call(RANK_TRAIL_MAIN_NAMESPACE, 'exportToJsonFile')
  }

  importFromJsonFile(): Promise<RankTrailImportResultDto | undefined> {
    return this._context.ipc.call(RANK_TRAIL_MAIN_NAMESPACE, 'importFromJsonFile')
  }
}
