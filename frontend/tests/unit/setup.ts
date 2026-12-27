import '@testing-library/jest-dom/vitest'
import { vi } from 'vitest'

vi.mock('server-only', () => ({}))

// Tests run without a database. The real module hands back a client for a
// placeholder host when Supabase is not configured, so every query would wait on
// a network call that cannot succeed. Throwing here is the signal services already
// handle by switching to their in-memory store. A test that needs a database
// client can override this with its own vi.mock.
vi.mock('@/lib/supabase/admin', () => ({
  createAdminClient: () => {
    throw new Error('Supabase is not configured in tests')
  },
}))

// No test may depend on the internet. Tests that exercise a request stub fetch.
globalThis.fetch = async (input) => {
  const url = input instanceof Request ? input.url : String(input)
  throw new TypeError(`Network is blocked in tests: ${url}`)
}
