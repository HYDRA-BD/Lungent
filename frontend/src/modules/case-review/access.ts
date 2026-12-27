import 'server-only'
import { cookies } from 'next/headers'
import { normalizeAppRole, trustedAppRole, type AppRole } from '@/lib/auth-roles'
import { createClient } from '@/lib/supabase/server'
import { createMemoryStore, createSupabaseStore, type CaseStore } from './store'

export interface Viewer {
  id: string
  role: AppRole
}

/** Same test as lib/supabase/middleware.ts. */
export function databaseConfigured(): boolean {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim()
  return Boolean(url && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() && !url.includes('placeholder'))
}

/** Server actions are reachable by direct request, so each one identifies the caller itself. */
export async function currentViewer(): Promise<Viewer | null> {
  if (databaseConfigured()) {
    try {
      const { data, error } = await (await createClient()).auth.getUser()
      return data.user && !error ? { id: data.user.id, role: trustedAppRole(data.user) } : null
    } catch {
      return null
    }
  }
  // Demo mode: cookies are the only session there is, and nothing is saved to a database.
  const jar = await cookies()
  if (jar.get('lungent_auth_demo')?.value !== 'true') return null
  const role = normalizeAppRole(jar.get('lungent_role')?.value)
  return { id: `demo:${role}`, role }
}

// Kept on globalThis because pages and actions can load separate copies of this module.
const shared = globalThis as typeof globalThis & { __lungentCases?: CaseStore }

export function caseStore(): CaseStore {
  if (!databaseConfigured()) return (shared.__lungentCases ??= createMemoryStore())
  // Failing is better than keeping health data in memory where it would silently vanish.
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()) throw new Error('Saving cases is not set up on this server.')
  return createSupabaseStore()
}
