/**
 * Planner nutrition thresholds and calorie goal status (FR-09).
 */

export const CALORIE_THRESHOLDS = {
  UNDER: 0.9, // Below 90% of goal
  OVER: 1.1,  // Above 110% of goal
} as const;

export type DayCalorieStatus = "under" | "near" | "over" | "no_goal";

export function getCalorieStatus(calories: number, goal: number | null): DayCalorieStatus {
  if (!goal || goal <= 0) return "no_goal";
  if (calories < goal * CALORIE_THRESHOLDS.UNDER) return "under";
  if (calories > goal * CALORIE_THRESHOLDS.OVER) return "over";
  return "near";
}
