import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DataSource } from 'typeorm'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { RankTrailMatch } from '../storage/entities/RankTrailMatch'
import { RankTrailSnapshot } from '../storage/entities/RankTrailSnapshot'
import type { RankTrailMainContext } from './context'
import { RankTrailFileService } from './rank-trail-file-service'

const createSnapshot = (overrides: Partial<RankTrailSnapshot> = {}) => {
  const snapshot = new RankTrailSnapshot()

  Object.assign(snapshot, {
    puuid: 'puuid-a',
    capturedAt: new Date('2026-11-01T10:00:00.000Z'),
    region: 'CN',
    rsoPlatformId: 'TENCENT',
    tier: 'GOLD',
    division: 'II',
    leaguePoints: 40,
    wins: 10,
    losses: 8,
    rankScore: 1440,
    ...overrides
  })

  return snapshot
}

const createMatch = (overrides: Partial<RankTrailMatch> = {}) => {
  const match = new RankTrailMatch()

  Object.assign(match, {
    puuid: 'puuid-a',
    gameCreation: Date.parse('2026-11-01T09:00:00.000Z'),
    gameId: 1001,
    queueId: 420,
    gameDuration: 1800,
    championId: 103,
    spell1Id: 4,
    spell2Id: 14,
    win: 1,
    kills: 8,
    deaths: 2,
    assists: 6,
    goldEarned: 12000,
    totalMinionsKilled: 210,
    visionScore: 22,
    totalDamageDealtToChampions: 25000,
    item0: 6655,
    item1: 4645,
    item2: 0,
    item3: 0,
    item4: 0,
    item5: 0,
    item6: 3340,
    lpDelta: 20,
    tierBefore: 'GOLD',
    divisionBefore: 'II',
    leaguePointsBefore: 40,
    rankScoreBefore: 1440,
    tierAfter: 'GOLD',
    divisionAfter: 'II',
    leaguePointsAfter: 60,
    rankScoreAfter: 1460,
    outcome: null,
    ...overrides
  })

  return match
}

describe('RankTrailFileService', () => {
  let tempDir: string
  let filePath: string
  const sources: DataSource[] = []

  const createSource = async () => {
    const dataSource = new DataSource({
      type: 'better-sqlite3',
      database: ':memory:',
      entities: [RankTrailSnapshot, RankTrailMatch],
      synchronize: true
    })

    await dataSource.initialize()
    sources.push(dataSource)

    const context = {
      storage: { dataSource }
    } as unknown as RankTrailMainContext

    return {
      dataSource,
      service: new RankTrailFileService(context)
    }
  }

  beforeEach(() => {
    tempDir = mkdtempSync(join(tmpdir(), 'league-akari-rank-trail-'))
    filePath = join(tempDir, 'league-akari-rank-trail.json')
  })

  afterEach(async () => {
    await Promise.all(
      sources
        .splice(0)
        .map((dataSource) => (dataSource.isInitialized ? dataSource.destroy() : Promise.resolve()))
    )
    rmSync(tempDir, { recursive: true, force: true })
  })

  it('exports all snapshots and matches and merges them without duplicates', async () => {
    const source = await createSource()

    await source.dataSource.manager.save(RankTrailSnapshot, [
      createSnapshot(),
      createSnapshot({
        puuid: 'puuid-b',
        capturedAt: new Date('2026-11-02T10:00:00.000Z'),
        tier: 'SILVER',
        division: 'I',
        leaguePoints: 88,
        wins: 3,
        losses: 0,
        rankScore: 1288
      })
    ])

    await source.dataSource.manager.save(RankTrailMatch, [
      createMatch(),
      createMatch({
        puuid: 'puuid-b',
        gameId: 1002,
        gameCreation: Date.parse('2026-11-02T09:00:00.000Z'),
        lpDelta: null,
        tierBefore: null,
        divisionBefore: null,
        leaguePointsBefore: null,
        rankScoreBefore: null,
        tierAfter: null,
        divisionAfter: null,
        leaguePointsAfter: null,
        rankScoreAfter: null,
        outcome: null
      })
    ])

    const exportResult = await source.service.writeToJsonFile(filePath)

    expect(exportResult).toEqual({
      path: filePath,
      snapshots: 2,
      matches: 2
    })

    const exported = JSON.parse(readFileSync(filePath, 'utf-8'))

    expect(exported.type).toBe('league-akari-rank-trail')
    expect(exported.version).toBe(1)
    expect(exported.databaseVersion).toBe(16)
    expect(exported.data.snapshots).toHaveLength(2)
    expect(exported.data.matches).toHaveLength(2)
    expect(exported.data.snapshots[0].capturedAt).toBe('2026-11-01T10:00:00.000Z')
    expect(exported.data.matches[0]).not.toHaveProperty('id')

    const target = await createSource()
    const importResult = await target.service.readFromJsonFile(filePath)

    expect(importResult).toEqual({
      snapshotsInserted: 2,
      matchesInserted: 2
    })

    const snapshots = await target.dataSource.manager.find(RankTrailSnapshot, {
      order: { capturedAt: 'ASC' }
    })
    const matches = await target.dataSource.manager.find(RankTrailMatch, {
      order: { gameCreation: 'ASC' }
    })

    expect(snapshots.map((snapshot) => snapshot.puuid)).toEqual(['puuid-a', 'puuid-b'])
    expect(snapshots[0].capturedAt.toISOString()).toBe('2026-11-01T10:00:00.000Z')
    expect(matches.map((match) => match.gameId)).toEqual([1001, 1002])
    expect(matches[0].lpDelta).toBe(20)
    expect(matches[0].rankScoreAfter).toBe(1460)
    expect(matches[1].lpDelta).toBeNull()

    const secondImport = await target.service.readFromJsonFile(filePath)

    expect(secondImport).toEqual({
      snapshotsInserted: 0,
      matchesInserted: 0
    })
    expect(await target.dataSource.manager.count(RankTrailSnapshot)).toBe(2)
    expect(await target.dataSource.manager.count(RankTrailMatch)).toBe(2)
  })

  it('rejects files with an unknown type', async () => {
    const { service } = await createSource()

    writeFileSync(filePath, JSON.stringify({ type: 'something-else' }), 'utf-8')

    await expect(service.readFromJsonFile(filePath)).rejects.toMatchObject({
      code: 'InvalidRankTrailFile'
    })
  })

  it('rejects files with invalid data', async () => {
    const { service } = await createSource()

    writeFileSync(
      filePath,
      JSON.stringify({
        type: 'league-akari-rank-trail',
        version: 1,
        databaseVersion: 16,
        data: {
          snapshots: [{ puuid: 'puuid-a' }],
          matches: []
        }
      }),
      'utf-8'
    )

    await expect(service.readFromJsonFile(filePath)).rejects.toMatchObject({
      code: 'InvalidRankTrailData'
    })
  })

  it('rejects files from a newer application version', async () => {
    const { service } = await createSource()

    writeFileSync(
      filePath,
      JSON.stringify({
        type: 'league-akari-rank-trail',
        version: 1,
        databaseVersion: 17,
        data: {
          snapshots: [],
          matches: []
        }
      }),
      'utf-8'
    )

    await expect(service.readFromJsonFile(filePath)).rejects.toMatchObject({
      code: 'InvalidDatabaseVersion'
    })
  })
})
