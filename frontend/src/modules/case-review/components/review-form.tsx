'use client'

import * as React from 'react'
import { useRouter } from 'next/navigation'
import { Alert } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { decideAction } from '../actions'
import { checkMedicines, needsAcknowledgement, smokingChanges, splitMedicines, type Finding, type FindingLevel } from '../medication-check'
import { BUPROPION_CONCERNS, RULES_REVIEWED_BY, SOURCES, type BupropionConcern } from '../medication-rules'
import { ACTIONS, TIER_LABEL, type CaseAction, type CaseAnswers, type Tier } from '../types'
import { Choice } from './choice'

const LEVEL: Record<FindingLevel, [string, React.ComponentProps<typeof Badge>['variant']]> = {
  avoid: ['Do not use', 'destructive'],
  urgent: ['Urgent specialist advice', 'destructive'],
  specialist: ['Ask the specialist', 'warning'],
  review: ['Review this medicine', 'warning'],
  'not-checked': ['Not checked', 'secondary'],
  'no-routine-action': ['No routine action', 'outline'],
}

export function Findings({ findings }: { findings: Finding[] }) {
  return (
    <ul className="divide-y divide-border/60 rounded-xl border border-border/80">
      {findings.map((f, i) => (
        <li key={i} className="space-y-1 p-3.5 text-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-semibold text-foreground">{f.medicine}</span>
            <Badge size="sm" variant={LEVEL[f.level][1]}>{LEVEL[f.level][0]}</Badge>
          </div>
          <p className="text-muted-foreground">
            {f.why}{' '}
            {f.source && <a href={SOURCES[f.source].url} target="_blank" rel="noreferrer" className="text-primary underline underline-offset-2">{SOURCES[f.source].label}</a>}
          </p>
        </li>
      ))}
    </ul>
  )
}

const tomorrow = () => new Date(Date.now() + 86_400_000).toISOString().slice(0, 10)

