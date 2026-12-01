import type { RankTrailExportResultDto, RankTrailImportResultDto } from '@shared/shards/rank-trail'
import fs from 'node:fs'
import { In } from 'typeorm'

import { AkariIpcError } from '../ipc/types'
import { LEAGUE_AKARI_DB_CURRENT_VERSION } from '../storage/context'
import { RankTrailMatch } from '../storage/entities/RankTrailMatch'
import { RankTrailSnapshot } from '../storage/entities/RankTrailSnapshot'
import type { RankTrailMainContext } from './context'

const RANK_TRAIL_FILE_TYPE = 'league-akari-rank-trail'
const RANK_TRAIL_FILE_VERSION = 1

const invalidFile = () =>
  new AkariIpcError('The file is not a valid rank trail file', 'InvalidRankTrailFile')

const invalidData = () =>
  new AkariIpcError('The file is not a valid rank trail file', 'InvalidRankTrailData')

const asString = (value: unknown) => {
  if (typeof value !== 'string') {
    throw invalidData()
  }

  return value
}

const asInteger = (value: unknown) => {
  if (typeof value !== 'number' || !Number.isInteger(value)) {
    throw invalidData()
  }

  return value
}

const asNullableString = (value: unknown) => {
  return value === null || value === undefined ? null : asString(value)
}

const asNullableInteger = (value: unknown) => {
  return value === null || value === undefined ? null : asInteger(value)
}

const asDate = (value: unknown) => {
  if (typeof value !== 'string') {
    throw invalidData()
  }

  const date = new Date(value)

  if (Number.isNaN(date.getTime())) {
    throw invalidData()
  }

  return date
}

const asOutcome = (value: unknown) => {
  const outcome = asNullableString(value)

  if (outcome !== null && outcome !== 'promotion' && outcome !== 'demotion') {
    throw invalidData()
  }

  return outcome
}

const parseSnapshot = (value: unknown) => {
  if (!value || typeof value !== 'object') {
    throw invalidData()
  }

  const record = value as Record<string, unknown>
  const snapshot = new RankTrailSnapshot()

  snapshot.puuid = asString(record.puuid)
  snapshot.capturedAt = asDate(record.capturedAt)
  snapshot.region = asString(record.region)
  snapshot.rsoPlatformId = asString(record.rsoPlatformId)
  snapshot.tier = asString(record.tier)
  snapshot.division = asString(record.division)
  snapshot.leaguePoints = asInteger(record.leaguePoints)
  snapshot.wins = asInteger(record.wins)
  snapshot.losses = asInteger(record.losses)
  snapshot.rankScore = asInteger(record.rankScore)

  return snapshot
}

const parseMatch = (value: unknown) => {
  if (!value || typeof value !== 'object') {
    throw invalidData()
  }

  const record = value as Record<string, unknown>
  const win = asInteger(record.win)

  if (win !== 0 && win !== 1) {
    throw invalidData()
  }

  const match = new RankTrailMatch()

  match.puuid = asString(record.puuid)
  match.gameCreation = asInteger(record.gameCreation)
  match.gameId = asInteger(record.gameId)
  match.queueId = asInteger(record.queueId)
  match.gameDuration = asInteger(record.gameDuration)
  match.championId = asInteger(record.championId)
  match.spell1Id = asInteger(record.spell1Id)
  match.spell2Id = asInteger(record.spell2Id)
  match.win = win
  match.kills = asInteger(record.kills)
  match.deaths = asInteger(record.deaths)
  match.assists = asInteger(record.assists)
  match.goldEarned = asInteger(record.goldEarned)
  match.totalMinionsKilled = asInteger(record.totalMinionsKilled)
  match.visionScore = asInteger(record.visionScore)
  match.totalDamageDealtToChampions = asInteger(record.totalDamageDealtToChampions)
  match.item0 = asInteger(record.item0)
  match.item1 = asInteger(record.item1)
  match.item2 = asInteger(record.item2)
  match.item3 = asInteger(record.item3)
  match.item4 = asInteger(record.item4)
  match.item5 = asInteger(record.item5)
  match.item6 = asInteger(record.item6)
  match.lpDelta = asNullableInteger(record.lpDelta)
  match.tierBefore = asNullableString(record.tierBefore)
  match.divisionBefore = asNullableString(record.divisionBefore)
  match.leaguePointsBefore = asNullableInteger(record.leaguePointsBefore)
  match.rankScoreBefore = asNullableInteger(record.rankScoreBefore)
  match.tierAfter = asNullableString(record.tierAfter)
  match.divisionAfter = asNullableString(record.divisionAfter)
  match.leaguePointsAfter = asNullableInteger(record.leaguePointsAfter)
  match.rankScoreAfter = asNullableInteger(record.rankScoreAfter)
  match.outcome = asOutcome(record.outcome)

  return match
}

