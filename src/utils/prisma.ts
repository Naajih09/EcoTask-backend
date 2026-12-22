import { PrismaClient } from '@prisma/client';
import logger from './logger.js';
import {
  buildPooledDatabaseUrl,
  PoolSaturationMonitor,
  resolvePrismaPoolConfig,
  type PrismaPoolConfig,
  type PrismaPoolStats,
} from './prismaPool.js';

export const prismaPoolConfig: PrismaPoolConfig = resolvePrismaPoolConfig();

const poolMonitor = new PoolSaturationMonitor(prismaPoolConfig.connectionLimit);

export function getPrismaPoolStats(): PrismaPoolStats {
  return poolMonitor.stats();
}

function createPrismaClient(): PrismaClient {
  const databaseUrl = process.env.DATABASE_URL;
  const client = new PrismaClient(
    databaseUrl
      ? {
          datasources: {
            db: { url: buildPooledDatabaseUrl(databaseUrl, prismaPoolConfig) },
          },
        }
      : undefined,
  );

  client.$use(async (params, next) => {
    const operation = params.model ? `${params.model}.${params.action}` : params.action;
    return poolMonitor.track(operation, () => next(params));
  });

  logger.info('Prisma connection pool configured', {
    connectionLimit: prismaPoolConfig.connectionLimit,
    poolTimeoutSeconds: prismaPoolConfig.poolTimeoutSeconds,
    processCount: prismaPoolConfig.processCount,
    maxConnections: prismaPoolConfig.maxConnections,
    globalCeiling: prismaPoolConfig.globalCeiling,
    clampedByCeiling: prismaPoolConfig.clampedByCeiling,
  });

  return client;
}

const globalForPrisma = globalThis as typeof globalThis & {
  __ecotaskPrisma?: PrismaClient;
};

const prisma = globalForPrisma.__ecotaskPrisma ?? createPrismaClient();
globalForPrisma.__ecotaskPrisma = prisma;

export default prisma;
