import 'server-only'
import { createAdminClient } from '@/lib/supabase/admin'
import type { Json } from '@/types/database'
import type { CaseDecision, CaseSnapshot, ReviewCase } from './types'

export type NewCase = Omit<ReviewCase, 'id' | 'createdAt' | 'decisions'> & { consentVersion: string }
export type NewDecision = Omit<CaseDecision, 'id' | 'createdAt'> & { reviewerId: string }

/** Where cases live. Decisions can only be added. */
export interface CaseStore {
  add(input: NewCase): Promise<ReviewCase>
  /** Newest first. Without `ownerId`, returns every case that is not synthetic. */
  list(filter: { ownerId?: string }): Promise<ReviewCase[]>
  get(id: string): Promise<ReviewCase | null>
  addDecision(caseId: string, input: NewDecision): Promise<void>
  remove(id: string): Promise<void>
}

const LIMIT = 200

export function createMemoryStore(): CaseStore {
  const cases = new Map<string, ReviewCase>()
  return {
    async add({ reference, ownerId, synthetic, consentedAt, snapshot }) {
      const saved: ReviewCase = { reference, ownerId, synthetic, consentedAt, snapshot: structuredClone(snapshot), id: crypto.randomUUID(), createdAt: new Date().toISOString(), decisions: [] }
      cases.set(saved.id, saved)
      return structuredClone(saved)
    },
    async list({ ownerId }) {
      const all = [...cases.values()].filter((c) => (ownerId ? c.ownerId === ownerId : !c.synthetic))
      return structuredClone(all.reverse().slice(0, LIMIT))
    },
    async get(id) {
      return structuredClone(cases.get(id) ?? null)
    },
    async addDecision(caseId, { reviewerRole, tier, changedTier, actions, reason, followUpDate, medicines }) {
      const decision = structuredClone({ reviewerRole, tier, changedTier, actions, reason, followUpDate, medicines })
      cases.get(caseId)?.decisions.unshift({ ...decision, id: crypto.randomUUID(), createdAt: new Date().toISOString() })
    },
    async remove(id) {
      cases.delete(id)
    },
  }
}

const SELECT = 'id, reference, owner_id, synthetic, consented_at, created_at, snapshot, review_case_decisions (id, reviewer_role, decision, created_at)'

interface Row {
  id: string
  reference: string
  owner_id: string
  synthetic: boolean
  consented_at: string
  created_at: string
  snapshot: Json
  review_case_decisions: { id: string; reviewer_role: string; decision: Json; created_at: string }[] | null
}

const fromRow = (r: Row): ReviewCase => ({
  id: r.id,
  reference: r.reference,
  ownerId: r.owner_id,
  synthetic: r.synthetic,
  consentedAt: r.consented_at,
  createdAt: r.created_at,
  snapshot: r.snapshot as unknown as CaseSnapshot,
  decisions: (r.review_case_decisions ?? [])
    .map((d) => ({ ...(d.decision as unknown as CaseDecision), id: d.id, reviewerRole: d.reviewer_role, createdAt: d.created_at }))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
})

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i

export function createSupabaseStore(): CaseStore {
  const db = createAdminClient()
  const failed = (what: string, error: { code?: string; message: string }) => {
    console.error(`[case-review] could not ${what}: ${error.code ?? ''} ${error.message}`)
    return new Error('Cases are unavailable right now. Please try again.')
  }
  return {
    async add(input) {
      const { data, error } = await db
        .from('review_cases')
        .insert({
          reference: input.reference,
          owner_id: input.ownerId,
          synthetic: input.synthetic,
          consented_at: input.consentedAt,
          consent_version: input.consentVersion,
          snapshot: input.snapshot as unknown as Json,
        })
        .select(SELECT)
        .single()
      if (error) throw failed('save a case', error)
      return fromRow(data as unknown as Row)
    },
    async list({ ownerId }) {
      const query = db.from('review_cases').select(SELECT)
      const { data, error } = await (ownerId ? query.eq('owner_id', ownerId) : query.eq('synthetic', false))
        .order('created_at', { ascending: false })
        .limit(LIMIT)
      if (error) throw failed('list cases', error)
      return (data as unknown as Row[]).map(fromRow)
    },
    async get(id) {
      if (!UUID.test(id)) return null
      const { data, error } = await db.from('review_cases').select(SELECT).eq('id', id).maybeSingle()
      if (error) throw failed('read a case', error)
      return data ? fromRow(data as unknown as Row) : null
    },
    async addDecision(caseId, { reviewerId, reviewerRole, ...decision }) {
      const { error } = await db
        .from('review_case_decisions')
        .insert({ case_id: caseId, reviewer_id: reviewerId, reviewer_role: reviewerRole, decision: decision as unknown as Json })
      if (error) throw failed('save a decision', error)
    },
    async remove(id) {
      const { error } = await db.from('review_cases').delete().eq('id', id)
      if (error) throw failed('remove a case', error)
    },
  }
}
