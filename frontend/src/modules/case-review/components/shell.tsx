'use client'

import * as React from 'react'
import { DashboardLayout } from '@/components/layouts/dashboard-layout'
import { getClinicalNav } from '@/modules/clinical/components/clinical-navigation'

export function CasesShell({ role, demo, children }: { role: string; demo: boolean; children: React.ReactNode }) {
  return (
    <DashboardLayout workspaceName="Clinical Workspace" userName="Signed in" userRole={role} navItems={getClinicalNav(false)}>
      {demo && (
        <p className="mb-6 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
          <strong>Demo mode:</strong> no database is connected. Cases disappear when the server restarts, so do not enter real health details.
        </p>
      )}
      {children}
    </DashboardLayout>
  )
}
