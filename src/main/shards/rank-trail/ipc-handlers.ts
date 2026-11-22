import type {
  RankTrailMatchesQueryDto,
  RankTrailSnapshotsQueryDto
} from '@shared/shards/rank-trail'

import type { RankTrailMainContext } from './context'
import type { RankTrailMain } from './index'

export class RankTrailIpcHandlers {
  constructor(
    private readonly _context: RankTrailMainContext,
    private readonly _rankTrail: RankTrailMain
  ) {}

  register() {
    const { ipc, namespace } = this._context

    ipc.onCall(namespace, 'refresh', () => {
      return this._rankTrail.refresh()
    })

    ipc.onCall(namespace, 'getOverview', (_, puuid?: string) => {
      return this._rankTrail.getOverview(puuid)
    })

    ipc.onCall(namespace, 'getSnapshots', (_, query: RankTrailSnapshotsQueryDto) => {
      return this._rankTrail.getSnapshots(query)
    })

    ipc.onCall(namespace, 'getMatches', (_, query: RankTrailMatchesQueryDto) => {
      return this._rankTrail.getMatches(query)
    })
  }
}
