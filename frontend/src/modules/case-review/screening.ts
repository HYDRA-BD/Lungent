import type { CaseAnswers } from './types'

export const USPSTF_SOURCE = {
  label: 'USPSTF lung cancer screening, 2021',
  url: 'https://www.uspreventiveservicestaskforce.org/uspstf/recommendation/lung-cancer-screening',
}

/** Age 50-80, at least 20 pack-years, and smokes now or stopped within 15 years. */
export function screeningCriteria(a: Pick<CaseAnswers, 'age' | 'packYears' | 'smoking' | 'yearsSinceQuit'>) {
  const checks = [
    { label: 'Age 50 to 80', met: a.age >= 50 && a.age <= 80 },
    { label: 'At least 20 pack-years', met: a.packYears >= 20 },
    {
      label: 'Smokes now, or stopped within 15 years',
      met: a.smoking === 'current' || (a.smoking === 'former' && a.yearsSinceQuit !== null && a.yearsSinceQuit <= 15),
    },
  ]
  return { eligible: checks.every((c) => c.met), checks }
}
