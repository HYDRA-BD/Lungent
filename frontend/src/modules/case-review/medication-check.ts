import {
  BUPROPION_CONCERNS, BUPROPION_NAMES, MAOI_NAMES, NO_ROUTINE_ACTION, STOP_SMOKING_RULES,
  type BupropionConcern, type Level,
} from './medication-rules'

/** `not-checked` is never shown as safe: the table simply does not cover the medicine. */
export type FindingLevel = Level | 'avoid' | 'no-routine-action' | 'not-checked'

export interface Finding {
  medicine: string
  level: FindingLevel
  why: string
  source: 'sps' | 'fda' | null
}

export interface MedicationCheckInput {
  medicines: string[]
  /** Smokes now or stopped recently, so medicine levels may still shift. */
  smokingChanges: boolean
  /** Bupropion is being considered to help the person stop. */
  bupropionPlanned: boolean
  bupropionConcerns: BupropionConcern[]
}

const ORDER: FindingLevel[] = ['avoid', 'urgent', 'specialist', 'review', 'not-checked', 'no-routine-action']
export const NEEDS_ACKNOWLEDGEMENT: readonly FindingLevel[] = ['avoid', 'urgent', 'specialist', 'review']

const tidy = (s: string) => ` ${s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9-]+/g, ' ').trim()} `
/** Whole-word match, so "theophylline 200 mg" is found but "northeophylline" is not. */
const names = (text: string, list: string[]) => list.some((n) => tidy(text).includes(tidy(n)))

export const smokingChanges = (a: { smoking: string; yearsSinceQuit: number | null }) =>
  a.smoking === 'current' || (a.smoking === 'former' && a.yearsSinceQuit !== null && a.yearsSinceQuit < 1)

/** Splits what a person typed into one entry per medicine. */
export function splitMedicines(text: string): string[] {
  const seen = new Set<string>()
  return text
    .split(/[,;\n+]| and /i)
    .map((s) => s.trim().slice(0, 80))
    .filter((s) => s && !seen.has(s.toLowerCase()) && seen.add(s.toLowerCase()))
    .slice(0, 30)
}

export function checkMedicines(input: MedicationCheckInput): Finding[] {
  const findings: Finding[] = []

  for (const medicine of input.medicines) {
    if (names(medicine, BUPROPION_NAMES) || names(medicine, MAOI_NAMES)) continue
    const rules = input.smokingChanges ? STOP_SMOKING_RULES.filter((r) => names(medicine, [r.name, ...(r.also ?? [])])) : []
    for (const rule of rules) findings.push({ medicine, level: rule.level, why: rule.why, source: 'sps' })
    if (rules.length) continue
    if (input.smokingChanges && names(medicine, NO_ROUTINE_ACTION)) {
      findings.push({ medicine, level: 'no-routine-action', why: 'The source says a change in smoking needs no routine action for most people.', source: 'sps' })
    } else {
      findings.push({
        medicine,
        level: 'not-checked',
        why: input.smokingChanges ? 'Not in this table. Check a full interaction source.' : 'This check covers people who smoke now or stopped in the past year, so nothing was checked.',
        source: null,
      })
    }
  }

  const maoi = input.medicines.find((m) => names(m, MAOI_NAMES))
  const takesBupropion = input.medicines.find((m) => names(m, BUPROPION_NAMES))
  if (input.bupropionPlanned || takesBupropion) {
    const label = takesBupropion ?? 'Bupropion (planned)'
    const reasons = input.bupropionConcerns.map((c) => BUPROPION_CONCERNS[c].toLowerCase())
    if (reasons.length) findings.push({ medicine: label, level: 'avoid', why: `The label says not to use it with: ${reasons.join('; ')}.`, source: 'fda' })
    if (maoi) findings.push({ medicine: label, level: 'avoid', why: `The label says not to use it with, or start it alongside, ${maoi}. Psychiatric MAOIs also need a 14-day gap.`, source: 'fda' })
    if (!reasons.length && !maoi) {
      findings.push({ medicine: label, level: 'review', why: 'No reason to avoid it was entered. Confirm seizure history, eating disorders, sudden alcohol or sedative withdrawal, and MAOI use in the past 14 days.', source: 'fda' })
    }
  }
  if (maoi && !input.bupropionPlanned && !takesBupropion) {
    findings.push({ medicine: maoi, level: 'not-checked', why: 'Not in the stop-smoking table. Bupropion must not be started with it.', source: 'fda' })
  }

  return findings.sort((a, b) => ORDER.indexOf(a.level) - ORDER.indexOf(b.level))
}

export const needsAcknowledgement = (findings: Finding[]) => findings.some((f) => NEEDS_ACKNOWLEDGEMENT.includes(f.level))
