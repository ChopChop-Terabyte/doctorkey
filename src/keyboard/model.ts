// What the page has to know about one kind of keyboard. The keyboards themselves are in models/.

export const LAYERS = ['base', 'fn'] as const
export type LayerId = (typeof LAYERS)[number]

export interface Cell {
  row: number
  column: number
}
export interface Place extends Cell {
  layer: LayerId
}

/** Names by row and column; null where the matrix has no key */
export type Keys = (string | null)[][]

export interface KeyShape extends Cell {
  /** In key units, from the top left corner */
  x: number
  y: number
  width: number
  tone: 'normal' | 'modifier' | 'accent'
}

export interface KeyboardModel {
  /** Used in the format name and the file names of keymap files, so it must never change */
  id: string
  name: string
  vendorId: number
  productId: number
  /** Of the USB interface for the page */
  interfaceNumber: number
  /** Project name inside the firmware file. Without it the page offers no firmware update. */
  firmwareProject?: string
  rows: number
  columns: number
  /** The firmware refuses a keymap that changes these, so that there is always a way back */
  locked: Place[]
  defaults: Record<LayerId, Keys>
  shapes: KeyShape[]
  /** Size of the whole keyboard in key units */
  width: number
  height: number
}

interface KeymapFile {
  matrix: { rows: number; columns: number }
  locked: { layer: string; row: number; column: number }[]
  layers: { id: string; keys: Keys }[]
}

interface Definition extends Pick<
  KeyboardModel,
  'id' | 'name' | 'vendorId' | 'productId' | 'interfaceNumber' | 'firmwareProject' | 'shapes'
> {
  /** Also tells the size of the matrix and the locked keys */
  defaultKeymap: KeymapFile
}

export function defineModel({ defaultKeymap, ...rest }: Definition): KeyboardModel {
  const keysOf = (layer: LayerId) => {
    const found = defaultKeymap.layers.find(({ id }) => id === layer)
    if (!found) throw new Error(`${rest.id}: the default keymap has no layer "${layer}"`)
    return found.keys
  }
  return {
    ...rest,
    ...defaultKeymap.matrix,
    locked: defaultKeymap.locked as Place[],
    defaults: { base: keysOf('base'), fn: keysOf('fn') },
    width: Math.max(...rest.shapes.map((k) => k.x + k.width)),
    height: Math.max(...rest.shapes.map((k) => k.y + 1)),
  }
}

interface MatrixLayout {
  /** Places are written as 'row,column' and separated by spaces */
  gapBefore?: string
  /** Rows with a gap above them */
  gapAbove?: number[]
  modifier?: string
  accent?: string
  /** Of the keys that are not one unit wide */
  widths?: Record<string, number>
}

const GAP = 0.25

/** Shapes for a keyboard whose matrix has the same rows and order as its keys. For others, write the list by hand. */
export function shapesFromMatrix(keys: Keys, layout: MatrixLayout): KeyShape[] {
  const places = (text = '') => new Set(text.split(' '))
  const gapBefore = places(layout.gapBefore)
  const modifier = places(layout.modifier)
  const accent = places(layout.accent)

  let y = -1
  return keys.flatMap((names, row) => {
    let x = 0
    y += 1 + (layout.gapAbove?.includes(row) ? GAP : 0)
    return names.flatMap((name, column) => {
      const id = `${row},${column}`
      if (name === null) return []
      if (gapBefore.has(id)) x += GAP
      const width = layout.widths?.[id] ?? 1
      const tone = accent.has(id) ? 'accent' : modifier.has(id) ? 'modifier' : 'normal'
      const shape: KeyShape = { row, column, x, y, width, tone }
      x += width
      return [shape]
    })
  })
}

export const hasKey = (model: KeyboardModel, { row, column }: Cell) =>
  model.defaults.base[row][column] !== null

export const isLocked = (model: KeyboardModel, layer: LayerId, { row, column }: Cell) =>
  model.locked.some((k) => k.layer === layer && k.row === row && k.column === column)
