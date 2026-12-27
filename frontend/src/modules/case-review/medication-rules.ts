/**
 * Medicines to look at when a person stops smoking.
 *
 * Transcribed on 2026-12-27 from the sources below. It has NOT yet been reviewed
 * by a pharmacist or clinician for this project. Published dose changes differ
 * between sources, so this table never states a dose.
 */
export const RULES_VERSION = '2026-12-27.1'
export const RULES_REVIEWED_BY: string | null = null

export const SOURCES = {
  sps: {
    label: 'NHS Specialist Pharmacy Service, 24 December 2026',
    url: 'https://www.sps.nhs.uk/articles/managing-specific-interactions-with-smoking/',
  },
  fda: {
    label: 'FDA bupropion SR label, November 2025',
    url: 'https://www.accessdata.fda.gov/drugsatfda_docs/label/2025/020358s070lbl.pdf',
  },
} as const

export type Level = 'urgent' | 'specialist' | 'review'

export interface StopSmokingRule {
  name: string
  /** Other names people may type: brands and salts. */
  also?: string[]
  level: Level
  why: string
}

export const STOP_SMOKING_RULES: StopSmokingRule[] = [
  { name: 'clozapine', also: ['clozaril', 'denzapine', 'zaponex'], level: 'urgent', why: 'Levels can rise after stopping smoking, with a risk of severe toxicity. The specialist must be told before the person stops, so blood levels can be checked.' },
  { name: 'theophylline', also: ['aminophylline', 'uniphyllin', 'theo-24', 'phyllocontin'], level: 'review', why: 'Levels can rise after stopping smoking, with a risk of toxicity. Blood levels should be monitored.' },
  { name: 'erlotinib', also: ['tarceva'], level: 'specialist', why: 'Smoking lowers the level of this medicine, so stopping changes the dose needed. Specialist advice is required.' },
  { name: 'pirfenidone', also: ['esbriet'], level: 'specialist', why: 'Levels are expected to be lower in people who smoke. Specialist advice is required.' },
  { name: 'vorasidenib', also: ['voranigo'], level: 'specialist', why: 'Smoking can lower the level of this medicine. The specialist should be told about the change.' },
  { name: 'cinacalcet', also: ['mimpara', 'sensipar'], level: 'specialist', why: 'A major effect is not expected, but the specialist should be told so hormone levels can be monitored.' },
  { name: 'olanzapine', also: ['zyprexa', 'zypadhera'], level: 'review', why: 'Side effects such as dizziness, sedation and low blood pressure can increase after stopping smoking.' },
  { name: 'warfarin', also: ['coumadin', 'marevan'], level: 'review', why: 'Bleeding can increase after stopping smoking. Check that INR monitoring is frequent enough to notice.' },
  { name: 'agomelatine', also: ['valdoxan'], level: 'review', why: 'Side effects such as dizziness, sedation and nausea can increase after stopping smoking.' },
  { name: 'chlorpromazine', also: ['largactil', 'thorazine'], level: 'review', why: 'Side effects such as sedation and movement symptoms can increase after stopping smoking.' },
  { name: 'flecainide', also: ['tambocor'], level: 'review', why: 'Dose-related side effects such as dizziness and visual disturbance can appear after stopping smoking.' },
  { name: 'fluvoxamine', also: ['faverin', 'luvox'], level: 'review', why: 'Dose-related side effects such as nausea and tremor can appear after stopping smoking.' },
  { name: 'haloperidol', also: ['haldol', 'serenace'], level: 'review', why: 'Drowsiness and movement symptoms can increase after stopping smoking.' },
  { name: 'melatonin', also: ['circadin'], level: 'review', why: 'Drowsiness, headache or dizziness can increase after stopping smoking.' },
  { name: 'methadone', also: ['physeptone'], level: 'review', why: 'Watch for signs of opioid toxicity after stopping smoking.' },
  { name: 'mexiletine', also: ['namuscla'], level: 'review', why: 'Nausea, tremor or raised blood pressure can appear after stopping smoking.' },
  { name: 'riluzole', also: ['rilutek'], level: 'review', why: 'Dose-related side effects such as drowsiness and dizziness can appear after stopping smoking.' },
  { name: 'riociguat', also: ['adempas'], level: 'review', why: 'Dizziness, headache, nausea or diarrhoea can increase after stopping smoking.' },
  { name: 'ropinirole', also: ['requip'], level: 'review', why: 'Nausea or dizziness can increase after stopping smoking.' },
]

/** The same source says a change in smoking needs no routine action for these. */
export const NO_ROUTINE_ACTION = [
  'alprazolam', 'amitriptyline', 'benperidol', 'chlordiazepoxide', 'cilostazol', 'citalopram', 'clomipramine',
  'clopidogrel', 'dalteparin', 'diazepam', 'doxepin', 'duloxetine', 'heparin', 'imipramine', 'irinotecan',
  'lorazepam', 'nortriptyline', 'oxazepam', 'pentazocine', 'pomalidomide', 'propranolol', 'rasagiline',
  'tizanidine', 'zolpidem',
]

/** Reasons not to start bupropion as a stop-smoking aid, from section 4 of the label. */
export const BUPROPION_CONCERNS = {
  seizure: 'Seizure disorder',
  eatingDisorder: 'Current or past bulimia or anorexia nervosa',
  withdrawal: 'Suddenly stopping alcohol, benzodiazepines, barbiturates or epilepsy medicines',
} as const
export type BupropionConcern = keyof typeof BUPROPION_CONCERNS

export const BUPROPION_NAMES = ['bupropion', 'zyban', 'wellbutrin']

export const MAOI_NAMES = ['phenelzine', 'nardil', 'tranylcypromine', 'parnate', 'isocarboxazid', 'marplan', 'linezolid', 'zyvox', 'methylene blue', 'methylthioninium']