export function ReviewForm({ caseId, modelTier, answers }: { caseId: string; modelTier: Tier; answers: CaseAnswers }) {
  const router = useRouter()
  const id = React.useId()
  const [medicineText, setMedicineText] = React.useState(answers.medicines.join(', '))
  const [bupropion, setBupropion] = React.useState(false)
  const [concerns, setConcerns] = React.useState<BupropionConcern[]>([])
  const [acknowledged, setAcknowledged] = React.useState(false)
  const [tier, setTier] = React.useState<Tier>(modelTier)
  const [actions, setActions] = React.useState<CaseAction[]>([])
  const [date, setDate] = React.useState('')
  const [reason, setReason] = React.useState('')
  const [error, setError] = React.useState<string | null>(null)
  const [busy, startSaving] = React.useTransition()

  const medicines = splitMedicines(medicineText)
  const changes = smokingChanges(answers)
  const findings = checkMedicines({ medicines, smokingChanges: changes, bupropionPlanned: bupropion, bupropionConcerns: concerns })
  const mustAcknowledge = needsAcknowledgement(findings)

  // An acknowledgement covers only the alerts that were on screen when it was given.
  const edit = <T,>(set: (value: T) => void) => (value: T) => {
    set(value)
    setAcknowledged(false)
  }
  const toggle = (action: CaseAction, on: boolean) =>
    setActions((all) => (!on ? all.filter((a) => a !== action) : action === 'none' ? ['none'] : [...all.filter((a) => a !== 'none'), action]))

  const submit = (event: React.FormEvent) => {
    event.preventDefault()
    setError(null)
    startSaving(async () => {
      try {
        const result = await decideAction({
          caseId, tier, actions, reason, medicines,
          followUpDate: actions.includes('followUp') && date ? date : null,
          bupropionPlanned: bupropion,
          bupropionConcerns: bupropion ? concerns : [],
          medicinesAcknowledged: mustAcknowledge && acknowledged,
        })
        if (!result.ok) return setError(result.error)
        router.refresh()
      } catch {
        setError('Could not reach the server, so nothing was saved. Your entries are still here: try again.')
      }
    })
  }

  return (
    <form onSubmit={submit} onChange={() => setError(null)} noValidate className="space-y-8 rounded-2xl border border-border bg-card p-5 sm:p-6">
      <section aria-labelledby={`${id}-med`} className="space-y-4">
        <div>
          <h2 id={`${id}-med`} className="text-lg font-bold text-foreground">1. Check medicines</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {changes ? 'Some medicine levels change when a person stops smoking.' : 'This person is not a recent smoker, so only bupropion is checked.'}
          </p>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={`${id}-medicines`}>Current medicines</Label>
          <Textarea id={`${id}-medicines`} rows={2} maxLength={1000} placeholder="Separate with commas" value={medicineText} onChange={(e) => edit(setMedicineText)(e.target.value)} />
        </div>
        <Choice type="checkbox" checked={bupropion} onChange={edit(setBupropion)}>Bupropion is being considered to help stop smoking</Choice>
        {bupropion && (
          <fieldset className="space-y-2">
            <legend className="mb-2 text-sm font-semibold text-foreground">Does any of this apply?</legend>
            {(Object.keys(BUPROPION_CONCERNS) as BupropionConcern[]).map((key) => (
              <Choice key={key} type="checkbox" checked={concerns.includes(key)} onChange={(on) => edit(setConcerns)(on ? [...concerns, key] : concerns.filter((c) => c !== key))}>{BUPROPION_CONCERNS[key]}</Choice>
            ))}
          </fieldset>
        )}
        <div aria-live="polite" className="space-y-3">
          {findings.length > 0 && <Findings findings={findings} />}
          {mustAcknowledge && <Checkbox checked={acknowledged} onChange={(e) => setAcknowledged(e.target.checked)} label="I have reviewed these medicine alerts" />}
        </div>
        <p className="text-xs text-muted-foreground">
          A short reference check, not a full interaction check, and it gives no dose advice.
          {!RULES_REVIEWED_BY && ' A pharmacist has not yet reviewed this table.'}
        </p>
      </section>

      <section aria-labelledby={`${id}-decide`} className="space-y-5 border-t border-border/60 pt-6">
        <h2 id={`${id}-decide`} className="text-lg font-bold text-foreground">2. Decide</h2>
        <fieldset className="space-y-2">
          <legend className="mb-2 text-sm font-semibold text-foreground">Your risk level</legend>
          <div className="grid gap-2 sm:grid-cols-3">
            {(Object.keys(TIER_LABEL) as Tier[]).map((t) => (
              <Choice key={t} type="radio" name={`${id}-tier`} checked={tier === t} onChange={() => setTier(t)}>
                {TIER_LABEL[t]}
                {t === modelTier && <span className="block text-xs font-normal text-muted-foreground">Model result</span>}
              </Choice>
            ))}
          </div>
        </fieldset>
        <fieldset className="space-y-2">
          <legend className="mb-2 text-sm font-semibold text-foreground">Next steps</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {(Object.keys(ACTIONS) as CaseAction[]).map((a) => (
              <Choice key={a} type="checkbox" checked={actions.includes(a)} onChange={(on) => toggle(a, on)}>{ACTIONS[a]}</Choice>
            ))}
          </div>
        </fieldset>
        {actions.includes('followUp') && (
          <div className="max-w-xs space-y-1.5">
            <Label htmlFor={`${id}-date`} required>Follow-up date</Label>
            <Input id={`${id}-date`} type="date" min={tomorrow()} value={date} onChange={(e) => setDate(e.target.value)} />
          </div>
        )}
        <div className="space-y-1.5">
          <Label htmlFor={`${id}-reason`} required={tier !== modelTier}>{tier === modelTier ? 'Notes (optional)' : 'Why are you changing the risk level?'}</Label>
          <Textarea id={`${id}-reason`} rows={3} maxLength={2000} value={reason} onChange={(e) => setReason(e.target.value)} />
        </div>
        {error && <Alert variant="destructive">{error}</Alert>}
        <Button type="submit" loading={busy} className="w-full sm:w-auto">Save decision</Button>
        <p className="text-xs text-muted-foreground">Saved decisions cannot be edited. To correct one, record a new decision. Saving does not send a referral to a hospital.</p>
      </section>
    </form>
  )
}
