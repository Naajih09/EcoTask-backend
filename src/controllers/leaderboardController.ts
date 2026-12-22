import { Request, Response } from 'express';
import prisma from '../utils/prisma.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { formatRewardAmount } from '../utils/reward.js';

type LeaderboardRow = {
  userId: string;
  wallet: string;
  name: string | null;
  avatarUrl: string | null;
  approvedProofs: number;
  totalRewardMicros: bigint;
};

export const getLeaderboard = asyncHandler(async (req: Request, res: Response) => {
  const limit = Math.max(1, Math.min(parseInt(req.query.limit as string) || 20, 100));
  const period = (req.query.period as string) || 'all';

  let dateFilter: Date | null = null;
  if (period === 'week') {
    dateFilter = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  } else if (period === 'month') {
    dateFilter = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
  }

  // Aggregation, ranking, and the top-N bound all happen in Postgres, so the
  // rows materialized here are at most `limit` regardless of proof count.
  // Prisma's groupBy cannot SUM a related model's field
  // (tasks.reward_amount_micros), hence the parameterized raw query, matching
  // the existing analytics/user-impact aggregations.
  const rows = await prisma.$queryRaw<LeaderboardRow[]>`
    SELECT
      u.id AS "userId",
      u.wallet AS "wallet",
      u.name AS "name",
      u."avatar_url" AS "avatarUrl",
      COUNT(*)::int AS "approvedProofs",
      COALESCE(SUM(t."reward_amount_micros"), 0)::bigint AS "totalRewardMicros"
    FROM "proofs" p
    JOIN "tasks" t ON t.id = p."task_id"
    JOIN "User" u ON u.id = p."user_id"
    WHERE p.status = 'APPROVED'
      AND (${dateFilter}::timestamp IS NULL OR p."created_at" >= ${dateFilter})
    GROUP BY u.id, u.wallet, u.name, u."avatar_url"
    ORDER BY COUNT(*) DESC,
             COALESCE(SUM(t."reward_amount_micros"), 0) DESC,
             u.id ASC
    LIMIT ${limit}
  `;

  const leaderboard = rows.map((row: LeaderboardRow, index: number) => ({
    rank: index + 1,
    userId: row.userId,
    wallet: row.wallet || '',
    name: row.name || null,
    avatarUrl: row.avatarUrl || null,
    approvedProofs: Number(row.approvedProofs),
    totalReward: formatRewardAmount(BigInt(row.totalRewardMicros)),
  }));

  res.json({ leaderboard, period });
});
