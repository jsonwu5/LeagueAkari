import type { RankTrailMatchRankDto, RankTrailOutcome } from './index'

export const RANK_TRAIL_TIER_ORDER = [
  'IRON',
  'BRONZE',
  'SILVER',
  'GOLD',
  'PLATINUM',
  'EMERALD',
  'DIAMOND',
  'MASTER',
  'GRANDMASTER',
  'CHALLENGER'
]

export const RANK_TRAIL_DIVISION_ORDER = ['IV', 'III', 'II', 'I']

const APEX_BASE: Record<string, number> = {
  MASTER: 2800,
  GRANDMASTER: 3200,
  CHALLENGER: 3600
}

export function isApexTier(tier: string) {
  return tier === 'MASTER' || tier === 'GRANDMASTER' || tier === 'CHALLENGER'
}

export function tierIndexOf(tier: string) {
  return RANK_TRAIL_TIER_ORDER.indexOf(tier)
}

export function divisionIndexOf(division: string) {
  return RANK_TRAIL_DIVISION_ORDER.indexOf((division || '').toUpperCase())
}

/**
 * 近似的绝对分数，用于跨段位计算涨幅和绘制曲线
 */
export function rankScoreOf(tier: string, division: string, leaguePoints: number) {
  if (!tier || tier === 'UNRANKED') {
    return null
  }

  const tierIndex = tierIndexOf(tier)

  if (tierIndex < 0) {
    return null
  }

  const lp = Math.max(0, leaguePoints || 0)

  if (isApexTier(tier)) {
    return (APEX_BASE[tier] ?? APEX_BASE.MASTER) + lp
  }

  const divIndex = divisionIndexOf(division)

  return tierIndex * 400 + Math.max(0, divIndex) * 100 + lp
}

export function deriveOutcome(
  before: RankTrailMatchRankDto,
  after: RankTrailMatchRankDto
): RankTrailOutcome | null {
  const beforeTier = tierIndexOf(before.tier)
  const afterTier = tierIndexOf(after.tier)

  if (afterTier > beforeTier) {
    return 'promotion'
  }

  if (afterTier < beforeTier) {
    return 'demotion'
  }

  const beforeDivision = divisionIndexOf(before.division)
  const afterDivision = divisionIndexOf(after.division)

  if (afterDivision > beforeDivision) {
    return 'promotion'
  }

  if (afterDivision < beforeDivision) {
    return 'demotion'
  }

  return null
}
