import { Keyboard, Lock, MousePointerClick } from 'lucide-react'
import { useEffect, useEffectEvent, useState } from 'react'
import { describe, labelOf, nameOfPressedKey } from '../keyboard/codes.ts'
import { findProblem } from '../keyboard/keymap.ts'
import { isLocked, type Cell, type KeyboardModel, type LayerId } from '../keyboard/model.ts'

interface FormProps {
  model: KeyboardModel
  layer: LayerId
  cell: Cell
  name: string
  onAssign: (name: string) => void
}

// Remounted for another key or value, so that the text field starts with the current name
function KeyForm({ model, layer, cell, name, onAssign }: FormProps) {
  const [text, setText] = useState(name)
  const [capturing, setCapturing] = useState(false)
  const [problem, setProblem] = useState<string>()
  const locked = isLocked(model, layer, cell)
  const defaultName = model.defaults[layer][cell.row][cell.column]

  const assign = (next: string) => {
    const found = findProblem(model, layer, cell, next)
    setProblem(found)
    if (!found) onAssign(next)
  }

  const onKeyDown = useEffectEvent((event: KeyboardEvent) => {
    event.preventDefault()
    event.stopPropagation()
    if (event.repeat) return
    setCapturing(false)
    const pressed = nameOfPressedKey(event.code)
    if (pressed) assign(pressed)
    else setProblem(`Không nhận ra phím vừa gõ${event.code ? ` (${event.code})` : ''}.`)
  })
  useEffect(() => {
    if (!capturing) return
    const listener = (event: KeyboardEvent) => onKeyDown(event)
    const stop = () => setCapturing(false)
    window.addEventListener('keydown', listener, { capture: true })
    window.addEventListener('blur', stop)
    return () => {
      window.removeEventListener('keydown', listener, { capture: true })
      window.removeEventListener('blur', stop)
    }
  }, [capturing])

  return (
    <div className="space-y-3.5">
      <div className="flex items-center justify-between gap-3 rounded-2xl border border-line bg-surface px-3.5 py-3">
        <div>
          <div className="text-xs font-bold">{describe(name)}</div>
          <div className="mt-0.5 text-[11px] font-medium text-muted">
            Hàng {cell.row}, cột {cell.column}
          </div>
        </div>
        <div className="flex h-11 min-w-13 items-center justify-center rounded-xl border border-line-strong bg-card px-2.5 text-xs font-bold">
          {labelOf(name)}
        </div>
      </div>

      {locked && (
        <p className="flex items-center gap-2 rounded-xl border border-warn-line bg-warn-soft px-3 py-2 text-xs font-medium text-warn">
          <Lock className="size-3.5 shrink-0" />
          Phím này được giữ cố định, để bạn luôn khôi phục được bàn phím.
        </p>
      )}

      <form
        onSubmit={(event) => {
          event.preventDefault()
          assign(text.trim())
        }}
      >
        <label htmlFor="key-name" className="mb-1.5 block text-xs font-semibold">
          Mã phím
        </label>
        <div className="flex gap-2">
          <input
            id="key-name"
            type="text"
            value={text}
            onChange={(event) => setText(event.target.value)}
            disabled={locked}
            autoComplete="off"
            spellCheck={false}
            aria-invalid={problem !== undefined}
            placeholder="Ví dụ: KeyA, media:mute"
            className="w-full rounded-xl border border-line-strong bg-surface px-3 py-2 text-xs font-medium placeholder:text-muted/70 focus:border-brand-ink focus:bg-card focus:outline-none disabled:opacity-45 aria-invalid:border-bad-line"
          />
          <button type="submit" disabled={locked} className="button-primary shrink-0">
            Áp dụng
          </button>
        </div>
        {problem && (
          <p role="alert" className="mt-1.5 text-[11px] font-medium text-bad">
            {problem}
          </p>
        )}
      </form>

      <div className="flex gap-2">
        <button
          type="button"
          disabled={locked}
          onClick={() => setCapturing(!capturing)}
          aria-pressed={capturing}
          className="button flex-1 aria-pressed:border-brand-ink aria-pressed:bg-brand-soft aria-pressed:text-brand-ink"
        >
          <Keyboard className="size-3.5 text-brand-ink" />
          {capturing ? 'Hãy nhấn 1 phím…' : 'Gõ phím thực'}
        </button>
        {defaultName !== null && (
          <button
            type="button"
            disabled={locked || name === defaultName}
            onClick={() => assign(defaultName)}
            title={`Đưa phím này về mặc định: ${describe(defaultName)}`}
            className="button bg-surface"
          >
            Mặc định
          </button>
        )}
      </div>
    </div>
  )
}

interface Props extends Omit<FormProps, 'cell' | 'name'> {
  cell: Cell | null
  name: string | null
}

export function KeyInspector({ model, layer, cell, name, onAssign }: Props) {
  return (
    <section className="rounded-3xl border border-line bg-card p-5 lg:col-span-4">
      <div className="mb-3.5 flex items-center justify-between">
        <h2 className="text-sm font-bold">Phím đang chọn</h2>
        <span
          className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${layer === 'fn' ? 'bg-fn-soft text-fn-ink' : 'bg-brand-soft text-brand-ink'}`}
        >
          {layer === 'fn' ? 'Fn' : 'Base'}
        </span>
      </div>
      {cell && name !== null ? (
        <KeyForm
          key={`${layer} ${cell.row} ${cell.column} ${name}`}
          model={model}
          layer={layer}
          cell={cell}
          name={name}
          onAssign={onAssign}
        />
      ) : (
        <div className="rounded-2xl border border-dashed border-line-strong bg-surface px-4 py-7 text-center">
          <MousePointerClick className="mx-auto mb-2 size-6 text-muted/70" />
          <p className="text-xs leading-relaxed text-muted">
            Nhấn vào một phím trên hình bàn phím để xem hoặc đổi chức năng.
          </p>
        </div>
      )}
    </section>
  )
}
