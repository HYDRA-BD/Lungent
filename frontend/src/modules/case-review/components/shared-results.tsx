'use client'

import * as React from 'react'
import { Button } from '@/components/ui/button'
import { listSharedAction, withdrawAction } from '../actions'
import type { SharedCase } from '../service'
import { ACTIONS, TIER_LABEL } from '../types'
import { shortDate } from './format'

/** The person's own shared results and what the clinician decided. Hidden when there are none. */
export function SharedResults() {
  const [items, setItems] = React.useState<SharedCase[]>([])
  const [error, setError] = React.useState<string | null>(null)
  const [busy, startWithdraw] = React.useTransition()

  React.useEffect(() => {
    let live = true
    listSharedAction()
      .then((result) => {
        if (live && result.ok) setItems(result.data)
      })
      .catch(() => {})
    return () => {
      live = false
    }
  }, [])

  if (!items.length) return null

  const remove = (id: string) =>
    startWithdraw(async () => {
      try {
        const result = await withdrawAction(id)
        if (result.ok) setItems((all) => all.filter((c) => c.id !== id))
        setError(result.ok ? null : result.error)
      } catch {
        setError('Could not reach the server. Check your connection and try again.')
      }
    })

  return (
    <section aria-labelledby="shared-results-title" className="mb-10 rounded-3xl border border-border/80 bg-card p-6 shadow-xs">
      <h2 id="shared-results-title" className="text-lg font-bold text-foreground">Your shared results</h2>
      <ul className="mt-3 divide-y divide-border/60">
        {items.map((c) => (
          <li key={c.id} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="text-sm">
              <p className="font-semibold text-foreground">
                <span className="font-mono">{c.reference}</span>, shared {shortDate(c.createdAt)}
              </p>
              {c.outcome ? (
                <p className="text-muted-foreground">
                  Reviewed {shortDate(c.outcome.decidedAt)}: {TIER_LABEL[c.outcome.tier].toLowerCase()}. {c.outcome.actions.map((a) => ACTIONS[a]).join(', ')}
                  {c.outcome.followUpDate && ` on ${shortDate(c.outcome.followUpDate)}`}. Contact your clinic to arrange this.
                </p>
              ) : (
                <p className="text-muted-foreground">Waiting for a clinician. Get medical help if you feel worse.</p>
              )}
            </div>
            {!c.outcome && <Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => remove(c.id)}>Withdraw</Button>}
          </li>
        ))}
      </ul>
      {error && <p role="alert" className="mt-2 text-sm text-destructive">{error}</p>}
    </section>
  )
}
