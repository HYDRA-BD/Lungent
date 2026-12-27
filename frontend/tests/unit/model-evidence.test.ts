import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { DEMO_CASES } from '@/lib/data/clinician-demo-cases'
import { EXTERNAL_TEST, INTERNAL_TEST } from '@/lib/data/model-evidence'
import { BAR_STOPS, barPosition, formatProbability, formatRisk } from '@/lib/risk-display'

const artifact = (name: string) => JSON.parse(readFileSync(path.resolve(process.cwd(), '../backend/artifacts', name), 'utf8'))

describe('published figures match the results file', () => {
  const block = artifact('meta_metrics.json').blocks.find((b: { name: string }) => b.name === 'internal_test')

  it('matches the held-out cohort', () => {
    expect([INTERNAL_TEST.n, INTERNAL_TEST.cases]).toEqual([block.n, block.n_pos])
    expect(INTERNAL_TEST.rocAuc).toBeCloseTo(block.discrimination.meta.roc_auc, 3)
  })

  it.each([[0, 'rule_out_with_uncertainty_guard'], [1, 'rule_in']] as const)('matches gate %i', (i, key) => {
    const gate = INTERNAL_TEST.gates[i]
    expect(gate.casesFound).toBe(block[key].tp)
    expect(gate.flagged).toBeCloseTo(block[key].flag_rate, 2)
    expect(gate.sensitivity).toBeCloseTo(block[key].sensitivity.value, 2)
    expect(gate.sensitivityCi[0]).toBeCloseTo(block[key].sensitivity.lo, 2)
    expect(gate.sensitivityCi[1]).toBeCloseTo(block[key].sensitivity.hi, 2)
    expect(gate.specificity).toBeCloseTo(block[key].specificity.value, 2)
  })

  it('keeps the external count and rate consistent', () => {
    expect(EXTERNAL_TEST.casesFound / EXTERNAL_TEST.cases).toBeCloseTo(EXTERNAL_TEST.sensitivity, 3)
  })
})

describe('risk display', () => {
  it('states the estimate as a count and a probability that agree', () => {
    expect(formatRisk(0.014)).toBe('about 140 in 10,000')
    expect(formatProbability(0.014)).toBe('1.40%')
    expect(formatRisk(0)).toBe('fewer than 1 in 10,000')
    expect(formatRisk(Number.NaN)).toBe('fewer than 1 in 10,000')
  })

  it('puts the bar in the right level and never moves backwards', () => {
    const { t_out, t_in } = artifact('meta_metrics.json').policy
    expect(barPosition(t_out * 0.99)).toBeLessThan(BAR_STOPS.low)
    expect(barPosition(t_out)).toBeCloseTo(BAR_STOPS.low)
    expect(barPosition(t_in)).toBeCloseTo(BAR_STOPS.moderate)
    const points = Array.from({ length: 200 }, (_, i) => barPosition(i / 199))
    expect(points.every((p, i) => i === 0 || p >= points[i - 1])).toBe(true)
  })
})

it('clinician demo tiers follow the policy thresholds', () => {
  const { t_out, t_in } = artifact('meta_metrics.json').policy
  for (const c of DEMO_CASES) {
    expect(c.tier).toBe(c.probability >= t_in ? 'REFER' : c.probability < t_out ? 'RULE-OUT' : 'REVIEW')
  }
})
