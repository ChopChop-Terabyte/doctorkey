import type { Toast, ToastKind } from '../hooks/useToasts.ts'

const STYLES: Record<ToastKind, string> = {
  info: 'border-line-strong bg-white text-ink',
  success: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  warning: 'border-amber-200 bg-amber-50 text-amber-800',
  error: 'border-rose-200 bg-rose-50 text-rose-800',
}

export function Toasts({ toasts, onDismiss }: { toasts: Toast[]; onDismiss: (id: number) => void }) {
  return (
    <div role="status" className="fixed right-5 bottom-5 z-50 flex max-w-sm flex-col items-end gap-2">
      {toasts.map(({ id, kind, text }) => (
        <button
          key={id}
          type="button"
          onClick={() => onDismiss(id)}
          className={`animate-fade-up rounded-2xl border px-4 py-2.5 text-left text-xs font-semibold shadow-lg ${STYLES[kind]}`}
        >
          {text}
        </button>
      ))}
    </div>
  )
}
