import { z } from 'zod'
import { ACTIONS, SYMPTOMS, type CaseAction, type Symptom } from './types'
import { BUPROPION_CONCERNS, type BupropionConcern } from './medication-rules'

const keys = <T extends string>(o: Record<T, unknown>) => Object.keys(o) as [T, ...T[]]
const medicines = z.array(z.string().trim().min(1).max(80)).max(30)

export const shareSchema = z
  .object({
    consent: z.literal(true, { error: 'Please confirm that you agree to share this result.' }),
    answers: z.object({
      age: z.number().int().min(18).max(120),
      sex: z.union([z.literal(1), z.literal(2)]),
      bmi: z.number().min(8).max(100),
      packYears: z.number().min(0).max(300),
      packsPerDay: z.number().min(0).max(20),
      yearsSmoked: z.number().min(0).max(100),
      asthma: z.boolean(),
      copd: z.boolean(),
      heartAttack: z.boolean(),
      chd: z.boolean(),
      stroke: z.boolean(),
      diabetes: z.boolean(),
      respBurden: z.boolean(),
      chronicBurden: z.boolean(),
      lowAccess: z.boolean(),
      state: z.string().max(50),
    }),
    smoking: z.enum(['current', 'former', 'never'], { error: 'Please choose your smoking status.' }),
    yearsSinceQuit: z.number().min(0).max(100).nullable(),
    symptoms: z.array(z.enum(keys<Symptom>(SYMPTOMS))).max(10),
    medicines,
  })
  .refine((v) => v.smoking !== 'former' || v.yearsSinceQuit !== null, { path: ['yearsSinceQuit'], message: 'Please enter how many years ago you stopped.' })
  .refine((v) => v.smoking !== 'never' || v.answers.packYears === 0, { path: ['smoking'], message: 'Your assessment includes smoking history, so "never" does not match.' })
export type ShareInput = z.infer<typeof shareSchema>

export const decisionSchema = z
  .object({
    caseId: z.string().min(1).max(64),
    tier: z.enum(['REFER', 'REVIEW', 'RULE-OUT']),
    actions: z.array(z.enum(keys<CaseAction>(ACTIONS))).min(1, 'Choose at least one action.').max(5),
    reason: z.string().trim().max(2000),
    followUpDate: z.iso.date().nullable(),
    medicines,
    bupropionPlanned: z.boolean(),
    bupropionConcerns: z.array(z.enum(keys<BupropionConcern>(BUPROPION_CONCERNS))),
    medicinesAcknowledged: z.boolean(),
  })
  .refine((v) => !v.actions.includes('none') || v.actions.length === 1, { path: ['actions'], message: '"No further action" cannot be combined with another action.' })
  .refine((v) => !v.actions.includes('followUp') || v.followUpDate !== null, { path: ['followUpDate'], message: 'Choose a follow-up date.' })
export type DecisionInput = z.infer<typeof decisionSchema>
