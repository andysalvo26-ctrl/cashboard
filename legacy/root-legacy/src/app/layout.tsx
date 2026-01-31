import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'Cashboard - Weekly Stripe Revenue Digest',
  description: 'A calm weekly Stripe revenue digest for founders.',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  )
}