const snapshotKey = (snapshot: RankTrailSnapshot) =>
  `${snapshot.puuid}|${snapshot.capturedAt.toISOString()}`

const matchKey = (match: RankTrailMatch) => `${match.puuid}|${match.gameId}`

export class RankTrailFileService {
  constructor(private readonly _context: RankTrailMainContext) {}

  async writeToJsonFile(path: string): Promise<RankTrailExportResultDto> {
    const manager = this._context.storage.dataSource.manager

    const [snapshots, matches] = await Promise.all([
      manager.find(RankTrailSnapshot, {
        order: { capturedAt: 'ASC', id: 'ASC' }
      }),
      manager.find(RankTrailMatch, {
        order: { gameCreation: 'ASC', id: 'ASC' }
      })
    ])

    const content = {
      databaseVersion: LEAGUE_AKARI_DB_CURRENT_VERSION,
      type: RANK_TRAIL_FILE_TYPE,
      version: RANK_TRAIL_FILE_VERSION,
      exportedAt: new Date().toISOString(),
      data: {
        snapshots: snapshots.map((snapshot) => ({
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
        })),
        matches: matches.map((match) => {
          const data: Record<string, unknown> = { ...match }
          delete data.id
          return data
        })
      }
    }

    await fs.promises.writeFile(path, JSON.stringify(content, null, 2), 'utf-8')

    return {
      path,
      snapshots: snapshots.length,
      matches: matches.length
    }
  }

  async readFromJsonFile(path: string): Promise<RankTrailImportResultDto> {
    await fs.promises.access(path, fs.constants.F_OK)

    let content: any

    try {
      content = JSON.parse(await fs.promises.readFile(path, 'utf-8'))
    } catch {
      throw invalidFile()
    }

    if (
      !content ||
      typeof content !== 'object' ||
      content.type !== RANK_TRAIL_FILE_TYPE ||
      !Number.isInteger(content.version) ||
      content.version < 1
    ) {
      throw invalidFile()
    }

    if (content.version > RANK_TRAIL_FILE_VERSION) {
      throw new AkariIpcError(
        'The file is from a newer version of the application, please update the application first',
        'InvalidDatabaseVersion'
      )
    }

    if (
      !Number.isInteger(content.databaseVersion) ||
      content.databaseVersion > LEAGUE_AKARI_DB_CURRENT_VERSION
    ) {
      throw new AkariIpcError(
        'The file is from a newer version of the application, please update the application first',
        'InvalidDatabaseVersion'
      )
    }

    if (
      !content.data ||
      typeof content.data !== 'object' ||
      !Array.isArray(content.data.snapshots) ||
      !Array.isArray(content.data.matches)
    ) {
      throw invalidData()
    }

    const snapshots = content.data.snapshots.map(parseSnapshot)
    const matches = content.data.matches.map(parseMatch)
    const puuids = [
      ...new Set([
        ...snapshots.map((snapshot) => snapshot.puuid),
        ...matches.map((match) => match.puuid)
      ])
    ]

    const manager = this._context.storage.dataSource.manager
    const existingSnapshotKeys = new Set<string>()
    const existingMatchKeys = new Set<string>()

    if (puuids.length) {
      const [existingSnapshots, existingMatches] = await Promise.all([
        manager.find(RankTrailSnapshot, {
          where: { puuid: In(puuids) },
          select: { puuid: true, capturedAt: true }
        }),
        manager.find(RankTrailMatch, {
          where: { puuid: In(puuids) },
          select: { puuid: true, gameId: true }
        })
      ])

      for (const snapshot of existingSnapshots) {
        existingSnapshotKeys.add(snapshotKey(snapshot))
      }

      for (const match of existingMatches) {
        existingMatchKeys.add(matchKey(match))
      }
    }

    const snapshotsToInsert: RankTrailSnapshot[] = []

    for (const snapshot of snapshots) {
      const key = snapshotKey(snapshot)

      if (existingSnapshotKeys.has(key)) {
        continue
      }

      existingSnapshotKeys.add(key)
      snapshotsToInsert.push(snapshot)
    }

    const matchesToInsert: RankTrailMatch[] = []

    for (const match of matches) {
      const key = matchKey(match)

      if (existingMatchKeys.has(key)) {
        continue
      }

      existingMatchKeys.add(key)
      matchesToInsert.push(match)
    }

    if (snapshotsToInsert.length || matchesToInsert.length) {
      await manager.transaction(async (tx) => {
        if (snapshotsToInsert.length) {
          await tx.save(RankTrailSnapshot, snapshotsToInsert, { chunk: 500 })
        }

        if (matchesToInsert.length) {
          await tx.save(RankTrailMatch, matchesToInsert, { chunk: 500 })
        }
      })
    }

    return {
      snapshotsInserted: snapshotsToInsert.length,
      matchesInserted: matchesToInsert.length
    }
  }
}
