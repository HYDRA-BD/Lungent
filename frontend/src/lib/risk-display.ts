/**
 * How a model probability is shown to people. Every place that shows a result
 * uses this module, so one result never appears as two different numbers.
 */

// Policy boundaries from backend/artifacts/policy.json
const T_OUT = 0.0002369308211426204 // Low -> Moderate
const T_IN = 0.006264793051605955 // Moderate -> High
const HIGH_HALF = 2.5 * (0.014 - T_IN)

/** Where each level ends on the bar, in percent of its width. */
export const BAR_STOPS = { low: 20, moderate: 30 } as const

const clamp01 = (n: number) => (Number.isFinite(n) ? Math.min(1, Math.max(0, n)) : 0)

/** "about 140 in 10,000". The API rounds to 4 decimals, so this loses nothing. */
export function formatRisk(probability: number): string {
  const n = Math.round(clamp01(probability) * 10_000)
  return n < 1 ? 'fewer than 1 in 10,000' : `about ${n.toLocaleString('en-US')} in 10,000`
}

/** The same value as a percentage, for clinicians. */
export function formatProbability(probability: number): string {
  const pct = clamp01(probability) * 100
  return pct < 0.01 ? 'under 0.01%' : `${pct.toFixed(2)}%`
}

/**
 * Marker position on the bar (0-100). Most estimates are far below 1%, so the
 * scale is stretched to keep the three levels visible. A layout position only:
 * never print it as a number.
 */
export function barPosition(probability: number): number {
  const p = clamp01(probability)
  if (p <= 0) return 0
  if (p < T_OUT) return (p / T_OUT) * BAR_STOPS.low
  if (p < T_IN) {
    const t = (Math.log(p) - Math.log(T_OUT)) / (Math.log(T_IN) - Math.log(T_OUT))
    return BAR_STOPS.low + t * (BAR_STOPS.moderate - BAR_STOPS.low)
  }
  const x = p - T_IN
  return Math.min(99.9, BAR_STOPS.moderate + 70 * (x / (x + HIGH_HALF)))
}
