import { DEMO_CASES } from '@/lib/data/clinician-demo-cases'
import type { CaseAnswers, CaseSnapshot } from './types'

const EXTRA: Record<string, Pick<CaseAnswers, 'smoking' | 'yearsSinceQuit' | 'symptoms' | 'medicines' | 'conditions'>> = {
  'DEMO-A': { smoking: 'current', yearsSinceQuit: null, symptoms: ['cough'], medicines: ['Theophylline 200 mg', 'Salbutamol inhaler'], conditions: ['COPD'] },
  'DEMO-B': { smoking: 'current', yearsSinceQuit: null, symptoms: [], medicines: ['Warfarin 5 mg', 'Citalopram 20 mg'], conditions: [] },
  'DEMO-C': { smoking: 'never', yearsSinceQuit: null, symptoms: [], medicines: [], conditions: [] },
}

/** Invented patients with saved, unedited model output. They let a reviewer try the screen without real health data. */
export const PRACTICE_SNAPSHOTS: CaseSnapshot[] = DEMO_CASES.map((c) => ({
  answers: {
    age: c.age,
    sex: c.sex === 'Male' ? 'male' : 'female',
    bmi: Number(c.input.bmi),
    packYears: Number(c.input.pack_years),
    ...EXTRA[c.id],
  },
  result: {
    tier: c.tier,
    probability: c.probability,
    interval: null,
    uncertain: false,
    recommendation: '',
    factors: c.factors.map((f) => ({ label: f.name, value: f.value, effect: f.effect > 0 ? 'raises' : f.effect < 0 ? 'lowers' : 'none' })),
    cutoffs: null,
    source: 'Saved model output, 27 December 2026',
  },
}))
