'use client'

import React, { useState } from 'react'
import Link from 'next/link'
import {
  Stethoscope,
  Home,
  ChevronRight,
  ArrowRight,
  AlertTriangle,
  Lightbulb,
  Workflow,
  ShieldCheck,
  Activity,
  Layers,
  CheckCircle2,
  FileCheck,
  TrendingUp,
  BrainCircuit,
  Eye,
} from 'lucide-react'
import { Logo } from '@/components/shared/logo'
import { ThemeToggle } from '@/components/shared/theme-toggle'
import { Badge } from '@/components/ui/badge'
import { Card, CardHeader, CardTitle, CardContent, CardFooter } from '@/components/ui/card'
import { buttonVariants } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { formatProbability, formatRisk } from '@/lib/risk-display'
import { DEMO_CASES, type DemoTier } from '@/lib/data/clinician-demo-cases'

const TIER_PLAN: Record<DemoTier, { label: string; color: string; action: string; guidance: string }> = {
  REFER: {
    label: 'High Risk',
    color: 'bg-destructive/15 text-destructive border-destructive/30',
    action: 'Evaluate for low-dose CT and pulmonology referral',
    guidance: 'Confirm smoking history, symptoms and fitness for follow-up before ordering a scan. Most people in this group do not have lung cancer.',
  },
  REVIEW: {
    label: 'Moderate Risk',
    color: 'bg-amber-500/15 text-amber-700 dark:text-amber-400 border-amber-500/30',
    action: 'Clinical review and shared decision-making',
    guidance: 'Check screening eligibility and symptoms, then agree a follow-up date with the patient. About half of the cases in the test set were in this group.',
  },
  'RULE-OUT': {
    label: 'Low Risk',
    color: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/30',
    action: 'Routine care and advice to stay smoke-free',
    guidance: 'A Low Risk estimate does not rule out lung cancer. Symptoms such as coughing blood or unexplained weight loss need review whatever the result.',
  },
}

