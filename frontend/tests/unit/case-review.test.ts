import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/lib/backend-api', () => ({ getBackendUrl: () => 'http://model.test' }))

import type { AppRole } from '@/lib/auth-roles'
import { screeningCriteria } from '@/modules/case-review/screening'
import { addPracticeCases, decide, getForReview, listForReview, listShared, shareResult, withdraw } from '@/modules/case-review/service'
import { createMemoryStore, type CaseStore } from '@/modules/case-review/store'
import { decisionSchema, shareSchema, type DecisionInput, type ShareInput } from '@/modules/case-review/validation'

const person = { id: 'person', role: 'General User' as AppRole }
const clinician = { id: 'clinician', role: 'Clinician' as AppRole }
const judge = { id: 'judge', role: 'AI Builders Congress' as AppRole }
const admin = { id: 'admin', role: 'Admin' as AppRole }

const share: ShareInput = {
  consent: true,
  answers: {
    age: 64, sex: 1, bmi: 23.5, packYears: 38, packsPerDay: 1, yearsSmoked: 38, asthma: false, copd: true, respBurden: true,
    heartAttack: false, chd: false, stroke: false, diabetes: false, chronicBurden: false, lowAccess: false, state: 'Ohio',
  },
  smoking: 'current', yearsSinceQuit: null, symptoms: ['cough'], medicines: ['Theophylline 200 mg'],
}
const decision = (caseId: string, more: Partial<DecisionInput> = {}): DecisionInput => ({
  caseId, tier: 'REFER', actions: ['ldct'], reason: '', followUpDate: null, medicines: ['Theophylline 200 mg'],
  bupropionPlanned: false, bupropionConcerns: [], medicinesAcknowledged: true, ...more,
})

const model = vi.fn<typeof fetch>()
const answer = (body: unknown, status = 200) => Response.json(body, { status })
let store: CaseStore
beforeEach(() => {
  store = createMemoryStore()
  vi.stubGlobal('fetch', model)
  model.mockReset().mockImplementation(async () => answer({
    prediction: {
      tier: 'REFER', risk_score: 0.0813, ci_lower: 0.07, ci_upper: 0.09, t_out: 0.000237, t_in: 0.006265, uncertainty_flag: false, recommendation: 'Refer.',
      shap_items: [
        { feature: 'PACK_YEARS', label: 'Smoking', raw_value: '38 pack-years', direction: 'risk' },
        { feature: 'BMI', label: 'BMI', raw_value: '23.5', direction: 'protective' },
        { feature: 'AQI', label: 'Air quality', raw_value: '45', direction: 'neutral' },
      ],
    },
  }))
})
afterEach(() => vi.unstubAllGlobals())

describe('sharing a result', () => {
  it('stores the result the server got from the model, with its factors', async () => {
    const saved = await shareResult(store, person, share)
    expect(model.mock.calls[0][0]).toBe('http://model.test/api/predict')
    expect(JSON.parse(String(model.mock.calls[0][1]?.body))).toMatchObject({ age: 64, pack_years: 38, copd: true, state: 'Ohio' })
    expect(saved.snapshot.result).toMatchObject({ tier: 'REFER', probability: 0.0813, interval: [0.07, 0.09], cutoffs: { low: 0.000237, high: 0.006265 } })
    expect(saved.snapshot.result.factors.map((f) => f.effect)).toEqual(['raises', 'lowers', 'none'])
    expect(saved.reference).toMatch(/^LC-[2-9A-HJKMNP-Z]{8}$/)
  })

  it('does not store the state', async () => {
    expect(JSON.stringify(await shareResult(store, person, share))).not.toContain('Ohio')
  })

  it('saves nothing when the model does not answer or answers nonsense', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    model.mockRejectedValueOnce(new Error('down'))
    model.mockResolvedValueOnce(answer({}, 500))
    model.mockResolvedValueOnce(answer({ prediction: { tier: 'UNKNOWN', risk_score: 0.1 } }))
    for (let i = 0; i < 3; i++) await expect(shareResult(store, person, share)).rejects.toThrow(/nothing was shared/)
    expect(await listShared(store, person)).toEqual([])
  })

  it('never writes health answers to the log', async () => {
    const spies = (['log', 'info', 'warn', 'error'] as const).map((k) => vi.spyOn(console, k).mockImplementation(() => {}))
    await shareResult(store, person, share)
    model.mockRejectedValueOnce(new Error('down'))
    await shareResult(store, person, share).catch(() => {})
    const logged = JSON.stringify(spies.flatMap((s) => s.mock.calls))
    for (const secret of ['Ohio', 'Theophylline', 'pack_years']) expect(logged).not.toContain(secret)
    vi.restoreAllMocks()
  })

  it('needs consent and consistent smoking answers', () => {
    expect(shareSchema.safeParse(share).success).toBe(true)
    expect(shareSchema.safeParse({ ...share, consent: false }).success).toBe(false)
    expect(shareSchema.safeParse({ ...share, smoking: 'former' }).success).toBe(false)
    expect(shareSchema.safeParse({ ...share, smoking: 'never' }).success).toBe(false)
  })
})

