import type { Finding } from './medication-check'

export type Tier = 'REFER' | 'REVIEW' | 'RULE-OUT'
export const TIER_LABEL: Record<Tier, string> = { REFER: 'High risk', REVIEW: 'Moderate risk', 'RULE-OUT': 'Low risk' }

export const CONSENT_VERSION = '2026-12-27'

export type SmokingStatus = 'current' | 'former' | 'never'

export const SYMPTOMS = {
  blood: 'Coughing up blood',
  weightLoss: 'Weight loss without trying',
  cough: 'Cough lasting more than 3 weeks',
  breathless: 'New or worsening breathlessness',
  chestPain: 'Chest pain that does not go away',
} as const
export type Symptom = keyof typeof SYMPTOMS

/** The answers a clinician needs. State is sent to the model but not stored. */
export interface CaseAnswers {
  age: number
  sex: 'male' | 'female'
  bmi: number
  packYears: number
  conditions: string[]
  smoking: SmokingStatus
  yearsSinceQuit: number | null
  symptoms: Symptom[]
  medicines: string[]
}

export interface CaseFactor {
  label: string
  value: string
  effect: 'raises' | 'lowers' | 'none'
}

export interface CaseResult {
  tier: Tier
  probability: number
  interval: [number, number] | null
  uncertain: boolean
  recommendation: string
  factors: CaseFactor[]
  /** The risk-level cut-offs the model used for this result. */
  cutoffs: { low: number; high: number } | null
  /** Where the numbers came from. */
  source: string
}

export interface CaseSnapshot {
  answers: CaseAnswers
  result: CaseResult
}

export const ACTIONS = {
  ldct: 'Refer for low-dose CT',
  pulmonary: 'Refer to a lung specialist',
  followUp: 'Follow up later',
  cessation: 'Start stop-smoking support',
  none: 'No further action now',
} as const
export type CaseAction = keyof typeof ACTIONS

export interface CaseDecision {
  id: string
  reviewerRole: string
  createdAt: string
  tier: Tier
  /** True when the clinician chose a different risk level from the model. */
  changedTier: boolean
  actions: CaseAction[]
  reason: string
  followUpDate: string | null
  medicines: { checked: string[]; findings: Finding[]; rulesVersion: string; acknowledged: boolean }
}

export interface ReviewCase {
  id: string
  reference: string
  ownerId: string
  synthetic: boolean
  consentedAt: string
  createdAt: string
  snapshot: CaseSnapshot
  /** Newest first. */
  decisions: CaseDecision[]
}
