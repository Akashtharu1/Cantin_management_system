/**
 * @module notificationService
 * @description Web-Push notification service for the BMSIT Canteen Pre-Order
 * System.  Manages per-user push subscriptions in the database (via Prisma)
 * and dispatches notifications via the `web-push` library using VAPID authentication.
 */

import webPush from 'web-push';
import type { PushSubscription } from '../../types/index.js';
import { prisma } from '../db.js';

// ── VAPID configuration ──────────────────────────────────────────────────

/**
 * Generates default VAPID keys if none are provided through environment
 * variables.  In production the keys **must** be set via env vars so they
 * remain stable across restarts.
 */
const getVapidKeys = (): { publicKey: string; privateKey: string } => {
  const publicKey = process.env.VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;

  if (publicKey && privateKey) {
    return { publicKey, privateKey };
  }

  console.warn(
    '[notificationService] VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY not set — generating ephemeral keys. ' +
      'Push subscriptions will break across server restarts.',
  );

  const generated = webPush.generateVAPIDKeys();
  return { publicKey: generated.publicKey, privateKey: generated.privateKey };
};

const vapidKeys = getVapidKeys();

webPush.setVapidDetails(
  'mailto:canteen.admin@bmsit.in',
  vapidKeys.publicKey,
  vapidKeys.privateKey,
);

// ── NotificationService class ────────────────────────────────────────────

export class NotificationService {
  /**
   * Stores (or replaces) the push subscription for the given user in the database.
   * Alias used by notification routes.
   */
  async subscribe(userId: string, subscription: PushSubscription): Promise<void> {
    return this.addSubscription(userId, subscription);
  }

  /**
   * Removes the push subscription for the given user.
   * Alias used by notification routes.
   */
  async unsubscribe(userId: string): Promise<void> {
    return this.removeSubscription(userId);
  }

  /**
   * Stores (or replaces) the push subscription for the given user in the database.
   */
  async addSubscription(userId: string, subscription: PushSubscription): Promise<void> {
    try {
      await prisma.pushSubscription.upsert({
        where: { userId },
        create: {
          userId,
          endpoint: subscription.endpoint,
          p256dh: subscription.keys.p256dh,
          auth: subscription.keys.auth,
        },
        update: {
          endpoint: subscription.endpoint,
          p256dh: subscription.keys.p256dh,
          auth: subscription.keys.auth,
        },
      });
      console.log(`[notificationService] Subscription saved for user ${userId}`);
    } catch (err) {
      console.error(`[notificationService] Failed to save subscription for user ${userId}:`, err);
    }
  }

  /**
   * Removes the push subscription for the given user from the database.
   */
  async removeSubscription(userId: string): Promise<void> {
    try {
      await prisma.pushSubscription.deleteMany({ where: { userId } });
      console.log(`[notificationService] Subscription removed for user ${userId}`);
    } catch (err) {
      console.error(`[notificationService] Failed to remove subscription for user ${userId}:`, err);
    }
  }

  /**
   * Sends a web-push notification to the specified user.
   * This is the method called by order routes.
   *
   * @param userId - Target user ID.
   * @param payload - Object containing title, body, and optional data.
   */
  async sendToUser(userId: string, payload: { title: string; body: string; data?: any }): Promise<void> {
    return this.sendNotification(userId, payload.title, payload.body, payload.data);
  }

  /**
   * Sends a web-push notification to the specified user.
   *
   * @param userId - Target user ID.
   * @param title  - Notification title.
   * @param body   - Notification body text.
   * @param data   - Optional arbitrary JSON payload forwarded to the service worker.
   */
  async sendNotification(
    userId: string,
    title: string,
    body: string,
    data?: any,
  ): Promise<void> {
    let subscription: { endpoint: string; p256dh: string; auth: string } | null = null;

    try {
      subscription = await prisma.pushSubscription.findUnique({ where: { userId } });
    } catch (err) {
      console.warn(`[notificationService] Could not fetch subscription for user ${userId}:`, err);
      return;
    }

    if (!subscription) {
      console.log(
        `[notificationService] No subscription for user ${userId} — skipping.`,
      );
      return;
    }

    const pushPayload = JSON.stringify({ title, body, data });

    try {
      await webPush.sendNotification(
        {
          endpoint: subscription.endpoint,
          keys: {
            p256dh: subscription.p256dh,
            auth: subscription.auth,
          },
        },
        pushPayload,
      );
      console.log(
        `[notificationService] Notification sent to user ${userId}: "${title}"`,
      );
    } catch (err: any) {
      // 410 Gone or 404 means the subscription is no longer valid
      if (err.statusCode === 410 || err.statusCode === 404) {
        console.warn(
          `[notificationService] Subscription expired for user ${userId} — removing.`,
        );
        await this.removeSubscription(userId);
      } else {
        console.error(
          `[notificationService] Failed to send notification to user ${userId}:`,
          err,
        );
      }
    }
  }
}

/** Singleton instance shared across the application. */
export const notificationService = new NotificationService();
