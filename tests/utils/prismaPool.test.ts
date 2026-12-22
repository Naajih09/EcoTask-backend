import {
  buildPooledDatabaseUrl,
  PoolSaturationMonitor,
  resolvePrismaPoolConfig,
} from '../../src/utils/prismaPool';
import logger from '../../src/utils/logger';

jest.mock('../../src/utils/logger', () => ({
  __esModule: true,
  default: { info: jest.fn(), error: jest.fn(), warn: jest.fn(), debug: jest.fn() },
}));

const mockWarn = logger.warn as jest.Mock;

describe('resolvePrismaPoolConfig', () => {
  it('uses bounded defaults when no pool env vars are set', () => {
    expect(resolvePrismaPoolConfig({})).toEqual({
      connectionLimit: 5,
      poolTimeoutSeconds: 10,
      processCount: 1,
      maxConnections: null,
      globalCeiling: 5,
      clampedByCeiling: false,
    });
  });

  it('parses explicit per-process sizing', () => {
    const config = resolvePrismaPoolConfig({
      DATABASE_CONNECTION_LIMIT: '8',
      DATABASE_POOL_TIMEOUT_SECONDS: '15',
      DATABASE_PROCESS_COUNT: '4',
    });
    expect(config.connectionLimit).toBe(8);
    expect(config.poolTimeoutSeconds).toBe(15);
    expect(config.globalCeiling).toBe(32);
  });

  it('clamps invalid and out-of-range values', () => {
    const config = resolvePrismaPoolConfig({
      DATABASE_CONNECTION_LIMIT: '9999',
      DATABASE_POOL_TIMEOUT_SECONDS: 'not-a-number',
      DATABASE_PROCESS_COUNT: '0',
    });
    expect(config.connectionLimit).toBe(50);
    expect(config.poolTimeoutSeconds).toBe(10);
    expect(config.processCount).toBe(1);
  });

  it('clamps the per-process limit so processes stay under the global ceiling', () => {
    const config = resolvePrismaPoolConfig({
      DATABASE_CONNECTION_LIMIT: '20',
      DATABASE_PROCESS_COUNT: '6',
      DATABASE_MAX_CONNECTIONS: '90',
    });
    expect(config.connectionLimit).toBe(15);
    expect(config.globalCeiling).toBe(90);
    expect(config.clampedByCeiling).toBe(true);
  });

  it('never clamps below one connection per process', () => {
    const config = resolvePrismaPoolConfig({
      DATABASE_CONNECTION_LIMIT: '20',
      DATABASE_PROCESS_COUNT: '10',
      DATABASE_MAX_CONNECTIONS: '5',
    });
    expect(config.connectionLimit).toBe(1);
    expect(config.globalCeiling).toBe(10);
  });
});

describe('buildPooledDatabaseUrl', () => {
  it('adds connection_limit and pool_timeout, preserving other params', () => {
    const config = resolvePrismaPoolConfig({
      DATABASE_CONNECTION_LIMIT: '7',
      DATABASE_POOL_TIMEOUT_SECONDS: '12',
    });
    const url = new URL(
      buildPooledDatabaseUrl(
        'postgresql://user:pass@localhost:5432/ecotask?schema=public&sslmode=require',
        config,
      ),
    );
    expect(url.searchParams.get('connection_limit')).toBe('7');
    expect(url.searchParams.get('pool_timeout')).toBe('12');
    expect(url.searchParams.get('schema')).toBe('public');
    expect(url.searchParams.get('sslmode')).toBe('require');
  });

  it('overrides pool params already present in DATABASE_URL', () => {
    const config = resolvePrismaPoolConfig({ DATABASE_CONNECTION_LIMIT: '3' });
    const url = new URL(
      buildPooledDatabaseUrl(
        'postgresql://user:pass@localhost:5432/ecotask?connection_limit=99&pool_timeout=99',
        config,
      ),
    );
    expect(url.searchParams.get('connection_limit')).toBe('3');
    expect(url.searchParams.get('pool_timeout')).toBe('10');
  });

  it('returns an unparseable URL unchanged instead of throwing', () => {
    const config = resolvePrismaPoolConfig({});
    expect(buildPooledDatabaseUrl('not a url', config)).toBe('not a url');
  });
});

describe('PoolSaturationMonitor', () => {
  beforeEach(() => mockWarn.mockClear());

  it('logs saturation (throttled) when in-flight operations exceed the limit', async () => {
    let now = 1_000;
    const monitor = new PoolSaturationMonitor(2, 30_000, () => now);
    let release!: () => void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });

    const ops = [1, 2, 3, 4].map((i) => monitor.track(`Op.${i}`, () => gate));
    expect(monitor.stats()).toMatchObject({
      inFlight: 4,
      maxInFlight: 4,
      saturatedOperations: 2,
      saturationEvents: 1,
    });
    expect(mockWarn).toHaveBeenCalledTimes(1);
    expect(mockWarn).toHaveBeenCalledWith(
      expect.stringContaining('pool saturated'),
      expect.objectContaining({ connectionLimit: 2, inFlight: 3 }),
    );

    release();
    await Promise.all(ops);
    expect(monitor.stats().inFlight).toBe(0);

    now += 31_000;
    let release2!: () => void;
    const gate2 = new Promise<void>((resolve) => {
      release2 = resolve;
    });
    const ops2 = [1, 2, 3].map((i) => monitor.track(`Op.${i}`, () => gate2));
    expect(monitor.stats().saturationEvents).toBe(2);
    release2();
    await Promise.all(ops2);
  });

  it('does not log when concurrency stays within the limit and propagates errors', async () => {
    const monitor = new PoolSaturationMonitor(5);
    await expect(
      monitor.track('Proof.findUnique', async () => {
        throw new Error('boom');
      }),
    ).rejects.toThrow('boom');
    expect(monitor.stats()).toMatchObject({ inFlight: 0, totalOperations: 1 });
    expect(mockWarn).not.toHaveBeenCalled();
  });
});

describe('simulated peak load (mock pool)', () => {
  it('keeps concurrent connections under the configured ceiling across processes', async () => {
    const config = resolvePrismaPoolConfig({
      DATABASE_CONNECTION_LIMIT: '20',
      DATABASE_PROCESS_COUNT: '6',
      DATABASE_MAX_CONNECTIONS: '90',
    });
    expect(config.globalCeiling).toBeLessThanOrEqual(90);

    let openConnections = 0;
    let maxOpenConnections = 0;
    let completed = 0;

    const runProcess = async () => {
      let inUse = 0;
      const waiters: Array<() => void> = [];
      const acquire = async () => {
        if (inUse >= config.connectionLimit) {
          await new Promise<void>((resolve) => waiters.push(resolve));
        }
        inUse += 1;
        openConnections += 1;
        maxOpenConnections = Math.max(maxOpenConnections, openConnections);
      };
      const release = () => {
        inUse -= 1;
        openConnections -= 1;
        waiters.shift()?.();
      };

      const jobs = Array.from({ length: 60 }, async () => {
        await acquire();
        try {
          await new Promise((resolve) => setTimeout(resolve, 1));
          completed += 1;
        } finally {
          release();
        }
      });
      await Promise.all(jobs);
    };

    await Promise.all(Array.from({ length: config.processCount }, runProcess));

    expect(completed).toBe(360);
    expect(maxOpenConnections).toBeLessThanOrEqual(config.globalCeiling);
    expect(maxOpenConnections).toBeLessThanOrEqual(90);
    expect(openConnections).toBe(0);
  });
});
