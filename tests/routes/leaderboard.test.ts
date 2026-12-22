import { NextFunction, Request, Response } from 'express';

jest.mock('../../src/utils/prisma', () => ({
  __esModule: true,
  default: {
    $queryRaw: jest.fn(),
  },
}));

import prisma from '../../src/utils/prisma';
import { getLeaderboard } from '../../src/controllers/leaderboardController';
import { formatRewardAmount } from '../../src/utils/reward';

const mockQueryRaw = prisma.$queryRaw as unknown as jest.Mock;

type SeededUser = {
  id: string;
  wallet: string;
  name: string | null;
  avatarUrl: string | null;
};

type SeededProof = {
  userId: string;
  status: 'APPROVED' | 'PENDING' | 'REJECTED';
  createdAt: Date;
  rewardAmountMicros: bigint;
};

const DAY_MS = 24 * 60 * 60 * 1000;
const now = Date.now();

const users: SeededUser[] = [
  {
    id: 'user-a',
    wallet: 'wallet-a',
    name: 'Ada',
    avatarUrl: 'https://example.test/a.png',
  },
  { id: 'user-b', wallet: 'wallet-b', name: null, avatarUrl: null },
  { id: 'user-c', wallet: 'wallet-c', name: 'Cleo', avatarUrl: null },
  { id: 'user-d', wallet: 'wallet-d', name: 'Dario', avatarUrl: null },
];

// Insertion order matters for the legacy implementation's stable sort on a
// full tie (same count and reward): user-c is seen before user-d, matching
// the SQL query's deterministic `u.id ASC` final tie-break.
const proofs: SeededProof[] = [
  {
    userId: 'user-c',
    status: 'APPROVED',
    createdAt: new Date(now - 1 * DAY_MS),
    rewardAmountMicros: 15000000n,
  },
  {
    userId: 'user-d',
    status: 'APPROVED',
    createdAt: new Date(now - 1 * DAY_MS),
    rewardAmountMicros: 15000000n,
  },
  {
    userId: 'user-a',
    status: 'APPROVED',
    createdAt: new Date(now - 2 * DAY_MS),
    rewardAmountMicros: 10000000n,
  },
  {
    userId: 'user-a',
    status: 'APPROVED',
    createdAt: new Date(now - 3 * DAY_MS),
    rewardAmountMicros: 25000000n,
  },
  {
    userId: 'user-a',
    status: 'APPROVED',
    createdAt: new Date(now - 40 * DAY_MS),
    rewardAmountMicros: 5000000n,
  },
  {
    userId: 'user-b',
    status: 'APPROVED',
    createdAt: new Date(now - 2 * DAY_MS),
    rewardAmountMicros: 90000000n,
  },
  {
    userId: 'user-b',
    status: 'APPROVED',
    createdAt: new Date(now - 20 * DAY_MS),
    rewardAmountMicros: 10000000n,
  },
  {
    userId: 'user-b',
    status: 'PENDING',
    createdAt: new Date(now - 1 * DAY_MS),
    rewardAmountMicros: 990000000n,
  },
  {
    userId: 'user-c',
    status: 'REJECTED',
    createdAt: new Date(now - 1 * DAY_MS),
    rewardAmountMicros: 990000000n,
  },
];

/**
 * The pre-#62 implementation: load every matching proof, aggregate in a JS
 * Map, sort in JS, then slice the top-N. Used as the equivalence oracle.
 */
function legacyLeaderboard(dateFilter: Date | null, limit: number) {
  const aggregates = new Map<string, { count: number; rewardMicros: bigint }>();
  for (const proof of proofs) {
    if (proof.status !== 'APPROVED') continue;
    if (dateFilter && proof.createdAt < dateFilter) continue;
    const agg = aggregates.get(proof.userId) ?? { count: 0, rewardMicros: 0n };
    agg.count += 1;
    agg.rewardMicros += proof.rewardAmountMicros;
    aggregates.set(proof.userId, agg);
  }

  const ranked = [...aggregates.entries()].sort(
    (a, b) => b[1].count - a[1].count || Number(b[1].rewardMicros - a[1].rewardMicros),
  );

  const userMap = new Map(users.map((u) => [u.id, u]));
  return ranked.slice(0, limit).map(([userId, agg], index) => ({
    rank: index + 1,
    userId,
    wallet: userMap.get(userId)?.wallet || '',
    name: userMap.get(userId)?.name || null,
    avatarUrl: userMap.get(userId)?.avatarUrl || null,
    approvedProofs: agg.count,
    totalReward: formatRewardAmount(agg.rewardMicros),
  }));
}

/**
 * Simulates what Postgres returns for the controller's bounded SQL query over
 * the seeded dataset: filter, GROUP BY user, SUM/COUNT, ORDER BY count desc,
 * reward desc, user id asc, LIMIT. Captures the SQL text and bound parameters
 * so tests can assert the query shape and bounds.
 */
let capturedSql = '';
let capturedParams: unknown[] = [];

