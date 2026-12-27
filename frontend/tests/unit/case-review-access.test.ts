import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const jar = vi.hoisted(() => new Map<string, string>())
const getUser = vi.hoisted(() => vi.fn())
vi.mock('next/headers', () => ({ cookies: async () => ({ get: (k: string) => (jar.has(k) ? { value: jar.get(k) } : undefined) }) }))
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }))
vi.mock('@/lib/supabase/server', () => ({ createClient: async () => ({ auth: { getUser } }) }))

import { caseStore, currentViewer } from '@/modules/case-review/access'
import { addPracticeCasesAction, decideAction, listSharedAction } from '@/modules/case-review/actions'

beforeEach(() => {
  jar.clear()
  getUser.mockReset()
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', '')
  vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', '')
})
afterEach(() => vi.unstubAllEnvs())

const connect = () => {
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://project.supabase.co')
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_ANON_KEY', 'key')
}

describe('who is calling', () => {
  it('refuses every action without a session', async () => {
    expect(await listSharedAction()).toEqual({ ok: false, error: 'Please sign in again.' })
    expect(await addPracticeCasesAction()).toMatchObject({ ok: false })
  })

  it('keeps demo roles apart', async () => {
    jar.set('lungent_auth_demo', 'true')
    jar.set('lungent_role', 'Clinician')
    const clinician = await currentViewer()
    jar.set('lungent_role', 'Admin')
    expect(clinician?.role).toBe('Clinician')
    expect((await currentViewer())?.id).not.toBe(clinician?.id)
  })

  it('ignores demo cookies and self-declared roles when a database is connected', async () => {
    connect()
    jar.set('lungent_auth_demo', 'true')
    jar.set('lungent_role', 'Clinician')
    getUser.mockResolvedValue({ data: { user: null }, error: null })
    expect(await currentViewer()).toBeNull()
    getUser.mockResolvedValue({ data: { user: { id: 'u1', app_metadata: {}, user_metadata: { role: 'Clinician' } } }, error: null })
    expect(await currentViewer()).toEqual({ id: 'u1', role: 'General User' })
  })

  it('fails instead of keeping cases in memory when the database key is missing', () => {
    connect()
    expect(() => caseStore()).toThrow(/not set up/)
  })

  it('rejects malformed decisions before doing anything', async () => {
    expect(await decideAction({} as never)).toMatchObject({ ok: false })
  })
})
