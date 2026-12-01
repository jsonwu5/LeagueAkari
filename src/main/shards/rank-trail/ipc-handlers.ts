import type {
  RankTrailEfficiencyQueryDto,
  RankTrailMatchesQueryDto,
  RankTrailSnapshotsQueryDto
} from '@shared/shards/rank-trail'
import { dialog } from 'electron'

import { AkariIpcError } from '../ipc'
import { WindowManagerMain } from '../window-manager'
import type { RankTrailMainContext } from './context'
import type { RankTrailMain } from './index'
import type { RankTrailFileService } from './rank-trail-file-service'

export class RankTrailIpcHandlers {
  constructor(
    private readonly _context: RankTrailMainContext,
    private readonly _rankTrail: RankTrailMain,
    private readonly _fileService: RankTrailFileService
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

    ipc.onCall(namespace, 'getEfficiency', (_, query: RankTrailEfficiencyQueryDto) => {
      return this._rankTrail.getEfficiency(query)
    })

    ipc.onCall(namespace, 'exportToJsonFile', async () => {
      const result = await dialog.showSaveDialog(this._getMainWindow(), {
        defaultPath: 'league-akari-rank-trail.json',
        filters: [{ name: 'JSON', extensions: ['json'] }]
      })

      if (result.canceled || !result.filePath) {
        return
      }

      return await this._fileService.writeToJsonFile(result.filePath)
    })

    ipc.onCall(namespace, 'importFromJsonFile', async () => {
      const result = await dialog.showOpenDialog(this._getMainWindow(), {
        defaultPath: 'league-akari-rank-trail.json',
        filters: [{ name: 'JSON', extensions: ['json'] }]
      })

      if (result.canceled || !result.filePaths.length) {
        return
      }

      return await this._fileService.readFromJsonFile(result.filePaths[0])
    })
  }

  private _getMainWindow() {
    const windowManager = this._context.shared.manager.getInstance(
      'window-manager-main'
    ) as WindowManagerMain

    if (!windowManager || !windowManager.mainWindow.window) {
      throw new AkariIpcError('WindowManagerMain not found', 'WindowManagerMainNotFound')
    }

    return windowManager.mainWindow.window
  }
}
