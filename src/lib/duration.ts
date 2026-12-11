/** The only duration choices offered in the planner. */
export const DURATION_PRESETS = [5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 60, 75, 90, 105, 120] as const;
export const MIN_DURATION_MINUTES = 5;
export const MAX_DURATION_MINUTES = 120;

export function isValidDurationMinutes(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value)
    && value >= MIN_DURATION_MINUTES && value <= MAX_DURATION_MINUTES;
}
