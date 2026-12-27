import { describe, expect, it } from 'vitest'
import { checkMedicines, needsAcknowledgement, smokingChanges, splitMedicines } from '@/modules/case-review/medication-check'
import { MAOI_NAMES, NO_ROUTINE_ACTION, STOP_SMOKING_RULES } from '@/modules/case-review/medication-rules'

const check = (medicines: string[], more: Partial<Parameters<typeof checkMedicines>[0]> = {}) =>
  checkMedicines({ medicines, smokingChanges: true, bupropionPlanned: false, bupropionConcerns: [], ...more })

describe('medicines to check when a person stops smoking', () => {
  const everyName = STOP_SMOKING_RULES.flatMap((r) => [r.name, ...(r.also ?? [])].map((n) => [n, r] as const))

  it.each(everyName)('flags %s', (name, rule) => {
    expect(check([`${name.toUpperCase()} 10 mg`])).toEqual([{ medicine: `${name.toUpperCase()} 10 mg`, level: rule.level, why: rule.why, source: 'sps' }])
  })

  it.each(NO_ROUTINE_ACTION)('does not raise a false alarm for %s', (name) => {
    const findings = check([name])
    expect(findings.map((f) => f.level)).toEqual(['no-routine-action'])
    expect(needsAcknowledgement(findings)).toBe(false)
  })

  it('lists every medicine once across the table', () => {
    const all = [...everyName.map(([n]) => n), ...NO_ROUTINE_ACTION, ...MAOI_NAMES]
    expect(new Set(all).size).toBe(all.length)
  })

  it('says "not checked" for a medicine it does not know, never "safe"', () => {
    const [finding] = check(['Salbutamol inhaler'])
    expect(finding.level).toBe('not-checked')
    expect(finding.why).not.toMatch(/safe/i)
  })

  it('matches whole words only', () => {
    expect(check(['xwarfarinx'])[0].level).toBe('not-checked')
  })

  it('checks each medicine in a combined entry', () => {
    expect(check(['clozapine/warfarin']).map((f) => f.level)).toEqual(['urgent', 'review'])
  })

  it('does not apply smoking rules to someone whose smoking is not changing', () => {
    expect(check(['clozapine'], { smokingChanges: false }).map((f) => f.level)).toEqual(['not-checked'])
  })

  it('treats a person who stopped in the past year as changing', () => {
    expect(smokingChanges({ smoking: 'current', yearsSinceQuit: null })).toBe(true)
    expect(smokingChanges({ smoking: 'former', yearsSinceQuit: 0.5 })).toBe(true)
    expect(smokingChanges({ smoking: 'former', yearsSinceQuit: 1 })).toBe(false)
    expect(smokingChanges({ smoking: 'never', yearsSinceQuit: null })).toBe(false)
  })

  it('puts the most serious finding first', () => {
    expect(check(['citalopram', 'aspirin', 'warfarin', 'clozapine']).map((f) => f.level)).toEqual(['urgent', 'review', 'not-checked', 'no-routine-action'])
  })

  it('never states a dose', () => {
    for (const rule of STOP_SMOKING_RULES) expect(rule.why).not.toMatch(/\d|%|reduce the dose|increase the dose/i)
  })
})

describe('bupropion', () => {
  it.each(['seizure', 'eatingDisorder', 'withdrawal'] as const)('must be avoided with %s', (concern) => {
    expect(check([], { bupropionPlanned: true, bupropionConcerns: [concern] })[0]).toMatchObject({ level: 'avoid', source: 'fda' })
  })

  it.each(MAOI_NAMES)('must be avoided with %s', (name) => {
    expect(check([name], { bupropionPlanned: true })[0].level).toBe('avoid')
    expect(check([name, 'Zyban'])[0].level).toBe('avoid')
  })

  it('still asks for a review when no concern was entered', () => {
    expect(check([], { bupropionPlanned: true }).map((f) => f.level)).toEqual(['review'])
  })

  it('warns about an MAOI even before bupropion is chosen', () => {
    expect(check(['phenelzine'])[0].why).toMatch(/bupropion must not be started/i)
  })

  it('is not mentioned when it is not relevant', () => {
    expect(check([])).toEqual([])
  })
})

describe('splitting typed medicines', () => {
  it('separates, trims and removes repeats', () => {
    expect(splitMedicines(' Warfarin 5 mg, theophylline;\nwarfarin 5 mg and aspirin ')).toEqual(['Warfarin 5 mg', 'theophylline', 'aspirin'])
    expect(splitMedicines('  ')).toEqual([])
  })
})
