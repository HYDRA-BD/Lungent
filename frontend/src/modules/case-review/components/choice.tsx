import * as React from 'react'
import { cn } from '@/lib/utils'

/** A radio or checkbox with a full-size touch target. */
export function Choice({
  type, name, checked, onChange, children,
}: {
  type: 'radio' | 'checkbox'
  name?: string
  checked: boolean
  onChange: (checked: boolean) => void
  children: React.ReactNode
}) {
  return (
    <label
      className={cn(
        'flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border px-3.5 py-2 text-sm font-medium text-foreground transition-colors',
        'focus-within:ring-4 focus-within:ring-ring/25',
        checked ? 'border-primary bg-primary/5' : 'border-border hover:bg-muted/50'
      )}
    >
      <input type={type} name={name} checked={checked} onChange={(e) => onChange(e.target.checked)} className="size-4 shrink-0 accent-primary outline-none dark:[color-scheme:dark]" />
      <span>{children}</span>
    </label>
  )
}
