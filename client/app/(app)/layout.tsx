import type { ReactNode } from 'react'
import { AppShell } from '@/components/app/app-shell'

/**
 * Shared workspace layout for all authenticated routes.
 * Keeps the collapsible sidebar, profile avatar, top header, and ⌘K palette
 * mounted once across route transitions with zero remounting or state loss.
 */
export default function AppWorkspaceLayout({ children }: { children: ReactNode }) {
  return <AppShell>{children}</AppShell>
}
