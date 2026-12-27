/**
 * Public performance figures for the CancerDePulmo research model.
 * Internal numbers are copied from the `internal_test` block of
 * backend/artifacts/meta_metrics.json; tests/unit/model-evidence.test.ts checks
 * they still match. Do not type a performance number anywhere else.
 */
export const INTERNAL_TEST = {
  cohort: 'CDC BRFSS 2024, held-out test set',
  n: 80_121,
  cases: 68,
  rocAuc: 0.954,
  rocAucCi: [0.928, 0.969],
  gates: [
    {
      name: 'Not rated Low Risk',
      meaning: 'Moderate or High Risk: a clinician should look',
      flagged: 0.41,
      casesFound: 68,
      sensitivity: 1,
      sensitivityCi: [0.947, 1],
      specificity: 0.59,
    },
    {
      name: 'Rated High Risk',
      meaning: 'Referred for low-dose CT evaluation',
      flagged: 0.018,
      casesFound: 33,
      sensitivity: 0.485,
      sensitivityCi: [0.362, 0.61],
      specificity: 0.982,
    },
  ],
} as const

/** Reported by the research team. No results file is in the repository yet. */
export const EXTERNAL_TEST = {
  cohort: 'CDC BRFSS 2023 (LLCP2023)',
  n: 433_323,
  cases: 395,
  casesFound: 373,
  rocAuc: 0.85,
  sensitivity: 0.944,
} as const
