import { Column, Entity, Index, PrimaryGeneratedColumn } from 'typeorm'

/**
 * 单双排对局记录。LP 变化通过分数快照推断，无法确定时为 null
 */
@Entity('RankTrailMatches')
@Index('rank_trail_matches_puuid_game_id_index', ['puuid', 'gameId'], { unique: true })
export class RankTrailMatch {
  @PrimaryGeneratedColumn()
  id: number

  @Column({ type: 'varchar', nullable: false })
  puuid: string

  @Column({ type: 'integer', nullable: false })
  @Index('rank_trail_matches_created_at_index')
  gameCreation: number

  @Column({ type: 'integer', nullable: false })
  gameId: number

  @Column({ type: 'integer', nullable: false })
  queueId: number

  @Column({ type: 'integer', nullable: false })
  gameDuration: number

  @Column({ type: 'integer', nullable: false })
  championId: number

  @Column({ type: 'integer', nullable: false })
  spell1Id: number

  @Column({ type: 'integer', nullable: false })
  spell2Id: number

  @Column({ type: 'integer', nullable: false })
  win: number

  @Column({ type: 'integer', nullable: false })
  kills: number

  @Column({ type: 'integer', nullable: false })
  deaths: number

  @Column({ type: 'integer', nullable: false })
  assists: number

  @Column({ type: 'integer', nullable: false })
  goldEarned: number

  @Column({ type: 'integer', nullable: false })
  totalMinionsKilled: number

  @Column({ type: 'integer', nullable: false })
  visionScore: number

  @Column({ type: 'integer', nullable: false })
  totalDamageDealtToChampions: number

  @Column({ type: 'integer', nullable: false })
  item0: number

  @Column({ type: 'integer', nullable: false })
  item1: number

  @Column({ type: 'integer', nullable: false })
  item2: number

  @Column({ type: 'integer', nullable: false })
  item3: number

  @Column({ type: 'integer', nullable: false })
  item4: number

  @Column({ type: 'integer', nullable: false })
  item5: number

  @Column({ type: 'integer', nullable: false })
  item6: number

  @Column({ type: 'integer', nullable: true })
  lpDelta: number | null

  @Column({ type: 'varchar', nullable: true })
  tierBefore: string | null

  @Column({ type: 'varchar', nullable: true })
  divisionBefore: string | null

  @Column({ type: 'integer', nullable: true })
  leaguePointsBefore: number | null

  @Column({ type: 'integer', nullable: true })
  rankScoreBefore: number | null

  @Column({ type: 'varchar', nullable: true })
  tierAfter: string | null

  @Column({ type: 'varchar', nullable: true })
  divisionAfter: string | null

  @Column({ type: 'integer', nullable: true })
  leaguePointsAfter: number | null

  @Column({ type: 'integer', nullable: true })
  rankScoreAfter: number | null

  @Column({ type: 'varchar', nullable: true })
  outcome: string | null
}
