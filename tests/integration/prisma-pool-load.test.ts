const runLoadTest =
  process.env.RUN_PRISMA_POOL_LOAD_TEST === '1' && !!process.env.DATABASE_URL;
const loadTest = runLoadTest ? test : test.skip;

describe('Prisma pool load test (real Postgres, opt-in)', () => {
  loadTest(
    'keeps open connections under the configured ceiling at peak concurrency',
    async () => {
      const {
        default: prisma,
        prismaPoolConfig,
        getPrismaPoolStats,
      } = await import('../../src/utils/prisma');

      const peakOperations = prismaPoolConfig.connectionLimit * 10;
      let maxObservedConnections = 0;
      let sampling = true;

      const sampler = (async () => {
        while (sampling) {
          const rows = await prisma.$queryRaw<Array<{ count: number }>>`
            SELECT count(*)::int AS count
            FROM pg_stat_activity
            WHERE datname = current_database()
              AND pid <> pg_backend_pid()
          `;
          maxObservedConnections = Math.max(maxObservedConnections, rows[0]?.count ?? 0);
          await new Promise((resolve) => setTimeout(resolve, 25));
        }
      })();

      try {
        await Promise.all(
          Array.from(
            { length: peakOperations },
            () => prisma.$queryRaw`SELECT pg_sleep(0.2)`,
          ),
        );
      } finally {
        sampling = false;
        await sampler;
        await prisma.$disconnect();
      }

      expect(maxObservedConnections).toBeLessThanOrEqual(
        prismaPoolConfig.connectionLimit,
      );
      expect(getPrismaPoolStats().saturatedOperations).toBeGreaterThan(0);
    },
    60_000,
  );
});
