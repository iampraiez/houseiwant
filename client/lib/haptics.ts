/**
 * Lightweight tactile feedback helper (Web Vibration API where supported).
 * Fails silently on unsupported browsers so interactions stay smooth everywhere.
 */
function pulse(pattern: number | number[]) {
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    navigator.vibrate(pattern)
  }
}

export const haptic = {
  /** Subtle click / toggle detent */
  tap: () => pulse(7),
  /** Crisp step or selection confirmation */
  step: () => pulse(10),
  /** Warm double-tap success feedback */
  success: () => pulse([10, 35, 14]),
  /** Distinct gentle double-pulse for validation/error */
  error: () => pulse([18, 40, 18]),
}
