import { Lock } from 'lucide-react'
import type { CSSProperties } from 'react'
import { describe, labelOf } from '../keyboard/codes.ts'
import type { Keymap } from '../keyboard/keymap.ts'
import { isLocked, type Cell, type LayerId } from '../keyboard/model.ts'

interface Props {
  keymap: Keymap
  layer: LayerId
  selected: Cell | null
  onSelect: (cell: Cell) => void
}

export function KeyboardView({ keymap, layer, selected, onSelect }: Props) {
  const { model } = keymap
  return (
    <div className="overflow-x-auto pb-1">
      <div
        className="keys"
        style={{ '--width': model.width, '--height': model.height } as CSSProperties}
        aria-label={`Sơ đồ bàn phím ${model.name}`}
      >
        {model.shapes.map(({ row, column, x, y, width, tone }) => {
          const name = keymap.layers[layer][row][column] ?? 'none'
          const base = keymap.layers.base[row][column] ?? 'none'
          const inherits = name === 'inherit'
          const locked = isLocked(model, layer, { row, column })
          const label = labelOf(name)
          const meaning = inherits ? `Giống lớp Base (${labelOf(base)})` : describe(name)
          return (
            <button
              key={`${row},${column}`}
              type="button"
              className="keycap"
              style={{ '--x': x, '--y': y, '--w': width } as CSSProperties}
              data-tone={tone}
              data-inherit={inherits || undefined}
              data-long={(label.length > 3 && width < 1.5) || undefined}
              aria-pressed={selected?.row === row && selected.column === column}
              aria-label={`${label}: ${meaning}`}
              title={`${meaning}${locked ? ' (đã khóa)' : ''}`}
              onClick={() => onSelect({ row, column })}
            >
              <span className="keycap-top">
                {label}
                {locked && <Lock className="absolute top-0.5 right-0.5 size-2 opacity-70" strokeWidth={3} />}
              </span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
