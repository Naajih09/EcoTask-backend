import { z } from 'zod';
import logger from '../utils/logger.js';
import { DEVELOPMENT_JWT_SECRET, isKnownJwtSecretPlaceholder } from './jwtSecret.js';

const baseEnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().default(3000),
  DATABASE_URL: z.string().url(),
  DATABASE_CONNECTION_LIMIT: z.coerce.number().int().min(1).max(50).default(5),
  DATABASE_POOL_TIMEOUT_SECONDS: z.coerce.number().int().min(1).max(60).default(10),
  DATABASE_PROCESS_COUNT: z.coerce.number().int().min(1).max(100).default(1),
  DATABASE_MAX_CONNECTIONS: z.coerce.number().int().min(1).max(10_000).optional(),
  REDIS_URL: z.string().url().default('redis://localhost:6379'),
  PROOF_VERIFICATION_QUEUE_COMPLETED_RETENTION_COUNT: z.coerce
    .number()
    .int()
    .nonnegative()
    .default(1000),
  PROOF_VERIFICATION_QUEUE_FAILED_RETENTION_SECONDS: z.coerce
    .number()
    .int()
    .positive()
    .default(604800),
  REWARD_PAYOUT_QUEUE_COMPLETED_RETENTION_COUNT: z.coerce
    .number()
    .int()
    .nonnegative()
    .default(1000),
  REWARD_PAYOUT_QUEUE_FAILED_RETENTION_SECONDS: z.coerce
    .number()
    .int()
    .positive()
    .default(604800),
  NOTIFICATION_DISPATCH_QUEUE_COMPLETED_RETENTION_COUNT: z.coerce
    .number()
    .int()
    .nonnegative()
    .default(1000),
  NOTIFICATION_DISPATCH_QUEUE_FAILED_RETENTION_SECONDS: z.coerce
    .number()
    .int()
    .positive()
    .default(604800),
  EXPIRY_SWEEP_INTERVAL_MS: z.coerce.number().int().positive().default(900000),
  JWT_SECRET: z
    .string({
      required_error:
        'JWT_SECRET is required and must be a fresh random secret in production',
    })
    .min(16, 'JWT_SECRET must be at least 16 characters'),
  JWT_EXPIRES_IN: z.string().default('7d'),
  STELLAR_NETWORK: z.enum(['testnet', 'public']).default('testnet'),
  STELLAR_ORACLE_SECRET_KEY: z.string().optional(),
  REWARD_ENGINE_CONTRACT_ID: z.string().optional(),
  WEB3_STORAGE_TOKEN: z.string().optional(),
  NOTIFICATION_WEBHOOK_TIMEOUT_MS: z.coerce.number().int().positive().default(5000),
  NOTIFICATION_EMAIL_FROM: z.string().default('EcoTask <no-reply@ecotask.network>'),
  NOTIFICATION_OUTBOX_MAX_ATTEMPTS: z.coerce.number().int().positive().default(3),
  NOTIFICATION_OUTBOX_BATCH_SIZE: z.coerce.number().int().positive().default(20),
  NOTIFICATION_OUTBOX_SWEEP_INTERVAL_MS: z.coerce
    .number()
    .int()
    .positive()
    .default(30000),
  PROOF_RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(3600000),
  PROOF_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(20),
  CLAIM_RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(3600000),
  CLAIM_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(50),
  VALIDATOR_ASSIGNMENT_COUNT: z.coerce.number().int().positive().default(3),
  VALIDATOR_QUORUM_REQUIRED: z.coerce.number().int().positive().default(2),
});

const envSchema = baseEnvSchema.superRefine((env, ctx) => {
  if (env.NODE_ENV === 'production' && isKnownJwtSecretPlaceholder(env.JWT_SECRET)) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['JWT_SECRET'],
      message:
        'JWT_SECRET matches a known development placeholder; set a fresh random secret',
    });
  }
});

export type EnvConfig = z.infer<typeof envSchema>;

let validatedEnv: EnvConfig | null = null;

export function parseEnv(env: NodeJS.ProcessEnv): EnvConfig {
  return envSchema.parse(env);
}

export function validateEnv(): EnvConfig {
  if (validatedEnv) return validatedEnv;

  const result = envSchema.safeParse(process.env);

  if (!result.success) {
    const errors = result.error.flatten().fieldErrors;
    const messages = Object.entries(errors)
      .map(([field, msgs]) => `  ${field}: ${msgs?.join(', ')}`)
      .join('\n');

    logger.error(`Environment validation failed:\n${messages}`);

    if (process.env.NODE_ENV === 'production') {
      process.exit(1);
    }

    logger.warn('Using fallback defaults for missing env vars (development mode)');
    validatedEnv = parseEnv({
      ...process.env,
      DATABASE_URL:
        process.env.DATABASE_URL || 'postgresql://ecotask:ecotask@localhost:5432/ecotask',
      JWT_SECRET: process.env.JWT_SECRET || DEVELOPMENT_JWT_SECRET,
    });
    return validatedEnv;
  }

  validatedEnv = result.data;
  logger.info('Environment configuration validated successfully');
  return validatedEnv;
}