export function ClinicianDemoClient() {
  const [selectedPatient, setSelectedPatient] = useState<number>(0)

  const active = DEMO_CASES[selectedPatient]
  const plan = TIER_PLAN[active.tier]

  return (
    <div className="min-h-screen xp-shell flex flex-col selection:bg-primary/20">
      {/* Top Portal Navigation Bar */}
      <header className="sticky top-0 z-40 w-full border-b border-gray-100/80 dark:border-slate-800/80 bg-white/85 dark:bg-slate-950/85 backdrop-blur-md shadow-xs">
        <div className="container mx-auto flex h-16 sm:h-18 items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <Logo size="sm" variant="compact" href="/" />
            <div className="hidden sm:flex items-center gap-2 pl-3 border-l border-border/80">
              <span className="text-sm font-semibold text-foreground">Clinicians & Specialists Portal</span>
              <Badge variant="outline" className="border-teal-500/40 text-teal-600 dark:text-teal-400 bg-teal-50 dark:bg-teal-950/40 text-[11px]">
                Demo
              </Badge>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span className="text-xs text-muted-foreground font-medium hidden sm:inline">Interactive Pitch View</span>
            <ThemeToggle />
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="flex-1 container mx-auto px-4 sm:px-6 py-6 sm:py-10 max-w-6xl space-y-8">
        {/* Hero Section */}
        <div className="text-center space-y-4 max-w-3xl mx-auto pt-2">
          <div className="inline-flex items-center gap-2 rounded-full bg-sky-500/10 px-4 py-1.5 text-xs font-bold text-sky-700 dark:text-sky-400 border border-sky-500/20">
            <Stethoscope className="size-3.5" />
            <span>Interpretable Machine Learning & Clinical Oversight</span>
          </div>

          <h1 className="text-3xl sm:text-4xl md:text-5xl font-black tracking-tight text-foreground">
            Explainable AI Oversight <br />
            <span className="bg-gradient-to-r from-sky-600 via-primary to-teal-600 bg-clip-text text-transparent">
              With 3-Tier Clinical Policies
            </span>
          </h1>

          <p className="text-base sm:text-lg text-slate-600 dark:text-slate-300 leading-relaxed">
            Replacing opaque &ldquo;black-box&rdquo; predictions with transparent SHAP feature attributions, enabling pulmonologists to make defensible, evidence-backed referral decisions.
          </p>
        </div>

        {/* 3 Core Structural Cards: Problem, Solution, Workflow */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-4">
          {/* 1. The Prevailing Problem */}
          <Card className="rounded-2xl border-rose-200/80 dark:border-rose-950/60 bg-white/80 dark:bg-slate-900/80 shadow-xs hover:shadow-md transition-all flex flex-col justify-between">
            <CardHeader className="space-y-3 pb-3">
              <div className="size-11 rounded-xl bg-rose-500/10 text-rose-600 dark:text-rose-400 flex items-center justify-center shadow-2xs">
                <AlertTriangle className="size-5" />
              </div>
              <span className="text-xs font-bold uppercase tracking-wider text-rose-600 dark:text-rose-400">
                1. The Prevailing Problem
              </span>
              <CardTitle className="text-xl font-bold text-foreground">
                Black-Box Models & Bottlenecks
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              <p>
                Specialists distrust complex neural networks that spit out raw risk percentages without clinical rationale. Without explanation, doctors cannot defend the diagnosis medico-legally.
              </p>
              <p>
                Meanwhile, unstratified patient backlogs overwhelm hospital imaging departments with false-positive inquiries, crowding out true high-risk cases.
              </p>
            </CardContent>
            <CardFooter className="pt-2 text-xs font-semibold text-rose-600 dark:text-rose-400 flex items-center gap-1 border-t border-border/40">
              <span>Erosion of clinical confidence</span>
            </CardFooter>
          </Card>

          {/* 2. The Solution */}
          <Card className="rounded-2xl border-teal-200/80 dark:border-teal-950/60 bg-white/80 dark:bg-slate-900/80 shadow-xs hover:shadow-md transition-all flex flex-col justify-between">
            <CardHeader className="space-y-3 pb-3">
              <div className="size-11 rounded-xl bg-teal-500/10 text-teal-600 dark:text-teal-400 flex items-center justify-center shadow-2xs">
                <Lightbulb className="size-5" />
              </div>
              <span className="text-xs font-bold uppercase tracking-wider text-teal-600 dark:text-teal-400">
                2. The Solution
              </span>
              <CardTitle className="text-xl font-bold text-foreground">
                SHAP Interpretability & 3-Tier Policy
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              <p>
                Lungent uses an interpretable ensemble (XGBoost, LightGBM, CatBoost) coupled with exact SHAP game-theoretic value calculations.
              </p>
              <p>
                Every prediction is accompanied by a transparent factor waterfall, mapped directly to an actionable 3-tier policy: <strong>RULE-OUT, REVIEW, or REFER</strong>.
              </p>
            </CardContent>
            <CardFooter className="pt-2 text-xs font-semibold text-teal-600 dark:text-teal-400 flex items-center gap-1 border-t border-border/40">
              <span>Auditable, calibrated decision support</span>
            </CardFooter>
          </Card>

          {/* 3. How It Solves It */}
          <Card className="rounded-2xl border-indigo-200/80 dark:border-indigo-950/60 bg-white/80 dark:bg-slate-900/80 shadow-xs hover:shadow-md transition-all flex flex-col justify-between">
            <CardHeader className="space-y-3 pb-3">
              <div className="size-11 rounded-xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shadow-2xs">
                <Workflow className="size-5" />
              </div>
              <span className="text-xs font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                3. How It Solves It
              </span>
              <CardTitle className="text-xl font-bold text-foreground">
                Specialist Review Workflow
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2.5 text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              <div className="flex items-start gap-2">
                <span className="font-bold text-foreground shrink-0">Step 1:</span>
                <span><strong>Queue Ingestion:</strong> Ingests triaged community referrals pre-sorted by empirical risk probability.</span>
              </div>
              <div className="flex items-start gap-2">
                <span className="font-bold text-foreground shrink-0">Step 2:</span>
                <span><strong>SHAP Diagnostics:</strong> Clinician audits positive risk factors (e.g. tobacco duration) vs protective factors.</span>
              </div>
              <div className="flex items-start gap-2">
                <span className="font-bold text-foreground shrink-0">Step 3:</span>
                <span><strong>Action Sign-Off:</strong> Clinician confirms tier, schedules LDCT scanner time, or adjusts the follow-up interval.</span>
              </div>
            </CardContent>
            <CardFooter className="pt-2 text-xs font-semibold text-indigo-600 dark:text-indigo-400 flex items-center gap-1 border-t border-border/40">
              <span>Clinician-in-the-loop safety</span>
            </CardFooter>
          </Card>
        </div>

        {/* Interactive Case Inspector with SHAP Factors */}
        <div className="rounded-3xl border border-gray-200/80 dark:border-slate-800 bg-white/90 dark:bg-slate-900/90 p-6 sm:p-8 shadow-sm space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-border/60">
            <div>
              <h2 className="text-xl sm:text-2xl font-bold text-foreground flex items-center gap-2">
                <BrainCircuit className="size-5 text-primary" />
                <span>Interpretable ML Feature Attribution (SHAP Inspector)</span>
              </h2>
              <p className="text-xs sm:text-sm text-muted-foreground">
                Three synthetic patients with saved output from the prediction API. Nobody here is real.
              </p>
            </div>

            <div className="flex items-center gap-2">
              {DEMO_CASES.map((c, idx) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setSelectedPatient(idx)}
                  className={cn(
                    'px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer border',
                    selectedPatient === idx
                      ? 'bg-primary text-primary-foreground border-primary shadow-xs'
                      : 'bg-muted/60 text-muted-foreground border-border/60 hover:bg-muted'
                  )}
                >
                  {c.name} ({TIER_PLAN[c.tier].label})
                </button>
              ))}
            </div>
          </div>

          {/* Interactive Factor Inspector */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Left Column: Patient & SHAP Bar Visualizer */}
            <div className="lg:col-span-7 space-y-5">
              <div className="flex items-center justify-between pb-2 border-b border-border/40">
                <div>
                  <h3 className="text-lg font-bold text-foreground">{active.name}</h3>
                  <p className="text-xs text-muted-foreground font-mono">Synthetic case {active.id} • {active.sex}, Age {active.age}</p>
                </div>
                <div className="text-right">
                  <span className="text-[11px] text-muted-foreground block font-medium">Model estimate</span>
                  <span className="text-lg font-black tabular-nums text-foreground">{formatRisk(active.probability)}</span>
                  <span className="block text-xs text-muted-foreground">{formatProbability(active.probability)}</span>
                </div>
              </div>

              {/* SHAP Factors */}
              <div className="space-y-3">
                <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                  <Eye className="size-3.5 text-primary" />
                  <span>What raised or lowered the estimate</span>
                </span>

                <div className="space-y-2">
                  {active.factors.map((f, i) => (
                    <div key={i} className="p-3 rounded-xl border border-border/60 bg-muted/30 flex items-center justify-between gap-4">
                      <span className="text-xs sm:text-sm font-medium text-foreground">{f.name}: {f.value}</span>
                      <div className="flex items-center gap-2 shrink-0">
                        <span
                          className={cn(
                            'font-mono text-xs font-bold px-2.5 py-0.5 rounded-md',
                            f.effect > 0
                              ? 'bg-rose-500/15 text-rose-700 dark:text-rose-400'
                              : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400'
                          )}
                        >
                          {f.effect > 0 ? 'Raises' : 'Lowers'} {Math.abs(f.effect).toFixed(3)}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Right Column: 3-Tier Policy Recommendation */}
            <div className="lg:col-span-5 rounded-2xl border border-sky-500/20 bg-sky-50/40 dark:bg-sky-950/30 p-5 sm:p-6 space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-sky-700 dark:text-sky-400">
                  3-Tier Policy Recommendation
                </span>
                <Badge variant="outline" className={cn('text-xs font-bold px-3 py-1 rounded-full border', plan.color)}>
                  {plan.label}
                </Badge>
              </div>

              <h4 className="text-base font-bold text-foreground">
                {plan.action}
              </h4>

              <div className="p-3 rounded-xl bg-white/80 dark:bg-slate-900/80 border border-sky-200/60 dark:border-sky-900/40 text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                {plan.guidance}
              </div>

              <div className="pt-2">
                <Link
                  href="/clinical/cases"
                  className={buttonVariants({
                    variant: 'default',
                    size: 'sm',
                    className: 'w-full font-semibold text-xs rounded-xl shadow-xs justify-between',
                  })}
                >
                  <span className="flex items-center gap-1.5">
                    <Stethoscope className="size-3.5" />
                    <span>Review and decide on a case</span>
                  </span>
                  <ArrowRight className="size-3.5" />
                </Link>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Navigation CTAs */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-4 border-t border-border/60">
          <Link
            href="/"
            className={buttonVariants({
              variant: 'outline',
              size: 'default',
              className: 'rounded-xl font-semibold text-sm',
            })}
          >
            <Home className="size-4 mr-2" />
            <span>Back to Lungent Home</span>
          </Link>

          <div className="flex items-center gap-3">
            <Link
              href="/portal/admin"
              className={buttonVariants({
                variant: 'outline',
                size: 'default',
                className: 'rounded-xl font-semibold text-sm hover:border-primary/40',
              })}
            >
              <span>Next: View Admin Demo</span>
              <ChevronRight className="size-4 ml-1" />
            </Link>
          </div>
        </div>
      </main>
    </div>
  )
}

