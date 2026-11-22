import { Column, Entity, Index, PrimaryGeneratedColumn } from 'typeorm'

/**
 * 单双排分数快照。每次发现分数或胜负场次变化时插入一条
 */
@Entity('RankTrailSnapshots')
export class RankTrailSnapshot {
  @PrimaryGeneratedColumn()
  id: number

  @Column({ type: 'varchar', nullable: false })
  @Index('rank_trail_snapshots_puuid_index')
  puuid: string

  @Column({ type: 'datetime', nullable: false })
  @Index('rank_trail_snapshots_captured_at_index')
  capturedAt: Date

  @Column({ type: 'varchar', nullable: false })
  region: string

  @Column({ type: 'varchar', nullable: false })
  rsoPlatformId: string

  @Column({ type: 'varchar', nullable: false })
  tier: string

  @Column({ type: 'varchar', nullable: false })
  division: string

  @Column({ type: 'integer', nullable: false })
  leaguePoints: number

  @Column({ type: 'integer', nullable: false })
  wins: number

  @Column({ type: 'integer', nullable: false })
  losses: number

  @Column({ type: 'integer', nullable: false })
  rankScore: number
}
