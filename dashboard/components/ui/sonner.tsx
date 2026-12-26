"use client"

import { CheckCircleIcon, InfoIcon, WarningCircleIcon, WarningIcon } from "@phosphor-icons/react"
import { Toaster as Sonner, type ToasterProps } from "sonner"

export function Toaster(props: ToasterProps) {
  return (
    <Sonner
      className="toaster group"
      icons={{
        success: <CheckCircleIcon weight="fill" className="size-4 text-primary" />,
        info: <InfoIcon weight="fill" className="size-4 text-primary" />,
        warning: <WarningIcon weight="fill" className="size-4 text-foreground" />,
        error: <WarningCircleIcon weight="fill" className="size-4 text-foreground" />,
      }}
      style={
        {
          "--normal-bg": "var(--popover)",
          "--normal-text": "var(--popover-foreground)",
          "--normal-border": "var(--border)",
          "--border-radius": "var(--radius)",
        } as React.CSSProperties
      }
      {...props}
    />
  )
}
