import * as SwitchPrimitive from '@radix-ui/react-switch'
import type { ComponentProps } from 'react'
export function Switch(props: ComponentProps<typeof SwitchPrimitive.Root>) {
  return (
    <SwitchPrimitive.Root
      data-slot="switch"
      className="peer inline-flex h-[19px] w-[33px] shrink-0 items-center rounded-full bg-slate-300 transition-colors data-[state=checked]:bg-blue-600"
      {...props}
    >
      <SwitchPrimitive.Thumb
        data-slot="switch-thumb"
        className="pointer-events-none block size-[15px] rounded-full bg-white shadow-sm transition-transform translate-x-[2px] data-[state=checked]:translate-x-[16px]"
      />
    </SwitchPrimitive.Root>
  )
}
