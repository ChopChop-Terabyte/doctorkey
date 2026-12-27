import { codeOf, isAssignable, nameOf } from './codes.ts'
import {
  hasKey,
  isLocked,
  LAYERS,
  type Cell,
  type KeyboardModel,
  type Keys,
  type LayerId,
  type Place,
} from './model.ts'

export interface Keymap {
  model: KeyboardModel
  name: string
  layers: Record<LayerId, Keys>
}

export class KeymapError extends Error {
  readonly at?: Place

  constructor(message: string, at?: Place) {
    super(message)
    this.at = at
  }
}

export const defaultKeymap = (model: KeyboardModel): Keymap => ({
  model,
  name: 'Default',
  layers: model.defaults,
})

// ---------------------------------------------------------------- checking and changing

/** Why this key cannot be set to this name, or undefined if it can */
export function findProblem(
  model: KeyboardModel,
  layer: LayerId,
  cell: Cell,
  name: string,
): string | undefined {
  if (isLocked(model, layer, cell)) {
    return name === model.defaults[layer][cell.row][cell.column]
      ? undefined
      : 'Phím này bị khóa, không đổi được.'
  }
  const code = codeOf(name)
  if (code === undefined) return `Không có mã phím "${name}".`
  if (!isAssignable(code, layer === 'fn')) {
    return name === 'inherit'
      ? 'Lớp Base không dùng được "inherit".'
      : `Không gán được "${name}" cho phím này.`
  }
  return undefined
}

export function withKey(keymap: Keymap, layer: LayerId, { row, column }: Cell, name: string): Keymap {
  const keys = keymap.layers[layer].map((names, r) =>
    r === row ? names.map((old, c) => (c === column ? name : old)) : names,
  )
  return { ...keymap, layers: { ...keymap.layers, [layer]: keys } }
}

export const sameKeys = (a: Keymap, b: Keymap) =>
  a.model === b.model &&
  LAYERS.every((layer) =>
    a.layers[layer].every((names, r) => names.every((name, c) => name === b.layers[layer][r][c])),
  )

// ---------------------------------------------------------------- files

const VERSION = 1
const formatOf = (model: KeyboardModel) => `${model.id}-keymap`

/** Content of a keymap file for one of these keyboards. Throws a KeymapError with a message for the user. */
export function parseKeymap(data: unknown, models: KeyboardModel[]): Keymap {
  const file = (data ?? {}) as Partial<Record<string, unknown>>
  const model = models.find((m) => file.format === formatOf(m))
  if (!model) {
    throw new KeymapError(`Đây không phải file keymap của ${models.map((m) => m.name).join(', ')}.`)
  }
  if (file.version !== VERSION) throw new KeymapError(`Chưa hỗ trợ file keymap phiên bản ${file.version}.`)

  const { rows, columns } = model
  const read = (layer: LayerId): Keys => {
    const entries = Array.isArray(file.layers) ? file.layers : []
    const keys: unknown = entries.find((entry) => entry?.id === layer)?.keys
    const complete =
      Array.isArray(keys) &&
      keys.length === rows &&
      keys.every((r) => Array.isArray(r) && r.length === columns)
    if (!complete) throw new KeymapError(`Lớp "${layer}" phải có ${rows} hàng, mỗi hàng ${columns} phím.`)

    return keys.map((names: unknown[], row) =>
      names.map((name, column) => {
        const at = { layer, row, column }
        const place = `Lớp ${layer}, hàng ${row}, cột ${column}`
        if (!hasKey(model, at)) {
          if (name !== null) throw new KeymapError(`${place}: chỗ này không có phím.`, at)
          return null
        }
        if (typeof name !== 'string') throw new KeymapError(`${place}: thiếu mã phím.`, at)
        const problem = findProblem(model, layer, at, name)
        if (problem) throw new KeymapError(`${place}: ${problem}`, at)
        return name
      }),
    )
  }
  return {
    model,
    name: typeof file.name === 'string' && file.name ? file.name : 'Keymap',
    layers: { base: read('base'), fn: read('fn') },
  }
}

export function toFile({ model, name, layers }: Keymap) {
  return {
    format: formatOf(model),
    version: VERSION,
    name,
    matrix: { rows: model.rows, columns: model.columns },
    locked: model.locked,
    layers: LAYERS.map((id) => ({ id, keys: layers[id] })),
  }
}

// ---------------------------------------------------------------- codes for the keyboard

/** codes[layer][row][column] */
export function toCodes(keymap: Keymap): number[][][] {
  return LAYERS.map((layer) =>
    keymap.layers[layer].map((names) =>
      names.map((name) => {
        const code = name === null ? 0 : codeOf(name)
        if (code === undefined) throw new KeymapError(`Không có mã phím "${name}".`)
        return code
      }),
    ),
  )
}

export function fromCodes(model: KeyboardModel, codes: number[][][], name: string): Keymap {
  const names = (layer: number): Keys =>
    codes[layer].map((codesOfRow, row) =>
      codesOfRow.map((code, column) => (hasKey(model, { row, column }) ? nameOf(code) : null)),
    )
  return { model, name, layers: { base: names(0), fn: names(1) } }
}
