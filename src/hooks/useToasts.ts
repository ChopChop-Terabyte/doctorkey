import { useCallback, useState } from 'react'

export type ToastKind = 'info' | 'success' | 'warning' | 'error'
export interface Toast {
  id: number
  kind: ToastKind
  text: string
}
export type Notify = (text: string, kind?: ToastKind) => void

const LIFETIME_MS: Record<ToastKind, number> = { info: 3500, success: 3500, warning: 5000, error: 8000 }
let nextId = 0

export function useToasts() {
  const [toasts, setToasts] = useState<Toast[]>([])
  const dismiss = useCallback((id: number) => setToasts((list) => list.filter((t) => t.id !== id)), [])
  const notify = useCallback<Notify>(
    (text, kind = 'info') => {
      const id = ++nextId
      setToasts((list) => [...list.filter((t) => t.text !== text), { id, kind, text }])
      setTimeout(dismiss, LIFETIME_MS[kind], id)
    },
    [dismiss],
  )
  return { toasts, notify, dismiss }
}
