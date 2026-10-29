/**
 * Settings for how progress status is decided. Change the numbers here; every page,
 * explanation and report uses them.
 *
 * For each objective, statuses use only evidence dated inside the selected reporting period:
 *   1. Fewer than `minDataPoints` results              → Needs more data
 *   2. Most recent result at or past the target         → Goal met (if `showGoalMet`)
 *   3. Otherwise compare the average of the results to the expected value today, where
 *      "expected" is a straight line from the baseline (on the baseline date) to the target
 *      (on the target date). "Today" is kept inside the reporting period.
 *        average ÷ expected ≥ onTrackAt                  → On track
 *        average ÷ expected ≥ slightlyBelowAt            → Slightly below
 *        lower                                          → Critically below
 *      When a lower number is better (the target is below the baseline, e.g. fewer prompts),
 *      the comparison is flipped: expected ÷ average.
 */
export const STATUS_CONFIG = {
  /** At or above this share of expected progress is On track (0.9 = 90%). */
  onTrackAt: 0.9,
  /** At or above this share (and below onTrackAt) is Slightly below; under it is Critically below. */
  slightlyBelowAt: 0.7,
  /** Fewer results than this in the reporting period → Needs more data. */
  minDataPoints: 3,
  /** Show "Goal met" when the most recent result reaches the target. */
  showGoalMet: true,
  /**
   * A goal takes the status of its lowest objective. This list orders statuses from
   * lowest to highest.
   */
  rollupOrder: ["critically_below", "slightly_below", "needs_data", "on_track", "met"] as const,
};
