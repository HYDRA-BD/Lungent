'use client'

import React from 'react'
import { motion } from 'motion/react'
import { Sparkles } from 'lucide-react'
import { EXTERNAL_TEST, INTERNAL_TEST } from '@/lib/data/model-evidence'
import { SectionContainer } from '@/components/layouts/section-container'

const pct = (n: number) => `${(n * 100).toFixed(1)}%`

export function ModelPerformanceSection() {
  return (
    <section className="relative pt-4 pb-4 sm:pb-6 overflow-hidden">
      {/* Pulmonary Ambient Glow */}
      
      <SectionContainer size="lg">
        {/* Section Header */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-60px' }}
          transition={{ duration: 0.5, ease: 'easeOut' }}
          className="text-center max-w-3xl mx-auto space-y-4 mb-12 sm:mb-14"
        >
          {/* Research-Grade Validation Badge */}
          <div className="inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-xs sm:text-sm font-bold border border-primary/30 bg-primary/10 text-primary shadow-xs">
            <Sparkles className="size-3.5 text-primary" />
            <span>Research-Grade Validation</span>
          </div>

          <h2 className="text-3xl sm:text-4xl lg:text-5xl font-black tracking-tight text-foreground font-sans">
            CancerDePulmo Model Performance
          </h2>

          <p className="text-base sm:text-lg text-muted-foreground leading-relaxed">
            How the research model behind Lungent performed on people it had not seen, including where it
            falls short. These are retrospective survey results, not a clinical trial.
          </p>

          {/* Validation Train/Test Split Explanatory Banner */}
          <div className="mt-4 p-3.5 rounded-2xl border border-primary/25 bg-primary/10 text-xs sm:text-sm text-foreground inline-block font-medium">
            Trained on the 2024 CDC BRFSS survey, then tested on held-out 2024 records and on the separate 2023 survey. Cancer status in BRFSS is self-reported.
          </div>
        </motion.div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
          <article className="rounded-3xl border border-border xp-panel p-6 sm:p-8 space-y-4">
            <h3 className="text-xl sm:text-2xl font-black text-foreground tracking-tight">Held-out test, 2024</h3>
            <p className="text-5xl font-black text-primary tracking-tight tabular-nums">{INTERNAL_TEST.rocAuc}</p>
            <p className="text-sm text-muted-foreground leading-relaxed">
              ROC-AUC (95% CI {INTERNAL_TEST.rocAucCi[0]} to {INTERNAL_TEST.rocAucCi[1]}), where 0.5 is a coin toss and 1 is
              perfect. {INTERNAL_TEST.n.toLocaleString('en-US')} people, {INTERNAL_TEST.cases} with lung cancer.
            </p>
          </article>
          <article className="rounded-3xl border border-border xp-panel p-6 sm:p-8 space-y-4">
            <h3 className="text-xl sm:text-2xl font-black text-foreground tracking-tight">Different year, 2023</h3>
            <p className="text-5xl font-black text-primary tracking-tight tabular-nums">{EXTERNAL_TEST.rocAuc}</p>
            <p className="text-sm text-muted-foreground leading-relaxed">
              ROC-AUC on {EXTERNAL_TEST.n.toLocaleString('en-US')} records. The model flagged {EXTERNAL_TEST.casesFound} of{' '}
              {EXTERNAL_TEST.cases} cases ({pct(EXTERNAL_TEST.sensitivity)}). We have not yet published how many people without
              cancer were flagged at the same setting, so read that figure with care.
            </p>
          </article>
        </div>

        <div className="rounded-3xl border border-border xp-panel p-6 sm:p-8 space-y-5 mb-10">
          <div className="space-y-1.5">
            <h3 className="text-xl sm:text-2xl font-black text-foreground tracking-tight">What each risk level catches</h3>
            <p className="text-sm text-muted-foreground">Held-out 2024 test set. Catching more cases always means flagging more healthy people.</p>
          </div>
          <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Performance by risk level">
            <table className="w-full min-w-[620px] text-left text-sm">
              <thead className="text-muted-foreground">
                <tr className="border-b border-border">
                  <th scope="col" className="py-3 pr-4 font-semibold">Result</th>
                  <th scope="col" className="py-3 pr-4 font-semibold">People flagged</th>
                  <th scope="col" className="py-3 pr-4 font-semibold">Cases caught (sensitivity)</th>
                  <th scope="col" className="py-3 font-semibold">Healthy people not flagged (specificity)</th>
                </tr>
              </thead>
              <tbody>
                {INTERNAL_TEST.gates.map((gate) => (
                  <tr key={gate.name} className="border-b border-border/60 last:border-0 align-top">
                    <th scope="row" className="py-4 pr-4 font-bold text-foreground">
                      {gate.name}
                      <span className="block font-normal text-muted-foreground">{gate.meaning}</span>
                    </th>
                    <td className="py-4 pr-4 tabular-nums text-foreground">{pct(gate.flagged)}</td>
                    <td className="py-4 pr-4 tabular-nums text-foreground">
                      {pct(gate.sensitivity)}
                      <span className="block text-muted-foreground">
                        {gate.casesFound} of {INTERNAL_TEST.cases}, 95% CI {pct(gate.sensitivityCi[0])} to {pct(gate.sensitivityCi[1])}
                      </span>
                    </td>
                    <td className="py-4 tabular-nums text-foreground">{pct(gate.specificity)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-sm text-muted-foreground leading-relaxed">
            No case was rated Low Risk in this test, but {INTERNAL_TEST.cases} cases is a small number. A Low Risk result does
            not rule out cancer. About half of the cases were rated Moderate, not High, which is why Moderate results also need
            a clinician.
          </p>
        </div>

        {/* TASK 6: RESEARCH CONTEXT & BANGLADESH ROADMAP */}
        <motion.div
          initial={{ opacity: 0, y: 25 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-40px' }}
          transition={{ duration: 0.5, delay: 0.25 }}
          className="space-y-12 py-12 mb-10"
        >
          <header className="max-w-[780px]">
            <h3 className="xp-display">
              Research Foundation &amp; Bangladesh Transferability Roadmap
            </h3>
            <p className="xp-lead">
              Primary research lineage, training cohort context, and geographic retraining architecture.
            </p>
          </header>

          <ul className="xp-stat-list max-w-none">
            <li className="xp-stat xp-stat-text">
              <b>Research Core</b>
              <p>
                The core fundamentals and architecture of Lungent were built during the extensive research work for the CancerDePulmo project. This established a non-imaging tabular risk stratification pipeline.
              </p>
            </li>
            <li className="xp-stat xp-stat-text">
              <b>USA Data</b>
              <p>
                Our current model is trained on the CDC BRFSS dataset (USA). This is why the environmental exposure features reference longitudinal USA AQI history and EPA air quality parameters.
              </p>
            </li>
            <li className="xp-stat xp-stat-text">
              <b>Bangladesh</b>
              <p>
                Because Lungent uses an interpretable, non-imaging framework, we can easily swap the training data. As soon as localized datasets for Bangladesh become available, we can retrain the model to use Bangladeshi air quality and demographic data without changing the core platform architecture.
              </p>
            </li>
          </ul>
        </motion.div>

        {/* Clinical Safety Safeguards */}
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-40px' }}
          transition={{ duration: 0.5, delay: 0.3 }}
          className="space-y-12 py-12"
        >
          <header className="max-w-[780px]">
            <h4 className="xp-display">
              Clinical Context &amp; Algorithmic Safety Rationale
            </h4>
            <p className="xp-lead">
              Built to catch high-risk cases early while protecting underserved communities.
            </p>
          </header>

          <ul className="xp-stat-list max-w-none">
            <li className="xp-stat">
              <b>0 of 68</b>
              <p>
                Cautious Low Risk boundary: no lung cancer case in the held-out test set was rated Low Risk. The trade-off is that about 4 in 10 people are asked to follow up.
              </p>
            </li>
            <li className="xp-stat xp-stat-text">
              <b>22 of 395</b>
              <p>
                Missed cases: in the separate 2023 survey, the model did not flag 22 of 395 cases. No screening tool catches everyone, so symptoms always need a doctor.
              </p>
            </li>
            <li className="xp-stat xp-stat-text">
              <b>85% Floor</b>
              <p>
                Equity Safeguards: The system enforces an 85% sensitivity equity floor constraint to prevent algorithmic disparities across rural, lower-income, and historically underserved patient groups.
              </p>
            </li>
          </ul>
        </motion.div>
      </SectionContainer>
    </section>
  )
}
