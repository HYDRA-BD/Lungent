import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { ArrowDown, ArrowLeft, ArrowUp, Check, Minus, X } from 'lucide-react'
import { Alert, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { formatProbability, formatRisk } from '@/lib/risk-display'
import { caseStore, currentViewer, databaseConfigured } from '@/modules/case-review/access'
import { shortDate } from '@/modules/case-review/components/format'
import { Findings, ReviewForm } from '@/modules/case-review/components/review-form'
import { CasesShell } from '@/modules/case-review/components/shell'
import { TierBadge } from '@/modules/case-review/components/tier-badge'
import { screeningCriteria, USPSTF_SOURCE } from '@/modules/case-review/screening'
import { getForReview, isReviewer } from '@/modules/case-review/service'
import { ACTIONS, SYMPTOMS, TIER_LABEL, type CaseAnswers, type CaseDecision } from '@/modules/case-review/types'

export const instant = false

export const metadata: Metadata = { title: 'Review a Result | Lungent Clinical Workspace' }

const EFFECT = {
  raises: { text: 'Raises', Icon: ArrowUp, color: 'text-rose-700 dark:text-rose-400' },
  lowers: { text: 'Lowers', Icon: ArrowDown, color: 'text-teal-700 dark:text-teal-400' },
  none: { text: 'No effect', Icon: Minus, color: 'text-muted-foreground' },
}

function smokingText(a: CaseAnswers) {
  if (a.smoking === 'current') return 'Smokes now'
  if (a.smoking === 'never') return 'Never smoked'
  return `Stopped ${a.yearsSinceQuit} ${a.yearsSinceQuit === 1 ? 'year' : 'years'} ago`
}

function Decision({ decision: d }: { decision: CaseDecision }) {
  return (
    <li className="space-y-3 rounded-2xl border border-border bg-card p-5 text-sm">
      <div className="flex flex-wrap items-center gap-2">
        <TierBadge tier={d.tier} />
        <span className="text-muted-foreground">
          {d.changedTier ? 'Changed from the model result' : 'Agrees with the model'}, {shortDate(d.createdAt)}, {d.reviewerRole}
        </span>
      </div>
      <p className="font-semibold text-foreground">
        {d.actions.map((a) => ACTIONS[a]).join(', ')}
        {d.followUpDate && ` (${shortDate(d.followUpDate)})`}
      </p>
      {d.reason && <p className="whitespace-pre-wrap text-foreground">{d.reason}</p>}
      {d.medicines.findings.length > 0 && (
        <details>
          <summary className="cursor-pointer font-medium text-foreground">Medicines checked ({d.medicines.checked.length}), table {d.medicines.rulesVersion}</summary>
          <div className="mt-3"><Findings findings={d.medicines.findings} /></div>
        </details>
      )}
    </li>
  )
}

export default async function CasePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const viewer = await currentViewer()
  if (!viewer) redirect('/login')
  if (!isReviewer(viewer)) redirect('/unauthorized')
  const item = await getForReview(caseStore(), viewer, id)
  if (!item) notFound()

  const { answers, result } = item.snapshot
  const screening = screeningCriteria(answers)

  return (
    <CasesShell role={viewer.role} demo={!databaseConfigured()}>
      <div className="space-y-6">
        <Link href="/clinical/cases" className="inline-flex items-center gap-2 text-sm font-semibold text-muted-foreground hover:text-primary">
          <ArrowLeft className="size-4" aria-hidden="true" /> All shared results
        </Link>
        <header className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">{answers.age}-year-old {answers.sex}</h1>
          <span className="font-mono text-sm text-muted-foreground">{item.reference}</span>
          {item.synthetic && <Badge variant="secondary">Practice case, invented patient</Badge>}
        </header>

        {answers.symptoms.length > 0 && (
          <Alert variant={answers.symptoms.includes('blood') ? 'destructive' : 'warning'}>
            <AlertTitle>Reported symptoms: {answers.symptoms.map((s) => SYMPTOMS[s].toLowerCase()).join(', ')}</AlertTitle>
            <p>Screening rules are for people without symptoms. Consider diagnostic assessment, whatever the risk level.</p>
          </Alert>
        )}

        <div className="grid items-start gap-6 xl:grid-cols-2">
          <div className="space-y-6">
            <section aria-labelledby="result-title" className="space-y-3 rounded-2xl border border-border bg-card p-5 sm:p-6">
              <h2 id="result-title" className="text-lg font-bold text-foreground">Model result</h2>
              <TierBadge tier={result.tier} />
              <p className="text-2xl font-bold tabular-nums text-foreground">{formatRisk(result.probability)}</p>
              <p className="text-sm text-muted-foreground">
                Estimated probability {formatProbability(result.probability)}
                {result.interval && ` (model range ${formatProbability(result.interval[0])} to ${formatProbability(result.interval[1])})`}. {TIER_LABEL['RULE-OUT']} does not exclude cancer.
              </p>
              {result.uncertain && <Alert variant="warning">The model marked this result as uncertain.</Alert>}
              <p className="text-xs text-muted-foreground">
                {result.source}
                {result.cutoffs && `. Cut-offs: moderate from ${(result.cutoffs.low * 100).toFixed(3)}%, high from ${(result.cutoffs.high * 100).toFixed(3)}%`}
              </p>
            </section>

            <section aria-labelledby="why-title" className="rounded-2xl border border-border bg-card p-5 sm:p-6">
              <h2 id="why-title" className="text-lg font-bold text-foreground">Why</h2>
              <ul className="mt-3 divide-y divide-border/60">
                {result.factors.map((f, i) => {
                  const { text, Icon, color } = EFFECT[f.effect]
                  return (
                    <li key={i} className="flex items-center justify-between gap-4 py-2.5 text-sm">
                      <span className="text-foreground">{f.label}{f.value && `: ${f.value}`}</span>
                      <span className={`flex shrink-0 items-center gap-1 font-semibold ${color}`}><Icon className="size-4" aria-hidden="true" /> {text}</span>
                    </li>
                  )
                })}
              </ul>
            </section>

            <section aria-labelledby="screening-title" className="rounded-2xl border border-border bg-card p-5 sm:p-6">
              <h2 id="screening-title" className="text-lg font-bold text-foreground">
                {screening.eligible ? 'Meets' : 'Does not meet'} the USPSTF screening criteria
              </h2>
              <ul className="mt-3 space-y-2 text-sm">
                {screening.checks.map((c) => (
                  <li key={c.label} className="flex items-center gap-2 text-foreground">
                    {c.met ? <Check className="size-4 shrink-0 text-primary" aria-hidden="true" /> : <X className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />}
                    {c.label}<span className="sr-only">: {c.met ? 'met' : 'not met'}</span>
                  </li>
                ))}
              </ul>
              <p className="mt-3 text-xs text-muted-foreground">
                Fitness for treatment is not checked here.{' '}
                <a href={USPSTF_SOURCE.url} target="_blank" rel="noreferrer" className="text-primary underline underline-offset-2">{USPSTF_SOURCE.label}</a>
              </p>
            </section>

            <section aria-labelledby="answers-title" className="rounded-2xl border border-border bg-card p-5 sm:p-6">
              <h2 id="answers-title" className="text-lg font-bold text-foreground">What the person told us</h2>
              <dl className="mt-3 grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
                {[
                  ['Smoking', `${smokingText(answers)}, ${answers.packYears} pack-years`],
                  ['BMI', String(answers.bmi)],
                  ['Conditions', answers.conditions.join(', ') || 'None reported'],
                  ['Medicines', answers.medicines.join(', ') || 'None reported'],
                ].map(([term, value]) => (
                  <div key={term}><dt className="text-muted-foreground">{term}</dt><dd className="font-medium text-foreground">{value}</dd></div>
                ))}
              </dl>
            </section>
          </div>

          <div className="space-y-6">
            {item.decisions.length > 0 && (
              <section aria-labelledby="decisions-title" className="space-y-3">
                <h2 id="decisions-title" className="text-lg font-bold text-foreground">Recorded {item.decisions.length === 1 ? 'decision' : 'decisions'}</h2>
                <ol className="space-y-3">{item.decisions.map((d) => <Decision key={d.id} decision={d} />)}</ol>
              </section>
            )}
            {item.decisions.length > 0 ? (
              <details>
                <summary className="cursor-pointer text-sm font-semibold text-primary">Record a new decision</summary>
                <div className="mt-4"><ReviewForm key={item.decisions.length} caseId={item.id} modelTier={result.tier} answers={answers} /></div>
              </details>
            ) : (
              <ReviewForm caseId={item.id} modelTier={result.tier} answers={answers} />
            )}
          </div>
        </div>
      </div>
    </CasesShell>
  )
}
