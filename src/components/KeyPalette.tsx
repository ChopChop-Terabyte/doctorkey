import { useState } from 'react'
import { describe, labelOf, PALETTE, type PaletteId } from '../keyboard/codes.ts'
import { findProblem } from '../keyboard/keymap.ts'
import type { Cell, KeyboardModel, LayerId } from '../keyboard/model.ts'

interface Props {
  model: KeyboardModel
  layer: LayerId
  cell: Cell | null
  name: string | null
  onAssign: (name: string) => void
}

export function KeyPalette({ model, layer, cell, name, onAssign }: Props) {
  const [active, setActive] = useState<PaletteId>('basic')
  return (
    <section className="rounded-3xl border border-line bg-card p-5 lg:col-span-8">
      <div className="mb-4 flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
        <h2 className="text-sm font-bold">Chọn nhanh mã phím</h2>
        <div className="flex flex-wrap gap-1.5">
          {(Object.keys(PALETTE) as PaletteId[]).map((id) => (
            <button
              key={id}
              type="button"
              aria-pressed={id === active}
              onClick={() => setActive(id)}
              className="rounded-xl bg-surface-strong px-3 py-1.5 text-xs font-semibold text-muted transition hover:bg-line aria-pressed:bg-brand aria-pressed:text-white"
            >
              {PALETTE[id].label}
            </button>
          ))}
        </div>
      </div>

      <div className="flex min-h-31 flex-wrap content-start gap-2">
        {PALETTE[active].names.map((choice) => (
          <button
            key={choice}
            type="button"
            title={describe(choice)}
            aria-pressed={choice === name}
            disabled={cell !== null && findProblem(model, layer, cell, choice) !== undefined}
            onClick={() => onAssign(choice)}
            className="rounded-xl border border-line bg-surface px-3 py-1.5 text-xs font-semibold transition enabled:hover:border-brand-ink enabled:hover:bg-brand-soft enabled:hover:text-brand-ink enabled:active:scale-95 aria-pressed:border-brand-ink aria-pressed:bg-brand-soft aria-pressed:text-brand-ink"
          >
            {labelOf(choice)}
          </button>
        ))}
      </div>
    </section>
  )
}
