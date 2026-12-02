/**
 * @module db
 * @description Prisma Client Singleton for the BMSIT Canteen Pre-Order System.
 * Ensures a single PrismaClient instance is reused across the application,
 * with connection logging and graceful disconnect on process exit.
 */

import { PrismaClient } from '@prisma/client';

/**
 * Global augmentation to persist the Prisma instance across hot-reloads
 * in development (e.g. when using tsx --watch).
 */
declare global {
  // eslint-disable-next-line no-var
  var __prismaClient: PrismaClient | undefined;
}

/**
 * Singleton Prisma Client instance with query and error logging enabled.
 *
 * @example
 * ```ts
 * import { prisma } from './db.js';
 * const users = await prisma.user.findMany();
 * ```
 */
export const prisma: PrismaClient =
  globalThis.__prismaClient ??
  new PrismaClient({
    log: [
      { emit: 'stdout', level: 'query' },
      { emit: 'stdout', level: 'info' },
      { emit: 'stdout', level: 'warn' },
      { emit: 'stdout', level: 'error' },
    ],
  });

if (process.env.NODE_ENV !== 'production') {
  globalThis.__prismaClient = prisma;
}

/**
 * Graceful disconnect handlers — ensures the database connection pool is
 * released when the Node process is shutting down.
 */
const gracefulDisconnect = async (): Promise<void> => {
  console.log('[db] Disconnecting Prisma Client...');
  await prisma.$disconnect();
  console.log('[db] Prisma Client disconnected.');
};

process.on('beforeExit', gracefulDisconnect);
process.on('SIGINT', async () => {
  await gracefulDisconnect();
  process.exit(0);
});
process.on('SIGTERM', async () => {
  await gracefulDisconnect();
  process.exit(0);
});
