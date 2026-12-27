import type { Toast, ToastKind } from '../hooks/useToasts.ts'

const STYLES: Record<ToastKind, string> = {
  info: 'border-line-strong bg-card text-ink',
  success: 'border-ok-line bg-ok-soft text-ok',
  warning: 'border-warn-line bg-warn-soft text-warn',
  error: 'border-bad-line bg-bad-soft text-bad',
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
