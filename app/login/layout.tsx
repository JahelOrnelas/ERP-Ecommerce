'use client'

import { ReactNode } from 'react'
import { BaseProviders } from '../providers-base'

export default function LoginLayout({
  children,
}: {
  children: ReactNode
}) {
  return <BaseProviders>{children}</BaseProviders>
}