function mockDatabase() {
  mockQueryRaw.mockImplementation(
    (strings: TemplateStringsArray, ...values: unknown[]) => {
      capturedSql = strings.join('?');
      capturedParams = values;
      const [dateFilter, , limit] = values as [Date | null, Date | null, number];

      const groups = new Map<
        string,
        { approvedProofs: number; totalRewardMicros: bigint }
      >();
      for (const proof of proofs) {
        if (proof.status !== 'APPROVED') continue;
        if (dateFilter && proof.createdAt < dateFilter) continue;
        const group = groups.get(proof.userId) ?? {
          approvedProofs: 0,
          totalRewardMicros: 0n,
        };
        group.approvedProofs += 1;
        group.totalRewardMicros += proof.rewardAmountMicros;
        groups.set(proof.userId, group);
      }

      const userMap = new Map(users.map((u) => [u.id, u]));
      const rows = [...groups.entries()]
        .map(([userId, group]) => ({
          userId,
          wallet: userMap.get(userId)?.wallet ?? '',
          name: userMap.get(userId)?.name ?? null,
          avatarUrl: userMap.get(userId)?.avatarUrl ?? null,
          approvedProofs: group.approvedProofs,
          totalRewardMicros: group.totalRewardMicros,
        }))
        .sort(
          (a, b) =>
            b.approvedProofs - a.approvedProofs ||
            (b.totalRewardMicros > a.totalRewardMicros
              ? 1
              : b.totalRewardMicros < a.totalRewardMicros
                ? -1
                : 0) ||
            a.userId.localeCompare(b.userId),
        )
        .slice(0, limit);

      return Promise.resolve(rows);
    },
  );
}

async function callLeaderboard(query: Record<string, string>) {
  const req = { query } as unknown as Request;
  const json = jest.fn();
  const res = { json } as unknown as Response;
  const next = jest.fn() as unknown as NextFunction;
  await getLeaderboard(req, res, next);
  expect(next).not.toHaveBeenCalled();
  expect(json).toHaveBeenCalledTimes(1);
  return json.mock.calls[0][0] as {
    leaderboard: ReturnType<typeof legacyLeaderboard>;
    period: string;
  };
}

describe('getLeaderboard (#62 bounded SQL aggregation)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    capturedSql = '';
    capturedParams = [];
    mockDatabase();
  });

  it('matches the legacy in-JS implementation on the seeded dataset (all time)', async () => {
    const body = await callLeaderboard({});

    expect(body.period).toBe('all');
    expect(body.leaderboard).toEqual(legacyLeaderboard(null, 20));
    // Spot-check ranking: count first, then reward, then user id.
    expect(body.leaderboard.map((entry) => entry.userId)).toEqual([
      'user-a',
      'user-b',
      'user-c',
      'user-d',
    ]);
    expect(body.leaderboard[0]).toMatchObject({
      rank: 1,
      approvedProofs: 3,
      totalReward: '4',
    });
  });

  it('matches the legacy implementation with the week period filter', async () => {
    const body = await callLeaderboard({ period: 'week' });

    const [dateFilter] = capturedParams as [Date | null];
    expect(dateFilter).toBeInstanceOf(Date);
    expect(body.period).toBe('week');
    expect(body.leaderboard).toEqual(legacyLeaderboard(dateFilter, 20));
    // The 20- and 40-day-old proofs are excluded, so user-a drops to 2.
    expect(body.leaderboard.find((entry) => entry.userId === 'user-a')).toMatchObject({
      approvedProofs: 2,
      totalReward: '3.5',
    });
  });

  it('matches the legacy implementation with the month period filter', async () => {
    const body = await callLeaderboard({ period: 'month' });

    const [dateFilter] = capturedParams as [Date | null];
    expect(body.period).toBe('month');
    expect(body.leaderboard).toEqual(legacyLeaderboard(dateFilter, 20));
  });

  it('bounds the result to the requested top-N in SQL', async () => {
    const body = await callLeaderboard({ limit: '2' });

    expect(body.leaderboard).toEqual(legacyLeaderboard(null, 2));
    expect(capturedParams[capturedParams.length - 1]).toBe(2);
  });

  it('caps limit at 100 and defaults to 20', async () => {
    await callLeaderboard({ limit: '500' });
    expect(capturedParams[capturedParams.length - 1]).toBe(100);

    await callLeaderboard({});
    expect(capturedParams[capturedParams.length - 1]).toBe(20);
  });

  it('clamps a negative limit instead of emitting an invalid SQL LIMIT', async () => {
    const body = await callLeaderboard({ limit: '-5' });

    expect(capturedParams[capturedParams.length - 1]).toBe(1);
    expect(body.leaderboard).toHaveLength(1);
  });

  it('issues a single bounded aggregation query and never loads all proofs', async () => {
    await callLeaderboard({ period: 'week', limit: '10' });

    expect(mockQueryRaw).toHaveBeenCalledTimes(1);
    const sql = capturedSql.replace(/\s+/g, ' ');
    expect(sql).toContain('COUNT(*)');
    expect(sql).toContain('SUM(t."reward_amount_micros")');
    expect(sql).toContain('JOIN "tasks" t');
    expect(sql).toContain('JOIN "User" u');
    expect(sql).toContain("p.status = 'APPROVED'");
    expect(sql).toContain('p."created_at" >=');
    expect(sql).toContain('GROUP BY u.id');
    expect(sql).toContain('ORDER BY COUNT(*) DESC');
    expect(sql).toContain('u.id ASC');
    expect(sql).toContain('LIMIT ?');
    // Period cutoff and limit are bound parameters, not interpolated values.
    expect(capturedParams[0]).toBeInstanceOf(Date);
    expect(capturedParams[2]).toBe(10);
  });

  it('returns an empty leaderboard when no proofs match', async () => {
    mockQueryRaw.mockResolvedValueOnce([]);

    const body = await callLeaderboard({ period: 'week' });

    expect(body).toEqual({ leaderboard: [], period: 'week' });
  });
});
