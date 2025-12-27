'use client'

import { ReactNode } from 'react'
import { BaseProviders } from '../providers-base'

export default function TenantDisabledLayout({
  children,
}: {
  children: ReactNode
}) {
  return <BaseProviders>{children}</BaseProviders>
}

