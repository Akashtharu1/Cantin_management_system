/**
 * @module menuScheduler
 * @description Time-restricted menu utilities for the BMSIT Canteen Pre-Order
 * System.  Determines which {@link MealWindow} is active for a given time and
 * whether a specific {@link MenuItem} should be visible / orderable.
 */

import type { MealWindow, MenuItem } from '../../types/index.js';

// ── Time-window boundaries (24-hour format) ──────────────────────────────

interface TimeRange {
  startHour: number;
  startMinute: number;
  endHour: number;
  endMinute: number;
}

const MEAL_WINDOWS: Record<Exclude<MealWindow, 'ALL_DAY'>, TimeRange> = {
  BREAKFAST: { startHour: 7, startMinute: 0, endHour: 10, endMinute: 30 },
  LUNCH: { startHour: 11, startMinute: 30, endHour: 14, endMinute: 30 },
  EVENING: { startHour: 15, startMinute: 0, endHour: 18, endMinute: 0 },
};

/**
 * Converts a Date's hours and minutes into a comparable integer
 * (minutes since midnight).
 */
const toMinutes = (hour: number, minute: number): number => hour * 60 + minute;

/**
 * Returns the {@link MealWindow} that is active at the given `date`.
 *
 * | Window      | Time range       |
 * |-------------|------------------|
 * | BREAKFAST   | 07 : 00 – 10 : 30 |
 * | LUNCH       | 11 : 30 – 14 : 30 |
 * | EVENING     | 15 : 00 – 18 : 00 |
 * | ALL_DAY     | everything else  |
 *
 * @param date - The point in time to evaluate.
 * @returns The matching `MealWindow` value.
 *
 * @example
 * ```ts
 * getMealWindowForTime(new Date('2026-11-19T08:15:00')); // 'BREAKFAST'
 * getMealWindowForTime(new Date('2026-11-19T22:00:00')); // 'ALL_DAY'
 * ```
 */
export const getMealWindowForTime = (date: Date): MealWindow => {
  const current = toMinutes(date.getHours(), date.getMinutes());

  for (const [window, range] of Object.entries(MEAL_WINDOWS) as [
    Exclude<MealWindow, 'ALL_DAY'>,
    TimeRange,
  ][]) {
    const start = toMinutes(range.startHour, range.startMinute);
    const end = toMinutes(range.endHour, range.endMinute);

    if (current >= start && current <= end) {
      return window;
    }
  }

  return 'ALL_DAY';
};

/**
 * Checks whether a {@link MenuItem} should be shown / orderable right now
 * based on its `mealWindow` property.
 *
 * - Items with `mealWindow === 'ALL_DAY'` or `mealWindow === undefined` are
 *   **always** available.
 * - All other items are available only when the current meal window matches.
 *
 * @param item - The menu item to evaluate.
 * @returns `true` if the item is available during the current meal window.
 *
 * @example
 * ```ts
 * const dosa: MenuItem = { ..., mealWindow: 'BREAKFAST' };
 * isItemAvailableNow(dosa); // true only between 07:00 and 10:30
 * ```
 */
export const isItemAvailableNow = (item: MenuItem): boolean => {
  // No window restriction → always available
  if (!item.mealWindow || item.mealWindow === 'ALL_DAY') {
    return true;
  }

  const currentWindow = getMealWindowForTime(new Date());
  return item.mealWindow === currentWindow;
};
