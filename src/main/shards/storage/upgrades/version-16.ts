import { QueryRunner, Table, TableIndex } from 'typeorm'

/**
 * Version 16 - Add tables RankTrailSnapshots and RankTrailMatches
 */
export async function v16_rankTrailUpgrade(queryRunner: QueryRunner) {
  await queryRunner.createTable(
    new Table({
      name: 'RankTrailSnapshots',
      columns: [
        {
          name: 'id',
          type: 'integer',
          isPrimary: true,
          isGenerated: true,
          generationStrategy: 'increment'
        },
        {
          name: 'puuid',
          type: 'varchar',
          isNullable: false
        },
        {
          name: 'capturedAt',
          type: 'datetime',
          isNullable: false
        },
        {
          name: 'region',
          type: 'varchar',
          isNullable: false
        },
        {
          name: 'rsoPlatformId',
          type: 'varchar',
          isNullable: false
        },
        {
          name: 'tier',
          type: 'varchar',
          isNullable: false
        },
        {
          name: 'division',
          type: 'varchar',
          isNullable: false
        },
        {
          name: 'leaguePoints',
          type: 'integer',
          isNullable: false
        },
        {
          name: 'wins',
          type: 'integer',
          isNullable: false
        },
        {
          name: 'losses',
          type: 'integer',
          isNullable: false
        },
        {
          name: 'rankScore',
          type: 'integer',
          isNullable: false
        }
      ]
    })
  )

  await queryRunner.createIndex(
    'RankTrailSnapshots',
    new TableIndex({
      name: 'rank_trail_snapshots_puuid_index',
      columnNames: ['puuid']
    })
  )

  await queryRunner.createIndex(
    'RankTrailSnapshots',
    new TableIndex({
      name: 'rank_trail_snapshots_captured_at_index',
      columnNames: ['capturedAt']
    })
  )

  await queryRunner.createTable(
    new Table({
      name: 'RankTrailMatches',
      columns: [
        {
          name: 'id',
          type: 'integer',
          isPrimary: true,
          isGenerated: true,
          generationStrategy: 'increment'
        },
        {
          name: 'puuid',
          type: 'varchar',
          isNullable: false
        },
        {
          name: 'gameCreation',
          type: 'integer',
          isNullable: false
        },
        {
          name: 'gameId',
          type: 'integer',
          isNullable: false
        },
        {
          name: 'queueId',
          type: 'integer',
          isNullable: false
        },
        {
          name: 'gameDuration',
          type: 'integer',
          isNullable: false
        },
        {
          name: 'championId',
          type: 'integer',
          isNullable: false
        },
        {
          name: 'spell1Id',
          type: 'integer',
          isNullable: false
        },
        {
          name: 'spell2Id',
          type: 'integer',
          isNullable: false
        },
        {
          name: 'win',
          type: 'integer',
          isNullable: false
        },
        {
          name: 'kills',
          type: 'integer',
          isNullable: false
        },
        {
          name: 'deaths',
          type: 'integer',
          isNullable: false
        },
        {
          name: 'assists',
          type: 'integer',
          isNullable: false
        },
        {
          name: 'goldEarned',
          type: 'integer',
          isNullable: false
        },
        {
          name: 'totalMinionsKilled',
          type: 'integer',
          isNullable: false
        },
        {
          name: 'visionScore',
          type: 'integer',
          isNullable: false
        },
        {
          name: 'totalDamageDealtToChampions',
          type: 'integer',
          isNullable: false
        },
        {
          name: 'item0',
          type: 'integer',
          isNullable: false
        },
        {
          name: 'item1',
          type: 'integer',
          isNullable: false
        },
        {
          name: 'item2',
          type: 'integer',
          isNullable: false
        },
        {
          name: 'item3',
          type: 'integer',
          isNullable: false
        },
        {
          name: 'item4',
          type: 'integer',
          isNullable: false
        },
        {
          name: 'item5',
          type: 'integer',
          isNullable: false
        },
        {
          name: 'item6',
          type: 'integer',
          isNullable: false
        },
        {
          name: 'lpDelta',
          type: 'integer',
          isNullable: true
        },
        {
          name: 'tierBefore',
          type: 'varchar',
          isNullable: true
        },
        {
          name: 'divisionBefore',
          type: 'varchar',
          isNullable: true
        },
        {
          name: 'leaguePointsBefore',
          type: 'integer',
          isNullable: true
        },
        {
          name: 'rankScoreBefore',
          type: 'integer',
          isNullable: true
        },
        {
          name: 'tierAfter',
          type: 'varchar',
          isNullable: true
        },
        {
          name: 'divisionAfter',
          type: 'varchar',
          isNullable: true
        },
        {
          name: 'leaguePointsAfter',
          type: 'integer',
          isNullable: true
        },
        {
          name: 'rankScoreAfter',
          type: 'integer',
          isNullable: true
        },
        {
          name: 'outcome',
          type: 'varchar',
          isNullable: true
        }
      ]
    })
  )

  await queryRunner.createIndex(
    'RankTrailMatches',
    new TableIndex({
      name: 'rank_trail_matches_puuid_game_id_index',
      columnNames: ['puuid', 'gameId'],
      isUnique: true
    })
  )

  await queryRunner.createIndex(
    'RankTrailMatches',
    new TableIndex({
      name: 'rank_trail_matches_created_at_index',
      columnNames: ['gameCreation']
    })
  )

  await queryRunner.query(`UPDATE Metadata SET value = json('16') WHERE key = 'version'`)
}
