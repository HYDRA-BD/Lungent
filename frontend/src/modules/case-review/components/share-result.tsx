'use client'

import * as React from 'react'
import { CheckCircle2, Send } from 'lucide-react'
import { Alert } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { shareResultAction } from '../actions'
import { splitMedicines } from '../medication-check'
import { SYMPTOMS, type SmokingStatus, type Symptom } from '../types'
import type { ShareInput } from '../validation'
import { Choice } from './choice'

const SMOKING: [SmokingStatus, string][] = [['current', 'Yes, I smoke now'], ['former', 'I used to smoke'], ['never', 'I have never smoked']]

/** Sends a result to a clinician, only when the person asks for it. */
export function ShareResult({ answers, onShared }: { answers: ShareInput['answers']; onShared: () => void }) {
  const [open, setOpen] = React.useState(false)
  const [smoking, setSmoking] = React.useState<SmokingStatus | null>(null)
  const [years, setYears] = React.useState('')
  const [symptoms, setSymptoms] = React.useState<Symptom[]>([])
  const [medicines, setMedicines] = React.useState('')
  const [consent, setConsent] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const [reference, setReference] = React.useState<string | null>(null)
  const [busy, startSharing] = React.useTransition()
  const id = React.useId()

  if (reference) {
    return (
      <div role="status" className="rounded-3xl border border-border/80 bg-card p-6 sm:p-7 shadow-xs">
        <p className="flex items-center gap-2 text-lg font-bold text-foreground">
          <CheckCircle2 className="size-5 text-primary" aria-hidden="true" /> Shared for review
        </p>
        <p className="mt-2 text-sm text-muted-foreground">
          Your case reference is <strong className="font-mono text-foreground">{reference}</strong>. The outcome will appear at the top of this page. If your symptoms are severe or getting worse, do not wait for it: get medical help now.
        </p>
      </div>
    )
  }

  const submit = (event: React.FormEvent) => {
    event.preventDefault()
    if (!smoking) return setError('Please choose your smoking status.')
    if (smoking === 'former' && years.trim() === '') return setError('Please enter how many years ago you stopped.')
    if (!consent) return setError('Please confirm that you agree to share this result.')
    setError(null)
    startSharing(async () => {
      try {
        const result = await shareResultAction({
          consent, answers, smoking, symptoms,
          yearsSinceQuit: smoking === 'former' ? Number(years) : null,
          medicines: splitMedicines(medicines),
        })
        if (!result.ok) return setError(result.error)
        setReference(result.data.reference)
        onShared()
      } catch {
        setError('Could not reach the server, so nothing was shared. Check your connection and try again.')
      }
    })
  }

  return (
    <section aria-labelledby={`${id}-title`} className="rounded-3xl border border-border/80 bg-card p-6 sm:p-7 shadow-xs">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 id={`${id}-title`} className="text-lg font-bold text-foreground">Ask a clinician to review this</h3>
          <p className="mt-1 text-sm text-muted-foreground">Nothing is saved unless you choose to share it.</p>
        </div>
        {!open && <Button type="button" onClick={() => setOpen(true)}>Share my result</Button>}
      </div>

      {open && (
        <form onSubmit={submit} onChange={() => setError(null)} noValidate className="mt-6 space-y-6 border-t border-border/60 pt-6">
          <fieldset className="space-y-3">
            <legend className="text-sm font-semibold text-foreground">Do you smoke?</legend>
            <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
              {SMOKING.map(([value, label]) => (
                <Choice key={value} type="radio" name={`${id}-smoking`} checked={smoking === value} onChange={() => setSmoking(value)}>{label}</Choice>
              ))}
            </div>
            {smoking === 'former' && (
              <div className="max-w-xs space-y-1.5">
                <Label htmlFor={`${id}-years`}>How many years ago did you stop?</Label>
                <Input id={`${id}-years`} type="number" inputMode="decimal" min={0} max={100} step="any" value={years} onChange={(e) => setYears(e.target.value)} />
              </div>
            )}
          </fieldset>

          <fieldset className="space-y-3">
            <legend className="text-sm font-semibold text-foreground">Do you have any of these?</legend>
            <div className="grid gap-2 sm:grid-cols-2">
              {(Object.keys(SYMPTOMS) as Symptom[]).map((key) => (
                <Choice key={key} type="checkbox" checked={symptoms.includes(key)} onChange={(on) => setSymptoms((all) => (on ? [...all, key] : all.filter((s) => s !== key)))}>{SYMPTOMS[key]}</Choice>
              ))}
            </div>
            {symptoms.includes('blood') && (
              <Alert variant="destructive">Coughing up blood needs medical care today. Please do not wait for this review.</Alert>
            )}
          </fieldset>

          <div className="space-y-1.5">
            <Label htmlFor={`${id}-medicines`}>Medicines you take (optional)</Label>
            <Textarea id={`${id}-medicines`} rows={2} maxLength={1000} aria-describedby={`${id}-medicines-help`} value={medicines} onChange={(e) => setMedicines(e.target.value)} />
            <p id={`${id}-medicines-help`} className="text-xs text-muted-foreground">Separate them with commas. Some medicines need a check when a person stops smoking. Do not stop any medicine because of this form.</p>
          </div>

          <div className="space-y-3 rounded-2xl bg-muted/50 p-4 text-sm">
            <p className="text-muted-foreground">
              <strong className="text-foreground">What is saved:</strong> your age, sex, BMI, smoking history, conditions, the answers above and your result, linked to your account. Your name, contact details and state are not included. You can withdraw it until a clinician has reviewed it.
            </p>
            <Checkbox checked={consent} onChange={(e) => setConsent(e.target.checked)} label="I agree to share this with clinicians on Lungent" />
          </div>

          {error && <Alert variant="destructive">{error}</Alert>}
          <div className="flex flex-wrap gap-3">
            <Button type="submit" loading={busy} leftIcon={<Send className="size-4" aria-hidden="true" />}>{busy ? 'Sharing' : 'Share for review'}</Button>
            <Button type="button" variant="ghost" disabled={busy} onClick={() => setOpen(false)}>Cancel</Button>
          </div>
        </form>
      )}
    </section>
  )
}
