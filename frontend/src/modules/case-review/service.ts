import 'server-only'
import { getBackendUrl } from '@/lib/backend-api'
import type { CaseStore } from './store'
import type { Viewer } from './access'
import { checkMedicines, needsAcknowledgement, smokingChanges } from './medication-check'
import { RULES_VERSION } from './medication-rules'
import { PRACTICE_SNAPSHOTS } from './practice-cases'
import { CONSENT_VERSION, type CaseFactor, type CaseResult, type ReviewCase, type Tier } from './types'
import type { DecisionInput, ShareInput } from './validation'

/** A problem the person can act on. Its message is safe to show. */
export class CaseError extends Error {}

const REVIEWERS = ['Clinician', 'Admin', 'AI Builders Congress']
export const isReviewer = (viewer: Viewer) => REVIEWERS.includes(viewer.role)

/**
 * Only clinicians see results other people shared. Admins and judges can use the
 * screen, but only with their own and practice cases.
 */
export function canReview(viewer: Viewer, item: ReviewCase): boolean {
  if (!isReviewer(viewer)) return false
  return item.ownerId === viewer.id || (viewer.role === 'Clinician' && !item.synthetic)
}

const LETTERS = '23456789ABCDEFGHJKMNPQRSTUVWXYZ'
const newReference = () => `LC-${Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => LETTERS[b % LETTERS.length]).join('')}`

const EFFECT: Record<string, CaseFactor['effect']> = { risk: 'raises', increases: 'raises', protective: 'lowers', decreases: 'lowers' }

/** Runs the model on the server, so a browser cannot hand us a made-up result. */
async function runModel(a: ShareInput['answers']): Promise<CaseResult> {
  // Not `analyzePatient`: it logs the answers, which on the server would put health data in the hosting logs.
  const response = await fetch(`${getBackendUrl()}/api/predict`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    cache: 'no-store',
    signal: AbortSignal.timeout(50_000),
    body: JSON.stringify({
      age: a.age, sex: a.sex, bmi: a.bmi, pack_years: a.packYears, packs_per_day: a.packsPerDay, years_smoked: a.yearsSmoked,
      resp_burden: a.respBurden, asthma: a.asthma, copd: a.copd, chronic_burden: a.chronicBurden, heart_attack: a.heartAttack,
      chd: a.chd, stroke: a.stroke, diabetes: a.diabetes, low_access: a.lowAccess, state: a.state,
    }),
  })
  if (!response.ok) throw new Error(`model returned ${response.status}`)
  const p = ((await response.json()) as { prediction?: Record<string, unknown> }).prediction ?? {}
  const number = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : null)
  const probability = number(p.risk_score)
  if (!['REFER', 'REVIEW', 'RULE-OUT'].includes(String(p.tier)) || probability === null) throw new Error('unexpected model response')
  const [lower, upper, low, high] = [p.ci_lower, p.ci_upper, p.t_out, p.t_in].map(number)
  return {
    tier: p.tier as Tier,
    probability,
    interval: lower !== null && upper !== null ? [lower, upper] : null,
    uncertain: Boolean(p.uncertainty_flag),
    recommendation: String(p.recommendation ?? '').slice(0, 500),
    factors: (Array.isArray(p.shap_items) ? (p.shap_items as Record<string, unknown>[]) : []).slice(0, 8).map((item) => ({
      label: String(item.label || item.feature),
      value: String(item.raw_value ?? ''),
      effect: EFFECT[String(item.direction)] ?? 'none',
    })),
    cutoffs: low !== null && high !== null ? { low, high } : null,
    source: 'Live model result',
  }
}

export async function shareResult(store: CaseStore, viewer: Viewer, input: ShareInput): Promise<ReviewCase> {
  const a = input.answers
  let result: CaseResult
  try {
    result = await runModel(a)
  } catch (error) {
    console.error(`[case-review] model call failed: ${error instanceof Error ? error.message : 'unknown'}`)
    throw new CaseError('The risk service did not answer, so nothing was shared. Please try again in a minute.')
  }
  const conditions = [a.asthma && 'Asthma', a.copd && 'COPD or chronic bronchitis', a.heartAttack && 'Heart attack', a.chd && 'Coronary heart disease', a.stroke && 'Stroke', a.diabetes && 'Diabetes']
  return store.add({
    reference: newReference(),
    ownerId: viewer.id,
    synthetic: false,
    consentedAt: new Date().toISOString(),
    consentVersion: CONSENT_VERSION,
    snapshot: {
      answers: {
        age: a.age,
        sex: a.sex === 2 ? 'female' : 'male',
        bmi: a.bmi,
        packYears: a.packYears,
        conditions: conditions.filter((c): c is string => Boolean(c)),
        smoking: input.smoking,
        yearsSinceQuit: input.smoking === 'former' ? input.yearsSinceQuit : null,
        symptoms: input.symptoms,
        medicines: input.medicines,
      },
      result,
    },
  })
}

