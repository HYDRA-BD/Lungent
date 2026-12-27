import { AlertTriangle, CheckCircle2, ShieldAlert } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { TIER_LABEL, type Tier } from '../types'

const LOOK = {
  REFER: ['destructive', ShieldAlert],
  REVIEW: ['warning', AlertTriangle],
  'RULE-OUT': ['success', CheckCircle2],
} as const

export function TierBadge({ tier }: { tier: Tier }) {
  const [variant, Icon] = LOOK[tier]
  return (
    <Badge variant={variant}>
      <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
        <Icon className="size-3.5" aria-hidden="true" /> {TIER_LABEL[tier]}
      </span>
    </Badge>
  )
}
