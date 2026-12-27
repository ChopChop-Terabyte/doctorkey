import { RotateCcw } from 'lucide-react'
import { useState } from 'react'
import { withKey, type Keymap } from '../keyboard/keymap.ts'
import { LAYERS, type Cell, type LayerId } from '../keyboard/model.ts'
import type { Notify } from '../hooks/useToasts.ts'
import { KeyboardView } from './KeyboardView.tsx'
import { KeyInspector } from './KeyInspector.tsx'
import { KeyPalette } from './KeyPalette.tsx'

const LAYER_TEXT: Record<LayerId, { label: string; hint: string; dot: string; active: string }> = {
  base: { label: 'Base', hint: 'Các phím khi nhấn bình thường', dot: 'bg-brand', active: 'bg-brand' },
  fn: { label: 'Fn', hint: 'Các phím khi nhấn giữ Fn', dot: 'bg-fn', active: 'bg-fn' },
}

const CASE_COLORS = [
  { id: 'cream', name: 'Kem', swatch: '#E8E1D5' },
  { id: 'silver', name: 'Bạc', swatch: '#D2D8DF' },
  { id: 'sage', name: 'Xanh xô thơm', swatch: '#BED0C3' },
  { id: 'charcoal', name: 'Xám than', swatch: '#323840' },
]

interface Props {
  keymap: Keymap
  changed: boolean
  canReset: boolean
  notify: Notify
  onChange: (keymap: Keymap) => void
  onReset: () => void
  onFile: (file: File) => void
}

export function Editor({ keymap, changed, canReset, notify, onChange, onReset, onFile }: Props) {
  const { model } = keymap
  const [layer, setLayer] = useState<LayerId>('base')
  const [selected, setSelected] = useState<Cell | null>(null)
  const [color, setColor] = useState('cream')
  const [dropping, setDropping] = useState(false)

  const dark = color === 'charcoal'
  const quiet = dark ? 'text-white/70' : 'text-[#525a63]'
  const name = selected && keymap.layers[layer][selected.row][selected.column]

  const assign = (next: string) => {
    if (selected) onChange(withKey(keymap, layer, selected, next))
    else notify('Hãy chọn một phím trên hình bàn phím trước.', 'warning')
  }

  return (
    <section className="animate-fade-up space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-extrabold tracking-tight sm:text-2xl">
            {model.name} — {keymap.name}
          </h1>
          <p className="mt-0.5 text-xs text-muted sm:text-sm">
            {model.shapes.length} phím • 2 lớp (Base / Fn)
            {changed && <span className="font-semibold text-amber-700"> • Có thay đổi chưa lưu</span>}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={onReset} disabled={!canReset} className="button rounded-2xl py-2.5">
            <RotateCcw className="size-3.5 text-muted" />
            Về mặc định
          </button>
          <div className="flex items-center gap-2.5 rounded-2xl border border-line bg-white px-3.5 py-2.5">
            <span className="mr-0.5 text-xs font-medium text-muted">Màu vỏ</span>
            {CASE_COLORS.map(({ id, name, swatch }) => (
              <button
                key={id}
                type="button"
                title={name}
                aria-label={`Màu vỏ: ${name}`}
                aria-pressed={id === color}
                onClick={() => setColor(id)}
                style={{ backgroundColor: swatch }}
                className="size-5 rounded-full border border-black/15 ring-offset-2 ring-offset-white transition aria-pressed:ring-2 aria-pressed:ring-brand"
              />
            ))}
          </div>
        </div>
      </div>

      <div
        data-layer={layer}
        data-color={color}
        className={`case p-4 sm:p-6 ${dropping ? 'outline-2 outline-offset-6 outline-brand outline-dashed' : ''}`}
        onDragOver={(event) => {
          event.preventDefault()
          setDropping(true)
        }}
        onDragLeave={() => setDropping(false)}
        onDrop={(event) => {
          event.preventDefault()
          setDropping(false)
          const file = event.dataTransfer.files[0]
          if (file) onFile(file)
        }}
      >
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <div
              className={`inline-flex items-center rounded-2xl border p-1 ${dark ? 'border-white/12 bg-black/28' : 'border-black/10 bg-white/70'}`}
            >
              {LAYERS.map((id) => (
                <button
                  key={id}
                  type="button"
                  aria-pressed={id === layer}
                  onClick={() => setLayer(id)}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-1.5 text-xs font-bold transition ${
                    id === layer
                      ? `text-white shadow-sm ${LAYER_TEXT[id].active}`
                      : `${quiet} ${dark ? 'hover:bg-white/8' : 'hover:bg-black/5'}`
                  }`}
                >
                  <span
                    className={`size-2 rounded-full ${id === layer ? 'bg-white/80' : LAYER_TEXT[id].dot}`}
                  />
                  {LAYER_TEXT[id].label}
                </button>
              ))}
            </div>
            <span className={`text-xs font-medium ${quiet}`}>{LAYER_TEXT[layer].hint}</span>
          </div>
          <span className={`hidden text-xs sm:inline ${quiet}`}>Nhấn vào phím để chỉnh sửa</span>
        </div>

        <div className="plate p-2.5 sm:p-4">
          <KeyboardView keymap={keymap} layer={layer} selected={selected} onSelect={setSelected} />
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-12">
        <KeyInspector model={model} layer={layer} cell={selected} name={name} onAssign={assign} />
        <KeyPalette model={model} layer={layer} cell={selected} name={name} onAssign={assign} />
      </div>
    </section>
  )
}
