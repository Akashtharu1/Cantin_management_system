/**
 * @module redisService
 * @description Redis-backed token queue and slot-availability cache for the
 * BMSIT Canteen Pre-Order System.  Falls back to an in-memory counter when
 * Redis is unavailable so the application degrades gracefully.
 *
 * Uses the `ioredis` package for Redis communication.
 */

import Redis from 'ioredis';

// ── Constants ────────────────────────────────────────────────────────────

/** Redis key for the daily token counter. */
const TOKEN_COUNTER_KEY = 'canteen:token:counter';

/** Prefix for cached slot-availability entries. */
const SLOT_CACHE_PREFIX = 'canteen:slot:';

/** Default TTL for slot-availability cache entries (seconds). */
const SLOT_CACHE_TTL = 60;

/** Default starting token number after a daily reset. */
const INITIAL_TOKEN = 100;

// ── RedisService class ───────────────────────────────────────────────────

/**
 * Wraps an `ioredis` client with canteen-specific helpers.
 *
 * If Redis is unreachable the service silently falls back to an in-memory
 * counter so that token generation never blocks order creation.
 *
 * @example
 * ```ts
 * import { redisService } from './redisService.js';
 *
 * const token = await redisService.getNextToken(); // "C101"
 * ```
 */
export class RedisService {
  private client: Redis | null = null;
  private connected = false;

  /** In-memory fallback counter used when Redis is unavailable. */
  private fallbackCounter: number = INITIAL_TOKEN;

  /** In-memory fallback cache for slot availability. */
  private fallbackSlotCache: Map<string, { data: any; expiresAt: number }> =
    new Map();

  constructor(redisUrl?: string) {
    const url = redisUrl ?? process.env.REDIS_URL ?? 'redis://localhost:6379';

    try {
      this.client = new Redis(url, {
        maxRetriesPerRequest: 3,
        retryStrategy(times: number): number | null {
          if (times > 5) {
            console.warn(
              '[redisService] Max reconnection attempts reached — falling back to in-memory.',
            );
            return null; // stop retrying
          }
          return Math.min(times * 200, 2000);
        },
        lazyConnect: true,
      });

      this.client.on('connect', () => {
        this.connected = true;
        console.log('[redisService] Connected to Redis.');
      });

      this.client.on('error', (err: Error) => {
        this.connected = false;
        console.error('[redisService] Redis error:', err.message);
      });

      this.client.on('close', () => {
        this.connected = false;
        console.warn('[redisService] Redis connection closed.');
      });

      // Attempt to connect (non-blocking)
      this.client.connect().catch((err: Error) => {
        this.connected = false;
        console.warn(
          '[redisService] Unable to connect to Redis — using in-memory fallback.',
          err.message,
        );
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      console.warn(
        '[redisService] Failed to initialise Redis client — using in-memory fallback.',
        message,
      );
    }
  }

  // ── Public API ───────────────────────────────────────────────────────

  /**
   * Atomically increments the daily token counter and returns the next
   * token in `C{number}` format (e.g. `C101`, `C102`, …).
   *
   * Falls back to an in-memory counter when Redis is unavailable.
   */
  async getNextToken(): Promise<string> {
    if (this.connected && this.client) {
      try {
        const value = await this.client.incr(TOKEN_COUNTER_KEY);
        return `C${value}`;
      } catch (_err) {
        // fall through to in-memory
      }
    }

    this.fallbackCounter += 1;
    return `C${this.fallbackCounter}`;
  }

  /**
   * Resets the daily token counter back to {@link INITIAL_TOKEN}.
   * Intended to be called by a cron job at the start of each business day.
   */
  async resetDailyTokens(): Promise<void> {
    if (this.connected && this.client) {
      try {
        await this.client.set(TOKEN_COUNTER_KEY, INITIAL_TOKEN);
        console.log(
          `[redisService] Token counter reset to ${INITIAL_TOKEN}.`,
        );
        return;
      } catch {
        // fall through
      }
    }

    this.fallbackCounter = INITIAL_TOKEN;
    console.log(
      `[redisService] In-memory token counter reset to ${INITIAL_TOKEN}.`,
    );
  }

  /**
   * Caches slot-availability data with a 60-second TTL.
   *
   * @param slotId - The pickup slot ID.
   * @param data   - Arbitrary JSON-serialisable availability data.
   */
  async cacheSlotAvailability(slotId: string, data: any): Promise<void> {
    const key = `${SLOT_CACHE_PREFIX}${slotId}`;

    if (this.connected && this.client) {
      try {
        await this.client.setex(key, SLOT_CACHE_TTL, JSON.stringify(data));
        return;
      } catch {
        // fall through
      }
    }

    // In-memory fallback
    this.fallbackSlotCache.set(slotId, {
      data,
      expiresAt: Date.now() + SLOT_CACHE_TTL * 1000,
    });
  }

  /**
   * Retrieves cached slot-availability data, or `null` if the entry has
   * expired or was never cached.
   *
   * @param slotId - The pickup slot ID.
   */
  async getSlotAvailability(slotId: string): Promise<any | null> {
    const key = `${SLOT_CACHE_PREFIX}${slotId}`;

    if (this.connected && this.client) {
      try {
        const raw = await this.client.get(key);
        return raw ? JSON.parse(raw) : null;
      } catch {
        // fall through
      }
    }

    // In-memory fallback
    const cached = this.fallbackSlotCache.get(slotId);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.data;
    }
    this.fallbackSlotCache.delete(slotId);
    return null;
  }

  /**
   * Returns `true` when the Redis client has an active connection.
   */
  isConnected(): boolean {
    return this.connected;
  }
}

/** Singleton instance shared across the application. */
export const redisService = new RedisService();
