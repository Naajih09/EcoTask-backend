import logger from './logger.js';

export const DEFAULT_CONNECTION_LIMIT = 5;
export const MAX_CONNECTION_LIMIT = 50;
export const DEFAULT_POOL_TIMEOUT_SECONDS = 10;
export const MAX_POOL_TIMEOUT_SECONDS = 60;
export const DEFAULT_PROCESS_COUNT = 1;
export const MAX_PROCESS_COUNT = 100;

export interface PrismaPoolConfig {
  connectionLimit: number;
  poolTimeoutSeconds: number;
  processCount: number;
  maxConnections: number | null;
  globalCeiling: number;
  clampedByCeiling: boolean;
}

export interface PrismaPoolStats {
  connectionLimit: number;
  inFlight: number;
  maxInFlight: number;
  totalOperations: number;
  saturationEvents: number;
  saturatedOperations: number;
}

type EnvLike = Record<string, string | undefined>;

function parseBoundedInt(
  raw: string | undefined,
  fallback: number,
  min: number,
  max: number,
): number {
  if (raw === undefined || raw.trim() === '') return fallback;
  const parsed = Number(raw);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(max, Math.max(min, Math.floor(parsed)));
}

export function resolvePrismaPoolConfig(env: EnvLike = process.env): PrismaPoolConfig {
  const requestedLimit = parseBoundedInt(
    env.DATABASE_CONNECTION_LIMIT,
    DEFAULT_CONNECTION_LIMIT,
    1,
    MAX_CONNECTION_LIMIT,
  );
  const poolTimeoutSeconds = parseBoundedInt(
    env.DATABASE_POOL_TIMEOUT_SECONDS,
    DEFAULT_POOL_TIMEOUT_SECONDS,
    1,
    MAX_POOL_TIMEOUT_SECONDS,
  );
  const processCount = parseBoundedInt(
    env.DATABASE_PROCESS_COUNT,
    DEFAULT_PROCESS_COUNT,
    1,
    MAX_PROCESS_COUNT,
  );
  const maxConnections =
    env.DATABASE_MAX_CONNECTIONS === undefined ||
    env.DATABASE_MAX_CONNECTIONS.trim() === ''
      ? null
      : parseBoundedInt(env.DATABASE_MAX_CONNECTIONS, 0, 1, 10_000);

  let connectionLimit = requestedLimit;
  if (maxConnections !== null) {
    const perProcessCeiling = Math.max(1, Math.floor(maxConnections / processCount));
    connectionLimit = Math.min(requestedLimit, perProcessCeiling);
  }

  return {
    connectionLimit,
    poolTimeoutSeconds,
    processCount,
    maxConnections,
    globalCeiling: connectionLimit * processCount,
    clampedByCeiling: connectionLimit < requestedLimit,
  };
}

export function buildPooledDatabaseUrl(
  databaseUrl: string,
  config: PrismaPoolConfig,
): string {
  let url: URL;
  try {
    url = new URL(databaseUrl);
  } catch {
    return databaseUrl;
  }
  url.searchParams.set('connection_limit', String(config.connectionLimit));
  url.searchParams.set('pool_timeout', String(config.poolTimeoutSeconds));
  return url.toString();
}

export class PoolSaturationMonitor {
  private inFlight = 0;
  private maxInFlight = 0;
  private totalOperations = 0;
  private saturationEvents = 0;
  private saturatedOperations = 0;
  private lastSaturationLogAt = Number.NEGATIVE_INFINITY;

  constructor(
    private readonly connectionLimit: number,
    private readonly logThrottleMs = 30_000,
    private readonly now: () => number = Date.now,
  ) {}

  async track<T>(operation: string, run: () => Promise<T>): Promise<T> {
    this.totalOperations += 1;
    this.inFlight += 1;
    this.maxInFlight = Math.max(this.maxInFlight, this.inFlight);

    if (this.inFlight > this.connectionLimit) {
      this.saturatedOperations += 1;
      this.logSaturation(operation);
    }

    try {
      return await run();
    } finally {
      this.inFlight -= 1;
    }
  }

  private logSaturation(operation: string): void {
    const now = this.now();
    if (now - this.lastSaturationLogAt < this.logThrottleMs) return;
    this.lastSaturationLogAt = now;
    this.saturationEvents += 1;
    logger.warn(
      'Prisma connection pool saturated; operations are waiting for a connection',
      {
        operation,
        inFlight: this.inFlight,
        connectionLimit: this.connectionLimit,
        saturatedOperations: this.saturatedOperations,
      },
    );
  }

  stats(): PrismaPoolStats {
    return {
      connectionLimit: this.connectionLimit,
      inFlight: this.inFlight,
      maxInFlight: this.maxInFlight,
      totalOperations: this.totalOperations,
      saturationEvents: this.saturationEvents,
      saturatedOperations: this.saturatedOperations,
    };
  }
}
