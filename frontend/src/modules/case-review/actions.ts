'use server'

import { revalidatePath } from 'next/cache'
import { createRateLimiter } from '@/modules/assistant/rate-limit'
import { caseStore, currentViewer, type Viewer } from './access'
import { addPracticeCases, CaseError, decide, listShared, shareResult, withdraw, type SharedCase } from './service'
import type { CaseStore } from './store'
import { decisionSchema, shareSchema, type DecisionInput, type ShareInput } from './validation'

export type ActionResult<T = null> = { ok: true; data: T } | { ok: false; error: string }

const sharing = createRateLimiter([{ limit: 5, windowMs: 60_000 }, { limit: 20, windowMs: 3_600_000 }])

async function run<T>(work: (store: CaseStore, viewer: Viewer) => Promise<T>): Promise<ActionResult<T>> {
  const viewer = await currentViewer()
  if (!viewer) return { ok: false, error: 'Please sign in again.' }
  try {
    return { ok: true, data: await work(caseStore(), viewer) }
  } catch (error) {
    if (error instanceof CaseError) return { ok: false, error: error.message }
    console.error(`[case-review] ${error instanceof Error ? error.message : 'unknown error'}`)
    return { ok: false, error: 'Something went wrong and nothing was saved. Please try again.' }
  }
}

export async function shareResultAction(input: ShareInput): Promise<ActionResult<{ reference: string }>> {
  const parsed = shareSchema.safeParse(input)
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message }
  return run(async (store, viewer) => {
    if (!sharing(viewer.id).ok) throw new CaseError('You have shared several results already. Please wait a while and try again.')
    const saved = await shareResult(store, viewer, parsed.data)
    revalidatePath('/clinical/cases')
    return { reference: saved.reference }
  })
}

export async function listSharedAction(): Promise<ActionResult<SharedCase[]>> {
  return run(listShared)
}

export async function withdrawAction(id: string): Promise<ActionResult> {
  return run(async (store, viewer) => {
    await withdraw(store, viewer, String(id))
    revalidatePath('/clinical/cases')
    return null
  })
}

export async function addPracticeCasesAction(): Promise<ActionResult> {
  return run(async (store, viewer) => {
    await addPracticeCases(store, viewer)
    revalidatePath('/clinical/cases')
    return null
  })
}

export async function decideAction(input: DecisionInput): Promise<ActionResult> {
  const parsed = decisionSchema.safeParse(input)
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message }
  return run(async (store, viewer) => {
    await decide(store, viewer, parsed.data)
    revalidatePath('/clinical/cases')
    revalidatePath(`/clinical/cases/${parsed.data.caseId}`)
    return null
  })
}