describe('who can see a case', () => {
  it('lets clinicians, and nobody else, open a result another person shared', async () => {
    const { id } = await shareResult(store, person, share)
    expect((await getForReview(store, clinician, id))?.id).toBe(id)
    for (const other of [judge, admin, person, { id: 'w', role: 'Health Worker' as AppRole }, { id: 'g', role: 'Governance' as AppRole }]) {
      expect(await getForReview(store, other, id)).toBeNull()
      expect(await listForReview(store, other)).toEqual([])
      await expect(decide(store, other, decision(id))).rejects.toThrow(/not available/)
    }
  })

  it('lets a judge share a result and then review it', async () => {
    const { id } = await shareResult(store, judge, share)
    await decide(store, judge, decision(id))
    expect((await getForReview(store, judge, id))?.decisions).toHaveLength(1)
  })

  it('keeps practice cases private to the reviewer who added them', async () => {
    await addPracticeCases(store, judge)
    expect(await listForReview(store, judge)).toHaveLength(3)
    expect(await listForReview(store, clinician)).toEqual([])
    expect(await listShared(store, judge)).toEqual([])
    await expect(addPracticeCases(store, judge)).rejects.toThrow(/already/)
    await expect(addPracticeCases(store, person)).rejects.toThrow(/cannot review/)
  })

  it('puts waiting cases first, highest risk at the top', async () => {
    await addPracticeCases(store, judge)
    const [first] = await listForReview(store, judge)
    expect(first.snapshot.result.tier).toBe('REFER')
    await decide(store, judge, decision(first.id))
    expect((await listForReview(store, judge)).map((c) => c.snapshot.result.tier)).toEqual(['REVIEW', 'RULE-OUT', 'REFER'])
  })
})

describe('recording a decision', () => {
  let id: string
  beforeEach(async () => {
    id = (await shareResult(store, person, share)).id
  })
  const latest = async () => (await getForReview(store, clinician, id))!.decisions[0]

  it('records agreement with the medicines found', async () => {
    await decide(store, clinician, decision(id))
    expect(await latest()).toMatchObject({ tier: 'REFER', changedTier: false, reviewerRole: 'Clinician', medicines: { acknowledged: true, findings: [{ level: 'review' }] } })
  })

  it('needs a reason to change the risk level', async () => {
    await expect(decide(store, clinician, decision(id, { tier: 'REVIEW' }))).rejects.toThrow(/reason/)
    await decide(store, clinician, decision(id, { tier: 'REVIEW', reason: 'Recent clear CT scan.' }))
    expect(await latest()).toMatchObject({ tier: 'REVIEW', changedTier: true })
  })

  it('will not save while a medicine alert has not been reviewed', async () => {
    await expect(decide(store, clinician, decision(id, { medicinesAcknowledged: false }))).rejects.toThrow(/medicine alerts/)
    await decide(store, clinician, decision(id, { medicines: ['Paracetamol'], medicinesAcknowledged: false }))
    expect((await latest()).medicines.findings[0].level).toBe('not-checked')
  })

  it('needs a future follow-up date', async () => {
    const followUp = (followUpDate: string) => decide(store, clinician, decision(id, { actions: ['followUp'], followUpDate }), '2026-12-27')
    await expect(followUp('2026-12-27')).rejects.toThrow(/future/)
    await followUp('2026-12-28')
    expect((await latest()).followUpDate).toBe('2026-12-28')
    expect(decisionSchema.safeParse(decision(id, { actions: ['followUp'] })).success).toBe(false)
  })

  it('rejects empty or contradictory next steps', () => {
    expect(decisionSchema.safeParse(decision(id, { actions: [] })).success).toBe(false)
    expect(decisionSchema.safeParse(decision(id, { actions: ['none', 'ldct'] })).success).toBe(false)
  })

  it('keeps earlier decisions when a new one is added', async () => {
    await decide(store, clinician, decision(id))
    await decide(store, clinician, decision(id, { actions: ['pulmonary'] }))
    expect((await getForReview(store, clinician, id))!.decisions.map((d) => d.actions[0])).toEqual(['pulmonary', 'ldct'])
  })

  it('shows the person the outcome but not the private notes', async () => {
    await decide(store, clinician, decision(id, { reason: 'Private clinical note.' }))
    const [mine] = await listShared(store, person)
    expect(mine.outcome).toMatchObject({ tier: 'REFER', actions: ['ldct'] })
    expect(JSON.stringify(mine)).not.toContain('Private clinical note')
  })

  it('lets only the owner withdraw, and only before a review', async () => {
    await expect(withdraw(store, clinician, id)).rejects.toThrow(/not found/)
    const other = (await shareResult(store, person, share)).id
    await withdraw(store, person, other)
    expect(await listShared(store, person)).toHaveLength(1)
    await decide(store, clinician, decision(id))
    await expect(withdraw(store, person, id)).rejects.toThrow(/already reviewed/)
  })
})

describe('USPSTF screening criteria', () => {
  const base = { age: 50, packYears: 20, smoking: 'current' as const, yearsSinceQuit: null }
  it.each([
    [{}, true], [{ age: 80 }, true], [{ age: 49 }, false], [{ age: 81 }, false], [{ packYears: 19.9 }, false],
    [{ smoking: 'former' as const, yearsSinceQuit: 15 }, true], [{ smoking: 'former' as const, yearsSinceQuit: 16 }, false], [{ smoking: 'never' as const }, false],
  ])('%o gives %s', (change, eligible) => {
    expect(screeningCriteria({ ...base, ...change }).eligible).toBe(eligible)
  })
})
