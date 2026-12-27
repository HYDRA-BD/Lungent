/**
 * Synthetic patients for the clinician demo. Nobody here is real.
 * Tier, probability and factors are unedited output of POST /api/analyze/public,
 * captured on 2026-12-27 from backend/ at commit 24f564d. If the backend changes,
 * capture them again from `input`; never adjust them by hand.
 */
export type DemoTier = 'REFER' | 'REVIEW' | 'RULE-OUT'

export interface DemoCase {
  id: string
  name: string
  age: number
  sex: 'Male' | 'Female'
  input: Record<string, string | number | boolean>
  probability: number
  tier: DemoTier
  factors: { name: string; value: string; effect: number }[]
}

export const DEMO_CASES: DemoCase[] = [
  {
    id: 'DEMO-A', name: 'Patient A', age: 64, sex: 'Male',
    input: { age: 64, sex: 1, bmi: 23.5, pack_years: 38, packs_per_day: 1, years_smoked: 38, copd: true, chronic_bronchitis: true, state: 'Ohio' },
    probability: 0.0813, tier: 'REFER',
    factors: [
      { name: 'Smoking history', value: '38 pack-years', effect: 0.77 },
      { name: 'Age', value: '64 years', effect: 0.448 },
      { name: 'Respiratory disease', value: 'Present', effect: 0.118 },
      { name: '5-year air quality index', value: '45.1', effect: 0.023 },
      { name: 'Body mass index', value: '23.5', effect: -0.007 },
    ],
  },
  {
    id: 'DEMO-B', name: 'Patient B', age: 58, sex: 'Female',
    input: { age: 58, sex: 2, bmi: 22.4, pack_years: 12, packs_per_day: 0.6, years_smoked: 20, state: 'West Virginia' },
    probability: 0.0047, tier: 'REVIEW',
    factors: [
      { name: 'Smoking history', value: '12 pack-years', effect: 0.37 },
      { name: 'Age', value: '58 years', effect: 0.274 },
      { name: '5-year fine particles (PM2.5)', value: '6.3 µg/m³', effect: -0.022 },
      { name: 'Body mass index', value: '22.4', effect: -0.007 },
      { name: '5-year air quality index', value: '41.2', effect: -0.006 },
    ],
  },
  {
    id: 'DEMO-C', name: 'Patient C', age: 32, sex: 'Female',
    input: { age: 32, sex: 2, bmi: 22.8, pack_years: 0, state: 'California' },
    probability: 0.0001, tier: 'RULE-OUT',
    factors: [
      { name: 'Age', value: '32 years', effect: -0.792 },
      { name: 'Smoking history', value: '0 pack-years', effect: -0.118 },
      { name: '5-year air quality index', value: '53.2', effect: 0.082 },
      { name: '5-year fine particles (PM2.5)', value: '10.4 µg/m³', effect: 0.019 },
      { name: 'Body mass index', value: '22.8', effect: -0.007 },
    ],
  },
]
