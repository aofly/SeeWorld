import type { ReactNode } from 'react'
import { Button } from './ui/button'
export function Icon({
  name,
  click,
  children,
  active = false,
}: {
  name: string
  click: () => void
  children: ReactNode
  active?: boolean
}) {
  return (
    <Button
      variant={active ? 'soft' : 'ghost'}
      size="icon"
      aria-label={name}
      title={name}
      onClick={click}
    >
      {children}
    </Button>
  )
}
