'use client'

import * as React from 'react'
import { Button } from '@/components/ui/button'
import { addPracticeCasesAction } from '../actions'

export function PracticeButton() {
  const [error, setError] = React.useState<string | null>(null)
  const [busy, start] = React.useTransition()
  return (
    <div className="space-y-2">
      <Button
        type="button"
        variant="outline"
        loading={busy}
        onClick={() =>
          start(async () => {
            try {
              const result = await addPracticeCasesAction()
              setError(result.ok ? null : result.error)
            } catch {
              setError('Could not reach the server. Please try again.')
            }
          })
        }
      >
        Add practice cases
      </Button>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    </div>
  )
}