export async function addPracticeCases(store: CaseStore, viewer: Viewer): Promise<void> {
  if (!isReviewer(viewer)) throw new CaseError('Your account cannot review cases.')
  const mine = await store.list({ ownerId: viewer.id })
  if (mine.some((c) => c.synthetic && !c.decisions.length)) throw new CaseError('You already have practice cases waiting.')
  for (const snapshot of [...PRACTICE_SNAPSHOTS].reverse()) {
    await store.add({ reference: newReference(), ownerId: viewer.id, synthetic: true, consentedAt: new Date().toISOString(), consentVersion: 'synthetic', snapshot })
  }
}

export async function listForReview(store: CaseStore, viewer: Viewer): Promise<ReviewCase[]> {
  if (!isReviewer(viewer)) return []
  const [mine, others] = await Promise.all([store.list({ ownerId: viewer.id }), viewer.role === 'Clinician' ? store.list({}) : []])
  const urgency: Tier[] = ['REFER', 'REVIEW', 'RULE-OUT']
  // Waiting cases first, highest risk first, then the longest wait.
  return [...new Map([...mine, ...others].map((c) => [c.id, c])).values()].sort(
    (a, b) =>
      Number(a.decisions.length > 0) - Number(b.decisions.length > 0) ||
      urgency.indexOf(a.snapshot.result.tier) - urgency.indexOf(b.snapshot.result.tier) ||
      a.createdAt.localeCompare(b.createdAt)
  )
}

export async function getForReview(store: CaseStore, viewer: Viewer, id: string): Promise<ReviewCase | null> {
  const item = await store.get(id)
  return item && canReview(viewer, item) ? item : null
}

export async function decide(store: CaseStore, viewer: Viewer, input: DecisionInput, today = new Date().toISOString().slice(0, 10)): Promise<void> {
  const item = await getForReview(store, viewer, input.caseId)
  if (!item) throw new CaseError('This case is not available to you.')
  const changedTier = input.tier !== item.snapshot.result.tier
  if (changedTier && input.reason.length < 10) throw new CaseError('Give a reason for changing the risk level.')
  const followUpDate = input.actions.includes('followUp') ? input.followUpDate : null
  if (followUpDate && followUpDate <= today) throw new CaseError('The follow-up date must be in the future.')
  // Checked again here, so what is saved never depends on the browser.
  const findings = checkMedicines({ ...input, smokingChanges: smokingChanges(item.snapshot.answers) })
  if (needsAcknowledgement(findings) && !input.medicinesAcknowledged) throw new CaseError('Confirm that you have reviewed the medicine alerts.')
  await store.addDecision(item.id, {
    reviewerId: viewer.id,
    reviewerRole: viewer.role,
    tier: input.tier,
    changedTier,
    actions: input.actions,
    reason: input.reason,
    followUpDate,
    medicines: { checked: input.medicines, findings, rulesVersion: RULES_VERSION, acknowledged: input.medicinesAcknowledged },
  })
}

/** What the person who shared a result can see. The clinician's written reason stays private. */
export interface SharedCase {
  id: string
  reference: string
  createdAt: string
  tier: Tier
  outcome: { tier: Tier; actions: ReviewCase['decisions'][number]['actions']; followUpDate: string | null; decidedAt: string } | null
}

export async function listShared(store: CaseStore, viewer: Viewer): Promise<SharedCase[]> {
  const mine = await store.list({ ownerId: viewer.id })
  return mine
    .filter((c) => !c.synthetic)
    .map(({ id, reference, createdAt, snapshot, decisions: [latest] }) => ({
      id, reference, createdAt, tier: snapshot.result.tier,
      outcome: latest ? { tier: latest.tier, actions: latest.actions, followUpDate: latest.followUpDate, decidedAt: latest.createdAt } : null,
    }))
}

export async function withdraw(store: CaseStore, viewer: Viewer, id: string): Promise<void> {
  const item = await store.get(id)
  if (!item || item.ownerId !== viewer.id || item.synthetic) throw new CaseError('This result was not found.')
  if (item.decisions.length) throw new CaseError('A clinician has already reviewed this result, so it can no longer be withdrawn here.')
  await store.remove(id)
}
