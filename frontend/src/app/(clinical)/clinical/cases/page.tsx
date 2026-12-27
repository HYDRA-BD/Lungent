import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { ChevronRight } from 'lucide-react'
import { PageHeader } from '@/components/layouts/page-header'
import { Badge } from '@/components/ui/badge'
import { EmptyState } from '@/components/ui/empty-state'
import { ErrorState } from '@/components/ui/error-state'
import { formatRisk } from '@/lib/risk-display'
import { caseStore, currentViewer, databaseConfigured } from '@/modules/case-review/access'
import { shortDate } from '@/modules/case-review/components/format'
import { PracticeButton } from '@/modules/case-review/components/practice-button'
import { CasesShell } from '@/modules/case-review/components/shell'
import { TierBadge } from '@/modules/case-review/components/tier-badge'
import { isReviewer, listForReview } from '@/modules/case-review/service'
import type { ReviewCase } from '@/modules/case-review/types'

export const instant = false

export const metadata: Metadata = {
  title: 'Shared Results | Lungent Clinical Workspace',
  description: 'Risk results people chose to share for clinician review.',
}

export default async function CasesPage() {
  const viewer = await currentViewer()
  if (!viewer) redirect('/login')
  if (!isReviewer(viewer)) redirect('/unauthorized')

  let cases: ReviewCase[] | null = null
  try {
    cases = await listForReview(caseStore(), viewer)
  } catch (error) {
    console.error(`[case-review] list failed: ${error instanceof Error ? error.message : 'unknown'}`)
  }
  const waiting = cases?.filter((c) => !c.decisions.length).length ?? 0

  return (
    <CasesShell role={viewer.role} demo={!databaseConfigured()}>
      <div className="space-y-6">
        <PageHeader
          title="Shared results"
          description={
            viewer.role === 'Clinician'
              ? 'Results people chose to share. Waiting cases come first, highest risk at the top.'
              : 'Your account sees practice cases and your own results only. Other people’s results are open to clinicians.'
          }
          actions={cases?.length ? <PracticeButton /> : undefined}
        />
        {!cases ? (
          <ErrorState title="Cases could not be loaded" message="Refresh the page to try again. If this continues, tell your administrator." />
        ) : !cases.length ? (
          <EmptyState title="No cases yet" description="Shared results will appear here. You can add three invented patients to try the review." action={<PracticeButton />} />
        ) : (
          <>
            <p className="text-sm text-muted-foreground">{waiting} waiting, {cases.length - waiting} reviewed</p>
            <ul className="divide-y divide-border/60 rounded-2xl border border-border bg-card">
              {cases.map((c) => {
                const { answers, result } = c.snapshot
                const latest = c.decisions[0]
                return (
                  <li key={c.id}>
                    <Link href={`/clinical/cases/${c.id}`} className="flex items-center gap-4 p-4 transition-colors first:rounded-t-2xl hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ring/25 sm:px-5">
                      <div className="grid min-w-0 flex-1 gap-2 sm:grid-cols-[11rem_1fr_auto] sm:items-center">
                        <div><TierBadge tier={latest?.tier ?? result.tier} /></div>
                        <div className="min-w-0 text-sm">
                          <p className="font-semibold text-foreground">
                            {answers.age}-year-old {answers.sex}, {answers.packYears} pack-years
                          </p>
                          <p className="text-muted-foreground">
                            <span className="font-mono">{c.reference}</span>, {formatRisk(result.probability)}, shared {shortDate(c.createdAt)}
                          </p>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {c.synthetic && <Badge size="sm" variant="secondary">Practice</Badge>}
                          <Badge size="sm" variant={latest ? 'outline' : 'info'}>{latest ? 'Reviewed' : 'Waiting'}</Badge>
                        </div>
                      </div>
                      <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                    </Link>
                  </li>
                )
              })}
            </ul>
          </>
        )}
      </div>
    </CasesShell>
  )
}
